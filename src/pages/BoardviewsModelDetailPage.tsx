import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Crown,
  FileCode2,
  HardDrive,
  Heart,
  History,
  Layers,
  Lock,
  MessageSquarePlus,
  Send,
  Share2,
  Sparkles,
  UserCheck,
  Zap,
} from 'lucide-react';
import { CircuitBackdrop, ResilientImage } from '../components/MotionPrimitives';
import {
  Badge,
  BoardAccessBadge,
  BoardStatusBadge,
  BoardviewFadeUp,
  BoardviewsPaywallModal,
  Breadcrumb,
  EmptyState,
  GlassCard,
  SectionHeader,
  SkeletonCard,
} from '../components/boardviews';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { GuideTab } from '../components/boardviews/GuideTab';
import { getGuideEntry } from '../data/boardviewGuides';
import { SYMPTOM_CHIPS_BY_MODEL } from '../content/teachingAr';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import type {
  BoardViewNote,
  BoardviewAccessStatus,
  BoardviewFavorite,
  BoardviewRecentView,
  EnrichedPhoneBoard,
  ModelDetailResponse,
} from '../types';

type DetailTab = 'overview' | 'boards' | 'notes' | 'related' | 'guide';

interface LocalRecentItem {
  id: number;
  slug: string;
  brandSlug: string;
  brandNameAr: string;
  displayName: string;
  modelNumber: string;
  year: number;
  imageUrl: string;
}

const RECENT_STORAGE_KEY = 'soft_empire_bv_recent_models_v1';
const NOTE_TAGS = [
  'PMIC / الباور',
  'الشحن والبيانات',
  'الشاشة والإضاءة',
  'الشبكة والواي فاي',
  'الصوت والحساسات',
  'عام',
];

