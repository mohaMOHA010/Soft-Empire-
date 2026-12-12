import { Fragment, useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  RotateCcw,
  Search,
  Wrench,
} from 'lucide-react';
import { resolveApiUrl } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import type { MaintenanceFaultItem, MaintenanceSeverity } from '../types';

const BRAND_LABELS: Record<string, string> = {
  samsung: 'سامسونج',
  oppo: 'أوبو',
  huawei: 'هواوي',
  vivo: 'فيفو',
  xiaomi: 'شاومي',
  realme: 'ريلمي',
  sony: 'سوني',
  infinix: 'إنفينكس',
  apple: 'أبل',
  generic: 'أخرى',
  other: 'أخرى',
};

const DEVICE_TYPE_LABELS: Record<string, string> = {
  mobile: 'هواتف أندرويد',
  iphone: 'آيفون / iPad',
  laptop: 'لابتوب',
  tablet: 'تابلت',
  multi: 'متعدد الأجهزة',
};

const SEVERITY_LABELS: Record<MaintenanceSeverity, string> = {
  low: 'منخفض',
  medium: 'متوسط',
  high: 'عالي',
  critical: 'حرج',
};

const SEVERITY_TEXT_CLASS: Record<MaintenanceSeverity, string> = {
  low: 'text-emerald-300',
  medium: 'text-amber-300',
  high: 'text-orange-300',
  critical: 'text-rose-300',
};

function labelBrand(val: string): string {
  return BRAND_LABELS[val.toLowerCase()] || val || 'أخرى';
}

function labelDevice(val: string): string {
  return DEVICE_TYPE_LABELS[val.toLowerCase()] || val || 'موبايل';
}

function labelSeverity(val: string): string {
  return SEVERITY_LABELS[val.toLowerCase() as MaintenanceSeverity] || val || 'متوسط';
}

interface MaintenanceListResponse {
  items: MaintenanceFaultItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  filters: {
    brands: string[];
    deviceTypes: string[];
    severities: string[];
  };
}

