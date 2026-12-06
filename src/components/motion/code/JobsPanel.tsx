import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Clock3, Loader2, Play, RefreshCw } from 'lucide-react';
import { listMotionJobs, type JobSummary } from '@/lib/agent';

interface Props {
  busy: boolean;
  activeId: string | null;
  onOpen: (job: JobSummary) => void;
}

const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};

export default function JobsPanel({ busy, activeId, onOpen }: Props) {
  const [jobs, setJobs] = useState<JobSummary[] | null>(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const live = jobs?.some((j) => j.status === 'queued' || j.status === 'running');

  useEffect(() => {
    let off = false;
    listMotionJobs().then(
      (list) => !off && (setJobs(list), setError('')),
      (e) => !off && setError((e as Error).message),
    );
    return () => void (off = true);
  }, [tick, busy]);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), live ? 4000 : 20000);
    return () => clearInterval(t);
  }, [live]);

  if (!jobs?.length && !error) return null;

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <p className="label-mono">Background jobs</p>
        <button onClick={() => setTick((n) => n + 1)} className="btn-ghost !p-1" aria-label="Refresh background jobs" title="Refresh">
          <RefreshCw size={11} />
        </button>
      </div>
      <p className="mb-2 text-[11px] leading-relaxed text-faint">HINA keeps writing on the server even if you close the tab. Open one to render it here and let her score it.</p>
      {error && <p className="text-[11px] text-err">{error}</p>}
      <ul className="space-y-1.5">
        {jobs?.map((j) => {
          const working = j.status === 'queued' || j.status === 'running';
          const openable = (j.status === 'done' || working) && j.id !== activeId;
          return (
            <li key={j.id} className="hairline group flex items-center gap-2 rounded-md border p-2 transition-colors duration-[120ms] hover:border-accent/30">
              <span className="shrink-0">
                {working ? (
                  <Loader2 size={12} className="animate-spin text-accent" />
                ) : j.status === 'done' ? (
                  <Check size={12} className="text-ok" />
                ) : j.status === 'error' ? (
                  <AlertTriangle size={12} className="text-err" />
                ) : (
                  <Clock3 size={12} className="text-faint" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] text-ink" title={j.error ?? j.label}>
                  {j.title || j.label || 'Untitled'}
                </span>
                <span className="block truncate font-mono text-[10px] text-faint">
                  {working ? 'writing on the server' : j.status === 'error' ? 'failed' : j.status === 'cancelled' ? 'stopped' : 'ready'} · {ago(j.createdAt)}
                  {j.score != null && ` · ${j.score}/10`}
                </span>
              </span>
              {openable && (
                <button onClick={() => onOpen(j)} disabled={busy} className="btn-ghost shrink-0 !px-1.5 !py-0.5 text-[11px] disabled:opacity-40" title={working ? 'Follow it live, then render and review' : 'Render it here and run the self-review'}>
                  <Play size={11} /> {working ? 'Follow' : 'Open'}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
