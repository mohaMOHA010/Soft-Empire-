import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  RotateCcw,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';
import { ServiceCategoryIcon } from '../components/ServiceIcon';
import { GuestOrderCheckout } from '../components/GuestOrderCheckout';
import { useAuth } from '../context/AuthContext';
import { requireAuth } from '../lib/accessGate';
import { applySeoMetadata } from '../lib/seo';
import {
  type CatalogSection,
  type CatalogService,
  type ServicesCatalog,
  classifyDuration,
  estimateDeliveryMinutes,
  formatCardPriceEgp,
  getDisplayDeliveryTime,
  isSafeImageUrl,
  loadServicesCatalog,
} from '../lib/servicesCatalog';

const PAGE_SIZE = 48;

const LEGACY_SLUG_MAP: Record<string, { sectionId?: number; query?: string }> = {
  frp: { query: 'FRP' },
  icloud: { sectionId: 3 },
  unlock: { sectionId: 162 },
  'software-tools': { sectionId: 11 },
  'hardware-tools': { sectionId: 5 },
  'gaming-cards': { sectionId: 9 },
};

function ServiceThumb({
  imageUrl,
  serviceName,
  sectionIcon,
}: {
  imageUrl: string | null;
  serviceName: string;
  sectionIcon: string;
  sectionAccent?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!isSafeImageUrl(imageUrl) || failed) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--link-and-active)]">
        <ServiceCategoryIcon name={sectionIcon} className="h-5 w-5" />
      </div>
    );
  }

  return (
    <div className="se-logo-frame flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden p-0.5">
      <img
        src={imageUrl!}
        alt={serviceName}
        width={40}
        height={40}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full rounded-[10px] object-cover"
      />
    </div>
  );
}

