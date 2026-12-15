import { Fragment, useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Play,
  RotateCcw,
  Search,
} from 'lucide-react';
import { resolveApiUrl } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import { buildYouTubeFallbackThumbnailUrl } from '../lib/youtube';
import type { SiteVideoItem } from '../types';

const PAGE_LIMIT = 12;

interface SiteVideosListResponse {
  items: SiteVideoItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  filters?: {
    types?: string[];
  };
}

function SiteVideoCard({
  item,
  onOpen,
}: {
  item: SiteVideoItem;
  onOpen: (item: SiteVideoItem) => void;
}) {
  const [thumbStage, setThumbStage] = useState<'primary' | 'fallback' | 'error'>('primary');

  useEffect(() => {
    setThumbStage('primary');
  }, [item.id, item.thumbnailUrl, item.youtubeId]);

  const activeThumb =
    thumbStage === 'primary'
      ? item.thumbnailUrl
      : thumbStage === 'fallback' && item.youtubeId
        ? buildYouTubeFallbackThumbnailUrl(item.youtubeId)
        : '';

  const handleImgError = () => {
    if (thumbStage === 'primary' && item.youtubeId) {
      const fallbackUrl = buildYouTubeFallbackThumbnailUrl(item.youtubeId);
      if (fallbackUrl && fallbackUrl !== item.thumbnailUrl) {
        setThumbStage('fallback');
        return;
      }
    }
    setThumbStage('error');
  };

  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className="group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-right shadow-[var(--shadow)] transition-colors duration-200 hover:border-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-[var(--brand-dark)]">
        {activeThumb && thumbStage !== 'error' ? (
          <img
            src={activeThumb}
            alt={item.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={handleImgError}
            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--brand-dark)] px-4 text-center">
            <Film className="h-8 w-8 text-[var(--accent)]" />
            <span className="line-clamp-1 text-xs font-bold text-[var(--on-dark-muted)]">
              {item.isShort ? 'YouTube Short' : 'فيديو خاص بالموقع'}
            </span>
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35"
        >
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-[var(--brand-dark)]/90 text-[var(--accent)] transition-transform duration-200 group-hover:scale-105">
            <Play className="h-5 w-5 fill-current" />
          </span>
        </div>

        {item.isShort && (
          <span className="absolute right-2.5 top-2.5 rounded-lg border border-white/20 bg-[var(--brand-dark)]/90 px-2 py-0.5 text-[11px] font-bold text-[var(--accent)]">
            Shorts
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2.5 p-4 text-right">
        <div className="space-y-1.5">
          <h3
            dir="auto"
            className="line-clamp-2 text-sm font-bold leading-6 text-[var(--ink)] group-hover:text-[var(--link-and-active)] transition-colors"
          >
            {item.title}
          </h3>
          {item.summary && (
            <p
              dir="auto"
              className="line-clamp-2 text-xs leading-5 text-[var(--text-muted)]"
            >
              {item.summary}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider)] pt-2.5 text-[11px] font-semibold text-[var(--text-muted)]">
          <span className="text-[var(--link-and-active)]">
            {item.isShort ? 'YouTube Short' : 'فيديو يوتيوب'}
          </span>
          {item.updatedAt && (
            <span dir="ltr" className="font-mono tabular-nums">
              {item.updatedAt.slice(0, 10)}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

export function SiteVideosPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const initialParams =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();

  const [searchInput, setSearchInput] = useState<string>(
    initialParams.get('q') || ''
  );
  const [debouncedSearch, setDebouncedSearch] = useState<string>(
    initialParams.get('q') || ''
  );
  const [typeFilter, setTypeFilter] = useState<string>(
    initialParams.get('type') || 'all'
  );
  const [sortBy, setSortBy] = useState<string>(
    initialParams.get('sort') || 'newest'
  );
  const [page, setPage] = useState<number>(() => {
    const p = Number(initialParams.get('page') || 1);
    return Number.isFinite(p) && p >= 1 ? Math.floor(p) : 1;
  });

  const [items, setItems] = useState<SiteVideoItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [availableTypes, setAvailableTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (typeof window === 'undefined' || window.location.pathname !== '/site-videos') {
      return;
    }
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set('q', debouncedSearch.trim());
    if (typeFilter !== 'all') params.set('type', typeFilter);
    if (sortBy !== 'newest') params.set('sort', sortBy);
    if (page > 1) params.set('page', String(page));
    const qs = params.toString();
    const target = qs ? `/site-videos?${qs}` : '/site-videos';
    if (target !== window.location.pathname + window.location.search) {
      window.history.replaceState(window.history.state, '', target);
    }
  }, [debouncedSearch, page, sortBy, typeFilter]);

  const loadItems = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_LIMIT),
          sort: sortBy,
        });
        if (debouncedSearch.trim()) params.set('q', debouncedSearch.trim());
        if (typeFilter !== 'all') params.set('type', typeFilter);

        const res = await fetch(
          resolveApiUrl(`/api/site-videos?${params.toString()}`),
          {
            method: 'GET',
            credentials: 'include',
            signal,
          }
        );
        if (!res.ok) {
          throw new Error('تعذر تحميل مكتبة فيديوهات الموقع');
        }
        const data = (await res.json()) as SiteVideosListResponse;
        setItems(Array.isArray(data?.items) ? data.items : []);
        setTotal(Number(data?.total || 0));
        setTotalPages(Number(data?.totalPages || 0));
        setAvailableTypes(
          Array.isArray(data?.filters?.types) ? data.filters.types : []
        );
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof Error ? err.message : 'تعذر تحميل مكتبة فيديوهات الموقع'
        );
        setItems([]);
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [debouncedSearch, page, sortBy, typeFilter]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadItems(controller.signal);
    return () => controller.abort();
  }, [loadItems]);

  useEffect(() => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://soft-empire.com';
    const pageUrl = `${origin}/site-videos`;

    applySeoMetadata({
      title: 'فيديوهات خاصة بالموقع – شروحات Soft Empire | Soft Empire',
      description:
        'مكتبة فيديوهات خاصة بالموقع تضم أحدث الشروحات العملية والمراجعات السريعة عبر Soft Empire.',
      path: '/site-videos',
      structuredData: [
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'فيديوهات خاصة بالموقع – Soft Empire',
          url: pageUrl,
          numberOfItems: total,
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${origin}/` },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'فيديوهات خاصة بالموقع',
              item: pageUrl,
            },
          ],
        },
      ],
    });
  }, [total]);

  const hasActiveFilters =
    searchInput.trim().length > 0 || typeFilter !== 'all';

  const clearAll = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setTypeFilter('all');
    setSortBy('newest');
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pb-28 pt-6 sm:px-6 sm:pb-24 sm:pt-8 lg:px-8">
      {/* Breadcrumb */}
      <nav
        aria-label="مسار التنقل"
        className="flex items-center gap-2 text-xs text-[var(--text-muted)]"
      >
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="cursor-pointer rounded hover:text-[var(--ink)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
        >
          الرئيسية
        </button>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-[var(--link-and-active)]">
          فيديوهات خاصة بالموقع
        </span>
      </nav>

      {/* Section Header */}
      <header className="relative overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--brand-dark)] p-6 sm:p-8 text-[var(--on-dark)]">
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-[var(--on-dark)] sm:text-4xl [text-wrap:balance]">
              فيديوهات خاصة بالموقع
            </h1>
            <p className="text-sm leading-7 text-[var(--on-dark-muted)] sm:text-base">
              شروحات وفيديوهات حصرية للموقع — تصفح الفيديوهات الكاملة ومقاطع Shorts وابحث بالعنوان أو الوصف.
            </p>
          </div>

          <div className="shrink-0 text-right sm:text-left">
            <span className="block text-xs text-[var(--on-dark-muted)]">
              إجمالي الفيديوهات
            </span>
            <span className="font-mono text-2xl font-extrabold tabular-nums text-[var(--accent)]">
              {total.toLocaleString('en-US')}
            </span>
            <span className="mr-1.5 text-xs font-semibold text-[var(--on-dark-muted)]">
              فيديو
            </span>
          </div>
        </div>
      </header>

      {/* Search Bar */}
      <section className="sticky top-[68px] z-30 -mx-4 border-y border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 md:static md:mx-0 md:rounded-2xl md:border md:p-4 shadow-[var(--shadow)]">
        <div className="relative flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث بعنوان الفيديو أو الملخص..."
              aria-label="ابحث في فيديوهات الموقع"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-10 pl-4 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] transition-colors hover:border-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>مسح الكل</span>
            </button>
          )}
        </div>
      </section>

      {/* Type Filter Chips */}
      {availableTypes.length > 1 && (
        <section
          aria-label="نوع الفيديو"
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
            <span className="shrink-0 text-xs font-bold text-[var(--text-muted)] sm:w-20">
              النوع:
            </span>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setPage(1);
                }}
                className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  typeFilter === 'all'
                    ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]'
                    : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
                }`}
              >
                الكل
              </button>
              <button
                type="button"
                onClick={() => {
                  setTypeFilter(typeFilter === 'video' ? 'all' : 'video');
                  setPage(1);
                }}
                className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  typeFilter === 'video'
                    ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]'
                    : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
                }`}
              >
                فيديوهات عادية
              </button>
              <button
                type="button"
                onClick={() => {
                  setTypeFilter(typeFilter === 'short' ? 'all' : 'short');
                  setPage(1);
                }}
                className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  typeFilter === 'short'
                    ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]'
                    : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
                }`}
              >
                Shorts
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Results Header + Sort */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider)] pb-3">
        <p className="text-xs font-medium text-[var(--text-muted)] sm:text-sm tabular-nums">
          عدد النتائج:{' '}
          <span className="font-mono font-extrabold text-[var(--link-and-active)]">
            {total.toLocaleString('en-US')}
          </span>
        </p>

        <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span>الترتيب:</span>
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            aria-label="ترتيب فيديوهات الموقع"
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          >
            <option value="newest">الأحدث</option>
            <option value="oldest">الأقدم</option>
            <option value="alpha">أبجدي</option>
          </select>
        </label>
      </div>

      {error && (
        <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-64 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-4">
          <p className="text-lg font-extrabold text-[var(--ink)]">
            مفيش فيديوهات مطابقة حالياً
          </p>
          <p className="text-sm text-[var(--text-muted)]">
            جرّب تغيير كلمات البحث أو امسح الفلتر لمشاهدة جميع الفيديوهات المنشورة.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>مسح البحث</span>
            </button>
          )}
        </div>
      ) : (
        <Fragment>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => (
              <SiteVideoCard
                key={item.id}
                item={item}
                onOpen={(video) =>
                  onNavigate(`/site-videos/${encodeURIComponent(video.slug)}`)
                }
              />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
                <span>السابق</span>
              </button>

              <span className="px-3 font-mono text-xs font-bold tabular-nums text-[var(--link-and-active)]">
                {page} / {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>التالي</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          )}
        </Fragment>
      )}
    </div>
  );
}

export default SiteVideosPage;
