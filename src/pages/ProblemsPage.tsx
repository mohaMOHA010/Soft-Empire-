import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Lock,
  MessageCircle,
  Pin,
  Plus,
  Search,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { requireAuth } from '../lib/accessGate';
import { apiRequest, resolveApiUrl } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import type { ProblemItem } from '../types';
import { SharedEditModal } from '../components/admin/shared/SharedEditModal';

function formatRelativeOrDate(iso: string): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function ProblemsPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<ProblemItem[]>([]);
  const [deviceTags, setDeviceTags] = useState<string[]>([]);
  const [selectedTag, setSelectedTag] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New problem modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [deviceTag, setDeviceTag] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    applySeoMetadata({
      title: 'مشاكل وحلول صيانة وسوفت وير الموبايل | Soft Empire',
      description:
        'ساحة مجتمع الفنيين لطرح أعطال السوفت وير والهارد وير ومشاركة الحلول والتجارب الموثقة.',
      path: '/problems',
    });
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadProblems = useCallback(
    async (signal?: AbortSignal) => {
      if (authLoading) return;
      if (!requireAuth('problemsSection', Boolean(user), onNavigate)) {
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: '20',
        });
        if (debouncedQ) params.set('q', debouncedQ);
        if (selectedTag && selectedTag !== 'all') {
          params.set('deviceTag', selectedTag);
        }

        const res = await fetch(
          resolveApiUrl(`/api/problems?${params.toString()}`),
          {
            method: 'GET',
            credentials: 'include',
            signal,
          }
        );

        if (res.status === 401) {
          onNavigate('/login?next=%2Fproblems');
          return;
        }
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(
            (data as { error?: string })?.error ||
              'تعذر تحميل مواضيع مشاكل وحلول.'
          );
        }
        const data = (await res.json()) as {
          items?: ProblemItem[];
          deviceTags?: string[];
          total?: number;
          totalPages?: number;
        };
        setItems(Array.isArray(data.items) ? data.items : []);
        setDeviceTags(Array.isArray(data.deviceTags) ? data.deviceTags : []);
        setTotal(Number(data.total || 0));
        setTotalPages(Number(data.totalPages || 0));
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : 'تعذر تحميل مواضيع مشاكل وحلول.'
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [authLoading, debouncedQ, onNavigate, page, selectedTag, user]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadProblems(controller.signal);
    return () => controller.abort();
  }, [loadProblems]);

  const fieldErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    const t = title.trim();
    const b = body.trim();
    if (t.length > 0 && t.length < 5) {
      errs.title = 'عنوان المشكلة يجب أن يكون 5 أحرف على الأقل.';
    } else if (t.length > 140) {
      errs.title = 'الحد الأقصى للعنوان 140 حرفاً.';
    }
    if (b.length > 0 && b.length < 20) {
      errs.body = 'تفاصيل المشكلة يجب أن تكون 20 حرفاً على الأقل.';
    } else if (b.length > 20000) {
      errs.body = 'الحد الأقصى للتفاصيل 20000 حرف.';
    }
    return errs;
  }, [body, title]);

  const isFormValid =
    title.trim().length >= 5 &&
    title.trim().length <= 140 &&
    body.trim().length >= 20 &&
    body.trim().length <= 20000;

  const handleOpenCreate = () => {
    if (!user) {
      onNavigate('/login?next=%2Fproblems');
      return;
    }
    setModalError(null);
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;
    setSaving(true);
    setModalError(null);
    try {
      const res = await apiRequest<{ ok: boolean; problem: ProblemItem }>(
        '/api/problems',
        {
          method: 'POST',
          body: {
            title: title.trim(),
            deviceTag: deviceTag.trim(),
            body: body.trim(),
          },
        }
      );
      setCreateOpen(false);
      setTitle('');
      setDeviceTag('');
      setBody('');
      showToast('تم نشر المشكلة بنجاح في قسم مشاكل وحلول.', 'success');
      if (res.problem?.slug) {
        onNavigate(`/problems/${encodeURIComponent(res.problem.slug)}`);
      } else {
        await loadProblems();
      }
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'تعذر نشر الموضوع حالياً.'
      );
    } finally {
      setSaving(false);
    }
  };

  const isMuted = user?.moderation_flag === 'muted';

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="flex flex-col gap-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:flex-row sm:items-center sm:justify-between shadow-[var(--shadow)]">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[var(--link-and-active)]">
            <Wrench className="h-4 w-4" />
            <span>ساحة الفنيين والخبراء</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
            مشاكل وحلول
          </h1>
          <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
            اطرح أعطال السوفت وير أو الهارد وير التي تواجهك، وتابع حلول ومناقشات الفنيين ({total})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isMuted ? (
            <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-2.5 text-xs font-bold text-[var(--danger)]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>حسابك مكتوم حالياً ولا يمكنه طرح مواضيع</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="cursor-pointer inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة مشكلة جديدة</span>
            </button>
          )}
        </div>
      </header>

      {/* Search & Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="ابحث بالعنوان أو الموديل أو نوع العطل..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-4 pr-10 text-sm text-[var(--ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

        {deviceTags.length > 0 && (
          <select
            value={selectedTag}
            onChange={(e) => {
              setSelectedTag(e.target.value);
              setPage(1);
            }}
            aria-label="تصفية حسب الجهاز"
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-bold text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          >
            <option value="all">كل الأجهزة والموديلات</option>
            {deviceTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm font-bold text-[var(--danger)]">
          {error}
        </div>
      )}

      {/* Feed List */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-12 text-center space-y-4 shadow-[var(--shadow)]">
          <Wrench className="mx-auto h-10 w-10 text-[var(--link-and-active)]" />
          <h2 className="text-lg font-extrabold text-[var(--ink)]">
            لا توجد مواضيع مطابقة حالياً
          </h2>
          <p className="text-xs text-[var(--text-muted)] sm:text-sm">
            ابدأ بطرح أول مشكلة أو جرّب تغيير كلمات البحث.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                onNavigate(`/problems/${encodeURIComponent(item.slug)}`)
              }
              className="cursor-pointer block w-full text-right rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 hover:border-[var(--brand)] transition-colors shadow-[var(--shadow)]"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {item.pinned && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-muted)] px-2.5 py-0.5 font-bold text-[var(--link-and-active)]">
                        <Pin className="h-3 w-3" />
                        <span>مثبّت</span>
                      </span>
                    )}
                    {item.status === 'locked' && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-0.5 font-bold text-amber-600 dark:text-amber-400">
                        <Lock className="h-3 w-3" />
                        <span>مقفول</span>
                      </span>
                    )}
                    {item.deviceTag && (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 font-bold text-[var(--ink)]">
                        <Smartphone className="h-3 w-3 text-[var(--link-and-active)]" />
                        <span dir="auto">{item.deviceTag}</span>
                      </span>
                    )}
                  </div>

                  <h2
                    dir="auto"
                    className="text-base font-extrabold text-[var(--ink)] sm:text-lg line-clamp-2"
                  >
                    {item.title}
                  </h2>

                  <p
                    dir="auto"
                    className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm line-clamp-2"
                  >
                    {item.body}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] pt-1">
                    <span className="font-bold text-[var(--ink)]">
                      {item.authorName}
                    </span>
                    {item.authorUsername && (
                      <span dir="ltr" className="font-mono">
                        @{item.authorUsername}
                      </span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>آخر نشاط: {formatRelativeOrDate(item.lastActivity)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-start rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs font-bold text-[var(--ink)] shrink-0">
                  <MessageCircle className="h-4 w-4 text-[var(--link-and-active)]" />
                  <span className="font-mono tabular-nums">
                    {item.repliesCount}
                  </span>
                  <span>رد</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
            <span>السابق</span>
          </button>
          <span className="font-mono text-xs font-bold text-[var(--link-and-active)]">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] disabled:opacity-40"
          >
            <span>التالي</span>
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* New Problem Modal */}
      <SharedEditModal
        open={createOpen}
        title="إضافة مشكلة جديدة"
        subtitle="اشرح العطل بوضوح مع ذكر الموديل والخطوات التي جربتها (الحد الأقصى 3 مواضيع يومياً)."
        onClose={() => {
          if (!saving) setCreateOpen(false);
        }}
        onSubmit={handleCreateSubmit}
        submitLabel="نشر المشكلة"
        isValid={isFormValid}
        saving={saving}
        error={modalError}
      >
        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">
            عنوان المشكلة (5 إلى 140 حرفاً)
          </label>
          <input
            type="text"
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثال: جهاز Samsung A54 يفقد الشبكة بعد التحديث"
            dir="auto"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
          {fieldErrors.title && (
            <p className="text-xs font-bold text-[var(--danger)]">
              {fieldErrors.title}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">
            الجهاز / الموديل (اختياري)
          </label>
          <input
            type="text"
            maxLength={50}
            value={deviceTag}
            onChange={(e) => setDeviceTag(e.target.value)}
            placeholder="مثال: Samsung A54 / iPhone 13 / Redmi Note 12"
            dir="auto"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">
            تفاصيل المشكلة (20 حرفاً على الأقل)
          </label>
          <textarea
            rows={5}
            maxLength={20000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="اذكر حالة الجهاز، رسالة الخطأ، والفحوصات أو المحاولات التي قمت بها..."
            dir="auto"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>
              {fieldErrors.body ? (
                <span className="font-bold text-[var(--danger)]">
                  {fieldErrors.body}
                </span>
              ) : (
                'كلما كانت التفاصيل أدق كان الوصول للحل أسرع'
              )}
            </span>
            <span dir="ltr" className="font-mono tabular-nums">
              {body.trim().length} / 20000
            </span>
          </div>
        </div>
      </SharedEditModal>
    </div>
  );
}

export default ProblemsPage;
