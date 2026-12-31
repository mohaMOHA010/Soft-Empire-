import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  Cpu,
  Gauge,
  Loader2,
  Search,
  Smartphone,
  Waypoints,
  X,
} from 'lucide-react';
import { resolveApiUrl } from '../../lib/api';
import { loadServicesCatalog } from '../../lib/servicesCatalog';
import {
  SYMPTOM_CHIPS,
  currentModelFromPath,
  loadTechnicalIndex,
  readRecentSearches,
  rememberSearch,
  searchTechnical,
  type SearchHit,
  type SearchType,
  type TechnicalIndex,
} from '../../lib/technicalSearch';

/**
 * One search sheet for the whole site.
 *
 * A technician standing over a board types what he sees: a symptom in his own
 * words, a designator, a rail, a part code, a model number. Everything he types
 * resolves against the technical index (guides, parts, board payloads, models),
 * with the model he is already looking at pinned to the top of the list.
 */

const BADGE: Record<SearchType, { label: string; className: string }> = {
  fault: {
    label: 'عطل',
    className: 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]',
  },
  part: {
    label: 'قطعة',
    className: 'border-[var(--info-border)] bg-[var(--info-bg)] text-[var(--link-and-active)]',
  },
  net: {
    label: 'مسار',
    className: 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]',
  },
  model: {
    label: 'موديل',
    className: 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink)]',
  },
  lesson: {
    label: 'درس',
    className: 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]',
  },
};

function TypeIcon({ type }: { type: SearchType }) {
  if (type === 'fault') return <AlertTriangle className="h-3.5 w-3.5" />;
  if (type === 'part') return <Cpu className="h-3.5 w-3.5" />;
  if (type === 'net') return <Waypoints className="h-3.5 w-3.5" />;
  if (type === 'model') return <Smartphone className="h-3.5 w-3.5" />;
  return <BookOpen className="h-3.5 w-3.5" />;
}

interface LessonResult {
  id: string;
  title: string;
  subtitle: string;
  path: string;
}

