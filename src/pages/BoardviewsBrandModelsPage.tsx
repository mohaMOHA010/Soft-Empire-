import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Cpu,
  Heart,
  Layers,
  LayoutGrid,
  List,
  Lock,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { CircuitBackdrop, ResilientImage } from '../components/MotionPrimitives';
import {
  Badge,
  BoardviewFadeUp,
  BoardviewStaggerGrid,
  BoardviewStaggerItem,
  Breadcrumb,
  EmptyState,
  FilterChip,
  GlassCard,
  SearchBar,
  SkeletonCard,
} from '../components/boardviews';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import type {
  BoardviewFavorite,
  BrandModelItem,
  BrandModelsResponse,
} from '../types';

const PAGE_SIZE = 6;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

type SortOption = 'latest' | 'popular' | 'alpha';
type ViewMode = 'grid' | 'list';

export function BoardviewsBrandModelsPage({
  brandSlug,
  onNavigate,
}: {
  brandSlug: string;
  onNavigate: (path: string) => void;
}) {
  const { firebaseUser, getToken } = useAuth();
  const { showToast } = useToast();

  const [data, setData] = useState<BrandModelsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [selectedSeries, setSelectedSeries] = useState('all');
  const [selectedYear, setSelectedYear] = useState('all');
  const [selectedChipset, setSelectedChipset] = useState('all');
  const [sortBy, setSortBy] = useState<SortOption>('latest');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [collapsedSeries, setCollapsedSeries] = useState<Record<string, boolean>>({});
  const [favoriteModelIds, setFavoriteModelIds] = useState<Set<number>>(new Set());
  const [togglingFavId, setTogglingFavId] = useState<number | null>(null);

  // Reset filters when brand changes
  useEffect(() => {
    setSearch('');
    setSelectedSeries('all');
    setSelectedYear('all');
    setSelectedChipset('all');
    setSortBy('latest');
    setVisibleCount(PAGE_SIZE);
    setCollapsedSeries({});
  }, [brandSlug]);

  // Fetch brand models whenever filters or sort change
  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (selectedSeries !== 'all') params.set('series', selectedSeries);
    if (selectedYear !== 'all') params.set('year', selectedYear);
    if (selectedChipset !== 'all') params.set('chipset', selectedChipset);
    params.set('sort', sortBy);

    apiRequest<BrandModelsResponse>(
      `/api/boardviews/brands/${encodeURIComponent(brandSlug)}/models?${params.toString()}`
    )
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
        setVisibleCount(PAGE_SIZE);
        applySeoMetadata({
          title: `مخططات ${res.brand.nameAr} (${res.brand.nameEn || res.brand.name}) | Soft Empire (إمبراطورية السوفت)`,
          description: `تصفح ${res.totalModelsCount} موديل من مخططات ${res.brand.nameAr} (${res.brand.nameEn || res.brand.name}) مرتبة حسب السلسلة والمعالج وسنة الإصدار مع عارض بورد فيو تفاعلي.`,
          path: `/boardviews/${res.brand.slug}`,
          image: res.brand.logoUrl,
          structuredData: {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `مخططات هواتف ${res.brand.nameAr}`,
            description: `دليل مخططات وبورد فيو هواتف ${res.brand.nameAr} (${res.brand.nameEn || res.brand.name}).`,
            inLanguage: 'ar',
          },
        });
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل موديلات الماركة');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [brandSlug, search, selectedSeries, selectedYear, selectedChipset, sortBy]);

  // Load user favorites if signed in
  useEffect(() => {
    let active = true;
    async function loadFavorites() {
      if (!firebaseUser) {
        setFavoriteModelIds(new Set());
        return;
      }
      try {
        const token = await getToken();
        if (!token) return;
        const favs = await apiRequest<BoardviewFavorite[]>('/api/boardviews/favorites', {
          token,
        });
        if (!active) return;
        setFavoriteModelIds(new Set(favs.map((f) => f.modelId)));
      } catch {
        // Ignore silent favorite fetch failure
      }
    }
    loadFavorites();
    return () => {
      active = false;
    };
  }, [firebaseUser, getToken]);

  const handleToggleFavorite = useCallback(
    async (e: React.MouseEvent, model: BrandModelItem) => {
      e.stopPropagation();
      if (!firebaseUser) {
        showToast('سجّل الدخول لحفظ الموديلات في المفضلة والوصول السريع إليها.', 'info');
        return;
      }
      if (togglingFavId === model.id) return;
      setTogglingFavId(model.id);

      const wasFavorited = favoriteModelIds.has(model.id);
      setFavoriteModelIds((prev) => {
        const next = new Set(prev);
        if (wasFavorited) next.delete(model.id);
        else next.add(model.id);
        return next;
      });

      try {
        const token = await getToken();
        if (!token) throw new Error('يرجى تسجيل الدخول أولاً');
        const res = await apiRequest<{ favorited: boolean }>('/api/boardviews/favorites', {
          method: 'POST',
          token,
          body: {
            modelId: model.id,
            boardId: model.primaryBoardId ?? null,
          },
        });
        showToast(
          res.favorited
            ? `تمت إضافة ${model.displayName} إلى المفضلة`
            : `تمت إزالة ${model.displayName} من المفضلة`,
          'success'
        );
      } catch {
        // Revert optimistic update
        setFavoriteModelIds((prev) => {
          const next = new Set(prev);
          if (wasFavorited) next.add(model.id);
          else next.delete(model.id);
          return next;
        });
        showToast('تعذر تحديث المفضلة حالياً', 'error');
      } finally {
        setTogglingFavId(null);
      }
    },
    [firebaseUser, favoriteModelIds, getToken, showToast, togglingFavId]
  );

  const allModels = data?.models ?? [];
  const visibleModels = useMemo(
    () => allModels.slice(0, visibleCount),
    [allModels, visibleCount]
  );

  // Group visible models by series while keeping sort order
  const seriesGroups = useMemo(() => {
    const map = new Map<string, BrandModelItem[]>();
    for (const model of visibleModels) {
      const key = model.series || 'عام';
      const list = map.get(key) ?? [];
      list.push(model);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([series, items]) => ({
      series,
      items,
      totalInSeries: allModels.filter((m) => (m.series || 'عام') === series).length,
    }));
  }, [visibleModels, allModels]);

  // Track available starting letters across all matching models
  const letterToFirstModel = useMemo(() => {
    const map = new Map<string, BrandModelItem>();
    for (const m of allModels) {
      const ch = m.displayName.trim().charAt(0).toUpperCase();
      if (ch && !map.has(ch)) {
        map.set(ch, m);
      }
    }
    return map;
  }, [allModels]);

  const handleJumpToLetter = (letter: string) => {
    const targetModel = letterToFirstModel.get(letter);
    if (!targetModel) return;
    const targetIdx = allModels.findIndex((m) => m.id === targetModel.id);
    if (targetIdx >= visibleCount) {
      setVisibleCount(targetIdx + PAGE_SIZE);
    }
    setCollapsedSeries((prev) => ({
      ...prev,
      [targetModel.series]: false,
    }));
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        const el = document.getElementById(`bv-model-${targetModel.id}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 60);
    });
  };

  const toggleSeriesCollapse = (series: string) => {
    setCollapsedSeries((prev) => ({
      ...prev,
      [series]: !prev[series],
    }));
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    selectedSeries !== 'all' ||
    selectedYear !== 'all' ||
    selectedChipset !== 'all';

  const resetFilters = () => {
    setSearch('');
    setSelectedSeries('all');
    setSelectedYear('all');
    setSelectedChipset('all');
    setSortBy('latest');
  };

  const brand = data?.brand;
  const accent = brand?.accentColor || '#2F6BFF';

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      {/* Brand Header Section */}
      <section className="relative overflow-hidden border-b border-[var(--divider)] py-10 sm:py-14">
        <CircuitBackdrop />

        <div className="relative mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/' },
              { label: 'مخططات الهواتف', href: '/boardviews' },
              { label: brand ? brand.nameEn || brand.name : brandSlug },
            ]}
            onNavigate={onNavigate}
          />

          {loading && !data ? (
            <div className="bv-glass-surface flex items-center gap-5 rounded-[20px] p-6">
              <div className="h-20 w-20 rounded-2xl bg-[var(--surface-muted)]" />
              <div className="space-y-3 flex-1">
                <div className="h-7 w-56 rounded-lg bg-[var(--surface-muted)]" />
                <div className="h-4 w-80 max-w-full rounded-lg bg-[var(--surface-muted)] opacity-70" />
              </div>
            </div>
          ) : brand ? (
            <BoardviewFadeUp>
              <div className="bv-glass-surface flex flex-col justify-between gap-6 rounded-[20px] p-6 sm:flex-row sm:items-center sm:p-8">
                <div className="flex items-center gap-5">
                  <div className="se-logo-frame flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl p-2.5">
                    <ResilientImage
                      src={brand.logoUrl}
                      alt={brand.nameAr}
                      className="h-full w-full rounded-xl object-contain"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
                        مخططات {brand.nameAr}
                      </h1>
                      <span
                        className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--text-muted)]"
                        dir="ltr"
                      >
                        {brand.nameEn || brand.name}
                      </span>
                    </div>
                    <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
                      {brand.tagline}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-4 border-t border-[var(--divider)] pt-4 sm:border-t-0 sm:border-r sm:pt-0 sm:pr-6">
                  <div className="text-center">
                    <div className="font-mono text-2xl font-extrabold text-[var(--link-and-active)] tabular-nums">
                      {data.totalModelsCount}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">موديل متاح</div>
                  </div>
                  <div className="h-9 w-px bg-[var(--divider)]" aria-hidden="true" />
                  <div className="text-center">
                    <div className="font-mono text-2xl font-extrabold text-[var(--ink)] tabular-nums">
                      {data.seriesOptions.length}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">سلسلة هواتف</div>
                  </div>
                </div>
              </div>
            </BoardviewFadeUp>
          ) : null}
        </div>
      </section>

      {/* Main Content Area */}
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {/* Toolbar: Search, Series/Year/Chipset Filters, Sort, Grid/List Toggle */}
        <section className="bv-glass-surface space-y-4 rounded-[20px] p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder={`ابحث داخل ${brand?.nameAr ?? 'الماركة'} بالاسم أو رقم الموديل أو المعالج...`}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-5">
              <select
                value={selectedSeries}
                onChange={(e) => setSelectedSeries(e.target.value)}
                aria-label="تصفية حسب السلسلة"
                className="h-12 rounded-[16px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                <option value="all">كل السلاسل</option>
                {(data?.seriesOptions ?? []).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                aria-label="تصفية حسب سنة الإصدار"
                className="h-12 rounded-[16px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                <option value="all">كل السنوات</option>
                {(data?.yearOptions ?? []).map((yr) => (
                  <option key={yr} value={String(yr)}>
                    إصدار {yr}
                  </option>
                ))}
              </select>

              <select
                value={selectedChipset}
                onChange={(e) => setSelectedChipset(e.target.value)}
                aria-label="تصفية حسب المعالج"
                className="h-12 rounded-[16px] border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                <option value="all">كل المعالجات</option>
                {(data?.chipsetOptions ?? []).map((chip) => (
                  <option key={chip} value={chip}>
                    {chip}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:justify-end">
              {/* Grid / List Toggle */}
              <div
                className="inline-flex h-12 items-center rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-1"
                role="group"
                aria-label="تبديل طريقة العرض"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="عرض شبكي"
                  aria-pressed={viewMode === 'grid'}
                  className={`flex h-9 w-10 items-center justify-center rounded-xl transition ${
                    viewMode === 'grid'
                      ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E] shadow-[var(--shadow)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="عرض قائمة"
                  aria-pressed={viewMode === 'list'}
                  className={`flex h-9 w-10 items-center justify-center rounded-xl transition ${
                    viewMode === 'list'
                      ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E] shadow-[var(--shadow)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Sort Chips + Quick Series Chips + Results Counter */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--divider)] pt-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[var(--text-muted)]">الترتيب:</span>
              <FilterChip
                label="الأحدث"
                active={sortBy === 'latest'}
                onClick={() => setSortBy('latest')}
              />
              <FilterChip
                label="الأشهر"
                active={sortBy === 'popular'}
                onClick={() => setSortBy('popular')}
              />
              <FilterChip
                label="أبجدي"
                active={sortBy === 'alpha'}
                onClick={() => setSortBy('alpha')}
              />
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-[var(--text-muted)]">
                النتائج:{' '}
                <strong className="font-mono text-[var(--ink)] tabular-nums">
                  {allModels.length}
                </strong>{' '}
                موديل
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--link-and-active)] transition hover:border-[var(--brand)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>إعادة ضبط</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Models Directory + Side Alphabet Jump Bar */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
        ) : error ? (
          <EmptyState
            title="تعذر تحميل الموديلات"
            description={error}
            actionLabel="العودة للماركات"
            onAction={() => onNavigate('/boardviews')}
          />
        ) : allModels.length === 0 ? (
          <EmptyState
            title="لا توجد موديلات مطابقة للبحث"
            description="جرّب إزالة بعض الفلاتر أو البحث برقم طراز أو معالج مختلف."
            actionLabel="إظهار جميع الموديلات"
            onAction={resetFilters}
          />
        ) : (
          <div className="flex items-start gap-5">
            {/* Grouped Series Lists */}
            <div className="min-w-0 flex-1 space-y-10">
              {seriesGroups.map((group) => {
                const isCollapsed = Boolean(collapsedSeries[group.series]);
                return (
                  <section key={group.series} className="space-y-4">
                    {/* Collapsible Sticky Series Header */}
                    <div className="sticky top-[68px] z-20 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow)]">
                      <button
                        type="button"
                        onClick={() => toggleSeriesCollapse(group.series)}
                        aria-expanded={!isCollapsed}
                        className="flex w-full items-center justify-between gap-3 text-right"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className="h-2.5 w-2.5 rounded-full bg-[var(--brand)]"
                            style={accent ? { backgroundColor: accent } : undefined}
                            aria-hidden="true"
                          />
                          <h2
                            className="text-base font-extrabold text-[var(--ink)] sm:text-lg"
                            dir="ltr"
                          >
                            {group.series} Series
                          </h2>
                          <Badge
                            tone="cyan"
                            label={`${group.items.length} من ${group.totalInSeries} موديل`}
                          />
                        </div>

                        <ChevronDown
                          className={`h-5 w-5 text-[var(--text-muted)] transition-transform duration-200 ${
                            isCollapsed ? 'rotate-90' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {!isCollapsed &&
                      (viewMode === 'grid' ? (
                        <BoardviewStaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                          {group.items.map((model) => (
                            <BoardviewStaggerItem key={model.id}>
                              <ModelGridCard
                                model={model}
                                brandSlug={brandSlug}
                                isFavorite={favoriteModelIds.has(model.id)}
                                onToggleFavorite={handleToggleFavorite}
                                onNavigate={onNavigate}
                              />
                            </BoardviewStaggerItem>
                          ))}
                        </BoardviewStaggerGrid>
                      ) : (
                        <div className="space-y-3">
                          {group.items.map((model) => (
                            <ModelListRow
                              key={model.id}
                              model={model}
                              brandSlug={brandSlug}
                              isFavorite={favoriteModelIds.has(model.id)}
                              onToggleFavorite={handleToggleFavorite}
                              onNavigate={onNavigate}
                            />
                          ))}
                        </div>
                      ))}
                  </section>
                );
              })}

              {/* Load More Pagination */}
              <div className="flex flex-col items-center justify-center gap-3 pt-4">
                <p className="text-xs text-[var(--text-muted)]">
                  تم عرض{' '}
                  <span className="font-mono font-bold text-[var(--ink)] tabular-nums">
                    {visibleModels.length}
                  </span>{' '}
                  من أصل{' '}
                  <span className="font-mono font-bold text-[var(--ink)] tabular-nums">
                    {allModels.length}
                  </span>{' '}
                  موديل
                </p>

                {visibleCount < allModels.length && (
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="inline-flex items-center gap-2 rounded-2xl border border-[var(--brand)] bg-[var(--surface-muted)] px-7 py-3 text-sm font-bold text-[var(--ink)] transition hover:bg-[var(--brand)] hover:text-[var(--on-dark)] dark:hover:text-[#07100E]"
                  >
                    <span>
                      عرض المزيد (متبقي {allModels.length - visibleCount} موديل)
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Alphabet Jump Bar (Desktop Side Sticky Rail) */}
            <aside
              aria-label="الفهرس الأبجدي للموديلات"
              className="hidden lg:flex w-11 shrink-0 sticky top-24 flex-col items-center gap-0.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow)]"
              dir="ltr"
            >
              {ALPHABET.map((letter) => {
                const available = letterToFirstModel.has(letter);
                return (
                  <button
                    key={letter}
                    type="button"
                    disabled={!available}
                    onClick={() => handleJumpToLetter(letter)}
                    title={
                      available
                        ? `الانتقال إلى حرف ${letter}`
                        : `لا توجد موديلات تبدأ بحرف ${letter}`
                    }
                    className={`flex h-6 w-7 items-center justify-center rounded-md font-mono text-[11px] font-bold transition ${
                      available
                        ? 'text-[var(--link-and-active)] hover:bg-[var(--brand)] hover:text-[var(--on-dark)] dark:hover:text-[#07100E] cursor-pointer'
                        : 'text-[var(--text-faint)] opacity-50 cursor-default'
                    }`}
                  >
                    {letter}
                  </button>
                );
              })}
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

function ModelAccessBadge({ accessLevel }: { accessLevel: string }) {
  const isFree = accessLevel === 'free';
  return (
    <Badge
      tone={isFree ? 'cyan' : 'primary'}
      label={isFree ? 'مجاني' : 'مشترك'}
      icon={
        isFree ? (
          <Sparkles className="h-3 w-3" />
        ) : (
          <Lock className="h-3 w-3" />
        )
      }
    />
  );
}

function ModelGridCard({
  model,
  brandSlug,
  isFavorite,
  onToggleFavorite,
  onNavigate,
}: {
  model: BrandModelItem;
  brandSlug: string;
  isFavorite: boolean;
  onToggleFavorite: (e: React.MouseEvent, model: BrandModelItem) => void;
  onNavigate: (path: string) => void;
}) {
  return (
    <div id={`bv-model-${model.id}`}>
      <GlassCard
        hoverable
        padding="none"
        onClick={() => onNavigate(`/boardviews/${brandSlug}/${model.slug}`)}
        className="group flex h-full flex-col overflow-hidden"
      >
        <div className="relative h-40 overflow-hidden border-b border-[var(--divider)] bg-[var(--surface-muted)]">
          <ResilientImage
            src={model.imageUrl}
            alt={model.displayName}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />

          <div className="absolute top-3 right-3">
            <ModelAccessBadge accessLevel={model.accessLevel} />
          </div>

          <button
            type="button"
            onClick={(e) => onToggleFavorite(e, model)}
            aria-label={isFavorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
            aria-pressed={isFavorite}
            className={`absolute top-3 left-3 flex h-9 w-9 items-center justify-center rounded-xl border transition ${
              isFavorite
                ? 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--danger-border)] hover:text-[var(--danger)]'
            }`}
          >
            <Heart
              className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`}
            />
          </button>

          <span className="absolute bottom-2.5 left-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--link-and-active)] tabular-nums">
            {model.year}
          </span>
        </div>

        <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3
                  className="line-clamp-1 text-base font-extrabold text-[var(--ink)] transition-colors group-hover:text-[var(--link-and-active)]"
                  dir="ltr"
                >
                  {model.displayName}
                </h3>
                <p
                  className="mt-0.5 font-mono text-xs font-semibold text-[var(--text-muted)]"
                  dir="ltr"
                >
                  {model.modelNumber}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Badge
                tone="neutral"
                label={model.chipset}
                icon={<Cpu className="h-3 w-3 text-[var(--link-and-active)]" />}
                className="max-w-full truncate"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[var(--divider)] pt-3.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-muted)]">
              <Layers className="h-3.5 w-3.5 text-[var(--brand)]" />
              <span className="font-mono tabular-nums text-[var(--ink)]">{model.boardsCount}</span>
              <span className="text-[var(--text-muted)]">
                {model.boardsCount === 1 ? 'إصدار لوحة' : 'إصدارات لوحة'}
              </span>
            </span>

            <span className="inline-flex items-center gap-1 font-bold text-[var(--link-and-active)]">
              <span>عرض التفاصيل</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}

function ModelListRow({
  model,
  brandSlug,
  isFavorite,
  onToggleFavorite,
  onNavigate,
}: {
  model: BrandModelItem;
  brandSlug: string;
  isFavorite: boolean;
  onToggleFavorite: (e: React.MouseEvent, model: BrandModelItem) => void;
  onNavigate: (path: string) => void;
}) {
  return (
    <div id={`bv-model-${model.id}`}>
      <GlassCard
        hoverable
        padding="sm"
        onClick={() => onNavigate(`/boardviews/${brandSlug}/${model.slug}`)}
        className="group flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-4 min-w-0">
          <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]">
            <ResilientImage
              src={model.imageUrl}
              alt={model.displayName}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className="truncate text-base font-extrabold text-[var(--ink)] group-hover:text-[var(--link-and-active)]"
                dir="ltr"
              >
                {model.displayName}
              </h3>
              <span
                className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-xs text-[var(--ink)]"
                dir="ltr"
              >
                {model.modelNumber}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs text-[var(--text-muted)]">
              <span className="font-mono font-semibold text-[var(--link-and-active)] tabular-nums">
                {model.year}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-[var(--ink)]" dir="ltr">
                <Cpu className="h-3.5 w-3.5 text-[var(--brand)]" />
                {model.chipset}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Layers className="h-3.5 w-3.5 text-[var(--text-faint)]" />
                {model.boardsCount} لوحة
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[var(--divider)] pt-3 sm:border-t-0 sm:pt-0 shrink-0">
          <ModelAccessBadge accessLevel={model.accessLevel} />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => onToggleFavorite(e, model)}
              aria-label={isFavorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
              aria-pressed={isFavorite}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                isFavorite
                  ? 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--danger-border)] hover:text-[var(--danger)]'
              }`}
            >
              <Heart
                className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`}
              />
            </button>

            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-muted)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] transition group-hover:bg-[var(--brand)] group-hover:text-[var(--on-dark)] dark:group-hover:text-[#07100E]">
              <span>فتح</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
