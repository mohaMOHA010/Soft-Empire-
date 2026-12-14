import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Crown,
  Eye,
  Flame,
  Layers,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AnimatedCounter,
  CircuitBackdrop,
  ResilientImage,
} from '../components/MotionPrimitives';
import {
  BoardAccessBadge,
  BoardviewFadeUp,
  BoardviewsPaywallModal,
  BoardviewStaggerGrid,
  BoardviewStaggerItem,
  EmptyState,
  FilterChip,
  GlassCard,
  SectionHeader,
  SkeletonCard,
} from '../components/boardviews';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import type {
  BoardviewAccessStatus,
  BoardviewBrandItem,
  BoardviewModelCard,
  BoardviewSearchResponse,
  BoardviewsOverviewResponse,
} from '../types';

type BrandFilterMode = 'all' | 'egypt_popular' | 'other' | string;

export function BoardviewsBrandsPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const reduceMotion = useReducedMotion();
  const { firebaseUser, getToken } = useAuth();
  const [overview, setOverview] = useState<BoardviewsOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accessStatus, setAccessStatus] = useState<BoardviewAccessStatus | null>(null);
  const [paywallOpen, setPaywallOpen] = useState(false);

  const [filterMode, setFilterMode] = useState<BrandFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<BoardviewSearchResponse>({
    brands: [],
    models: [],
  });

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const latestStripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const token = firebaseUser ? await getToken().catch(() => null) : null;
        const status = await apiRequest<BoardviewAccessStatus>(
          '/api/boardviews/access-status',
          { token }
        );
        setAccessStatus(status);
      } catch {
        // Ignore silent status check
      }
    })();
  }, [firebaseUser, getToken]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<BoardviewsOverviewResponse>(
        '/api/boardviews/overview'
      );
      setOverview(data);
      setError(null);
      applySeoMetadata({
        title: 'مخططات الهواتف المحمولة (Boardviews) | Soft Empire (إمبراطورية السوفت)',
        description:
          'مكتبة مخططات الهواتف المحمولة (Boardviews) لأشهر الماركات: Samsung وXiaomi وOppo وRealme وInfinix وTecno وiPhone مع قيم الممانعات وتتبع المسارات.',
        path: '/boardviews',
        structuredData: {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'مخططات الهواتف المحمولة - Soft Empire (إمبراطورية السوفت)',
          description:
            'دليل مخططات الهواتف الذكية، مسارات الشحن والباور، وقراءات الممانعات للفنيين.',
          inLanguage: 'ar',
        },
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر تحميل مكتبة مخططات الهواتف'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    applySeoMetadata({
      title: 'مخططات الهواتف المحمولة (Boardviews) | Soft Empire (إمبراطورية السوفت)',
      description:
        'مكتبة مخططات الهواتف المحمولة (Boardviews) لأشهر الماركات في مصر والشرق الأوسط.',
      path: '/boardviews',
    });
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults({ brands: [], models: [] });
      setSearchLoading(false);
      return;
    }

    let cancelled = false;
    setSearchLoading(true);
    const timer = window.setTimeout(() => {
      apiRequest<BoardviewSearchResponse>(
        `/api/boardviews/search?q=${encodeURIComponent(trimmed)}`
      )
        .then((res) => {
          if (cancelled) return;
          setSearchResults(res);
        })
        .catch(() => {
          if (cancelled) return;
          setSearchResults({ brands: [], models: [] });
        })
        .finally(() => {
          if (!cancelled) setSearchLoading(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const brands = overview?.brands ?? [];

  const azLetters = useMemo(() => {
    const letters = Array.from(
      new Set(
        brands.map((b) =>
          (b.nameEn || b.name || '').trim().charAt(0).toUpperCase()
        )
      )
    ).filter(Boolean);
    return letters.sort();
  }, [brands]);

  const filteredBrands = useMemo(() => {
    if (filterMode === 'all') return brands;
    if (filterMode === 'egypt_popular') {
      return brands.filter((b) => b.isEgyptPopular);
    }
    if (filterMode === 'other') {
      return brands.filter((b) => !b.isEgyptPopular);
    }
    if (filterMode.startsWith('letter:')) {
      const targetLetter = filterMode.replace('letter:', '');
      return brands.filter(
        (b) =>
          (b.nameEn || b.name || '').trim().charAt(0).toUpperCase() ===
          targetLetter
      );
    }
    return brands;
  }, [brands, filterMode]);

  const egyptPopularBrands = useMemo(
    () => filteredBrands.filter((b) => b.isEgyptPopular),
    [filteredBrands]
  );

  const otherBrands = useMemo(
    () => filteredBrands.filter((b) => !b.isEgyptPopular),
    [filteredBrands]
  );

  const scrollLatestStrip = (direction: 'prev' | 'next') => {
    if (!latestStripRef.current) return;
    const delta = direction === 'next' ? -340 : 340;
    latestStripRef.current.scrollBy({
      left: delta,
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  };

  const hasDropdownResults =
    searchResults.brands.length > 0 || searchResults.models.length > 0;

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[var(--divider)] py-14 sm:py-20">
        <CircuitBackdrop />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <BoardviewFadeUp className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--link-and-active)]">
              <Cpu className="h-3.5 w-3.5" />
              <span>مكتبة هندسية احترافية لفنيي الصيانة</span>
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-5xl">
              مخططات الهواتف المحمولة
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
              وصول سريع إلى ملفات البورد فيو، مسارات التغذية والشحن، وقيم الممانعات لأشهر الهواتف الذكية في مصر والشرق الأوسط.
            </p>
          </BoardviewFadeUp>

          {/* Large Hero Search Bar with Instant Dropdown */}
          <div
            ref={searchContainerRef}
            className="relative z-40 mx-auto mt-8 max-w-2xl"
          >
            <div className="relative">
              <Search
                className="pointer-events-none absolute right-5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--link-and-active)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="ابحث بالماركة أو الموديل أو المعالج (مثال: Samsung A55, iPhone 15, Snapdragon)..."
                aria-label="ابحث في الماركات والموديلات"
                className="h-14 w-full rounded-[20px] border border-[var(--border)] bg-[var(--surface)] pr-14 pl-12 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] shadow-[var(--shadow)] transition focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/25 sm:h-16 sm:text-base"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults({ brands: [], models: [] });
                  }}
                  aria-label="مسح البحث"
                  className="absolute left-4 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[var(--text-faint)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            {searchOpen && searchQuery.trim() !== '' && (
              <div className="absolute right-0 left-0 top-full mt-2.5 overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
                {searchLoading ? (
                  <div className="px-5 py-6 text-center text-sm text-[var(--text-muted)]">
                    جاري البحث في قاعدة المخططات...
                  </div>
                ) : !hasDropdownResults ? (
                  <div className="px-5 py-6 text-center text-sm text-[var(--text-muted)]">
                    لم يتم العثور على ماركة أو موديل مطابق لعبارة «{searchQuery}»
                  </div>
                ) : (
                  <div className="max-h-[380px] overflow-y-auto divide-y divide-[var(--divider)]">
                    {searchResults.brands.length > 0 && (
                      <div className="p-3">
                        <p className="px-2 pb-2 text-xs font-semibold text-[var(--link-and-active)]">
                          الماركات المطابقة
                        </p>
                        <div className="space-y-1">
                          {searchResults.brands.map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                onNavigate(`/boardviews/${b.slug}`);
                              }}
                              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-right transition hover:bg-[var(--surface-muted)]"
                            >
                              <div className="flex items-center gap-3">
                                <div className="se-logo-frame flex h-9 w-9 shrink-0 items-center justify-center">
                                  <img
                                    src={b.logoUrl}
                                    alt={b.nameAr}
                                    loading="lazy"
                                    decoding="async"
                                    className="h-full w-full object-contain"
                                  />
                                </div>
                                <div>
                                  <span className="text-sm font-bold text-[var(--ink)]">
                                    {b.nameAr}
                                  </span>
                                  <span className="mr-2 text-xs text-[var(--text-muted)]">
                                    {b.nameEn || b.name}
                                  </span>
                                </div>
                              </div>
                              <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                                {b.modelsCount ?? 0} موديل
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {searchResults.models.length > 0 && (
                      <div className="p-3">
                        <p className="px-2 pb-2 text-xs font-semibold text-[var(--link-and-active)]">
                          الموديلات المطابقة
                        </p>
                        <div className="space-y-1">
                          {searchResults.models.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                onNavigate(`/boardviews/${m.brandSlug}/${m.slug}`);
                              }}
                              className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-right transition hover:bg-[var(--surface-muted)]"
                            >
                              <div className="min-w-0">
                                <div
                                  className="truncate text-sm font-bold text-[var(--ink)]"
                                  dir="ltr"
                                >
                                  {m.name}
                                </div>
                                <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                                  <span>{m.brandNameAr}</span>
                                  <span>·</span>
                                  <span dir="ltr">{m.chipset}</span>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <span className="font-mono text-xs text-[var(--link-and-active)] tabular-nums">
                                  {m.year}
                                </span>
                                <ArrowLeft className="h-4 w-4 text-[var(--text-faint)]" />
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Animated Counters */}
          <div className="mx-auto mt-10 grid max-w-3xl grid-cols-3 gap-3 sm:gap-5">
            <div className="bv-glass-surface rounded-[20px] px-4 py-4 text-center sm:px-6 sm:py-5">
              <div className="text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
                <AnimatedCounter target={overview?.stats.brandsCount ?? 12} />
              </div>
              <p className="mt-1 text-xs font-medium text-[var(--text-muted)] sm:text-sm">
                ماركة عالمية
              </p>
            </div>
            <div className="bv-glass-surface rounded-[20px] px-4 py-4 text-center sm:px-6 sm:py-5">
              <div className="text-2xl font-extrabold text-[var(--link-and-active)] sm:text-3xl">
                <AnimatedCounter
                  target={overview?.stats.modelsCount ?? 112}
                  suffix="+"
                />
              </div>
              <p className="mt-1 text-xs font-medium text-[var(--text-muted)] sm:text-sm">
                موديل مدعوم
              </p>
            </div>
            <div className="bv-glass-surface rounded-[20px] px-4 py-4 text-center sm:px-6 sm:py-5">
              <div className="text-2xl font-extrabold text-[var(--brand)] sm:text-3xl">
                <AnimatedCounter
                  target={overview?.stats.boardsCount ?? 210}
                  suffix="+"
                />
              </div>
              <p className="mt-1 text-xs font-medium text-[var(--text-muted)] sm:text-sm">
                ملف بورد فيو
              </p>
            </div>
          </div>

          {/* Subscription / Quota / Demo Quick Strip */}
          <div className="mx-auto mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => setPaywallOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-2 font-extrabold text-[var(--warning)] transition hover:opacity-90"
            >
              <Crown className="h-4 w-4" />
              <span>
                {accessStatus?.activeSubscription
                  ? `باقتك: ${accessStatus.activeSubscription.planName}`
                  : 'باقات الاشتراك وفتح جميع المخططات'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/boardviews/viewer/demo-s24-ultra')}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--brand)]/35 bg-[var(--surface-muted)] px-4 py-2 font-bold text-[var(--link-and-active)] transition hover:border-[var(--brand)]"
            >
              <Sparkles className="h-4 w-4" />
              <span>جرّب العارض التفاعلي مجاناً</span>
            </button>

            {firebaseUser && (
              <button
                type="button"
                onClick={() => onNavigate('/dashboard?tab=subscriptions')}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-bold text-[var(--ink)] transition hover:border-[var(--brand)]"
              >
                <span>اشتراكاتي والمفضلة</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Sticky A-Z & Popular Quick Filter Row */}
      <div className="sticky top-[68px] z-30 border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-7xl items-center gap-2.5 overflow-x-auto px-4 py-3 sm:px-6 lg:px-8 no-scrollbar">
          <FilterChip
            label="الكل"
            active={filterMode === 'all'}
            count={brands.length}
            onClick={() => setFilterMode('all')}
          />
          <FilterChip
            label="الأكثر انتشارًا في مصر"
            active={filterMode === 'egypt_popular'}
            count={brands.filter((b) => b.isEgyptPopular).length}
            icon={<Flame className="h-3.5 w-3.5" />}
            onClick={() => setFilterMode('egypt_popular')}
          />
          <FilterChip
            label="ماركات عالمية أخرى"
            active={filterMode === 'other'}
            count={brands.filter((b) => !b.isEgyptPopular).length}
            onClick={() => setFilterMode('other')}
          />

          <div
            className="mx-1 h-5 w-px shrink-0 bg-[var(--divider)]"
            aria-hidden="true"
          />

          <div className="flex items-center gap-1.5" dir="ltr">
            {azLetters.map((letter) => {
              const modeKey = `letter:${letter}`;
              const active = filterMode === modeKey;
              return (
                <button
                  key={letter}
                  type="button"
                  onClick={() =>
                    setFilterMode(active ? 'all' : modeKey)
                  }
                  aria-pressed={active}
                  className={`h-8 w-8 shrink-0 rounded-lg border font-mono text-xs font-bold transition ${
                    active
                      ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl space-y-16 px-4 py-12 sm:px-6 lg:px-8">
        {/* Brands Grid Section */}
        <section className="space-y-8">
          <SectionHeader
            eyebrow="كتالوج الشركات المصنعة"
            title="اختر ماركة الهاتف"
            subtitle="تصفح المخططات مرتبة حسب الماركات الأكثر تداولاً في مراكز الصيانة المصرية."
          />

          {loading ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {Array.from({ length: 12 }).map((_, idx) => (
                <SkeletonCard key={idx} />
              ))}
            </div>
          ) : error ? (
            <EmptyState
              title="تعذر تحميل قائمة الماركات"
              description={error}
              actionLabel="إعادة المحاولة"
              onAction={loadOverview}
            />
          ) : filteredBrands.length === 0 ? (
            <EmptyState
              title="لا توجد ماركات مطابقة لهذا الفلتر"
              description="يمكنك إعادة عرض جميع الماركات الاثنتي عشرة المتوفرة في المكتبة."
              actionLabel="عرض جميع الماركات"
              onAction={() => setFilterMode('all')}
            />
          ) : filterMode === 'all' ? (
            <div className="space-y-10">
              {/* Group 1: Most Popular in Egypt */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--link-and-active)]">
                  <Flame className="h-4 w-4" />
                  <span>الأكثر انتشارًا في مصر</span>
                </div>
                <BoardviewStaggerGrid className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
                  {egyptPopularBrands.map((brand) => (
                    <BoardviewStaggerItem key={brand.id}>
                      <BrandCard brand={brand} onNavigate={onNavigate} />
                    </BoardviewStaggerItem>
                  ))}
                </BoardviewStaggerGrid>
              </div>

              {/* Group 2: Rest of the Brands */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-muted)]">
                  <Layers className="h-4 w-4 text-[var(--brand)]" />
                  <span>ماركات عالمية أخرى</span>
                </div>
                <BoardviewStaggerGrid className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
                  {otherBrands.map((brand) => (
                    <BoardviewStaggerItem key={brand.id}>
                      <BrandCard brand={brand} onNavigate={onNavigate} />
                    </BoardviewStaggerItem>
                  ))}
                </BoardviewStaggerGrid>
              </div>
            </div>
          ) : (
            <BoardviewStaggerGrid className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {filteredBrands.map((brand) => (
                <BoardviewStaggerItem key={brand.id}>
                  <BrandCard brand={brand} onNavigate={onNavigate} />
                </BoardviewStaggerItem>
              ))}
            </BoardviewStaggerGrid>
          )}
        </section>

        {/* Latest Added Schematics (Horizontal Scroll Cards) */}
        {!loading && overview && overview.latestModels.length > 0 && (
          <section className="space-y-6">
            <SectionHeader
              eyebrow="تحديثات المعمل"
              icon={<Sparkles className="h-3.5 w-3.5 text-[var(--link-and-active)]" />}
              title="أحدث المخططات المضافة"
              subtitle="أحدث إصدارات الهواتف الذكية المضافة بممانعاتها الكاملة وطبقات البوردة."
              action={
                <div className="hidden items-center gap-2 sm:flex">
                  <button
                    type="button"
                    onClick={() => scrollLatestStrip('prev')}
                    aria-label="التمرير لليمين"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition hover:border-[var(--brand)] hover:text-[var(--ink)]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollLatestStrip('next')}
                    aria-label="التمرير لليسار"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition hover:border-[var(--brand)] hover:text-[var(--ink)]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
              }
            />

            <div
              ref={latestStripRef}
              className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory"
            >
              {overview.latestModels.map((model) => (
                <div
                  key={model.id}
                  className="w-[270px] shrink-0 snap-start sm:w-[295px]"
                >
                  <ModelPreviewCard model={model} onNavigate={onNavigate} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Most Viewed Section */}
        {!loading && overview && overview.mostViewedModels.length > 0 && (
          <section className="space-y-6">
            <SectionHeader
              eyebrow="الأكثر طلباً بين الفنيين"
              icon={<Eye className="h-3.5 w-3.5 text-[var(--link-and-active)]" />}
              title="الأكثر مشاهدة"
              subtitle="المخططات الأكثر استخداماً في تشخيص أعطال الباور والشحن والشبكة."
            />

            <BoardviewStaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {overview.mostViewedModels.map((model) => (
                <BoardviewStaggerItem key={model.id}>
                  <ModelPreviewCard
                    model={model}
                    onNavigate={onNavigate}
                    showViews
                  />
                </BoardviewStaggerItem>
              ))}
            </BoardviewStaggerGrid>
          </section>
        )}
      </div>

      <BoardviewsPaywallModal
        open={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        onNavigate={onNavigate}
        accessStatus={accessStatus}
        onAccessUpdated={(next) => setAccessStatus(next)}
      />
    </div>
  );
}

function BrandCard({
  brand,
  onNavigate,
}: {
  brand: BoardviewBrandItem;
  onNavigate: (path: string) => void;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.button
      type="button"
      onClick={() => onNavigate(`/boardviews/${brand.slug}`)}
      whileHover={reduceMotion ? undefined : { y: -4 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="group bv-glass-surface relative flex h-full w-full flex-col items-center justify-between overflow-hidden rounded-[20px] p-5 text-center transition-[border-color,box-shadow] duration-200 hover:border-[var(--brand)]"
    >
      {/* Large Brand Logo inside white rounded frame for contrast in both modes */}
      <div className="se-logo-frame relative mt-1 flex h-20 w-20 items-center justify-center rounded-2xl p-2.5 transition-transform duration-200 group-hover:scale-[1.03]">
        <ResilientImage
          src={brand.logoUrl}
          alt={brand.nameAr}
          className="h-full w-full rounded-xl object-contain"
        />
      </div>

      {/* Arabic + English Name */}
      <div className="relative mt-4 space-y-0.5">
        <h3 className="text-base font-extrabold text-[var(--ink)] transition-colors group-hover:text-[var(--link-and-active)]">
          {brand.nameAr}
        </h3>
        <p className="font-mono text-xs font-medium tracking-wide text-[var(--text-muted)]">
          {brand.nameEn || brand.name}
        </p>
      </div>

      {/* Models Count Footer */}
      <div className="relative mt-4 flex w-full items-center justify-center gap-1.5 border-t border-[var(--divider)] pt-3 text-xs font-semibold text-[var(--text-muted)]">
        <span
          className="h-1.5 w-1.5 rounded-full bg-[var(--brand)]"
          aria-hidden="true"
        />
        <span className="font-mono tabular-nums text-[var(--ink)]">
          {brand.modelsCount ?? 0}
        </span>
        <span className="text-[var(--text-muted)]">موديل</span>
      </div>
    </motion.button>
  );
}

function ModelPreviewCard({
  model,
  onNavigate,
  showViews = false,
}: {
  model: BoardviewModelCard;
  onNavigate: (path: string) => void;
  showViews?: boolean;
}) {
  return (
    <GlassCard
      hoverable
      padding="none"
      onClick={() => onNavigate(`/boardviews/${model.brandSlug}/${model.slug}`)}
      className="group flex h-full flex-col overflow-hidden"
    >
      <div className="relative h-32 overflow-hidden border-b border-[var(--divider)] bg-[var(--surface-muted)]">
        <ResilientImage
          src={model.imageUrl}
          alt={model.name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
        />
        <div className="absolute top-3 right-3">
          <BoardAccessBadge level={model.accessLevel || 'free'} />
        </div>
        <span className="absolute bottom-2.5 left-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--link-and-active)] tabular-nums">
          {model.year}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--text-muted)]">
              {model.brandNameAr} · {model.series}
            </span>
          </div>
          <h3
            className="mt-1.5 line-clamp-1 text-sm font-extrabold text-[var(--ink)] transition-colors group-hover:text-[var(--link-and-active)]"
            dir="ltr"
          >
            {model.name}
          </h3>
          <p className="mt-1 line-clamp-1 font-mono text-xs text-[var(--text-muted)]" dir="ltr">
            {model.chipset}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[var(--divider)] pt-3 text-xs text-[var(--text-muted)]">
          <span>
            {showViews && model.viewsCount ? (
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[var(--text-muted)]">
                <Eye className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
                {model.viewsCount}
              </span>
            ) : (
              <span className="font-mono tabular-nums text-[var(--text-muted)]">
                {model.boardsCount} لوحة
              </span>
            )}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--link-and-active)]">
            <span>استعراض</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </GlassCard>
  );
}
