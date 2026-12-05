import { useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { DiffView } from '@/components/build/CompareDialog';
import HistoryPanel from '@/components/shell/HistoryPanel';
import { ago, type Version, type VersionsApi } from '@/hooks/useVersions';
import { runtime, timecode, transitionLabel, type CinemaProject } from '@/cinema/model';

type Film = Omit<CinemaProject, 'updatedAt'>;

export const filmSnapshot = (p: CinemaProject): Film => ({ id: p.id, title: p.title, logline: p.logline, aspect: p.aspect, look: p.look, shots: p.shots });

/** Readable line-per-field rendering so two versions can be diffed. */
function filmText(p: Film) {
  return [
    `TITLE    ${p.title}`,
    `LOGLINE  ${p.logline}`,
    `ASPECT   ${p.aspect}  ·  ${p.shots.length} shots  ·  ${timecode(runtime({ ...p, updatedAt: 0 }))}`,
    `LOOK     ${p.look}`,
    ...p.shots.flatMap((s, i) => [
      '',
      `#${i + 1}  ${s.title}  ·  ${s.duration}s`,
      `    ${s.framing} · ${s.angle} · ${s.lens}mm · ${s.move} → ${transitionLabel(s)}`,
      ...(s.action ? [`    ${s.action}`] : []),
      ...(s.lighting ? [`    Light: ${s.lighting}`] : []),
      ...(s.audio ? [`    Audio: ${s.audio}`] : []),
    ]),
  ].join('\n');
}

interface Props {
  project: CinemaProject;
  versions: VersionsApi<Film>;
  onRestore: (v: Version<Film>) => void;
}

export default function FilmHistory({ project, versions, onRestore }: Props) {
  const [cmp, setCmp] = useState<Version<Film> | null>(null);
  return (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col">
      <HistoryPanel
        versions={versions.list}
        hint="HINA saves a checkpoint automatically before drafting or revising this film. Kept on this device."
        describe={(v) => `${v.data.shots.length} shots · ${timecode(runtime({ ...v.data, updatedAt: 0 }))}`}
        onSave={(label) => versions.checkpoint(filmSnapshot(project), label, 'you')}
        onCompare={setCmp}
        onRestore={onRestore}
        onRename={versions.rename}
        onDelete={versions.remove}
      />
      {cmp && (
        <div className="fixed inset-0 z-50 flex animate-fade items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-6" onClick={(e) => e.target === e.currentTarget && setCmp(null)} role="dialog" aria-modal="true" aria-label={`Compare ${cmp.label}`}>
          <div className="hairline flex h-full max-h-[820px] w-full max-w-4xl animate-pop flex-col overflow-hidden rounded-2xl border bg-raised shadow-2xl">
            <header className="hairline flex items-center gap-3 border-b px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-[15px] font-medium tracking-tight">{cmp.label}</p>
                <p className="truncate text-xs text-faint">Saved {ago(cmp.at)} · red is that version, green is your film now</p>
              </div>
              <button className="btn-primary !py-1 text-xs" onClick={() => (onRestore(cmp), setCmp(null))}>
                <RotateCcw size={13} /> Restore this version
              </button>
              <button className="btn-ghost !p-1.5" onClick={() => setCmp(null)} aria-label="Close">
                <X size={16} />
              </button>
            </header>
            <DiffView before={filmText(cmp.data)} after={filmText(filmSnapshot(project))} />
          </div>
        </div>
      )}
    </div>
  );
}
