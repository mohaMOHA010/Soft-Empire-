import { Gauge } from 'lucide-react';
import { DIODE_PRIMER } from '../../content/teachingAr';

/** Sits beside every measurement table: what the meter is doing, and how to read the number. */
export function DiodePrimer({ defaultOpen = false }: { defaultOpen?: boolean }) {
  return (
    <details
      open={defaultOpen}
      className="rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] px-3 py-2"
    >
      <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[11.5px] font-extrabold text-[var(--link-and-active)]">
        <Gauge className="h-3.5 w-3.5" />
        {DIODE_PRIMER.title}
      </summary>
      <div className="mt-2 space-y-2 text-[11px] leading-[1.9] text-[var(--ink)]">
        <p>{DIODE_PRIMER.intro}</p>
        <ul className="space-y-1.5">
          {DIODE_PRIMER.points.map((point) => (
            <li key={point.slice(0, 24)} className="flex gap-1.5">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--link-and-active)]" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5">
          <p className="mb-1 text-[11px] font-extrabold text-[var(--ink)]">
            {DIODE_PRIMER.orientationTitle}
          </p>
          <p className="text-[11px] leading-[1.9] text-[var(--ink)]">{DIODE_PRIMER.orientation}</p>
          <p className="mt-1.5 text-[10.5px] leading-relaxed text-[var(--text-muted)]">
            {DIODE_PRIMER.orientationCaveat}
          </p>
        </div>
        <p className="text-[10.5px] leading-relaxed text-[var(--text-muted)]">
          {DIODE_PRIMER.tableNote}
        </p>
      </div>
    </details>
  );
}
