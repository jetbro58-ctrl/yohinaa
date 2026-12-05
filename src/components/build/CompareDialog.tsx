import { useMemo, useState } from 'react';
import { FileMinus2, FilePlus2, FileDiff, RotateCcw, X } from 'lucide-react';
import { diffLines, diffStats, hunks } from '@/lib/diff';
import type { BuildFile } from '@/build/model';

interface FileChange {
  path: string;
  status: 'added' | 'removed' | 'changed';
  before: string;
  after: string;
}

export function changesBetween(before: BuildFile[], after: BuildFile[]): FileChange[] {
  const a = new Map(before.map((f) => [f.path, f.content]));
  const b = new Map(after.map((f) => [f.path, f.content]));
  const out: FileChange[] = [];
  for (const [path, content] of b) {
    if (!a.has(path)) out.push({ path, status: 'added', before: '', after: content });
    else if (a.get(path) !== content) out.push({ path, status: 'changed', before: a.get(path)!, after: content });
  }
  for (const [path, content] of a) if (!b.has(path)) out.push({ path, status: 'removed', before: content, after: '' });
  return out;
}

const ICON = { added: FilePlus2, removed: FileMinus2, changed: FileDiff };
const ICON_CLS = { added: 'text-ok', removed: 'text-err', changed: 'text-warn' };

export function DiffView({ before, after }: { before: string; after: string }) {
  const rows = useMemo(() => hunks(diffLines(before, after)), [before, after]);
  return (
    <div className="scroll-thin min-h-0 flex-1 overflow-auto bg-bg font-mono text-[11.5px] leading-[1.6]">
      {rows.map((r, i) =>
        r.kind === 'gap' ? (
          <div key={i} className="hairline border-y bg-surface px-3 py-0.5 text-[10.5px] text-faint">
            {r.count} unchanged line{r.count > 1 ? 's' : ''}
          </div>
        ) : (
          <div key={i} className={`flex ${r.kind === 'add' ? 'bg-ok/[0.09]' : r.kind === 'del' ? 'bg-err/[0.09]' : ''}`}>
            <span className="w-10 shrink-0 select-none pr-2 text-right text-faint/70">{r.a ?? ''}</span>
            <span className="w-10 shrink-0 select-none pr-2 text-right text-faint/70">{r.b ?? ''}</span>
            <span className={`w-4 shrink-0 select-none ${r.kind === 'add' ? 'text-ok' : r.kind === 'del' ? 'text-err' : 'text-faint'}`}>{r.kind === 'add' ? '+' : r.kind === 'del' ? '-' : ' '}</span>
            <span className={`whitespace-pre pr-4 ${r.kind === 'same' ? 'text-dim' : 'text-ink'}`}>{r.text || ' '}</span>
          </div>
        ),
      )}
    </div>
  );
}

interface Props {
  title: string;
  subtitle: string;
  before: BuildFile[];
  after: BuildFile[];
  restoreLabel?: string;
  onRestore?: () => void;
  onClose: () => void;
}

/** Side-by-side file list and line diff between two snapshots of a project. */
export default function CompareDialog({ title, subtitle, before, after, restoreLabel, onRestore, onClose }: Props) {
  const changes = useMemo(() => changesBetween(before, after), [before, after]);
  const [sel, setSel] = useState(changes[0]?.path ?? '');
  const cur = changes.find((c) => c.path === sel) ?? changes[0];

  return (
    <div className="fixed inset-0 z-50 flex animate-fade items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-6" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={title}>
      <div className="hairline flex h-full max-h-[860px] w-full max-w-6xl animate-pop flex-col overflow-hidden rounded-2xl border bg-raised shadow-2xl">
        <header className="hairline flex items-center gap-3 border-b px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[15px] font-medium tracking-tight">{title}</p>
            <p className="truncate text-xs text-faint">{subtitle}</p>
          </div>
          {onRestore && (
            <button className="btn-primary !py-1 text-xs" onClick={onRestore}>
              <RotateCcw size={13} /> {restoreLabel ?? 'Restore'}
            </button>
          )}
          <button className="btn-ghost !p-1.5" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </header>
        {changes.length === 0 ? (
          <div className="flex flex-1 items-center justify-center text-sm text-dim">No differences. This version matches your project right now.</div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <ul className="hairline scroll-thin shrink-0 overflow-auto border-b p-2 md:w-56 md:border-b-0 md:border-r">
              {changes.map((c) => {
                const I = ICON[c.status];
                const s = diffStats(diffLines(c.before, c.after));
                return (
                  <li key={c.path}>
                    <button
                      onClick={() => setSel(c.path)}
                      className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left font-mono text-xs transition-colors duration-[120ms] ${cur?.path === c.path ? 'bg-accent/10 text-ink' : 'text-dim hover:bg-line/[0.05] hover:text-ink'}`}
                    >
                      <I size={13} className={ICON_CLS[c.status]} />
                      <span className="min-w-0 flex-1 truncate">{c.path}</span>
                      <span className="text-[10px] text-ok">+{s.add}</span>
                      <span className="text-[10px] text-err">-{s.del}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {cur && <DiffView key={cur.path} before={cur.before} after={cur.after} />}
          </div>
        )}
      </div>
    </div>
  );
}
