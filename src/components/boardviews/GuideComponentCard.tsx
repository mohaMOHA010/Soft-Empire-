import React from 'react';
import { AlertTriangle, ArrowLeft, Cpu, Gauge, Info, Search, Wrench } from 'lucide-react';
import type { GuideComponentInfo } from '../../types/guide';
import { GuideInline } from './GuideBlocks';

/**
 * Component reference card (the iPhone 11 Pro guide is built from these).
 *
 * Deliberately different from the A12 flow-chart view: this data is a per-part
 * reference — what the part is, how the identity was established, where to probe,
 * and the fault chains it explains. Nothing here claims copper trace geometry.
 */
export function GuideComponentCard({
  component,
  boardId,
  onJump,
  available,
}: {
  component: GuideComponentInfo;
  boardId: number | null;
  onJump: (designator: string, section?: string) => void;
  available?: Set<string>;
}) {
  const canJump =
    boardId !== null &&
    (!available || available.has(component.designator.toUpperCase()));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={!canJump}
          onClick={() => onJump(component.designator, component.section)}
          dir="ltr"
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-bold transition ${
            canJump
              ? 'border-[var(--brand)]/40 bg-[var(--surface-muted)] text-[var(--link-and-active)] hover:bg-[var(--brand)] hover:text-[var(--on-dark)] dark:hover:text-[#07100E]'
              : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-faint)]'
          }`}
        >
          <Cpu className="h-3.5 w-3.5" />
          {component.designator}
        </button>
        <span className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
          {component.kindAr}
        </span>
      </div>

      <p className="text-[13px] leading-[1.95] text-[var(--text-muted)] sm:text-sm">
        <GuideInline text={component.role} />
      </p>

      <div className="rounded-2xl border border-[var(--info-border)] bg-[var(--info-bg)] px-3.5 py-3">
        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--link-and-active)]">
          <Info className="h-3.5 w-3.5" />
          إزاي اتحددت هوية القطعة
        </div>
        <p className="text-[12px] leading-[1.9] text-[var(--text-muted)] sm:text-[13px]">
          <GuideInline text={component.confidence} />
        </p>
      </div>

      {component.probe.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--text-faint)]">
            <Search className="h-3.5 w-3.5" />
            فين تقيس
          </div>
          <div className="overflow-hidden rounded-2xl border border-[var(--border)]">
            <table className="w-full border-collapse text-right text-[11.5px] sm:text-xs">
              <thead>
                <tr className="bg-[var(--surface-muted)]">
                  <th className="border-b border-[var(--border)] px-2.5 py-2 font-extrabold text-[var(--ink)]">الطرف</th>
                  <th className="border-b border-[var(--border)] px-2.5 py-2 font-extrabold text-[var(--ink)]">الشبكة</th>
                  <th className="border-b border-[var(--border)] px-2.5 py-2 font-extrabold text-[var(--ink)]">ليه</th>
                </tr>
              </thead>
              <tbody>
                {component.probe.map((p, i) => (
                  <tr key={`${p.pin}-${i}`}>
                    <td className="border-b border-[var(--divider)] px-2.5 py-1.5 font-mono font-bold text-[var(--link-and-active)]" dir="ltr">
                      {p.pin}
                    </td>
                    <td className="border-b border-[var(--divider)] px-2.5 py-1.5 font-mono text-[var(--text-muted)]" dir="ltr">
                      {p.net}
                    </td>
                    <td className="border-b border-[var(--divider)] px-2.5 py-1.5 leading-relaxed text-[var(--text-muted)]">
                      {p.why}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {component.faults.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--text-faint)]">
            <Wrench className="h-3.5 w-3.5" />
            الأعطال اللي القطعة دي بتفسّرها ({component.faults.length})
          </div>
          {component.faults.map((fault) => (
            <div key={fault.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
              <div className="mb-2 flex items-start justify-between gap-2">
                <p className="text-[13px] font-bold leading-[1.85] text-[var(--ink)] sm:text-sm">
                  <GuideInline text={fault.symptom} />
                </p>
                <span className="shrink-0 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-faint)]" dir="ltr">
                  {fault.id}
                </span>
              </div>

              {fault.causes.length > 0 && (
                <ul className="mb-2 space-y-1">
                  {fault.causes.map((cause, i) => (
                    <li key={i} className="flex gap-2 text-[12px] leading-[1.85] text-[var(--text-muted)]">
                      <span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--warning)]" />
                      <span>
                        <GuideInline text={cause} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="space-y-1.5">
                <div className="flex items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2">
                  <Gauge className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--link-and-active)]" />
                  <div>
                    <span className="me-1 text-[10.5px] font-extrabold text-[var(--link-and-active)]">القياس:</span>
                    <span className="text-[12px] leading-[1.85] text-[var(--text-muted)]">
                      <GuideInline text={fault.measure} />
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-2">
                  <ArrowLeft className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                  <div>
                    <span className="me-1 text-[10.5px] font-extrabold text-[var(--success)]">القرار:</span>
                    <span className="text-[12px] leading-[1.85] text-[var(--text-muted)]">
                      <GuideInline text={fault.decision} />
                    </span>
                  </div>
                </div>
              </div>

              {canJump &&
                (!available ||
                  available.has(
                    (fault.jump || component.designator).toUpperCase()
                  )) && (
                <button
                  type="button"
                  onClick={() =>
                    onJump(fault.jump || component.designator, component.section)
                  }
                  className="mt-2 inline-flex items-center gap-1 rounded-lg border border-[var(--brand)]/40 px-2 py-1 text-[10.5px] font-bold text-[var(--link-and-active)] transition hover:bg-[var(--brand)] hover:text-[var(--on-dark)] dark:hover:text-[#07100E]"
                >
                  <Cpu className="h-3 w-3" />
                  افتح {fault.jump || component.designator} على البوردفيو
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {component.caveat && (
        <div className="flex items-start gap-2 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
          <p className="text-[12px] leading-[1.9] text-[var(--text-muted)]">
            <span className="me-1 font-extrabold text-[var(--danger)]">حدود الملف:</span>
            <GuideInline text={component.caveat} />
          </p>
        </div>
      )}
    </div>
  );
}