export function SearchSheet({
  open,
  onClose,
  currentPath,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  currentPath: string;
  onNavigate: (path: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState<TechnicalIndex | null>(null);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [lessons, setLessons] = useState<LessonResult[]>([]);
  const [lessonsLoading, setLessonsLoading] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const currentModel = useMemo(() => currentModelFromPath(currentPath), [currentPath]);
  const currentModelTitle = useMemo(() => {
    if (!index || !currentModel) return null;
    const found = index.models.find((m) => m.key === currentModel);
    return found ? found.title.replace(/\s*\(.*\)$/, '') : null;
  }, [index, currentModel]);

  useEffect(() => {
    if (!open) return;
    setRecent(readRecentSearches());
    window.requestAnimationFrame(() => inputRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || index || indexError) return;
    let alive = true;
    loadTechnicalIndex()
      .then((doc) => {
        if (alive) setIndex(doc);
      })
      .catch((err: Error) => {
        if (alive) setIndexError(err.message);
      });
    return () => {
      alive = false;
    };
  }, [open, index, indexError]);

  // Site articles and courses stay a separate, slower source; they join the list
  // under the technical results instead of replacing them.
  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 2) {
      setLessons([]);
      setLessonsLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLessonsLoading(true);
      try {
        const normQ = q.toLowerCase();
        const [maintRes, vulnRes, coursesRes, catalog] = await Promise.all([
          fetch(resolveApiUrl(`/api/maintenance?q=${encodeURIComponent(q)}&limit=4`), {
            credentials: 'include',
            signal: controller.signal,
          })
            .then((r) => (r.ok ? r.json() : { items: [] }))
            .catch(() => ({ items: [] })),
          fetch(resolveApiUrl(`/api/vulnerabilities?q=${encodeURIComponent(q)}&limit=3`), {
            credentials: 'include',
            signal: controller.signal,
          })
            .then((r) => (r.ok ? r.json() : { videos: [] }))
            .catch(() => ({ videos: [] })),
          fetch(resolveApiUrl('/api/courses'), { credentials: 'include', signal: controller.signal })
            .then((r) => (r.ok ? r.json() : []))
            .catch(() => []),
          loadServicesCatalog().catch(() => ({ services: [], sections: [] })),
        ]);
        if (controller.signal.aborted) return;

        const out: LessonResult[] = [];
        for (const item of (Array.isArray(maintRes?.items) ? maintRes.items : []).slice(0, 4)) {
          out.push({
            id: `m-${item.id}`,
            title: String(item.title || ''),
            subtitle: `درس صيانة · ${item.brand || ''} ${item.deviceType || ''}`.trim(),
            path: `/maintenance/${encodeURIComponent(String(item.slug || item.id))}`,
          });
        }
        const vulns = Array.isArray(vulnRes) ? vulnRes : Array.isArray(vulnRes?.videos) ? vulnRes.videos : [];
        for (const v of vulns.slice(0, 3)) {
          out.push({
            id: `v-${v.id}`,
            title: String(v.title || ''),
            subtitle: `ثغرة · ${v.brand || ''}`.trim(),
            path: `/vulnerabilities?v=${encodeURIComponent(String(v.id))}`,
          });
        }
        const services = Array.isArray(catalog?.services) ? catalog.services : [];
        for (const srv of services
          .filter((s: { name?: string }) => String(s.name || '').toLowerCase().includes(normQ))
          .slice(0, 3)) {
          out.push({
            id: `s-${srv.id}`,
            title: srv.name,
            subtitle: `خدمة في المتجر · ${srv.price_egp} ج.م`,
            path: `/services?q=${encodeURIComponent(srv.name)}`,
          });
        }
        const courses = Array.isArray(coursesRes) ? coursesRes : [];
        for (const c of courses
          .filter(
            (course: { title?: string; shortDesc?: string }) =>
              String(course.title || '').toLowerCase().includes(normQ) ||
              String(course.shortDesc || '').toLowerCase().includes(normQ)
          )
          .slice(0, 3)) {
          out.push({
            id: `c-${c.id}`,
            title: String(c.title || ''),
            subtitle: `كورس · ${c.duration || ''}`.trim(),
            path: `/courses/${encodeURIComponent(String(c.slug || ''))}`,
          });
        }
        setLessons(out);
      } finally {
        if (!controller.signal.aborted) setLessonsLoading(false);
      }
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const results = useMemo(() => {
    if (!index || query.trim().length < 2) return { own: [], rest: [], total: 0 };
    return searchTechnical(index, query, { currentModel, limit: 10 });
  }, [index, query, currentModel]);

  const go = useCallback(
    (path: string, term: string) => {
      rememberSearch(term);
      setRecent(readRecentSearches());
      setQuery('');
      onClose();
      onNavigate(path);
    },
    [onNavigate, onClose]
  );

  const openHit = useCallback(
    (hit: SearchHit) => go(hit.url, hit.title),
    [go]
  );

  const firstHit = results.own[0] ?? results.rest[0] ?? null;

  if (!open) return null;

  const typed = query.trim().length >= 2;
  const busy = typed && !index && !indexError;
  const nothing = typed && !busy && results.own.length === 0 && results.rest.length === 0 && lessons.length === 0 && !lessonsLoading;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="البحث في الموقع"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 sm:items-start sm:pt-24"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)] sm:max-h-[78vh] sm:max-w-2xl sm:rounded-2xl">
        <div className="flex items-center gap-2 border-b border-[var(--divider)] px-3 py-2.5 sm:px-4 sm:py-3">
          <Search className="h-5 w-5 shrink-0 text-[var(--link-and-active)]" />
          <div className="relative min-w-0 flex-1">
            <input
              ref={inputRef}
              type="text"
              inputMode="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && firstHit) openHit(firstHit);
              }}
              placeholder="اكتب عرض زي «مش بيشحن»، تصميم زي C6016، مسار زي VPH_PWR، أو كود قطعة…"
              aria-label="ابحث في الموقع: أعطال، قطع، مسارات، موديلات"
              className="w-full bg-transparent pe-6 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:outline-none sm:text-base"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="مسح البحث"
                className="absolute end-0 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[var(--text-faint)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق البحث"
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 text-[11px] font-bold text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
          >
            <X className="h-3.5 w-3.5" />
            إغلاق
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2 sm:px-3">
          {!typed ? (
            <div className="space-y-3 px-1 py-2">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[var(--text-muted)]">أشهر الأعطال:</p>
                <div className="flex flex-wrap gap-1.5">
                  {SYMPTOM_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setQuery(chip)}
                      className="cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)]"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
              {recent.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-[var(--text-muted)]">بحث سابق:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {recent.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuery(term)}
                        className="cursor-pointer rounded-full border border-dashed border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <p className="pt-1 text-[11px] leading-relaxed text-[var(--text-faint)]">
                البحث شغال على دليل A12 ومرجع iPhone 11 Pro، وقطع البوردفيو، والمسارات، وكتالوج
                الموديلات. النتيجة بتفتح على العطل أو القطعة نفسها، مش على صفحة بحث.
              </p>
            </div>
          ) : busy ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              بجمع نتايج البحث…
            </div>
          ) : (
            <div className="space-y-1">
              {results.own.length > 0 && (
                <>
                  <p className="px-2 pt-1 pb-1 text-[11px] font-extrabold text-[var(--link-and-active)]">
                    {currentModelTitle ? `في ${currentModelTitle} اللي انت عليه` : 'نتايج مباشرة'}
                    <span className="ms-1 font-mono text-[10px] text-[var(--text-faint)]">
                      ({results.own.length})
                    </span>
                  </p>
                  {results.own.map((hit) => (
                    <ResultRow key={hit.id} hit={hit} onOpen={openHit} />
                  ))}
                </>
              )}

              {typed && currentModelTitle && results.own.length === 0 && results.rest.length > 0 && (
                <p className="mx-1 rounded-xl border border-dashed border-[var(--border)] px-3 py-2 text-[11px] font-semibold text-[var(--text-muted)]">
                  مفيش نتيجة في {currentModelTitle} — اللي تحت من موديلات تانية.
                </p>
              )}

              {(results.rest.length > 0 || lessons.length > 0) && (
                <p className="px-2 pt-3 pb-1 text-[11px] font-extrabold text-[var(--text-muted)]">
                  {currentModelTitle ? 'باقي الموقع' : 'النتايج'}
                  <span className="ms-1 font-mono text-[10px] text-[var(--text-faint)]">
                    ({results.rest.length + lessons.length})
                  </span>
                </p>
              )}
              {results.rest.map((hit) => (
                <ResultRow key={hit.id} hit={hit} onOpen={openHit} />
              ))}
              {lessons.map((lesson) => (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => go(lesson.path, lesson.title)}
                  className="flex min-h-[56px] w-full cursor-pointer items-center gap-3 rounded-xl border border-transparent px-2 py-2 text-start transition hover:border-[var(--border)] hover:bg-[var(--surface-muted)]"
                >
                  <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10px] font-bold border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]">
                    <BookOpen className="h-3 w-3" />
                    درس
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-bold text-[var(--ink)]" dir="auto">
                      {lesson.title}
                    </span>
                    <span className="block truncate text-[11px] text-[var(--text-muted)]" dir="auto">
                      {lesson.subtitle}
                    </span>
                  </span>
                  <ChevronLeft className="h-4 w-4 shrink-0 text-[var(--text-faint)]" />
                </button>
              ))}

              {indexError && (
                <p className="mx-1 mt-2 flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[11px] font-semibold text-[var(--danger)]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  فهرس المحتوى الفني مش محمّل ({indexError}). نتايج الدروس بس هي المتاحة.
                </p>
              )}

              {typed && results.total > results.own.length + results.rest.length && (
                <p className="px-2 pt-1 text-[10.5px] text-[var(--text-faint)]">
                  فيه {results.total} نتيجة مطابقة — بنعرض أقرب {results.own.length + results.rest.length}.
                  زوّد كلمة تانية لو مش ده اللي بتدور عليه.
                </p>
              )}

              {nothing && (
                <div className="space-y-2 px-3 py-8 text-center">
                  <p className="text-sm font-bold text-[var(--ink)]">
                    مفيش نتيجة لـ «{query.trim()}»
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    جرّب عرض بصيغة تانية، أو تصميم قطعة، أو كود قطعة. مثال: «مش بيشحن»، C6016،
                    1203-009417.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ResultRow({ hit, onOpen }: { hit: SearchHit; onOpen: (hit: SearchHit) => void }) {
  const badge = BADGE[hit.type];
  const preview = hit.preview && (hit.type === 'fault' || hit.type === 'part' || hit.type === 'net');
  return (
    <button
      type="button"
      onClick={() => onOpen(hit)}
      className="flex min-h-[56px] w-full cursor-pointer items-center gap-3 rounded-xl border border-transparent px-2 py-2 text-start transition hover:border-[var(--border)] hover:bg-[var(--surface-muted)]"
    >
      <span
        className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10px] font-bold ${badge.className}`}
      >
        <TypeIcon type={hit.type} />
        {badge.label}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-bold text-[var(--ink)]" dir="auto">
          {hit.title}
        </span>
        <span className="block truncate text-[11px] text-[var(--text-muted)]" dir="auto">
          {hit.sub}
        </span>
        {preview && (
          <span className="mt-0.5 flex items-center gap-1 truncate text-[11px] font-semibold text-[var(--link-and-active)]">
            <Gauge className="h-3 w-3 shrink-0" />
            <span className="truncate" dir="auto">
              {hit.preview}
            </span>
          </span>
        )}
      </span>
      <ChevronLeft className="h-4 w-4 shrink-0 text-[var(--text-faint)]" />
    </button>
  );
}
