declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;

type Depth = "fast" | "balanced" | "deep";

export interface Prepared {
  model: { id: string };
  system: string;
  content: string | unknown[];
  want: number;
  depth: Depth;
  tooLong: string;
}

export interface JobDeps {
  prepare(kind: string, input: Record<string, unknown>): Promise<Prepared>;
  complete(
    model: { id: string },
    system: string,
    user: string | unknown[],
    want: number,
    depth: Depth,
    onDelta: (chars: number, reasoning: boolean, think: string, text: string) => void,
    signal: AbortSignal,
    partial: string,
  ): Promise<{ text: string; finish: string; served: string }>;
  extractJson(text: string): unknown;
}

interface JobRow {
  id: string;
  kind: string;
  status: string;
  input: Record<string, unknown>;
  partial: string;
  parts: number;
}

const BASE = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SELF = `${BASE}/functions/v1/hina-agent`;
const MAX_PARTS = 5;
const STALE_MS = 120_000;
// Hand the job to a fresh worker well before the platform's per-request time limit.
const HANDOFF_MS = 100_000;
const BEAT_MS = 2500;

export const JOB_KINDS = new Set(["motion_code"]);

async function db(path: string, init: RequestInit = {}): Promise<JobRow[]> {
  const r = await fetch(`${BASE}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`Job store error ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.status === 204 ? [] : await r.json();
}

const now = () => new Date().toISOString();

export async function createJob(kind: string, label: string, input: Record<string, unknown>): Promise<string> {
  const [row] = await db("hina_jobs?select=id", { method: "POST", body: JSON.stringify({ kind, label: label.slice(0, 120), input, status: "queued" }) });
  if (!row?.id) throw new Error("Could not save the job.");
  return row.id;
}

export async function cancelJob(id: string) {
  await db(`hina_jobs?id=eq.${encodeURIComponent(id)}&status=in.(queued,running)&select=id`, {
    method: "PATCH",
    body: JSON.stringify({ status: "cancelled", worker: null, updated_at: now(), finished_at: now(), progress: { phase: "cancelled" } }),
  });
}

async function claim(id: string, worker: string): Promise<JobRow | null> {
  const stale = new Date(Date.now() - STALE_MS).toISOString();
  const or = encodeURIComponent(`(status.eq.queued,and(status.eq.running,heartbeat_at.lt."${stale}"))`);
  const rows = await db(`hina_jobs?id=eq.${encodeURIComponent(id)}&or=${or}&select=id,kind,status,input,partial,parts`, {
    method: "PATCH",
    body: JSON.stringify({ status: "running", worker, heartbeat_at: now(), updated_at: now() }),
  });
  return rows[0] ?? null;
}

/** Writes only while this worker still owns the job; false means it was cancelled or taken over. */
async function own(id: string, worker: string, patch: Record<string, unknown>): Promise<boolean> {
  const rows = await db(`hina_jobs?id=eq.${encodeURIComponent(id)}&worker=eq.${worker}&status=eq.running&select=id`, {
    method: "PATCH",
    body: JSON.stringify({ ...patch, heartbeat_at: now(), updated_at: now() }),
  });
  return rows.length > 0;
}

async function handoff(id: string) {
  try {
    await fetch(SELF, {
      method: "POST",
      headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" },
      body: JSON.stringify({ task: "job_resume", id }),
    });
  } catch (e) {
    console.error("job handoff failed", id, e);
  }
}

export function runInBackground(id: string, deps: JobDeps) {
  const p = runJob(id, deps).catch((e) => console.error("job crashed", id, e));
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(p);
}

async function runJob(id: string, deps: JobDeps) {
  const worker = crypto.randomUUID();
  const job = await claim(id, worker);
  if (!job) return;
  const started = Date.now();
  const lost = new AbortController();
  const fail = (message: string) => own(id, worker, { status: "error", error: message.slice(0, 400), worker: null, finished_at: now(), progress: { phase: "error" } });
  try {
    const p = await deps.prepare(job.kind, job.input);
    let text = job.partial;
    let parts = job.parts;
    while (true) {
      if (parts >= MAX_PARTS) return void (await fail(p.tooLong));
      const prev = text;
      const part = parts + 1;
      let beat = 0;
      let think = "";
      const r = await deps.complete(p.model, p.system, p.content, p.want, p.depth, (n, reasoning, t) => {
        if (t) think = (think + t).slice(-600);
        if (Date.now() - beat < BEAT_MS) return;
        beat = Date.now();
        const progress = { phase: reasoning && n === 0 ? "thinking" : "writing", chars: prev.length + n, part, think: think.slice(-400) };
        void own(id, worker, { progress }).then((ok) => ok || lost.abort(), () => undefined);
      }, lost.signal, prev);
      text = prev + r.text;
      parts = part;
      if (r.finish === "length" && r.text.trim()) {
        const saved = await own(id, worker, { partial: text, parts, progress: { phase: "writing", chars: text.length, part: parts + 1, narrate: `Long piece: saved part ${parts}, continuing where it stopped` } });
        if (!saved) return;
        if (Date.now() - started > HANDOFF_MS) {
          if (await own(id, worker, { status: "queued", worker: null })) await handoff(id);
          return;
        }
        continue;
      }
      if (r.finish === "length") return void (await fail(p.tooLong));
      let output: unknown;
      try {
        output = deps.extractJson(text);
      } catch {
        console.error("unreadable job output", id, text.slice(0, 1500));
        return void (await fail("The model returned unreadable output. Try again or pick a stronger model."));
      }
      await own(id, worker, { status: "done", result: { output, model: p.model.id, served: r.served || p.model.id }, partial: "", parts, worker: null, finished_at: now(), progress: { phase: "done", chars: text.length } });
      return;
    }
  } catch (e) {
    if (lost.signal.aborted) return;
    await fail(e instanceof Error ? e.message : "Unknown error").catch(() => undefined);
  }
}