export function ServicesStorePage({
  sectionSlug,
  initialSectionId,
  initialQuery = '',
  onNavigate,
}: {
  sectionSlug?: string;
  initialSectionId?: number;
  initialQuery?: string;
  onNavigate: (path: string) => void;
}) {
  const legacyMap = sectionSlug ? LEGACY_SLUG_MAP[sectionSlug] : undefined;
  const parsedNumericSlug =
    sectionSlug && /^\d+$/.test(sectionSlug) ? Number(sectionSlug) : undefined;

  const resolvedInitialSectionId =
    initialSectionId ?? legacyMap?.sectionId ?? parsedNumericSlug ?? null;
  const resolvedInitialQuery = initialQuery || legacyMap?.query || '';

  const { user, loading: authLoading } = useAuth();
  const [catalog, setCatalog] = useState<ServicesCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    requireAuth('servicePages', Boolean(user), onNavigate);
  }, [authLoading, onNavigate, user]);

  const [activeSectionId, setActiveSectionId] = useState<number | null>(
    resolvedInitialSectionId
  );
  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);
  const [searchInput, setSearchInput] = useState<string>(resolvedInitialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(
    resolvedInitialQuery
  );
  const [priceFilter, setPriceFilter] = useState<
    'all' | 'under50' | '50to500' | 'over500'
  >('all');
  const [durationFilter, setDurationFilter] = useState<
    'all' | 'instant' | 'hours' | 'days'
  >('all');
  const [sortBy, setSortBy] = useState<
    'default' | 'cheapest' | 'expensive' | 'fastest'
  >('default');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  const [selectedService, setSelectedService] = useState<CatalogService | null>(
    null
  );

  const sectionsStripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const nextLegacy = sectionSlug ? LEGACY_SLUG_MAP[sectionSlug] : undefined;
    const nextNum =
      sectionSlug && /^\d+$/.test(sectionSlug) ? Number(sectionSlug) : undefined;
    setActiveSectionId(
      initialSectionId ?? nextLegacy?.sectionId ?? nextNum ?? null
    );
    setActiveCategoryId(null);
    setVisibleCount(PAGE_SIZE);
    if (initialQuery || nextLegacy?.query) {
      const q = initialQuery || nextLegacy?.query || '';
      setSearchInput(q);
      setDebouncedSearch(q);
    } else if (!sectionSlug && initialSectionId === undefined) {
      setSearchInput('');
      setDebouncedSearch('');
    }
  }, [sectionSlug, initialSectionId, initialQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setVisibleCount(PAGE_SIZE);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    loadServicesCatalog()
      .then((data) => {
        if (!mounted) return;
        setCatalog(data);
        setError(null);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(
          err instanceof Error ? err.message : 'تعذر تحميل كتالوج الخدمات.'
        );
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const sectionsMap = useMemo(() => {
    const map = new Map<number, CatalogSection>();
    if (catalog) {
      for (const s of catalog.sections) map.set(s.id, s);
    }
    return map;
  }, [catalog]);

  const activeSection = useMemo(
    () => (activeSectionId ? sectionsMap.get(activeSectionId) ?? null : null),
    [activeSectionId, sectionsMap]
  );

  useEffect(() => {
    const title = activeSection
      ? `${activeSection.display_name_ar} – خدمات Soft Empire (إمبراطورية السوفت)`
      : 'الخدمات – Soft Empire (إمبراطورية السوفت)';
    const description = activeSection
      ? activeSection.tagline_ar
      : 'تصفح جميع خدمات السوفت وير والأدوات والتفعيلات وشحن الألعاب بأسعار واضحة بالجنيه المصري.';
    applySeoMetadata({
      title,
      description,
      path: activeSection ? `/services?section=${activeSection.id}` : '/services',
    });
  }, [activeSection]);

  const subcategories = useMemo(() => {
    if (!catalog || !activeSectionId) return [];
    const directIds = new Set(
      catalog.services
        .filter((s) => s.section_id === activeSectionId)
        .map((s) => s.category_id)
    );
    return catalog.categories.filter(
      (cat) =>
        cat.section_id === activeSectionId &&
        cat.id !== activeSectionId &&
        cat.parent_id !== 0 &&
        directIds.has(cat.id)
    );
  }, [catalog, activeSectionId]);

  const filteredServices = useMemo(() => {
    if (!catalog) return [];
    const q = debouncedSearch.trim().toLowerCase();

    const list = catalog.services.filter((srv) => {
      if (activeSectionId !== null && srv.section_id !== activeSectionId) {
        return false;
      }
      if (activeCategoryId !== null && srv.category_id !== activeCategoryId) {
        return false;
      }
      if (q && !srv.name.toLowerCase().includes(q)) {
        return false;
      }
      if (priceFilter === 'under50' && !(srv.price_egp < 50)) {
        return false;
      }
      if (
        priceFilter === '50to500' &&
        !(srv.price_egp >= 50 && srv.price_egp <= 500)
      ) {
        return false;
      }
      if (priceFilter === 'over500' && !(srv.price_egp > 500)) {
        return false;
      }
      if (durationFilter !== 'all') {
        if (classifyDuration(srv.delivery_time) !== durationFilter) {
          return false;
        }
      }
      return true;
    });

    if (sortBy === 'cheapest') {
      return [...list].sort((a, b) => a.price_egp - b.price_egp || a.id - b.id);
    }
    if (sortBy === 'expensive') {
      return [...list].sort((a, b) => b.price_egp - a.price_egp || a.id - b.id);
    }
    if (sortBy === 'fastest') {
      return [...list].sort(
        (a, b) =>
          estimateDeliveryMinutes(a.delivery_time) -
            estimateDeliveryMinutes(b.delivery_time) ||
          a.price_egp - b.price_egp
      );
    }
    return list;
  }, [
    catalog,
    activeSectionId,
    activeCategoryId,
    debouncedSearch,
    priceFilter,
    durationFilter,
    sortBy,
  ]);

  const visibleServices = useMemo(
    () => filteredServices.slice(0, visibleCount),
    [filteredServices, visibleCount]
  );

  const handleSelectSection = (secId: number | null) => {
    setActiveSectionId(secId);
    setActiveCategoryId(null);
    setVisibleCount(PAGE_SIZE);
    const params = new URLSearchParams();
    if (secId !== null) params.set('section', String(secId));
    if (searchInput.trim()) params.set('q', searchInput.trim());
    const qs = params.toString();
    onNavigate(qs ? `/services?${qs}` : '/services');
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setPriceFilter('all');
    setDurationFilter('all');
    setSortBy('default');
    setActiveCategoryId(null);
    setVisibleCount(PAGE_SIZE);
  };

  const scrollSectionsBy = (delta: number) => {
    if (!sectionsStripRef.current) return;
    sectionsStripRef.current.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="mx-auto max-w-7xl overflow-x-hidden px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header Summary */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            {activeSection && (
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--link-and-active)]">
                <ServiceCategoryIcon
                  name={activeSection.icon}
                  className="h-5 w-5"
                />
              </div>
            )}
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--ink)]">
              {activeSection ? activeSection.display_name_ar : 'خدماتنا'}
            </h1>
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            {activeSection
              ? activeSection.tagline_ar
              : 'كل خدمات السوفت وير للفنيين في مكان واحد'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!loading && catalog && !selectedService && (
            <p className="text-xs sm:text-sm font-medium text-[var(--text-muted)] tabular-nums">
              إجمالي النتائج:{' '}
              <span className="font-bold text-[var(--ink)]">
                {filteredServices.length.toLocaleString('en-US')}
              </span>{' '}
              خدمة
            </p>
          )}
          <button
            type="button"
            onClick={() => onNavigate('/vulnerabilities')}
            className="cursor-pointer inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)] transition-colors"
          >
            <span>الثغرات</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/track')}
            className="cursor-pointer inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--link-and-active)] hover:border-[var(--brand)] transition-colors"
          >
            <Search className="h-3.5 w-3.5" />
            <span>تتبع طلب سابق</span>
          </button>
        </div>
      </div>

      {selectedService ? (
        <GuestOrderCheckout
          service={selectedService}
          section={sectionsMap.get(selectedService.section_id) ?? null}
          onBack={() => setSelectedService(null)}
          onNavigate={onNavigate}
        />
      ) : (
        <>
          {/* Horizontal Section Strip */}
          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollSectionsBy(240)}
              aria-label="التمرير لليمين في الأقسام"
              className="cursor-pointer inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)] transition-colors"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="relative min-w-0 flex-1">
              <div
                ref={sectionsStripRef}
                className="no-scrollbar flex items-center gap-2 overflow-x-auto py-1"
              >
                <button
                  type="button"
                  onClick={() => handleSelectSection(null)}
                  className={`cursor-pointer inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
                    activeSectionId === null
                      ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span>كل الأقسام</span>
                </button>

                {(catalog?.sections ?? []).map((sec) => {
                  const active = activeSectionId === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => handleSelectSection(sec.id)}
                      className={`cursor-pointer inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
                        active
                          ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]'
                          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <ServiceCategoryIcon
                        name={sec.icon}
                        className="h-4 w-4 shrink-0 text-[var(--link-and-active)]"
                      />
                      <span>{sec.display_name_ar}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => scrollSectionsBy(-240)}
              aria-label="التمرير لليسار في الأقسام"
              className="cursor-pointer inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)] transition-colors"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          </div>

          {/* Subcategories Strip */}
          {subcategories.length > 0 && (
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setActiveCategoryId(null);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`cursor-pointer inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                  activeCategoryId === null
                    ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--ink)]'
                }`}
              >
                كل التصنيفات الفرعية
              </button>
              {subcategories.map((cat) => {
                const active = activeCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setActiveCategoryId(cat.id);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`cursor-pointer inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <span dir="auto">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Search, Price Filter, Duration Filter & Sort */}
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3 shadow-[var(--shadow)]">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
              <div className="relative lg:col-span-5">
                <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="ابحث باسم الخدمة أو الأداة..."
                  aria-label="ابحث في الخدمات"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-10 pl-4 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>

              <select
                value={priceFilter}
                onChange={(e) => {
                  setPriceFilter(
                    e.target.value as 'all' | 'under50' | '50to500' | 'over500'
                  );
                  setVisibleCount(PAGE_SIZE);
                }}
                aria-label="فلتر السعر"
                className="min-h-[44px] lg:col-span-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                <option value="all">كل الأسعار</option>
                <option value="under50">أقل من 50 ج.م</option>
                <option value="50to500">50 – 500 ج.م</option>
                <option value="over500">أكثر من 500 ج.م</option>
              </select>

              <select
                value={durationFilter}
                onChange={(e) => {
                  setDurationFilter(
                    e.target.value as 'all' | 'instant' | 'hours' | 'days'
                  );
                  setVisibleCount(PAGE_SIZE);
                }}
                aria-label="فلتر المدة"
                className="min-h-[44px] lg:col-span-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                <option value="all">كل المدد</option>
                <option value="instant">فوري</option>
                <option value="hours">ساعات</option>
                <option value="days">أيام</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(
                    e.target.value as
                      | 'default'
                      | 'cheapest'
                      | 'expensive'
                      | 'fastest'
                  );
                  setVisibleCount(PAGE_SIZE);
                }}
                aria-label="ترتيب الخدمات"
                className="min-h-[44px] lg:col-span-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                <option value="default">الترتيب الافتراضي</option>
                <option value="cheapest">الأرخص</option>
                <option value="expensive">الأغلى</option>
                <option value="fastest">الأسرع</option>
              </select>
            </div>
          </section>

          {/* Services Grid */}
          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 12 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[186px] rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] animate-pulse"
                />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-8 text-center text-[var(--danger)]">
              {error}
            </div>
          ) : filteredServices.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-4">
              <Sparkles className="mx-auto h-9 w-9 text-[var(--link-and-active)]" />
              <p className="text-base sm:text-lg font-bold text-[var(--ink)]">
                لا توجد خدمات مطابقة لاختيارات البحث الحالية
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="cursor-pointer inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-5 py-2.5 text-sm font-bold text-[var(--ink)] hover:border-[var(--brand)]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>إعادة ضبط الفلاتر</span>
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleServices.map((srv) => {
                  const sec = sectionsMap.get(srv.section_id);
                  const secIcon = sec?.icon || 'Wrench';
                  const displayDelivery = getDisplayDeliveryTime(srv.delivery_time);
                  const isInstant = classifyDuration(srv.delivery_time) === 'instant';

                  return (
                    <article
                      key={srv.id}
                      className="flex w-full flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] transition-colors hover:border-[var(--brand)]"
                    >
                      <div className="flex items-start gap-3">
                        <ServiceThumb
                          imageUrl={srv.image_url}
                          serviceName={srv.name}
                          sectionIcon={secIcon}
                        />
                        <h2
                          className="text-sm sm:text-base font-bold leading-snug text-[var(--ink)] line-clamp-2"
                          dir="auto"
                        >
                          {srv.name}
                        </h2>
                      </div>

                      <div className="mt-4 space-y-3 border-t border-[var(--divider)] pt-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-[var(--link-and-active)]">
                            {formatCardPriceEgp(srv.price_egp)}
                          </span>

                          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 text-xs text-[var(--text-muted)]">
                            {isInstant ? (
                              <Zap className="h-3.5 w-3.5 shrink-0 text-[var(--link-and-active)]" />
                            ) : (
                              <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                            )}
                            <span className="max-w-[140px] truncate" dir="auto">
                              {displayDelivery}
                            </span>
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedService(srv);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="cursor-pointer flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                        >
                          <span>طلب الخدمة</span>
                          <ArrowLeft className="h-4 w-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {visibleCount < filteredServices.length && (
                <div className="flex justify-center pt-4">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="cursor-pointer inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-7 py-3 text-sm font-bold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)] transition-colors"
                  >
                    <span>
                      تحميل المزيد (
                      {(filteredServices.length - visibleCount).toLocaleString(
                        'en-US'
                      )}{' '}
                      متبقية)
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
