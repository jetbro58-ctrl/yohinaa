/*
# HINA background jobs

1. New Tables
- `hina_jobs`: one row per long-running HINA task (writing, repairing or reviewing a motion script) that keeps going on the server even if the browser tab is closed.
  - `id` (uuid, primary key)
  - `kind` (text) what the job does, e.g. `motion_code`
  - `label` (text) short human label shown in the app
  - `status` (text) queued | running | done | error | cancelled
  - `input` (jsonb) the full request HINA works from
  - `partial` (text) output written so far, saved after every part so work resumes where it stopped
  - `parts` (int) how many writing passes have finished
  - `progress` (jsonb) latest live progress (phase, characters written, narration)
  - `result` (jsonb) the finished output
  - `error` (text) plain-language failure reason
  - `worker` (uuid) the server worker currently holding the job
  - `heartbeat_at` (timestamptz) last sign of life from that worker; stale jobs can be picked up again
  - `created_at`, `updated_at`, `finished_at`

2. Security
- RLS enabled.
- No sign-in in this app: `anon` and `authenticated` may only READ jobs (to watch progress).
- Creating, advancing and cancelling jobs is done only by the HINA server (service role), so the browser cannot forge results.

3. Notes
1. Index on (status, heartbeat_at) for finding stale jobs, and on created_at for newest-first lists.
*/

CREATE TABLE IF NOT EXISTS hina_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  label text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','error','cancelled')),
  input jsonb NOT NULL DEFAULT '{}'::jsonb,
  partial text NOT NULL DEFAULT '',
  parts int NOT NULL DEFAULT 0,
  progress jsonb NOT NULL DEFAULT '{}'::jsonb,
  result jsonb,
  error text,
  worker uuid,
  heartbeat_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE INDEX IF NOT EXISTS hina_jobs_status_heartbeat_idx ON hina_jobs (status, heartbeat_at);
CREATE INDEX IF NOT EXISTS hina_jobs_created_idx ON hina_jobs (created_at DESC);

ALTER TABLE hina_jobs ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON hina_jobs TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON hina_jobs TO service_role;

DROP POLICY IF EXISTS "read_hina_jobs" ON hina_jobs;
CREATE POLICY "read_hina_jobs" ON hina_jobs FOR SELECT TO anon, authenticated USING (true);
