import { useState } from 'react';
import { Bookmark, Bot, Check, Eye, Pencil, RotateCcw, Sparkles, Trash2, User, X } from 'lucide-react';
import { ago, type Version, type VersionSource } from '@/hooks/useVersions';

const SOURCE: Record<VersionSource, { icon: typeof User; cls: string; label: string }> = {
  you: { icon: User, cls: 'text-cyan', label: 'You' },
  hina: { icon: Sparkles, cls: 'text-accent', label: 'HINA edit' },
  agent: { icon: Bot, cls: 'text-accent', label: 'Agent run' },
  restore: { icon: RotateCcw, cls: 'text-warn', label: 'Before restore' },
};

interface Props<T> {
  versions: Version<T>[];
  describe: (v: Version<T>) => string;
  onSave: (label: string) => void;
  onCompare: (v: Version<T>) => void;
  onRestore: (v: Version<T>) => void;
  onRename: (id: string, label: string) => void;
  onDelete: (id: string) => void;
  hint: string;
}

function Row<T>({ v, describe, onCompare, onRestore, onRename, onDelete }: { v: Version<T> } & Pick<Props<T>, 'describe' | 'onCompare' | 'onRestore' | 'onRename' | 'onDelete'>) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(v.label);
  const [confirm, setConfirm] = useState<'restore' | 'delete' | null>(null);
  const s = SOURCE[v.source];
  return (
    <li className="group relative pl-6">
      <span className="absolute left-[7px] top-0 h-full w-px bg-line/10 group-last:h-3" />
      <span className="absolute left-0.5 top-2.5 flex h-3 w-3 items-center justify-center rounded-full bg-bg ring-1 ring-line/20">
        <span className={`h-1.5 w-1.5 rounded-full ${v.source === 'you' ? 'bg-cyan' : v.source === 'restore' ? 'bg-warn' : 'bg-accent'}`} />
      </span>
      <div className="rounded-lg px-2 py-1.5 transition-colors duration-[120ms] hover:bg-line/[0.04]">
        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) onRename(v.id, name.trim());
              setEditing(false);
            }}
            className="flex items-center gap-1"
          >
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onBlur={() => setEditing(false)} maxLength={120} className="field !py-1 !text-xs" aria-label="Version name" />
          </form>
        ) : (
          <p className="text-[12.5px] leading-snug text-ink">{v.label}</p>
        )}
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-[10px] text-faint">
          <span className={`inline-flex items-center gap-1 ${s.cls}`}>
            <s.icon size={10} /> {s.label}
          </span>
          <span>{ago(v.at)}</span>
          <span>{describe(v)}</span>
        </p>
        {confirm ? (
          <div className="mt-1.5 flex animate-fade items-center gap-1.5 text-[11px]">
            <span className="text-dim">{confirm === 'restore' ? 'Restore this version?' : 'Delete this checkpoint?'}</span>
            <button
              onClick={() => (confirm === 'restore' ? onRestore(v) : onDelete(v.id), setConfirm(null))}
              className={`rounded px-1.5 py-0.5 font-medium ${confirm === 'restore' ? 'text-accent hover:bg-accent/10' : 'text-err hover:bg-err/10'}`}
            >
              {confirm === 'restore' ? 'Restore' : 'Delete'}
            </button>
            <button onClick={() => setConfirm(null)} className="btn-ghost !p-0.5" aria-label="Cancel">
              <X size={11} />
            </button>
          </div>
        ) : (
          <div className="mt-1 flex gap-0.5 opacity-0 transition-opacity duration-[120ms] focus-within:opacity-100 group-hover:opacity-100">
            <button onClick={() => onCompare(v)} className="btn-ghost !px-1.5 !py-0.5 text-[11px]">
              <Eye size={11} /> Compare
            </button>
            <button onClick={() => setConfirm('restore')} className="btn-ghost !px-1.5 !py-0.5 text-[11px]">
              <RotateCcw size={11} /> Restore
            </button>
            <button onClick={() => (setName(v.label), setEditing(true))} className="btn-ghost !p-1" aria-label="Rename version">
              <Pencil size={11} />
            </button>
            <button onClick={() => setConfirm('delete')} className="btn-ghost !p-1 hover:!text-err" aria-label="Delete version">
              <Trash2 size={11} />
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

/** Timeline of saved checkpoints with compare, restore, rename and delete. */
export default function HistoryPanel<T>({ versions, hint, onSave, ...rest }: Props<T>) {
  const [label, setLabel] = useState('');
  const [saved, setSaved] = useState(false);
  const submit = () => {
    onSave(label.trim() || `Checkpoint ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    setLabel('');
    setSaved(true);
    setTimeout(() => setSaved(false), 1400);
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="hairline border-b p-3"
      >
        <p className="label-mono mb-1.5">Save a checkpoint</p>
        <div className="flex gap-1.5">
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={120} placeholder="e.g. Hero looks right" className="field min-w-0 flex-1 !py-1.5 !text-xs" aria-label="Checkpoint name" />
          <button type="submit" className="btn-primary !px-2.5 !py-1 text-xs" aria-label="Save checkpoint">
            {saved ? <Check size={13} /> : <Bookmark size={13} />}
          </button>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-faint">{hint}</p>
      </form>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-3">
        {versions.length === 0 ? (
          <p className="px-1 py-6 text-center text-xs leading-relaxed text-faint">No versions yet. Save one above, or let HINA make a change: a checkpoint is taken first.</p>
        ) : (
          <ul>
            {versions.map((v) => (
              <Row key={v.id} v={v} {...rest} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
