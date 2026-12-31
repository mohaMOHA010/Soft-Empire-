import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  ChevronLeft,
  CircuitBoard,
  Cpu,
  Gauge,
  Info,
  Package,
  Plug,
  ShieldQuestion,
  Wrench,
} from 'lucide-react';
import type { BoardviewDocument, BoardComponent } from '../../types/boardview';
import { buildPowerPathChain } from '../../lib/boardviewConnectivity';
import { BOARD_KIND_AR, descArOf } from '../../lib/guidePartsAr';
import { readingMode, type PartFacts } from '../../lib/partFacts';
import { GlossaryProvider, TermText } from '../guide/GlossaryProvider';
import { DiodePrimer } from '../guide/DiodePrimer';

/**
 * The diagnostic card for one component.
 *
 * Built to answer, in order: what is this part, what does it do, what does the
 * phone do when it fails, which faults pass through it, what should the probe
 * read, what feeds it, and what gets replaced with it.
 *
 * The card never fills a gap with a plausible sentence: a field the sources do
 * not state says so, and the two weakest sections (failure symptoms and reading
 * mode) are labelled with where they come from.
 */

const STAGE_AR: Record<string, string> = {
  source: 'المصدر',
  inductor: 'الملف',
  capacitor: 'المكثف',
  load: 'الحمل',
};

function Section({
  icon,
  title,
  hint,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
      <div className="flex items-center gap-1.5">
        <span className="text-[var(--link-and-active)]">{icon}</span>
        <h4 className="text-[12px] font-extrabold text-[var(--ink)]">{title}</h4>
      </div>
      {hint && <p className="text-[10.5px] leading-relaxed text-[var(--text-faint)]">{hint}</p>}
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-[var(--border)] px-2.5 py-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
      {children}
    </p>
  );
}

const GENERIC_DESC = /^[A-Za-z]+ — \d|^قطعة من ملف البوردفيو/;