function readLocalRecent(): LocalRecentItem[] {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalRecent(item: LocalRecentItem): LocalRecentItem[] {
  const existing = readLocalRecent().filter(
    (entry) => !(entry.brandSlug === item.brandSlug && entry.slug === item.slug)
  );
  const next = [item, ...existing].slice(0, 8);
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
  return next;
}

/** Board views arrive from the API as English tokens; show them in Arabic, keeping the token. */
const VIEW_AR: Record<string, string> = {
  Top: 'الوجه العلوي',
  Bottom: 'الوجه السفلي',
  Schematic: 'المخطط',
};

function viewLabel(v: string): string {
  const ar = VIEW_AR[v];
  return ar ? `${ar} (${v})` : v;
}

export function BoardviewsModelDetailPage({
  brandSlug,
  modelSlug,
  initialTab,
  initialPartCode,
  onNavigate,
}: {
  brandSlug: string;
  modelSlug: string;
  /** `?tab=guide` lets a search result open straight into the guide. */
  initialTab?: string;
  /** `?part=<code>` opens the parts table with that row already found. */
  initialPartCode?: string;
  onNavigate: (path: string) => void;
}) {
  const { firebaseUser, dbUser, getToken } = useAuth();
  const { showToast } = useToast();

  const [detail, setDetail] = useState<ModelDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const symptomChips = useMemo(
    () => SYMPTOM_CHIPS_BY_MODEL[`${brandSlug}/${modelSlug}`] ?? [],
    [brandSlug, modelSlug]
  );

  const openSymptom = (topicId: string) => {
    if (activeTab === 'guide') {
      // Already inside the guide: change the anchor and let the tab follow it.
      window.location.hash = `guide-${topicId}`;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      return;
    }
    onNavigate(`/boardviews/${brandSlug}/${modelSlug}?tab=guide#guide-${topicId}`);
  };

  const [activeTab, setActiveTab] = useState<DetailTab>(
    initialTab === 'guide' || initialTab === 'boards' || initialTab === 'notes' || initialTab === 'related'
      ? initialTab
      : 'overview'
  );

  const [isFavorite, setIsFavorite] = useState(false);
  const [favPending, setFavPending] = useState(false);

  const [notes, setNotes] = useState<BoardViewNote[]>([]);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteTag, setNoteTag] = useState(NOTE_TAGS[0]);
  const [noteContent, setNoteContent] = useState('');
  const [noteSubmitting, setNoteSubmitting] = useState(false);

  const [recentItems, setRecentItems] = useState<LocalRecentItem[]>([]);
  const [upgradeModalBoard, setUpgradeModalBoard] =
    useState<EnrichedPhoneBoard | null>(null);
  const [accessStatus, setAccessStatus] = useState<BoardviewAccessStatus | null>(
    null
  );

  const relatedCarouselRef = useRef<HTMLDivElement | null>(null);

  // A search result can point at `?tab=guide` while this page is already mounted
  // (the technician searches from the model page itself), so the prop has to be
  // followed, not just read once into the initial state.
  useEffect(() => {
    if (
      initialTab === 'guide' ||
      initialTab === 'boards' ||
      initialTab === 'notes' ||
      initialTab === 'related'
    ) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // A model only gets the «الدليل» tab when a translated guide exists for it.
  const guideEntry = useMemo(
    () => getGuideEntry(brandSlug, modelSlug),
    [brandSlug, modelSlug]
  );

  const loadAccessStatus = useCallback(async () => {
    try {
      const token = firebaseUser ? await getToken() : null;
      const status = await apiRequest<BoardviewAccessStatus>(
        '/api/boardviews/access-status',
        { token }
      );
      setAccessStatus(status);
    } catch {
      // Ignore silent status check errors
    }
  }, [firebaseUser, getToken]);

  useEffect(() => {
    loadAccessStatus();
  }, [loadAccessStatus]);

  // Load model detail
  useEffect(() => {
    let active = true;
    setLoading(true);
    setActiveTab(
      initialTab === 'guide' || initialTab === 'boards' || initialTab === 'notes' || initialTab === 'related'
        ? initialTab
        : 'overview'
    );

    apiRequest<ModelDetailResponse>(
      `/api/boardviews/brands/${encodeURIComponent(
        brandSlug
      )}/${encodeURIComponent(modelSlug)}`
    )
      .then((res) => {
        if (!active) return;
        setDetail(res);
        setNotes(res.notes ?? []);
        setError(null);
        applySeoMetadata({
          title: `مخطط ${res.model.displayName} (${res.model.modelNumber}) | Soft Empire (إمبراطورية السوفت)`,
          description: `مخطط البورد فيو ومسارات التغذية وقيم الممانعات لهاتف ${res.model.displayName} (${res.model.modelNumber}) بمعالج ${res.model.chipset} وآيسي الباور ${res.model.pmic}.`,
          path: `/boardviews/${res.brand.slug}/${res.model.slug}`,
          image: res.model.imageUrl,
          type: 'article',
          structuredData: {
            '@context': 'https://schema.org',
            '@type': 'TechArticle',
            headline: `مخطط هاتف ${res.model.displayName} (${res.model.modelNumber})`,
            description: `مسارات البوردة والممانعات وآيسيهات الشحن والباور لهاتف ${res.model.displayName}.`,
            about: {
              '@type': 'Product',
              name: res.model.displayName,
              brand: { '@type': 'Brand', name: res.brand.nameEn || res.brand.name },
              model: res.model.modelNumber,
            },
            inLanguage: 'ar',
          },
        });

        const updatedLocal = saveLocalRecent({
          id: res.model.id,
          slug: res.model.slug,
          brandSlug: res.brand.slug,
          brandNameAr: res.brand.nameAr,
          displayName: res.model.displayName,
          modelNumber: res.model.modelNumber,
          year: res.model.year,
          imageUrl: res.model.imageUrl,
        });
        setRecentItems(updatedLocal);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'تعذر تحميل تفاصيل الموديل'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [brandSlug, modelSlug]);

  // Sync favorite status & record recent view for authenticated users
  useEffect(() => {
    if (!detail || !firebaseUser) {
      setIsFavorite(false);
      return;
    }

    let cancelled = false;
    async function syncUserData() {
      try {
        const token = await getToken();
        if (!token || cancelled) return;

        // Record recent view in PostgreSQL
        await apiRequest('/api/boardviews/recent', {
          method: 'POST',
          token,
          body: {
            modelId: detail!.model.id,
            boardId: detail!.boards[0]?.id ?? null,
          },
        }).catch(() => {});

        const [favs, serverRecent] = await Promise.all([
          apiRequest<BoardviewFavorite[]>('/api/boardviews/favorites', { token }),
          apiRequest<BoardviewRecentView[]>('/api/boardviews/recent', { token }),
        ]);

        if (cancelled) return;
        setIsFavorite(favs.some((f) => f.modelId === detail!.model.id));

        if (serverRecent.length > 0) {
          const mapped: LocalRecentItem[] = serverRecent
            .filter((r) => r.model && r.brand)
            .map((r) => ({
              id: r.model!.id,
              slug: r.model!.slug,
              brandSlug: r.brand!.slug,
              brandNameAr: r.brand!.nameAr,
              displayName: r.model!.name.replace(/\s*\([^)]+\)\s*$/, ''),
              modelNumber: r.model!.slug.toUpperCase().slice(0, 10),
              year: r.model!.year,
              imageUrl: r.model!.imageUrl,
            }));
          if (mapped.length > 0) {
            setRecentItems((prev) => {
              const merged = [...prev];
              for (const item of mapped) {
                if (
                  !merged.some(
                    (x) => x.brandSlug === item.brandSlug && x.slug === item.slug
                  )
                ) {
                  merged.push(item);
                }
              }
              return merged.slice(0, 8);
            });
          }
        }
      } catch {
        // Ignore silent sync errors
      }
    }

    syncUserData();
    return () => {
      cancelled = true;
    };
  }, [detail, firebaseUser, getToken]);

  const handleToggleFavorite = useCallback(async () => {
    if (!detail) return;
    if (!firebaseUser) {
      showToast('سجّل الدخول لحفظ هذا الموديل في قائمتك المفضلة.', 'info');
      return;
    }
    if (favPending) return;
    setFavPending(true);
    const prev = isFavorite;
    setIsFavorite(!prev);
    try {
      const token = await getToken();
      if (!token) throw new Error('يرجى تسجيل الدخول');
      const res = await apiRequest<{ favorited: boolean }>(
        '/api/boardviews/favorites',
        {
          method: 'POST',
          token,
          body: {
            modelId: detail.model.id,
            boardId: detail.boards[0]?.id ?? null,
          },
        }
      );
      setIsFavorite(res.favorited);
      showToast(
        res.favorited
          ? `تمت إضافة ${detail.model.displayName} للمفضلة`
          : `تمت إزالة ${detail.model.displayName} من المفضلة`,
        'success'
      );
    } catch {
      setIsFavorite(prev);
      showToast('تعذر تحديث المفضلة حالياً', 'error');
    } finally {
      setFavPending(false);
    }
  }, [detail, firebaseUser, favPending, getToken, isFavorite, showToast]);

  const handleShare = useCallback(async () => {
    if (!detail) return;
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${detail.model.displayName} - مخططات ${detail.brand.nameAr}`,
          text: `مخطط البورد فيو والممانعات لهاتف ${detail.model.displayName} (${detail.model.modelNumber})`,
          url: shareUrl,
        });
        return;
      }
    } catch {
      // Fallback to clipboard copy if user cancels or share fails
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('تم نسخ رابط المخطط بنجاح لمشاركته مع فريقك.', 'success');
    } catch {
      showToast('تعذر نسخ الرابط تلقائياً.', 'error');
    }
  }, [detail, showToast]);

  const isBoardAccessible = useCallback(
    (board: EnrichedPhoneBoard) => {
      if (!detail) return board.accessLevel === 'free';
      if (dbUser?.role === 'admin' || accessStatus?.isAdmin) return true;
      if (accessStatus?.unlockedModelIds.includes(detail.model.id)) return true;
      const subCode = accessStatus?.activeSubscription?.planCode;
      if (subCode === 'yearly_vip') return true;
      if (
        subCode === 'monthly_pro' &&
        (board.accessLevel === 'free' || board.accessLevel === 'pro')
      ) {
        return true;
      }
      return board.accessLevel === 'free';
    },
    [accessStatus, dbUser?.role, detail]
  );

  const handleOpenBoard = useCallback(
    (board: EnrichedPhoneBoard) => {
      if (!isBoardAccessible(board)) {
        setUpgradeModalBoard(board);
        return;
      }
      if (
        board.accessLevel === 'free' &&
        accessStatus &&
        !accessStatus.hasUnlimitedDaily &&
        accessStatus.remainingToday <= 0
      ) {
        setUpgradeModalBoard(board);
        return;
      }
      onNavigate(`/boardviews/device/${board.id}`);
    },
    [accessStatus, isBoardAccessible, onNavigate]
  );

  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      showToast('سجّل الدخول أولاً لإضافة ملاحظة فنية.', 'info');
      return;
    }
    if (!noteTitle.trim() || !noteContent.trim()) {
      showToast('يرجى إدخال عنوان الملاحظة وتفاصيلها.', 'error');
      return;
    }

    setNoteSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error('يرجى تسجيل الدخول');
      const created = await apiRequest<BoardViewNote>(
        `/api/boardviews/brands/${encodeURIComponent(
          brandSlug
        )}/${encodeURIComponent(modelSlug)}/notes`,
        {
          method: 'POST',
          token,
          body: {
            title: noteTitle.trim(),
            content: noteContent.trim(),
            pinTag: noteTag,
          },
        }
      );
      setNotes((prev) => [created, ...prev]);
      setNoteTitle('');
      setNoteContent('');
      showToast('تمت إضافة ملاحظتك الفنية بنجاح.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر حفظ الملاحظة',
        'error'
      );
    } finally {
      setNoteSubmitting(false);
    }
  };

  const scrollCarousel = (dir: 'prev' | 'next') => {
    if (!relatedCarouselRef.current) return;
    relatedCarouselRef.current.scrollBy({
      left: dir === 'next' ? -320 : 320,
      behavior: 'smooth',
    });
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-6 w-64 rounded-lg bg-[var(--surface-muted)]" />
        <SkeletonCard className="h-80" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <EmptyState
          title="تعذر الوصول لتفاصيل الموديل"
          description={error || 'الموديل المطلوب غير متوفر في قاعدة البيانات.'}
          actionLabel="العودة لموديلات الماركة"
          onAction={() => onNavigate(`/boardviews/${brandSlug}`)}
        />
      </div>
    );
  }

  const { brand, model, boards, prevModel, nextModel, relatedModels } = detail;
  const primaryBoard = boards[0] ?? null;
  const hasAnyLocked = boards.some((b) => !isBoardAccessible(b));
  const isModelUnlockedByCredit = Boolean(
    accessStatus?.unlockedModelIds.includes(model.id)
  );
  const otherRecentItems = recentItems.filter(
    (item) => !(item.brandSlug === brand.slug && item.slug === model.slug)
  );

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      {/* Top Breadcrumb + Prev/Next Navigation + Hero */}
      <section className="relative overflow-hidden border-b border-[var(--divider)] py-10 sm:py-12">
        <CircuitBackdrop />

        <div className="relative mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
          {/* Top Navigation Bar: Breadcrumb + Previous / Next Model */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Breadcrumb
              items={[
                { label: 'الرئيسية', href: '/' },
                { label: 'مخططات الهواتف', href: '/boardviews' },
                { label: brand.nameAr, href: `/boardviews/${brand.slug}` },
                { label: model.displayName },
              ]}
              onNavigate={onNavigate}
            />

            <div className="flex items-center gap-2">
              {prevModel ? (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(`/boardviews/${brand.slug}/${prevModel.slug}`)
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink)] transition hover:border-[var(--brand)] hover:text-[var(--link-and-active)]"
                >
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
                  <span>السابق:</span>
                  <span className="max-w-[120px] truncate" dir="ltr">
                    {prevModel.displayName}
                  </span>
                </button>
              ) : null}

              {nextModel ? (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(`/boardviews/${brand.slug}/${nextModel.slug}`)
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink)] transition hover:border-[var(--brand)] hover:text-[var(--link-and-active)]"
                >
                  <span>التالي:</span>
                  <span className="max-w-[120px] truncate" dir="ltr">
                    {nextModel.displayName}
                  </span>
                  <ArrowLeft className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
                </button>
              ) : null}
            </div>
          </div>

          {/* Model Hero Card */}
          <BoardviewFadeUp>
            <GlassCard padding="lg" className="overflow-hidden">
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
                {/* Large Phone / PCB Image */}
                <div className="lg:col-span-5">
                  <div className="relative overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-muted)] p-4 sm:p-6">
                    <ResilientImage
                      src={model.imageUrl}
                      alt={model.displayName}
                      lazy={false}
                      className="relative mx-auto h-56 w-full rounded-2xl object-contain sm:h-64"
                    />
                    <div className="relative mt-4 flex items-center justify-between border-t border-[var(--divider)] pt-3 text-xs text-[var(--text-muted)]">
                      <span>{brand.nameAr} · {model.series}</span>
                      <span className="font-mono font-bold text-[var(--link-and-active)]" dir="ltr">
                        {model.modelNumber}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Specs + Primary CTA + Favorite & Share */}
                <div className="space-y-6 lg:col-span-7">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Badge
                        tone="primary"
                        label={brand.nameAr}
                        icon={<Layers className="h-3.5 w-3.5" />}
                      />
                      <Badge
                        tone="neutral"
                        label={`إصدار ${model.year}`}
                        icon={<Calendar className="h-3.5 w-3.5 text-[var(--link-and-active)]" />}
                      />
                      {primaryBoard ? (
                        <BoardAccessBadge level={primaryBoard.accessLevel} />
                      ) : null}
                    </div>

                    <h1
                      className="text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl"
                      dir="ltr"
                    >
                      {model.displayName}
                    </h1>

                    {/* Model Variant Numbers */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span>أرقام الطراز:</span>
                      {model.variantCodes.map((code) => (
                        <span
                          key={code}
                          dir="ltr"
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 font-mono text-[var(--ink)]"
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Key Hardware Specs Grid */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <SpecMiniCard
                      label="المعالج (Chipset)"
                      value={model.chipset}
                      icon={<Cpu className="h-4 w-4 text-[var(--link-and-active)]" />}
                    />
                    <SpecMiniCard
                      label="آيسي الباور (PMIC)"
                      value={model.pmic}
                      icon={<Zap className="h-4 w-4 text-[var(--brand)]" />}
                    />
                    <SpecMiniCard
                      label="الذاكرة (Memory)"
                      value={model.memoryType}
                      icon={<HardDrive className="h-4 w-4 text-[var(--link-and-active)]" />}
                    />
                    <SpecMiniCard
                      label="إصدارات اللوحة"
                      value={`${boards.length} لوحة متوفرة`}
                      icon={<Layers className="h-4 w-4 text-[var(--success)]" />}
                    />
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        primaryBoard
                          ? handleOpenBoard(primaryBoard)
                          : setActiveTab('boards')
                      }
                      className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2.5 rounded-2xl bg-[var(--brand)] px-7 py-3.5 text-sm font-extrabold text-[var(--on-dark)] dark:text-[#07100E] transition hover:bg-[var(--brand-hover)]"
                    >
                      {primaryBoard && !isBoardAccessible(primaryBoard) ? (
                        <Lock className="h-4 w-4" />
                      ) : (
                        <FileCode2 className="h-4 w-4" />
                      )}
                      <span>
                        {primaryBoard && !isBoardAccessible(primaryBoard)
                          ? 'فتح المخطط (اشتراك / رصيد)'
                          : 'فتح المخطط'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleFavorite}
                      aria-pressed={isFavorite}
                      className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-3.5 text-sm font-bold transition ${
                        isFavorite
                          ? 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]'
                          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--danger-border)] hover:text-[var(--danger)]'
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`}
                      />
                      <span>{isFavorite ? 'في المفضلة' : 'إضافة للمفضلة'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleShare}
                      className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 text-sm font-bold text-[var(--ink)] transition hover:border-[var(--brand)] hover:text-[var(--link-and-active)]"
                    >
                      <Share2 className="h-4 w-4 text-[var(--link-and-active)]" />
                      <span>مشاركة</span>
                    </button>
                  </div>

                  {accessStatus && (
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5">
                        <Crown className="h-3.5 w-3.5 text-[var(--warning)]" />
                        <span>
                          {accessStatus.activeSubscription
                            ? `اشتراك نشط: ${accessStatus.activeSubscription.planName}`
                            : `الباقة المجانية · متبقي اليوم: ${accessStatus.remainingToday}/${accessStatus.dailyLimit}`}
                        </span>
                      </span>
                      {accessStatus.isAuthenticated && (
                        <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5">
                          <Sparkles className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
                          <span>
                            رصيد الموديلات:{' '}
                            <strong className="font-mono text-[var(--ink)]">
                              {accessStatus.creditsBalance}
                            </strong>
                          </span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </GlassCard>
          </BoardviewFadeUp>
        </div>
      </section>

      {/* Main Body Content */}
      <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
        {/* Locked State Banner when Paid Boards Exist */}
        {hasAnyLocked && (
          <div className="bv-glass-surface flex flex-col justify-between gap-4 rounded-[20px] border border-[var(--warning-border)] bg-[var(--warning-bg)] p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--warning-border)] bg-[var(--surface)] text-[var(--warning)]">
                <Crown className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-extrabold text-[var(--ink)] sm:text-base">
                  يتضمن هذا الموديل مخططات احترافية مخصصة للمشتركين
                </h2>
                <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                  رقّ حسابك لباقة Pro أو VIP لفتح جميع الطبقات، خرائط الممانعات الدقيقة، ومسارات المعالج دون قيود.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setUpgradeModalBoard(
                  boards.find((b) => b.accessLevel !== 'free') ?? boards[0]
                )
              }
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-xs font-extrabold text-[var(--accent-ink)] transition hover:opacity-90 sm:text-sm"
            >
              <Sparkles className="h-4 w-4" />
              <span>ترقية الاشتراك الآن</span>
            </button>
          </div>
        )}

        {/* Board Versions List (Cards) */}
        <section className="space-y-5">
          <SectionHeader
            eyebrow="ملفات اللوحة الأم واللوحة الفرعية"
            title="إصدارات المخطط المتوفرة"
            subtitle="اختر إصدار اللوحة المطابق لجهازك لمراجعة الوجه العلوي والسفلي والمخطط الهندسي."
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {boards.map((board) => {
              const isLocked = !isBoardAccessible(board);
              return (
                <GlassCard
                  key={board.id}
                  hoverable
                  padding="md"
                  className="flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <h3
                          className="text-base font-extrabold text-[var(--ink)] sm:text-lg"
                          dir="ltr"
                        >
                          {board.boardVersion}
                        </h3>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                          <span>
                            الحجم:{' '}
                            <strong className="font-mono text-[var(--ink)]">
                              {board.dataSize}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            آخر تحديث:{' '}
                            <strong className="font-mono text-[var(--ink)]">
                              {board.lastUpdated}
                            </strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <BoardAccessBadge level={board.accessLevel} />
                        <BoardStatusBadge status={board.status} />
                      </div>
                    </div>

                    {/* Available Views */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-[var(--text-muted)]">العروض المتاحة:</span>
                      {board.availableViews.map((view) => (
                        <span
                          key={view}
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--link-and-active)]"
                        >
                          {viewLabel(view)}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Card Footer Action / Locked CTA */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--divider)] pt-4">
                    {isLocked ? (
                      <>
                        <div className="flex items-center gap-2 text-xs text-[var(--warning)]">
                          <Lock className="h-4 w-4 shrink-0" />
                          <span>مقفل · يتطلب اشتراك {board.accessLevel.toUpperCase()} أو 1 رصيد</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setUpgradeModalBoard(board)}
                            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-extrabold text-[var(--accent-ink)] transition hover:opacity-90"
                          >
                            <Crown className="h-3.5 w-3.5" />
                            <span>فتح بالاشتراك أو الرصيد</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 text-xs text-[var(--success)]">
                          <CheckCircle2 className="h-4 w-4" />
                          <span>
                            {isModelUnlockedByCredit
                              ? 'مفتوح برصيد الموديلات'
                              : board.accessLevel !== 'free'
                              ? 'مفتوح ضمن اشتراكك'
                              : 'متاح للفتح الفوري'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenBoard(board)}
                          className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-xs font-extrabold text-[var(--on-dark)] dark:text-[#07100E] transition hover:bg-[var(--brand-hover)]"
                        >
                          <span>فتح</span>
                          <ArrowLeft className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </section>

        {/* Symptom entry: a technician arrives with a symptom, not with a tab. */}
        {symptomChips.length > 0 && (
          <section className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11.5px] font-extrabold text-[var(--ink)]">
                ابدأ من العرض اللي عندك
              </p>
              <span className="text-[10px] text-[var(--text-faint)]">
                كل شريحة بتفتح سلسلة العطل بتاعتها
              </span>
            </div>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
              {symptomChips.map((chip) => (
                <button
                  key={chip.topicId}
                  type="button"
                  onClick={() => openSymptom(chip.topicId)}
                  className="shrink-0 cursor-pointer rounded-full border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3 py-1.5 text-[11.5px] font-bold text-[var(--warning)] transition hover:border-[var(--brand)] hover:text-[var(--ink)]"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Detailed Tabs Section */}
        <section className="space-y-6">
          <div
            role="tablist"
            aria-label="أقسام تفاصيل الموديل"
            className="flex flex-wrap items-center gap-2 border-b border-[var(--divider)] pb-3"
          >
            {(
              [
                { id: 'overview', label: 'نظرة عامة' },
                { id: 'boards', label: `المخططات (${boards.length})` },
                { id: 'notes', label: `ملاحظات الفنيين (${notes.length})` },
                {
                  id: 'related',
                  label: `موديلات مشابهة (${relatedModels.length})`,
                },
                ...(guideEntry
                  ? [{ id: 'guide' as DetailTab, label: 'الدليل' }]
                  : []),
              ] as Array<{ id: DetailTab; label: string }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                    active
                      ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                      : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab 1: Overview */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <GlassCard padding="lg" className="space-y-4 lg:col-span-6">
                <h3 className="text-lg font-extrabold text-[var(--ink)]">
                  المواصفات المعمارية للدوائر الرئيسية
                </h3>
                <dl className="divide-y divide-[var(--divider)] text-sm">
                  <SpecRow label="المعالج المركزي (SoC)" value={model.chipset} />
                  <SpecRow label="آيسي الباور (PMIC)" value={model.pmic} />
                  <SpecRow label="آيسي الشحن السريع" value={model.chargingIc} />
                  <SpecRow label="دائرة الشاشة والإضاءة" value={model.displayDriver} />
                  <SpecRow label="كوديك الصوت (Audio)" value={model.audioCodec} />
                  <SpecRow label="الذاكرة والرامات" value={model.memoryType} />
                </dl>
              </GlassCard>

              <GlassCard padding="lg" className="space-y-4 lg:col-span-6">
                <h3 className="text-lg font-extrabold text-[var(--ink)]">
                  نقاط الفحص الشائعة وقيم الممانعة
                </h3>
                <div className="space-y-3">
                  {model.repairCheckpoints.map((cp) => (
                    <div
                      key={cp.rail}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="font-mono text-xs font-bold text-[var(--link-and-active)]"
                          dir="ltr"
                        >
                          {cp.rail}
                        </span>
                        <span
                          className="rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--success)]"
                          dir="ltr"
                        >
                          Diode: {cp.diodeMode}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                        {cp.note}
                      </p>
                    </div>
                  ))}
                </div>
              </GlassCard>
            </div>
          )}

          {/* Tab 2: Boards */}
          {activeTab === 'boards' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {boards.map((board) => {
                const isLocked = !isBoardAccessible(board);
                return (
                  <GlassCard key={board.id} padding="md" className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-[var(--ink)]" dir="ltr">
                          {board.boardVersion}
                        </h3>
                        <p className="mt-1 text-xs text-[var(--text-muted)]">
                          حجم الملف: {board.dataSize} · آخر تحديث: {board.lastUpdated}
                        </p>
                      </div>
                      <BoardAccessBadge level={board.accessLevel} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--divider)] pt-3">
                      <div className="flex gap-2">
                        {board.availableViews.map((v) => (
                          <span
                            key={v}
                            className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-xs text-[var(--link-and-active)]"
                          >
                            {viewLabel(v)}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenBoard(board)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                          isLocked
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)] hover:opacity-90'
                            : 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]'
                        }`}
                      >
                        {isLocked ? (
                          <>
                            <Lock className="h-3.5 w-3.5" />
                            <span>ترقية للفتح</span>
                          </>
                        ) : (
                          <>
                            <span>فتح</span>
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          )}

          {/* Tab 3: Technician Notes */}
          {activeTab === 'notes' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                {notes.map((note) => (
                  <GlassCard key={note.id} padding="md" className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--link-and-active)]">
                          <UserCheck className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[var(--ink)]">
                            {note.authorName}
                          </div>
                          <div className="text-xs text-[var(--text-muted)]">
                            {note.authorRole}
                          </div>
                        </div>
                      </div>
                      <Badge tone="cyan" label={note.pinTag} />
                    </div>
                    <h4 className="text-sm font-extrabold text-[var(--ink)] sm:text-base">
                      {note.title}
                    </h4>
                    <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                      {note.content}
                    </p>
                  </GlassCard>
                ))}
              </div>

              <div className="lg:col-span-5">
                <GlassCard padding="lg" className="space-y-4">
                  <div className="flex items-center gap-2 text-base font-extrabold text-[var(--ink)]">
                    <MessageSquarePlus className="h-5 w-5 text-[var(--link-and-active)]" />
                    <span>أضف ملاحظة فنية جديدة</span>
                  </div>

                  {!firebaseUser ? (
                    <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
                      <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                        شارك خبرتك في تشخيص أعطال هذا الموديل وقيم الممانعة مع مجتمع الفنيين.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(
                            `/auth?redirect=${encodeURIComponent(
                              `/boardviews/${brand.slug}/${model.slug}`
                            )}`
                          )
                        }
                        className="w-full rounded-xl bg-[var(--brand)] py-2.5 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] transition hover:bg-[var(--brand-hover)] sm:text-sm"
                      >
                        تسجيل الدخول لإضافة ملاحظة
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitNote} className="space-y-3.5">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
                          تصنيف العطل أو الدائرة
                        </label>
                        <select
                          value={noteTag}
                          onChange={(e) => setNoteTag(e.target.value)}
                          className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                        >
                          {NOTE_TAGS.map((tag) => (
                            <option key={tag} value={tag}>
                              {tag}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
                          عنوان الملاحظة
                        </label>
                        <input
                          type="text"
                          value={noteTitle}
                          onChange={(e) => setNoteTitle(e.target.value)}
                          placeholder="مثال: حل عطل الإضاءة بعد تغيير شاشة..."
                          className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
                          التفاصيل والقياسات
                        </label>
                        <textarea
                          rows={4}
                          value={noteContent}
                          onChange={(e) => setNoteContent(e.target.value)}
                          placeholder="اكتب خطوات الفحص، المكون التالف، أو قيمة الممانعة الصحيحة..."
                          className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={noteSubmitting}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] py-3 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] transition hover:bg-[var(--brand-hover)] disabled:opacity-60"
                      >
                        <Send className="h-4 w-4" />
                        <span>
                          {noteSubmitting ? 'جاري النشر...' : 'نشر الملاحظة'}
                        </span>
                      </button>
                    </form>
                  )}
                </GlassCard>
              </div>
            </div>
          )}

          {/* Tab 4: Related Models Carousel */}
          {activeTab === 'related' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-[var(--text-muted)]">
                  موديلات قريبة في السلسلة والمعمارية من {brand.nameAr}
                </p>
                <div className="hidden items-center gap-2 sm:flex">
                  <button
                    type="button"
                    onClick={() => scrollCarousel('prev')}
                    aria-label="السابق"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollCarousel('next')}
                    aria-label="التالي"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div
                ref={relatedCarouselRef}
                className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory"
              >
                {relatedModels.map((rel) => (
                  <div
                    key={rel.id}
                    className="w-[260px] shrink-0 snap-start sm:w-[285px]"
                  >
                    <GlassCard
                      hoverable
                      padding="none"
                      onClick={() =>
                        onNavigate(`/boardviews/${rel.brandSlug}/${rel.slug}`)
                      }
                      className="overflow-hidden"
                    >
                      <div className="relative h-32 border-b border-[var(--divider)] bg-[var(--surface-muted)]">
                        <ResilientImage
                          src={rel.imageUrl}
                          alt={rel.displayName}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-2 left-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--link-and-active)]">
                          {rel.year}
                        </span>
                      </div>
                      <div className="p-4 space-y-1.5">
                        <h4
                          className="truncate text-sm font-extrabold text-[var(--ink)]"
                          dir="ltr"
                        >
                          {rel.displayName}
                        </h4>
                        <p className="font-mono text-xs text-[var(--text-muted)]" dir="ltr">
                          {rel.modelNumber} · {rel.chipset}
                        </p>
                      </div>
                    </GlassCard>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Recently Opened Strip */}
        {otherRecentItems.length > 0 && (
          <section className="space-y-4 border-t border-[var(--divider)] pt-10">
            <div className="flex items-center gap-2 text-base font-extrabold text-[var(--ink)]">
              <History className="h-5 w-5 text-[var(--link-and-active)]" />
              <span>تم فتحها مؤخراً</span>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
              {otherRecentItems.map((item) => (
                <button
                  key={`${item.brandSlug}-${item.slug}`}
                  type="button"
                  onClick={() =>
                    onNavigate(`/boardviews/${item.brandSlug}/${item.slug}`)
                  }
                  className="bv-glass-surface flex shrink-0 snap-start items-center gap-3 rounded-2xl px-4 py-3 text-right transition hover:border-[var(--brand)]"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.displayName}
                    loading="lazy"
                    decoding="async"
                    className="h-11 w-14 rounded-lg border border-[var(--border)] object-cover"
                  />
                  <div>
                    <div
                      className="max-w-[160px] truncate text-xs font-extrabold text-[var(--ink)] sm:text-sm"
                      dir="ltr"
                    >
                      {item.displayName}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {item.brandNameAr} · {item.year}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Tab 5: Arabic device guide (only for models that have one) */}
        {activeTab === 'guide' && guideEntry && (
          <GuideTab
            entry={guideEntry}
            boards={boards}
            initialPartCode={initialPartCode}
            onNavigate={onNavigate}
          />
        )}
      </div>

      {/* Upgrade Subscription & Credit Paywall Modal */}
      <BoardviewsPaywallModal
        open={Boolean(upgradeModalBoard)}
        onClose={() => setUpgradeModalBoard(null)}
        onNavigate={onNavigate}
        requiredLevel={upgradeModalBoard?.accessLevel}
        targetModelId={model.id}
        targetModelName={model.displayName}
        accessStatus={accessStatus}
        reasonMessage={
          upgradeModalBoard &&
          upgradeModalBoard.accessLevel === 'free' &&
          accessStatus &&
          accessStatus.remainingToday <= 0
            ? `استنفدت الحد اليومي المجاني (${accessStatus.dailyLimit} مخططات يومياً). اشترك الآن للمشاهدة بلا حدود.`
            : undefined
        }
        onAccessUpdated={(nextStatus) => {
          setAccessStatus(nextStatus);
        }}
      />
    </div>
  );
}

function SpecMiniCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div
        className="mt-1.5 truncate font-mono text-xs font-bold text-[var(--ink)] sm:text-sm"
        dir="ltr"
        title={value}
      >
        {value}
      </div>
    </div>
  );
}

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
      <dt className="text-[var(--text-muted)]">{label}</dt>
      <dd className="font-mono font-bold text-[var(--ink)]" dir="ltr">
        {value}
      </dd>
    </div>
  );
}
