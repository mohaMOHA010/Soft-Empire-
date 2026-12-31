import React, { useState } from 'react';
import { ArrowLeft, ArrowUpLeft, CheckCircle2, CircleSlash, Cpu, Gauge } from 'lucide-react';
import type { GuideFaultChain } from '../../types/guide';
import { GuideInline } from './GuideBlocks';
import { DesignatorWhy } from './DesignatorWhy';

/**
 * A Samsung service-manual flow chart, rendered as the chain it actually is:
 * symptom -> numbered decision steps (question, measurement, both branches) -> note.
 * Designators named in a step are chips that jump straight to the component in
 * the board viewer (`/boardviews/viewer/:boardId?comp=...`).
 */
export function GuideFaultChain({
  chain,
  boardId,
  onJump,
  available,
  onBoardCount,
  manualCount,
  partHref,
  onNavigate,
}: {
  chain: GuideFaultChain;
  boardId: number | null;
  onJump: (designator: string) => void;
  /** Designators that actually exist in the board payload; the rest explain themselves. */
  available?: Set<string>;
  onBoardCount?: number;
  manualCount?: number;
  /** Builds the standalone card route for a designator the board does not draw. */
  partHref?: (designator: string) => string;
  onNavigate?: (path: string) => void;
}) {
  const [why, setWhy] = useState<{ step: number; code: string } | null>(null);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--link-and-active)]">
          <ArrowLeft className="h-3.5 w-3.5" />
          مخطط تشخيص عربي · {chain.steps.length} خطوة
        </span>
        <span className="text-[10px] text-[var(--text-faint)]">
          مترجم من دليل سامسونج، والصورة الأصلية تحت المخطط
        </span>
      </div>

      <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3">
        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-[var(--danger)]">
          <CircleSlash className="h-3.5 w-3.5" />
          العَرَض
        </div>
        <p className="text-[13px] font-semibold leading-[1.85] text-[var(--ink)] sm:text-sm">
          <GuideInline text={chain.symptom} />
        </p>
      </div>

      <ol className="relative space-y-3 ps-1">
        {chain.steps.map((step, i) => (
          <li key={step.n} className="relative rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 sm:p-4">
            <div className="mb-2 flex items-start gap-2.5">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--brand)] font-mono text-[11px] font-bold text-[var(--on-dark)] dark:text-[#07100E]">
                {step.n}
              </span>
              <p className="text-[13px] font-bold leading-[1.85] text-[var(--ink)] sm:text-sm">
                <GuideInline text={step.q} />
              </p>
            </div>

            {((step.measures?.length ?? 0) > 0 || (step.designators?.length ?? 0) > 0) && (
              <div className="mb-2.5 flex flex-wrap items-center gap-1.5 ps-8">
                {step.measures?.map((m) => (
                  <span
                    key={m}
                    dir="ltr"
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--link-and-active)]"
                  >
                    <Gauge className="h-3 w-3" />
                    {m}
                  </span>
                ))}
                {step.designators?.map((d) => {
                  const onBoard = !available || available.has(d.toUpperCase());
                  if (!onBoard) {
                    const open = why?.step === step.n && why.code === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        dir="ltr"
                        onClick={() => setWhy(open ? null : { step: step.n, code: d })}
                        title={`${d} مش على اللوحة المرفوعة — اضغط تعرف السبب`}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-md border border-dashed px-1.5 py-0.5 font-mono text-[11px] font-semibold transition ${
                          open
                            ? 'border-[var(--brand)] text-[var(--link-and-active)]'
                            : 'border-[var(--border)] text-[var(--text-faint)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)]'
                        }`}
                      >
                        <Cpu className="h-3 w-3" />
                        {d}
                      </button>
                    );
                  }
                  return (
                    <button
                      key={d}
                      type="button"
                      disabled={boardId === null}
                      onClick={() => onJump(d)}
                      title={
                        boardId === null
                          ? 'مفيش لوحة مرفوعة لهذا الموديل'
                          : `افتح ${d} على المخطط`
                      }
                      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-bold transition ${
                        boardId === null
                          ? 'cursor-default border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-faint)]'
                          : 'border-[var(--brand)]/40 bg-[var(--surface-muted)] text-[var(--link-and-active)] hover:border-[var(--brand)] hover:bg-[var(--brand)] hover:text-[var(--on-dark)] dark:hover:text-[#07100E]'
                      }`}
                      dir="ltr"
                    >
                      <Cpu className="h-3 w-3" />
                      {d}
                    </button>
                  );
                })}
                {why?.step === step.n && (
                  <DesignatorWhy
                    code={why.code}
                    onBoard={onBoardCount}
                    manual={manualCount}
                    href={partHref?.(why.code)}
                    onNavigate={onNavigate}
                  />
                )}
              </div>
            )}

            <div className="space-y-1.5 ps-8">
              {step.ok && (
                <div className="flex items-start gap-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                  <div className="min-w-0">
                    <span className="me-1 text-[11px] font-extrabold text-[var(--success)]">
                      لو تمام:
                    </span>
                    <span className="text-[12.5px] leading-[1.85] text-[var(--text-muted)] sm:text-[13px]">
                      <GuideInline text={step.ok} />
                    </span>
                  </div>
                </div>
              )}
              {step.not && (
                <div className="flex items-start gap-2 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2.5 py-2">
                  <ArrowUpLeft className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warning)]" />
                  <div className="min-w-0">
                    <span className="me-1 text-[11px] font-extrabold text-[var(--warning)]">
                      لو لأ:
                    </span>
                    <span className="text-[12.5px] leading-[1.85] text-[var(--text-muted)] sm:text-[13px]">
                      <GuideInline text={step.not} />
                    </span>
                  </div>
                </div>
              )}
            </div>
            {i === chain.steps.length - 1 && (
              <div className="mt-2.5 flex items-center gap-1.5 ps-8 text-[11px] font-bold text-[var(--text-faint)]">
                <ArrowLeft className="h-3 w-3" />
                نهاية المخطط
              </div>
            )}
          </li>
        ))}
      </ol>

      {chain.note && (
        <div className="rounded-2xl border border-[var(--info-border)] bg-[var(--info-bg)] px-4 py-3">
          <p className="text-[12.5px] leading-[1.9] text-[var(--text-muted)] sm:text-[13px]">
            <GuideInline text={chain.note} />
          </p>
        </div>
      )}
    </div>
  );
}
