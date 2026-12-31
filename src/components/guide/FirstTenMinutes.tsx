import { Clock, ChevronLeft } from 'lucide-react';
import { FIRST_TEN_MINUTES } from '../../content/teachingAr';

/**
 * «أول 10 دقايق مع البوردة» — the bridge between «بعرف ألحّم» and «بعرف أقرا بوردة».
 * Every value here comes from the Power On and Display chains; nothing is ours.
 */
export function FirstTenMinutes({ onOpenChain }: { onOpenChain?: (topicId: string) => void }) {
  return (
    <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-[var(--link-and-active)]" />
          <h3 className="text-sm font-extrabold text-[var(--ink)]">أول 10 دقايق مع البوردة</h3>
        </div>
        <span className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
          ٦ خطوات بالترتيب
        </span>
      </div>
      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
        لو بتعرف تلحّم ولسه مش متعوّد تقرا بوردة، امشي على الست خطوات دي بالترتيب قبل أي حاجة تانية.
        كل قيمة هنا من مسار Power On ومسار الشاشة في الدليل، مفيش رقم من عندنا.
      </p>

      <ol className="space-y-2.5">
        {FIRST_TEN_MINUTES.map((step) => (
          <li key={step.n} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[12px] font-extrabold text-[var(--ink)]">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--brand)] text-[10px] font-bold text-[var(--on-dark)]">
                  {step.n}
                </span>
                {step.title}
              </span>
              {step.topicId && onOpenChain && (
                <button
                  type="button"
                  onClick={() => onOpenChain(step.topicId as string)}
                  className="inline-flex cursor-pointer items-center gap-0.5 text-[10.5px] font-bold text-[var(--link-and-active)] hover:underline"
                >
                  المسار كامل
                  <ChevronLeft className="h-3 w-3" />
                </button>
              )}
            </div>
            <dl className="space-y-1 text-[11px] leading-relaxed">
              <div className="flex gap-1.5">
                <dt className="shrink-0 font-bold text-[var(--text-muted)]">المس:</dt>
                <dd className="text-[var(--ink)]">{step.touch}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="shrink-0 font-bold text-[var(--success)]">الطبيعي:</dt>
                <dd className="text-[var(--ink)]">{step.normal}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="shrink-0 font-bold text-[var(--warning)]">لو وحش:</dt>
                <dd className="text-[var(--ink)]">{step.bad}</dd>
              </div>
              {step.note && (
                <div className="flex gap-1.5">
                  <dt className="shrink-0 font-bold text-[var(--text-faint)]">ملاحظة:</dt>
                  <dd className="text-[var(--text-muted)]">{step.note}</dd>
                </div>
              )}
            </dl>
          </li>
        ))}
      </ol>
    </section>
  );
}
