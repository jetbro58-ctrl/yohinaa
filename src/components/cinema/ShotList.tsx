import { FRAMING_LABEL, timecode, transitionLabel, type Shot } from '@/cinema/model';

interface Props {
  shots: Shot[];
  selId: string | null;
  onSelect: (id: string) => void;
  onDuration: (id: string, d: number) => void;
}

const TH = 'px-3 py-2 text-left font-mono text-[10px] font-medium uppercase tracking-wider text-faint';

/** Spreadsheet-style shot list: every shot on one row, in-out timecodes, editable durations. */
export default function ShotList({ shots, selId, onSelect, onDuration }: Props) {
  let t = 0;
  return (
    <div className="hairline overflow-x-auto rounded-xl border">
      <table className="w-full min-w-[760px] border-collapse text-xs">
        <thead className="hairline sticky top-0 border-b bg-surface">
          <tr>
            <th className={`${TH} w-10`}>#</th>
            <th className={TH}>Shot</th>
            <th className={TH}>Framing</th>
            <th className={TH}>Lens</th>
            <th className={TH}>Move</th>
            <th className={TH}>In / Out</th>
            <th className={`${TH} w-20`}>Dur</th>
            <th className={TH}>Out</th>
          </tr>
        </thead>
        <tbody>
          {shots.map((s, i) => {
            const start = t;
            t += s.duration;
            const sel = s.id === selId;
            return (
              <tr
                key={s.id}
                onClick={() => onSelect(s.id)}
                className={`hairline cursor-pointer border-b transition-colors duration-[120ms] last:border-b-0 ${sel ? 'bg-accent/[0.08]' : 'hover:bg-line/[0.04]'}`}
              >
                <td className="px-3 py-2.5 font-mono text-faint">
                  {sel && <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle" />}
                  {String(i + 1).padStart(2, '0')}
                </td>
                <td className="max-w-[280px] px-3 py-2.5">
                  <p className="truncate font-medium text-ink">{s.title}</p>
                  {s.action && <p className="truncate text-[11px] text-faint">{s.action}</p>}
                </td>
                <td className="px-3 py-2.5 text-dim" title={FRAMING_LABEL[s.framing]}>
                  {s.framing} · {s.angle}
                </td>
                <td className="px-3 py-2.5 font-mono text-dim">{s.lens}mm</td>
                <td className="px-3 py-2.5 text-dim">{s.move}</td>
                <td className="px-3 py-2.5 font-mono text-[11px] text-faint">
                  {timecode(start)} → {timecode(t)}
                </td>
                <td className="px-3 py-1.5" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="number"
                    min={0.5}
                    max={30}
                    step={0.5}
                    value={s.duration}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (isFinite(v) && v >= 0.5 && v <= 30) onDuration(s.id, Math.round(v * 10) / 10);
                    }}
                    className="field w-16 !px-2 !py-1 !font-mono !text-xs"
                    aria-label={`Duration of ${s.title} in seconds`}
                  />
                </td>
                <td className="px-3 py-2.5 text-dim">{transitionLabel(s)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