export function PartDiagnosticCard({
  designator,
  facts,
  boardDoc,
  modelTitle,
  modelHref,
  chainHref,
  partHref,
  onOpenDesignator,
  onPinSelect,
  onIsolateNet,
  onNavigate,
}: {
  designator: string;
  facts: PartFacts | null;
  boardDoc: BoardviewDocument | null;
  modelTitle: string;
  modelHref: string;
  /** Where a chain link goes: `/boardviews/<brand>/<model>?tab=guide#guide-<anchor>`. */
  chainHref: (ref: { model: string; anchor: string }) => string;
  /** The standalone card route for a designator, used by sibling links. */
  partHref: (designator: string) => string;
  onOpenDesignator?: (designator: string) => void;
  onPinSelect?: (component: BoardComponent, pin: BoardComponent['pins'][number]) => void;
  onIsolateNet?: (net: string) => void;
  onNavigate?: (path: string) => void;
}) {
  const [showAllPins, setShowAllPins] = useState(false);
  const component = useMemo(() => {
    if (!boardDoc) return null;
    const wanted = designator.toUpperCase();
    return boardDoc.components.find((c) => c.designator.toUpperCase() === wanted) ?? null;
  }, [boardDoc, designator]);

  const pins = component?.pins ?? [];

  const nets = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const pin of pins) {
      if (!pin.net || seen.has(pin.net)) continue;
      seen.add(pin.net);
      out.push(pin.net);
    }
    return out;
  }, [pins]);

  const netInfo = useMemo(() => {
    if (!boardDoc) return [];
    return nets.map((net) => {
      const chain = buildPowerPathChain(net, boardDoc);
      const members = boardDoc.components
        .filter((c) => c.pins.some((p) => p.net === net))
        .map((c) => c.designator);
      return { net, chain, members };
    });
  }, [boardDoc, nets]);

  const hasUnitlessReading = pins.some((p) => {
    const raw = (p.refValue ?? p.diodeValue ?? '').trim();
    return raw !== '' && !readingMode(raw).known;
  });

  const description = (facts?.description || component?.description || '').trim();
  const descriptionIsGeneric = !description || GENERIC_DESC.test(description);
  const role = facts?.guide?.role?.trim();
  const value = (facts?.value || component?.value || '').trim();
  const valueIsCode = /^[\d-]+$/.test(value) || /^\d{4}-\d{6}$/.test(value);
  const chains = facts?.chains ?? [];
  const guideFaults = facts?.guide?.faults ?? [];
  const kindLabel =
    BOARD_KIND_AR[facts?.kind || component?.kind || ''] ??
    descArOf(facts?.partDescEn ?? '') ??
    facts?.kind ??
    component?.kind ??
    '—';
  const sideLabel =
    (facts?.side || component?.side) === 'bottom' ? 'الوجه السفلي' : (facts?.side || component?.side) === 'top' ? 'الوجه العلوي' : '—';

  return (
    <GlossaryProvider>
    <div className="space-y-3">
      {/* 1. Header */}
      <section className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-lg font-extrabold text-[var(--link-and-active)]" dir="ltr">
            {designator}
          </span>
          <span
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-[10.5px] text-[var(--text-muted)]"
            dir="auto"
          >
            {[kindLabel, facts?.package || component?.package || '', sideLabel]
              .filter((part) => part && part !== '—')
              .join(' · ') || '—'}
          </span>
        </div>

        <div className="grid gap-1.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[var(--text-muted)]">كود القطعة:</span>
            {facts?.partCode ? (
              <span className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono font-bold text-[var(--ink)]" dir="ltr">
                {facts.partCode}
              </span>
            ) : (
              <span className="text-[var(--text-faint)]">مش موجود في قائمة قطع الدليل</span>
            )}
            {facts?.partDescEn && (
              <span className="font-mono text-[10px] text-[var(--text-faint)]" dir="ltr">
                {facts.partDescEn}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[var(--text-muted)]">الموديل:</span>
            <button
              type="button"
              onClick={() => onNavigate?.(modelHref)}
              className="cursor-pointer font-bold text-[var(--link-and-active)] hover:underline"
            >
              {modelTitle}
            </button>
            {(facts?.circuitAr || facts?.sectionAr) && (
              <span className="text-[var(--text-faint)]">
                · {facts.circuitAr ?? ''}
                {facts.sectionAr ? ` · ${facts.sectionAr}` : ''}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* 2. Function */}
      <Section icon={<Cpu className="h-3.5 w-3.5" />} title="وظيفتها">
        {role ? (
          <p className="text-[12px] leading-[1.85] text-[var(--ink)]">
            <TermText text={role} />
          </p>
        ) : !descriptionIsGeneric ? (
          <p className="text-[12px] leading-[1.85] text-[var(--ink)]">
            <TermText text={description} />
          </p>
        ) : (
          <>
            <Empty>
              مفيش وصف وظيفي للقطعة دي في البيانات اللي عندنا. الموجود هو التصميم والنوع
              والمسارات، مش شرح لوظيفتها — مش هنخترع واحد.
            </Empty>
            {value && !valueIsCode && (
              <p className="text-[11px] text-[var(--text-muted)]">
                القيمة المسجلة على اللوحة: <span className="font-mono" dir="ltr">{value}</span>
              </p>
            )}
          </>
        )}
      </Section>

      {/* 3. When it fails */}
      <Section
        icon={<AlertTriangle className="h-3.5 w-3.5" />}
        title="لو باظت، بتشوف إيه"
        hint="دي متجمعة من سلاسل الأعطال اللي بتعدي على القطعة ومن ملاحظات الفنيين — مش نص من دليل سامسونج."
      >
        {chains.length === 0 && guideFaults.length === 0 ? (
          <Empty>مفيش أعطال موثّقة على القطعة دي في الدليل.</Empty>
        ) : (
          <ul className="space-y-1.5">
            {chains.map((chain) => (
              <li key={`${chain.model}-${chain.id}`} className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-[var(--ink)]">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--warning)]" />
                <span>
                  {chain.title}
                  {chain.steps.length > 0 && (
                    <span className="text-[var(--text-faint)]">
                      {' '}
                      — خطوة {chain.steps.join('، ')}
                    </span>
                  )}
                </span>
              </li>
            ))}
            {guideFaults.map((fault) => (
              <li key={fault.id} className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-[var(--ink)]">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--warning)]" />
                <span>
                  <TermText text={fault.symptom} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* 4. Faults it passes through */}
      <Section
        icon={<CircuitBoard className="h-3.5 w-3.5" />}
        title="سلاسل الأعطال اللي بتعدي عليها"
      >
        {chains.length === 0 ? (
          <Empty>مفيش سلسلة عطل واحدة بتذكر التصميم ده.</Empty>
        ) : (
          <div className="space-y-1">
            {chains.map((chain) => (
              <button
                key={`${chain.model}-${chain.id}`}
                type="button"
                onClick={() => onNavigate?.(chainHref(chain))}
                className="flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-transparent px-2 py-1.5 text-start transition hover:border-[var(--border)] hover:bg-[var(--surface-muted)]"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[11.5px] font-bold text-[var(--ink)]">
                    {chain.title}
                  </span>
                  <span className="block text-[10px] text-[var(--text-faint)]">
                    {chain.steps.length ? `خطوة ${chain.steps.join('، ')}` : 'مرجع قطعة في الدليل'}
                  </span>
                </span>
                <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-[var(--text-faint)]" />
              </button>
            ))}
          </div>
        )}
      </Section>

      {/* 5. Pins */}
      <Section
        icon={<Gauge className="h-3.5 w-3.5" />}
        title={`الأرجل والقياسات (${pins.length})`}
        hint="الوضع وشرط القياس بيتكتبوا من المصدر. لو المصدر ساكت، الخانة بتقول كده بدل ما تخمّن."
      >
        {pins.length === 0 ? (
          <Empty>
            القطعة مش مرسومة على اللوحة في البيانات المرفوعة، فمفيش أرجل ولا مسارات تتقرا.
          </Empty>
        ) : (
          <>
            {hasUnitlessReading && (
              <p className="flex items-start gap-1.5 rounded-lg border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2 py-1.5 text-[10.5px] leading-relaxed text-[var(--warning)]">
                <ShieldQuestion className="mt-0.5 h-3 w-3 shrink-0" />
                <span>
                  القيم اللي من غير وحدة في الجدول (زي 0.392 و 0.002) المصدر مش بيقول هي فولت ولا
                  دايود ولا مقاومة. متقراهاش على إنها فولت.
                </span>
              </p>
            )}
            <div className="overflow-hidden rounded-xl border border-[var(--border)]">
              <table className="w-full table-fixed border-collapse text-start">
                <thead>
                  <tr className="bg-[var(--surface-muted)] text-[10px] font-extrabold text-[var(--text-muted)]">
                    <th className="w-[13%] px-1.5 py-1.5 text-start">الرجل</th>
                    <th className="w-[37%] px-1.5 py-1.5 text-start">المسار</th>
                    <th className="w-[20%] px-1.5 py-1.5 text-start">الوضع</th>
                    <th className="w-[30%] px-1.5 py-1.5 text-start">
                      القيمة المتوقعة
                      <span className="block font-normal text-[9px] text-[var(--text-faint)]">
                        وشرط القياس
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(showAllPins ? pins : pins.slice(0, 30)).map((pin) => {
                    const raw = (pin.refValue ?? pin.diodeValue ?? '').trim();
                    const mode = readingMode(raw);
                    return (
                      <tr key={pin.id} className="border-t border-[var(--divider)] align-top text-[11px]">
                        <td className="px-1.5 py-1.5">
                          <button
                            type="button"
                            onClick={() => component && onPinSelect?.(component, pin)}
                            className="cursor-pointer font-mono font-bold text-[var(--link-and-active)] hover:underline"
                          >
                            {pin.pinNumber}
                          </button>
                        </td>
                        <td className="px-1.5 py-1.5">
                          <button
                            type="button"
                            onClick={() => onIsolateNet?.(pin.net)}
                            className="cursor-pointer break-all font-mono text-[10.5px] text-[var(--ink)] hover:underline"
                            dir="ltr"
                          >
                            {pin.net}
                          </button>
                        </td>
                        <td
                          className={`px-1.5 py-1.5 text-[10.5px] ${
                            mode.known ? 'text-[var(--ink)]' : 'text-[var(--text-faint)]'
                          }`}
                        >
                          {mode.mode}
                        </td>
                        <td className="px-1.5 py-1.5">
                          <span className="block font-mono text-[11px] font-bold text-[var(--ink)]" dir="ltr">
                            {raw || <span className="text-[var(--text-faint)]">—</span>}
                          </span>
                          <span className="block text-[9.5px] leading-snug text-[var(--text-faint)]">
                            الشرط: غير مذكور في المصدر
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <DiodePrimer />
            {pins.length > 30 && (
              <button
                type="button"
                onClick={() => setShowAllPins((v) => !v)}
                className="w-full cursor-pointer rounded-lg border border-dashed border-[var(--border)] px-2 py-1.5 text-[10.5px] font-bold text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
              >
                {showAllPins ? 'اقصر القائمة' : `عرض كل الأرجل (${pins.length})`}
              </button>
            )}
          </>
        )}
      </Section>

      {/* 6. Feeds / loads */}
      <Section
        icon={<BatteryCharging className="h-3.5 w-3.5" />}
        title="اللي بيغذيها واللي بتغذيه"
        hint="الترتيب جاي من تصنيف مسار الطاقة في بيانات اللوحة (مصدر ← ملف ← مكثف ← حمل)."
      >
        {netInfo.length === 0 ? (
          <Empty>مفيش مسارات مسجّلة للقطعة دي.</Empty>
        ) : (
          <div className="space-y-2.5">
            {netInfo.map(({ net, chain, members }) => (
              <div key={net} className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] font-bold text-[var(--success)]" dir="ltr">
                    {net}
                  </span>
                  <span className="text-[10px] text-[var(--text-faint)]">
                    {members.length} قطعة على المسار
                  </span>
                </div>
                {chain ? (
                  <div className="flex flex-wrap items-center gap-1">
                    {chain.map((stage, index) => (
                      <span key={`${net}-${stage.stage}-${index}`} className="flex items-center gap-1">
                        <span className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                          {STAGE_AR[stage.stage] ?? stage.stage}
                        </span>
                        {stage.items.slice(0, 4).map(({ component: c }) => (
                          <button
                            key={c.designator}
                            type="button"
                            onClick={() =>
                              onOpenDesignator
                                ? onOpenDesignator(c.designator)
                                : onNavigate?.(partHref(c.designator))
                            }
                            className={`cursor-pointer rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold transition hover:border-[var(--brand)] ${
                              c.designator === designator
                                ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-dark)]'
                                : 'border-[var(--border)] text-[var(--link-and-active)]'
                            }`}
                            dir="ltr"
                          >
                            {c.designator}
                          </button>
                        ))}
                        {index < chain.length - 1 && (
                          <ArrowLeft className="h-3 w-3 text-[var(--text-faint)]" />
                        )}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {members.slice(0, 10).map((d) => (
                      <button
                        key={`${net}-${d}`}
                        type="button"
                        onClick={() =>
                          onOpenDesignator ? onOpenDesignator(d) : onNavigate?.(partHref(d))
                        }
                        className={`cursor-pointer rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          d === designator
                            ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-dark)]'
                            : 'border-[var(--border)] text-[var(--link-and-active)] hover:border-[var(--brand)]'
                        }`}
                        dir="ltr"
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* 7. Replaced with it */}
      <Section
        icon={<Package className="h-3.5 w-3.5" />}
        title="قطع بتتغير معاها"
        hint="صفوف من جدول القطع في نفس الدائرة — مش توصية، ده اللي موجود في نفس القسم."
      >
        {!facts?.siblings?.length ? (
          <Empty>مفيش قطع تانية بكود في نفس الدائرة.</Empty>
        ) : (
          <div className="space-y-1">
            {facts.siblings.map((sib) => (
              <button
                key={`${sib.designator}-${sib.code}`}
                type="button"
                onClick={() =>
                  onOpenDesignator ? onOpenDesignator(sib.designator) : onNavigate?.(partHref(sib.designator))
                }
                className="flex min-h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-transparent px-2 py-1 text-start transition hover:border-[var(--border)] hover:bg-[var(--surface-muted)]"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[11px] font-bold text-[var(--ink)]">{sib.desc}</span>
                  <span className="block font-mono text-[10px] text-[var(--text-faint)]" dir="ltr">
                    {sib.designator} · {sib.code}
                  </span>
                </span>
                <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-[var(--text-faint)]" />
              </button>
            ))}
          </div>
        )}
      </Section>

      {facts?.guide?.caveat && (
        <p className="flex items-start gap-1.5 rounded-xl border border-dashed border-[var(--border)] px-2.5 py-2 text-[10.5px] leading-relaxed text-[var(--text-muted)]">
          <Info className="mt-0.5 h-3 w-3 shrink-0 text-[var(--text-faint)]" />
          {facts.guide.caveat}
        </p>
      )}

      <p className="flex items-center gap-1.5 px-1 text-[10px] text-[var(--text-faint)]">
        <Wrench className="h-3 w-3" />
        المصدر: دليل خدمة سامسونج المترجم + بيانات البوردفيو. الخانات اللي المصدر ساكت عنها مكتوب
        عليها كده.
      </p>
    </div>
    </GlossaryProvider>
  );
}
