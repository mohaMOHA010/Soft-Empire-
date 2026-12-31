import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Cpu,
  ExternalLink,
  FileText,
  Gauge,
  Images,
  ListTree,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import type { EnrichedPhoneBoard } from '../../types';
import type { GuideDoc, GuideIndexEntry, GuideTopic } from '../../types/guide';
import { loadGuide } from '../../data/boardviewGuides';
import { GlassCard } from './GlassCard';
import { GuideBlocks } from './GuideBlocks';
import { GuideComponentCard } from './GuideComponentCard';
import { GuideFaultChain } from './GuideFaultChain';
import { GuideFigure } from './GuideFigure';
import { GuidePartsTable } from './GuidePartsTable';
import { GlossaryProvider } from '../guide/GlossaryProvider';
import { FirstTenMinutes } from '../guide/FirstTenMinutes';

interface FlatTopic {
  topic: GuideTopic;
  sectionId: string;
  sectionTitle: string;
  sectionOrder: number;
  index: number;
}

export function GuideTab({
  entry,
  boards,
  initialPartCode,
  onNavigate,
}: {
  entry: GuideIndexEntry;
  boards: EnrichedPhoneBoard[];
  /** `?part=<code>` from a search result: open the parts table already filtered. */
  initialPartCode?: string;
  onNavigate: (path: string) => void;
}) {
  const [doc, setDoc] = useState<GuideDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [tocOpen, setTocOpen] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const topicRefs = useRef<Array<HTMLElement | null>>([]);

  const boardId = boards.length ? boards[0].id : null;

  useEffect(() => {
    let alive = true;
    loadGuide(entry)
      .then((d) => {
        if (alive) setDoc(d);
      })
      .catch((e: Error) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, [entry]);

  const flat = useMemo<FlatTopic[]>(() => {
    if (!doc) return [];
    const out: FlatTopic[] = [];
    for (const section of doc.sections) {
      for (const topic of section.topics) {
        out.push({
          topic,
          sectionId: section.id,
          sectionTitle: section.title,
          sectionOrder: section.order,
          index: out.length,
        });
      }
    }
    return out;
  }, [doc]);

  // Counts shown in the header are derived from the document itself, never from
  // the stored stats block, so a badge can not advertise content that is absent.
  const liveStats = useMemo(() => {
    if (!doc) return null;
    let topics = 0;
    let faults = 0;
    let figures = 0;
    for (const section of doc.sections) {
      topics += section.topics.length;
      for (const topic of section.topics) {
        if (topic.kind === 'fault' && topic.chain) faults += 1;
        figures += topic.figures?.length ?? 0;
      }
    }
    return {
      sections: doc.sections.length,
      topics,
      faults,
      figures,
      parts: doc.partList?.rows?.length ?? 0,
    };
  }, [doc]);

  const manualDesignatorCount = useMemo(() => {
    const set = new Set<string>();
    for (const row of doc?.partList?.rows ?? []) {
      for (const d of row.designators ?? []) {
        const code = d.trim().split(/\s+/)[0];
        if (code) set.add(code.toUpperCase());
      }
    }
    return set.size;
  }, [doc]);

  const availableDesignators = useMemo(() => {
    const list = doc?.partList?.onBoard ?? [];
    if (!list.length) return undefined;
    return new Set(list.map((d) => d.toUpperCase()));
  }, [doc]);

  const partsIndex = useMemo(
    () => flat.findIndex((f) => f.sectionOrder === 6),
    [flat]
  );

  // A search result links to `#guide-<anchor>`; land on that exact topic instead of
  // the top of the guide. The hash can change while this tab is already open, so
  // the listener matters as much as the first read.
  useEffect(() => {
    if (!flat.length) return;
    const apply = () => {
      const hash = window.location.hash.replace(/^#/, '');
      if (!hash.startsWith('guide-')) return;
      const anchor = hash.slice('guide-'.length);
      const found = flat.findIndex((f) => f.topic.anchor === anchor);
      if (found >= 0) setActive(found);
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, [flat]);

  useEffect(() => {
    if (!flat.length || !initialPartCode) return;
    const parts = flat.findIndex((f) => f.sectionOrder === 6);
    if (parts >= 0) setActive(parts);
  }, [flat, initialPartCode]);

  const goTo = useCallback(
    (index: number) => {
      if (!flat.length) return;
      const next = Math.max(0, Math.min(flat.length - 1, index));
      setActive(next);
      setTocOpen(false);
      const el = topicRefs.current[next];
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY - 96;
        window.scrollTo({ top, behavior: 'smooth' });
      }
      const anchor = flat[next].topic.anchor;
      window.history.replaceState({}, '', `#guide-${anchor}`);
    },
    [flat]
  );

  const jumpToComponent = useCallback(
    (designator: string, section?: string) => {
      if (boardId === null) return;
      // Passing the section lets the viewer open that section only instead of
      // painting the whole board (the iPhone board is 1,705 parts).
      const query = section
        ? `?section=${encodeURIComponent(section)}&comp=${encodeURIComponent(designator)}`
        : `?comp=${encodeURIComponent(designator)}`;
      onNavigate(
        `/boardviews/viewer/${encodeURIComponent(String(boardId))}${query}`
      );
    },
    [boardId, onNavigate]
  );

  if (error) {
    return (
      <GlassCard padding="lg" className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--warning)]" />
        <div className="space-y-1">
          <p className="text-sm font-bold text-[var(--ink)]">تعذر تحميل الدليل</p>
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">{error}</p>
        </div>
      </GlassCard>
    );
  }

  if (!doc) {
    return (
      <GlassCard padding="lg" className="flex items-center gap-3">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--brand)]" />
        <p className="text-sm font-semibold text-[var(--text-muted)]">
          جاري تحميل دليل الصيانة…
        </p>
      </GlassCard>
    );
  }

  const current = flat[active];
  const currentSection = doc.sections.find((s) => s.id === current?.sectionId);

  return (
    <GlossaryProvider>
    <div className="space-y-5" ref={bodyRef}>
      <FirstTenMinutes
        onOpenChain={(topicId) => {
          const found = flat.findIndex((f) => f.topic.id === topicId);
          if (found >= 0) goTo(found);
        }}
      />
      {/* Cover + stats */}
      <GlassCard padding="lg" className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[10px] font-bold text-[var(--link-and-active)]">
              <BookOpen className="h-3 w-3" />
              دليل خدمة مترجم
            </div>
            <h3 className="text-lg font-extrabold leading-snug text-[var(--ink)] sm:text-xl">
              {doc.title}
            </h3>
            <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
              {doc.subtitle}
            </p>
            <p className="text-[11px] text-[var(--text-faint)]" dir="ltr">
              {doc.source}
            </p>
          </div>
          {doc.hero?.src ? (
            <img
              src={doc.hero.src}
              alt={doc.hero.caption}
              className="h-32 w-auto shrink-0 self-center rounded-xl border border-[var(--border)] object-contain sm:h-36"
            />
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-[var(--divider)] pt-3 sm:grid-cols-5">
          {[
            { label: 'أقسام', value: liveStats?.sections ?? 0, icon: ListTree, onClick: undefined as (() => void) | undefined },
            { label: 'موضوع', value: liveStats?.topics ?? 0, icon: FileText, onClick: undefined },
            { label: 'مخطط عطل', value: liveStats?.faults ?? 0, icon: AlertTriangle, onClick: undefined },
            { label: 'صورة', value: liveStats?.figures ?? 0, icon: Images, onClick: undefined },
            {
              label: 'قطعة',
              value: liveStats?.parts ?? 0,
              icon: Cpu,
              onClick: partsIndex >= 0 ? () => goTo(partsIndex) : undefined,
            },
          ].map((s) => {
            const inner = (
              <>
                <s.icon className="h-3.5 w-3.5 shrink-0 text-[var(--link-and-active)]" />
                <div className="min-w-0">
                  <div className="font-mono text-sm font-extrabold text-[var(--ink)]">
                    {s.value}
                  </div>
                  <div className="truncate text-[10px] text-[var(--text-faint)]">{s.label}</div>
                </div>
              </>
            );
            const cls =
              'flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-start';
            return s.onClick ? (
              <button
                key={s.label}
                type="button"
                onClick={s.onClick}
                title="افتح جدول القطع"
                className={`${cls} transition hover:border-[var(--brand)] hover:bg-[var(--surface-muted)]`}
              >
                {inner}
              </button>
            ) : (
              <div key={s.label} className={cls}>
                {inner}
              </div>
            );
          })}
        </div>
      </GlassCard>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Table of contents */}
        <aside className="lg:col-span-4 xl:col-span-3">
          <div className="lg:sticky lg:top-24">
            <button
              type="button"
              onClick={() => setTocOpen((v) => !v)}
              className="mb-2 flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-xs font-bold text-[var(--ink)] lg:hidden"
            >
              <span className="inline-flex items-center gap-1.5">
                <ListTree className="h-4 w-4 text-[var(--link-and-active)]" />
                فهرس الدليل
              </span>
              <ChevronLeft
                className={`h-4 w-4 transition ${tocOpen ? '-rotate-90' : ''}`}
              />
            </button>
            <div
              className={`${
                tocOpen ? 'block' : 'hidden'
              } max-h-[70vh] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 lg:block`}
            >
              <div className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-faint)]">
                <ListTree className="h-3.5 w-3.5" />
                المحتويات
              </div>
              <nav className="space-y-2.5">
                {doc.sections.map((section) => (
                  <div key={section.id}>
                    <div className="mb-1 flex items-center gap-1.5 px-1 text-[11px] font-extrabold text-[var(--brand)]">
                      <span className="font-mono">{section.order}.</span>
                      <span className="truncate">{section.title}</span>
                    </div>
                    <ul className="space-y-0.5 border-s border-[var(--divider)] ps-2">
                      {section.topics.map((topic) => {
                        const idx = flat.findIndex((f) => f.topic.id === topic.id);
                        const isActive = idx === active;
                        return (
                          <li key={topic.id}>
                            <button
                              type="button"
                              onClick={() => goTo(idx)}
                              className={`block w-full rounded-lg px-2 py-1.5 text-start text-[11.5px] leading-snug transition ${
                                isActive
                                  ? 'bg-[var(--surface-muted)] font-bold text-[var(--ink)]'
                                  : 'text-[var(--text-muted)] hover:bg-[var(--bg)] hover:text-[var(--ink)]'
                              }`}
                            >
                              {topic.title}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </nav>
            </div>
          </div>
        </aside>

        {/* Reading pane */}
        <div className="space-y-4 lg:col-span-8 xl:col-span-9">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
            <div className="min-w-0 text-[11px] text-[var(--text-faint)]">
              <span className="font-bold text-[var(--brand)]">{currentSection?.title}</span>
              <span className="mx-1.5">·</span>
              <span>
                {active + 1} من {flat.length}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => goTo(active - 1)}
                disabled={active === 0}
                className="flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] px-2 text-[11px] font-bold text-[var(--text-muted)] transition enabled:hover:border-[var(--brand)] enabled:hover:text-[var(--ink)] disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" />
                السابق
              </button>
              <button
                type="button"
                onClick={() => goTo(active + 1)}
                disabled={active >= flat.length - 1}
                className="flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] px-2 text-[11px] font-bold text-[var(--text-muted)] transition enabled:hover:border-[var(--brand)] enabled:hover:text-[var(--ink)] disabled:opacity-40"
              >
                التالي
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {current &&
            current.sectionOrder === 6 &&
            (current.index === 0 ||
              flat[current.index - 1].sectionId !== current.sectionId) && (
              <GuidePartsTable
                partList={doc.partList}
                boardId={boardId}
                initialQuery={initialPartCode}
                partHref={(d) =>
                  `/boardviews/part/${entry.brandSlug}/${entry.modelSlug}/${encodeURIComponent(d)}`
                }
                onNavigate={onNavigate}
                onJump={jumpToComponent}
                onOpenBoard={() => {
                  if (boardId !== null) onNavigate(`/boardviews/viewer/${boardId}`);
                }}
              />
            )}

          {current && (
            <div key={current.topic.id} ref={(el) => {
                topicRefs.current[current.index] = el;
              }}>
              <GlassCard padding="lg" className="space-y-4">
                {current.index === 0 ||
                flat[current.index - 1].sectionId !== current.sectionId ? (
                  <div className="space-y-2 border-b border-[var(--divider)] pb-3">
                    <div className="text-[11px] font-extrabold text-[var(--brand)]">
                      القسم {current.sectionOrder}
                    </div>
                    <h4 className="text-base font-extrabold text-[var(--ink)] sm:text-lg">
                      {current.sectionTitle}
                    </h4>
                    {currentSection?.intro && (
                      <p className="text-[12.5px] leading-[1.9] text-[var(--text-muted)]">
                        {currentSection.intro}
                      </p>
                    )}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h5 className="text-sm font-extrabold leading-snug text-[var(--ink)] sm:text-base">
                      {current.topic.title}
                    </h5>
                    {current.topic.titleEn && (
                      <p className="mt-0.5 text-[11px] text-[var(--text-faint)]" dir="ltr">
                        {current.topic.titleEn}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {current.topic.manual && (
                      <span
                        dir="ltr"
                        className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--text-muted)]"
                      >
                        {current.topic.manual}
                      </span>
                    )}
                    {current.topic.kind === 'fault' && (
                      <span className="rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--warning)]">
                        مخطط تشخيص
                      </span>
                    )}
                    {current.topic.kind === 'component' && (
                      <span className="rounded-md border border-[var(--info-border)] bg-[var(--info-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--link-and-active)]">
                        مرجع قطعة
                      </span>
                    )}
                  </div>
                </div>

                {current.topic.kind === 'component' && current.topic.component ? (
                  <GuideComponentCard
                    component={current.topic.component}
                    boardId={boardId}
                    onJump={jumpToComponent}
                    available={availableDesignators}
                  />
                ) : current.topic.kind === 'fault' && current.topic.chain ? (
                  <GuideFaultChain
                    chain={current.topic.chain}
                    boardId={boardId}
                    onJump={jumpToComponent}
                    available={availableDesignators}
                    onBoardCount={availableDesignators?.size}
                    manualCount={manualDesignatorCount}
                    partHref={(d) =>
                      `/boardviews/part/${entry.brandSlug}/${entry.modelSlug}/${encodeURIComponent(d)}`
                    }
                    onNavigate={onNavigate}
                  />
                ) : (
                  <GuideBlocks blocks={current.topic.blocks} sectionId={current.sectionId} />
                )}

                {current.topic.figures.length > 0 &&
                  (current.topic.kind === 'fault' ? (
                    <details className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                      <summary className="cursor-pointer list-none text-[11.5px] font-bold text-[var(--text-muted)] transition hover:text-[var(--ink)]">
                        <span className="inline-flex items-center gap-1.5">
                          <Images className="h-3.5 w-3.5 text-[var(--text-faint)]" />
                          الأصل الإنجليزي من دليل سامسونج ({current.topic.figures.length}) —
                          اضغط للعرض
                        </span>
                      </summary>
                      <p className="mt-2 text-[10.5px] leading-relaxed text-[var(--text-faint)]">
                        المخطط العربي فوق هو المرجع الأساسي. دي صورة الصفحة الأصلية زي ما هي في
                        الدليل الإنجليزي، للرجوع عند الشك في خطوة.
                      </p>
                      <div className="mt-3 space-y-3">
                        {current.topic.figures.map((fig, i) => (
                          <GuideFigure
                            key={fig.src}
                            figures={current.topic.figures}
                            index={i}
                          />
                        ))}
                      </div>
                    </details>
                  ) : (
                    <div className="space-y-3">
                      <p className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-faint)]">
                        <Images className="h-3 w-3" />
                        صور من دليل سامسونج الأصلي
                      </p>
                      {current.topic.figures.map((fig, i) => (
                        <GuideFigure
                          key={fig.src}
                          figures={current.topic.figures}
                          index={i}
                        />
                      ))}
                    </div>
                  ))}

                {boardId !== null && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider)] pt-3">
                    <p className="text-[11px] text-[var(--text-faint)]">
                      تقدر تفتح اللوحة وتشوف مسارات أي مكوّن مذكور في الموضوع.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/boardviews/viewer/${boardId}`)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-3 py-2 text-[11px] font-bold text-[var(--on-dark)] transition hover:bg-[var(--brand-hover)] dark:text-[#07100E]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      افتح المخطط التفاعلي
                    </button>
                  </div>
                )}
              </GlassCard>
            </div>
          )}

          {/* Prev / next between topics */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => goTo(active - 1)}
              disabled={active === 0}
              className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-start transition enabled:hover:border-[var(--brand)] disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-faint)]" />
              <span className="min-w-0">
                <span className="block text-[10px] text-[var(--text-faint)]">الموضوع السابق</span>
                <span className="block truncate text-xs font-bold text-[var(--ink)]">
                  {active > 0 ? flat[active - 1].topic.title : '—'}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => goTo(active + 1)}
              disabled={active >= flat.length - 1}
              className="flex items-center justify-end gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-end transition enabled:hover:border-[var(--brand)] disabled:opacity-40"
            >
              <span className="min-w-0">
                <span className="block text-[10px] text-[var(--text-faint)]">الموضوع التالي</span>
                <span className="block truncate text-xs font-bold text-[var(--ink)]">
                  {active < flat.length - 1 ? flat[active + 1].topic.title : '—'}
                </span>
              </span>
              <ChevronLeft className="h-4 w-4 shrink-0 text-[var(--text-faint)]" />
            </button>
          </div>

          <p className="flex items-center gap-1.5 px-1 text-[10.5px] text-[var(--text-faint)]">
            <Gauge className="h-3 w-3" />
            القياسات والقيم في الدليل منقولة من دليل الخدمة الأصلي. أي قراءة بره هامش ±10% على
            جهود U5000 تعتبرها غير طبيعية.
          </p>
        </div>
      </div>
    </div>
    </GlossaryProvider>
  );
}