function MaintenanceCard({
  item,
  onOpen,
}: {
  item: MaintenanceFaultItem;
  onOpen: (item: MaintenanceFaultItem) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const sevClass =
    SEVERITY_TEXT_CLASS[item.severity] || 'text-amber-300';

  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className="group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0D1324]/85 text-right transition-colors duration-200 hover:border-amber-400/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
        {item.thumbnailUrl && !imgFailed ? (
          <img
            src={item.thumbnailUrl}
            alt={item.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#161E31] via-[#0D1324] to-amber-950/35 px-4 text-center">
            <Wrench className="h-8 w-8 text-amber-400/80" />
            <span className="line-clamp-1 text-xs font-bold text-amber-200/80">
              {labelBrand(item.brand)} · {labelDevice(item.deviceType)}
            </span>
          </div>
        )}

        {item.videoUrl && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-gradient-to-t from-black/60 via-transparent to-transparent"
          >
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-amber-300/50 bg-[#0A0E1A]/80 text-amber-300 transition-transform duration-200 group-hover:scale-105">
              <Play className="h-5 w-5 fill-current" />
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2.5 p-4 text-right">
        <div className="space-y-1.5">
          <h3
            dir="auto"
            className="line-clamp-2 text-sm font-bold leading-6 text-white group-hover:text-amber-200 transition-colors"
          >
            {item.title}
          </h3>
          {item.summary && (
            <p dir="auto" className="line-clamp-2 text-xs leading-5 text-slate-400">
              {item.summary}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800/70 pt-2.5 text-[11px] font-semibold text-slate-400">
          <span className="text-amber-300">{labelBrand(item.brand)}</span>
          <span aria-hidden="true">·</span>
          <span>{labelDevice(item.deviceType)}</span>
          <span aria-hidden="true">·</span>
          <span className={sevClass}>{labelSeverity(item.severity)}</span>
        </div>
      </div>
    </button>
  );
}

export function MaintenanceHomeBlock({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [items, setItems] = useState<MaintenanceFaultItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetch(resolveApiUrl('/api/maintenance?limit=6&page=1'), {
      method: 'GET',
      credentials: 'include',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('failed'))))
      .then((data: MaintenanceListResponse) => {
        setItems(Array.isArray(data?.items) ? data.items.slice(0, 6) : []);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setItems([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  return (
    <section
      aria-labelledby="home-maintenance-heading"
      className="mx-auto max-w-7xl border-b border-amber-400/15 px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h2
            id="home-maintenance-heading"
            className="text-2xl font-extrabold text-white sm:text-4xl"
          >
            أعطال الصيانة
          </h2>
          <p className="text-sm text-slate-300 sm:text-base">
            مكتبة عملية لتشخيص وإصلاح أعطال الهارد وير والسوفت وير بالفيديو والشرح التفصيلي
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/maintenance')}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-[0_0_24px_-6px_rgba(245,158,11,0.65)] transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <span>شوف القسم كله</span>
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-64 animate-pulse rounded-2xl border border-[#1e293b] bg-[#0D1324]/85"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[#1e293b] bg-[#0D1324]/85 p-8 text-center">
          <p className="text-base font-bold text-white">
            مفيش شروحات أعطال منشورة حالياً
          </p>
          <p className="mt-1 text-sm text-slate-400">
            تصفح قسم أعطال الصيانة لمتابعة الشروحات العملية فور نشرها.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {items.map((item) => (
            <MaintenanceCard
              key={item.id}
              item={item}
              onOpen={(fault) =>
                onNavigate(`/maintenance/${encodeURIComponent(fault.slug)}`)
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function MaintenancePage({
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
  const [brandFilter, setBrandFilter] = useState<string>(
    initialParams.get('brand') || 'all'
  );
  const [deviceFilter, setDeviceFilter] = useState<string>(
    initialParams.get('deviceType') || 'all'
  );
  const [severityFilter, setSeverityFilter] = useState<string>(
    initialParams.get('severity') || 'all'
  );
  const [sortBy, setSortBy] = useState<string>(
    initialParams.get('sort') || 'newest'
  );
  const [page, setPage] = useState<number>(() => {
    const p = Number(initialParams.get('page') || 1);
    return Number.isFinite(p) && p >= 1 ? Math.floor(p) : 1;
  });

  const [items, setItems] = useState<MaintenanceFaultItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [facets, setFacets] = useState<{
    brands: string[];
    deviceTypes: string[];
    severities: string[];
  }>({ brands: [], deviceTypes: [], severities: [] });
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
    if (typeof window === 'undefined' || window.location.pathname !== '/maintenance') {
      return;
    }
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set('q', debouncedSearch.trim());
    if (brandFilter !== 'all') params.set('brand', brandFilter);
    if (deviceFilter !== 'all') params.set('deviceType', deviceFilter);
    if (severityFilter !== 'all') params.set('severity', severityFilter);
    if (sortBy !== 'newest') params.set('sort', sortBy);
    if (page > 1) params.set('page', String(page));
    const qs = params.toString();
    const target = qs ? `/maintenance?${qs}` : '/maintenance';
    if (target !== window.location.pathname + window.location.search) {
      window.history.replaceState(window.history.state, '', target);
    }
  }, [brandFilter, debouncedSearch, deviceFilter, page, severityFilter, sortBy]);

  const loadItems = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '12',
        sort: sortBy,
      });
      if (debouncedSearch.trim()) params.set('q', debouncedSearch.trim());
      if (brandFilter !== 'all') params.set('brand', brandFilter);
      if (deviceFilter !== 'all') params.set('deviceType', deviceFilter);
      if (severityFilter !== 'all') params.set('severity', severityFilter);

      const res = await fetch(resolveApiUrl(`/api/maintenance?${params.toString()}`), {
        method: 'GET',
        credentials: 'include',
        signal,
      });
      if (!res.ok) {
        throw new Error('تعذر تحميل مكتبة أعطال الصيانة');
      }
      const data = (await res.json()) as MaintenanceListResponse;
      setItems(Array.isArray(data?.items) ? data.items : []);
      setTotal(Number(data?.total || 0));
      setTotalPages(Number(data?.totalPages || 0));
      if (data?.filters) {
        setFacets({
          brands: Array.isArray(data.filters.brands) ? data.filters.brands : [],
          deviceTypes: Array.isArray(data.filters.deviceTypes)
            ? data.filters.deviceTypes
            : [],
          severities: Array.isArray(data.filters.severities)
            ? data.filters.severities
            : [],
        });
      }
    } catch (err) {
      if (signal?.aborted) return;
      setError(err instanceof Error ? err.message : 'تعذر تحميل مكتبة أعطال الصيانة');
      setItems([]);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [brandFilter, debouncedSearch, deviceFilter, page, severityFilter, sortBy]);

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
    const pageUrl = `${origin}/maintenance`;

    applySeoMetadata({
      title: 'أعطال الصيانة – مكتبة تشخيص وإصلاح الأعطال | Soft Empire',
      description:
        'مكتبة فيديو وشروحات عملية لتشخيص وإصلاح أعطال الهواتف الذكية والهارد وير والسوفت وير حسب الماركة ونوع الجهاز.',
      path: '/maintenance',
      structuredData: [
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'أعطال الصيانة – Soft Empire',
          url: pageUrl,
          numberOfItems: total,
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'أعطال الصيانة', item: pageUrl },
          ],
        },
      ],
    });
  }, [total]);

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    brandFilter !== 'all' ||
    deviceFilter !== 'all' ||
    severityFilter !== 'all';

  const clearAll = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setBrandFilter('all');
    setDeviceFilter('all');
    setSeverityFilter('all');
    setSortBy('newest');
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pb-28 pt-6 sm:px-6 sm:pb-24 sm:pt-8 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="مسار التنقل" className="flex items-center gap-2 text-xs text-slate-400">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="cursor-pointer rounded hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          الرئيسية
        </button>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-amber-300">أعطال الصيانة</span>
      </nav>

      {/* Section Header */}
      <header className="relative overflow-hidden rounded-2xl border border-amber-400/20 bg-gradient-to-br from-[#0F172A] via-[#0D1324] to-[#080C17] p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-amber-500/12 via-transparent to-amber-300/8"
        />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl [text-wrap:balance]">
              أعطال الصيانة
            </h1>
            <p className="text-sm leading-7 text-slate-300 sm:text-base">
              شروحات وفيديوهات تشخيص وإصلاح أعطال الهواتف والأجهزة — ابحث باسم العطل أو الماركة أو درجة الخطورة.
            </p>
          </div>

          <div className="shrink-0 text-right sm:text-left">
            <span className="block text-xs text-slate-400">إجمالي الشروحات</span>
            <span className="font-mono text-2xl font-extrabold tabular-nums text-amber-300">
              {total.toLocaleString('en-US')}
            </span>
            <span className="mr-1.5 text-xs font-semibold text-slate-300">عطل</span>
          </div>
        </div>
      </header>

      {/* Search Bar */}
      <section className="sticky top-16 z-30 -mx-4 border-y border-amber-400/15 bg-[#0A0E1A]/95 px-4 py-2.5 backdrop-blur-md md:static md:mx-0 md:rounded-2xl md:border md:border-[#1e293b] md:bg-[#0D1324]/85 md:p-4">
        <div className="relative flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث بعنوان العطل أو الماركة أو نوع الجهاز..."
              aria-label="ابحث في أعطال الصيانة"
              className="min-h-[44px] w-full rounded-xl border border-[#1e293b] bg-[#0A0E1A]/90 py-2.5 pr-10 pl-4 text-sm text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#1e293b] bg-[#0D1324] px-3.5 py-2 text-xs font-bold text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>مسح الكل</span>
            </button>
          )}
        </div>
      </section>

      {/* Filter Chips */}
      {(facets.deviceTypes.length > 0 ||
        facets.brands.length > 0 ||
        facets.severities.length > 0) && (
        <section
          aria-label="فلاتر أعطال الصيانة"
          className="space-y-2.5 rounded-2xl border border-[#1e293b] bg-[#0D1324]/70 p-4"
        >
          {facets.deviceTypes.length > 0 && (
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <span className="shrink-0 text-xs font-bold text-slate-400 sm:w-20">
                الجهاز:
              </span>
              <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
                <button
                  type="button"
                  onClick={() => {
                    setDeviceFilter('all');
                    setPage(1);
                  }}
                  className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    deviceFilter === 'all'
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                      : 'border-[#1e293b] bg-[#0A0E1A]/80 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  الكل
                </button>
                {facets.deviceTypes.map((dt) => (
                  <button
                    key={dt}
                    type="button"
                    onClick={() => {
                      setDeviceFilter(deviceFilter === dt ? 'all' : dt);
                      setPage(1);
                    }}
                    className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      deviceFilter === dt
                        ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                        : 'border-[#1e293b] bg-[#0A0E1A]/80 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {labelDevice(dt)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {facets.brands.length > 0 && (
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <span className="shrink-0 text-xs font-bold text-slate-400 sm:w-20">
                الماركة:
              </span>
              <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
                <button
                  type="button"
                  onClick={() => {
                    setBrandFilter('all');
                    setPage(1);
                  }}
                  className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    brandFilter === 'all'
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                      : 'border-[#1e293b] bg-[#0A0E1A]/80 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  الكل
                </button>
                {facets.brands.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => {
                      setBrandFilter(brandFilter === b ? 'all' : b);
                      setPage(1);
                    }}
                    className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      brandFilter === b
                        ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                        : 'border-[#1e293b] bg-[#0A0E1A]/80 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {labelBrand(b)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {facets.severities.length > 0 && (
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <span className="shrink-0 text-xs font-bold text-slate-400 sm:w-20">
                الخطورة:
              </span>
              <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
                <button
                  type="button"
                  onClick={() => {
                    setSeverityFilter('all');
                    setPage(1);
                  }}
                  className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    severityFilter === 'all'
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                      : 'border-[#1e293b] bg-[#0A0E1A]/80 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  الكل
                </button>
                {facets.severities.map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => {
                      setSeverityFilter(severityFilter === sev ? 'all' : sev);
                      setPage(1);
                    }}
                    className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      severityFilter === sev
                        ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                        : 'border-[#1e293b] bg-[#0A0E1A]/80 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {labelSeverity(sev)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Results Header + Sort */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <p className="text-xs font-medium text-slate-300 sm:text-sm tabular-nums">
          عدد النتائج:{' '}
          <span className="font-mono font-extrabold text-amber-300">
            {total.toLocaleString('en-US')}
          </span>
        </p>

        <label className="inline-flex items-center gap-2 text-xs text-slate-400">
          <span>الترتيب:</span>
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            aria-label="ترتيب أعطال الصيانة"
            className="min-h-[44px] rounded-xl border border-[#1e293b] bg-[#0D1324] px-3 py-2 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
          >
            <option value="newest">الأحدث</option>
            <option value="oldest">الأقدم</option>
            <option value="alpha">أبجدي</option>
          </select>
        </label>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-64 animate-pulse rounded-2xl border border-[#1e293b] bg-[#0D1324]/85"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[#1e293b] bg-[#0D1324]/85 p-10 text-center space-y-4">
          <p className="text-lg font-extrabold text-white">مفيش أعطال مطابقة حالياً</p>
          <p className="text-sm text-slate-400">
            جرّب تغيير كلمات البحث أو مسح الفلاتر لمشاهدة كل شروحات الصيانة المنشورة.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              <span>مسح الفلاتر</span>
            </button>
          )}
        </div>
      ) : (
        <Fragment>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => (
              <MaintenanceCard
                key={item.id}
                item={item}
                onOpen={(fault) =>
                  onNavigate(`/maintenance/${encodeURIComponent(fault.slug)}`)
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
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-[#1e293b] bg-[#0D1324] px-4 py-2 text-xs font-bold text-slate-200 hover:border-amber-400/50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
                <span>السابق</span>
              </button>

              <span className="px-3 font-mono text-xs font-bold tabular-nums text-amber-300">
                {page} / {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-[#1e293b] bg-[#0D1324] px-4 py-2 text-xs font-bold text-slate-200 hover:border-amber-400/50 disabled:cursor-not-allowed disabled:opacity-40"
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

export default MaintenancePage;
