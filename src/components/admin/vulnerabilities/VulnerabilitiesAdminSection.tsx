import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  Search,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { apiRequest } from '../../../lib/api';

const ADMIN_PAGE_LIMIT = 12;

interface AdminVulnerabilityVideo {
  id: string;
  title: string;
  durationSeconds: number;
  publishedOn: string;
  thumbnailUrl: string;
  isShort: boolean;
  category: string;
  brand: string;
  kind: string;
  lang: string;
  tags: string[];
  isPublished: boolean;
}

const BRAND_OPTIONS = [
  { value: 'samsung', label: 'سامسونج (Samsung)' },
  { value: 'oppo', label: 'أوبو (OPPO)' },
  { value: 'huawei', label: 'هواوي (Huawei)' },
  { value: 'vivo', label: 'فيفو (Vivo)' },
  { value: 'xiaomi', label: 'شاومي (Xiaomi)' },
  { value: 'realme', label: 'ريلمي (Realme)' },
  { value: 'infinix', label: 'إنفينكس (Infinix)' },
  { value: 'sony', label: 'سوني (Sony)' },
  { value: 'apple', label: 'أبل (Apple)' },
  { value: 'generic', label: 'أخرى (Generic)' },
];

const CATEGORY_OPTIONS = [
  { value: 'android', label: 'أندرويد (Android)' },
  { value: 'ios', label: 'آيفون (iOS)' },
  { value: 'multi', label: 'متعدد (Multi)' },
];

const KIND_OPTIONS = [
  { value: 'frp_bypass', label: 'تجاوز حماية جوجل (FRP Bypass)' },
  { value: 'unlock_tool', label: 'أدوات فك القفل (Unlock Tool)' },
  { value: 'account_lock', label: 'قفل الحساب (Account Lock)' },
  { value: 'activation_lock', label: 'قفل التنشيط (Activation Lock)' },
];

const LANG_OPTIONS = [
  { value: 'ar', label: 'عربي' },
  { value: 'en', label: 'إنجليزي' },
  { value: 'es', label: 'إسباني' },
  { value: 'other', label: 'أخرى' },
];

const BRAND_DISPLAY: Record<string, string> = {
  samsung: 'سامسونج',
  oppo: 'أوبو',
  huawei: 'هواوي',
  vivo: 'فيفو',
  xiaomi: 'شاومي',
  realme: 'ريلمي',
  infinix: 'إنفينكس',
  sony: 'سوني',
  apple: 'أبل',
  generic: 'أخرى',
};

const CATEGORY_DISPLAY: Record<string, string> = {
  android: 'أندرويد',
  ios: 'آيفون',
  multi: 'متعدد',
};

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function createInitialFormState() {
  return {
    youtubeUrl: '',
    title: '',
    brand: 'generic',
    category: 'android',
    kind: 'frp_bypass',
    isShort: false,
    lang: 'ar',
    tagsText: '',
    publishedOn: getTodayDateString(),
    isPublished: true,
  };
}

export function VulnerabilitiesAdminSection() {
  const { getToken } = useAuth();
  const { showToast } = useToast();

  const [videos, setVideos] = useState<AdminVulnerabilityVideo[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [extraOptionsOpen, setExtraOptionsOpen] = useState(false);
  const [isShortTouched, setIsShortTouched] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(createInitialFormState);

  const [confirmDeleteVideo, setConfirmDeleteVideo] =
    useState<AdminVulnerabilityVideo | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadVideos = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const params = new URLSearchParams({
        page: String(page),
        limit: String(ADMIN_PAGE_LIMIT),
      });
      if (debouncedSearch.trim()) {
        params.set('q', debouncedSearch.trim());
      }
      const res = await apiRequest<{
        videos: AdminVulnerabilityVideo[];
        total?: number;
        totalPages?: number;
      }>(`/api/admin/vulnerabilities?${params.toString()}`, { token });
      const list = Array.isArray(res?.videos) ? res.videos : [];
      setVideos(list);
      setTotal(Number(res?.total ?? list.length));
      setTotalPages(Number(res?.totalPages ?? 0));
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر تحميل قائمة فيديوهات الثغرات'
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, getToken, page]);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

  const openAddForm = () => {
    setEditingId(null);
    setForm(createInitialFormState());
    setExtraOptionsOpen(false);
    setIsShortTouched(false);
    setFormOpen(true);
    setFormError(null);
    setError(null);
  };

  const openEditForm = (video: AdminVulnerabilityVideo) => {
    setEditingId(video.id);
    setForm({
      youtubeUrl: video.isShort
        ? `https://www.youtube.com/shorts/${video.id}`
        : `https://www.youtube.com/watch?v=${video.id}`,
      title: video.title,
      brand: video.brand || 'generic',
      category: video.category || 'android',
      kind: video.kind || 'frp_bypass',
      isShort: Boolean(video.isShort),
      lang: video.lang || 'ar',
      tagsText: Array.isArray(video.tags) ? video.tags.join(', ') : '',
      publishedOn: video.publishedOn || getTodayDateString(),
      isPublished: Boolean(video.isPublished),
    });
    setExtraOptionsOpen(false);
    setIsShortTouched(false);
    setFormOpen(true);
    setFormError(null);
    setError(null);
  };

  const closeForm = () => {
    setFormOpen(false);
    setExtraOptionsOpen(false);
    setIsShortTouched(false);
    setEditingId(null);
    setFormError(null);
    setForm(createInitialFormState());
  };

  const handleYoutubeUrlChange = (value: string) => {
    const looksLikeShort = /\/shorts\//i.test(value);
    setFormError(null);
    setForm((prev) => ({
      ...prev,
      youtubeUrl: value,
      isShort: isShortTouched ? prev.isShort : looksLikeShort,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setError(null);
    try {
      const token = await getToken();
      const tags = form.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      if (editingId) {
        const res = await apiRequest<{
          ok: boolean;
          previousId?: string;
          video?: AdminVulnerabilityVideo | null;
        }>(`/api/admin/vulnerabilities/${encodeURIComponent(editingId)}`, {
          method: 'PATCH',
          token,
          body: {
            youtubeUrl: form.youtubeUrl,
            title: form.title,
            brand: form.brand || 'generic',
            category: form.category || 'android',
            kind: form.kind || 'frp_bypass',
            isShort: form.isShort,
            lang: form.lang || 'ar',
            tags,
            publishedOn: form.publishedOn || getTodayDateString(),
            isPublished: form.isPublished,
          },
        });
        if (res?.video) {
          const updated = res.video;
          const matchPrevId = res.previousId || editingId;
          setVideos((prev) =>
            prev.map((v) =>
              v.id === matchPrevId || v.id === updated.id ? updated : v
            )
          );
        }
        showToast('تم تحديث الفيديو بنجاح.', 'success');
      } else {
        const res = await apiRequest<{
          ok: boolean;
          video?: AdminVulnerabilityVideo | null;
        }>('/api/admin/vulnerabilities', {
          method: 'POST',
          token,
          body: {
            youtubeUrl: form.youtubeUrl,
            title: form.title,
            brand: form.brand,
            category: form.category,
            kind: form.kind,
            isShort: form.isShort,
            lang: form.lang,
            tags,
            publishedOn: form.publishedOn,
            isPublished: form.isPublished,
          },
        });
        if (res?.video) {
          const created = res.video;
          setVideos((prev) =>
            [created, ...prev.filter((v) => v.id !== created.id)].slice(
              0,
              ADMIN_PAGE_LIMIT
            )
          );
          setTotal((prevTotal) => {
            const nextTotal = prevTotal + 1;
            setTotalPages(Math.ceil(nextTotal / ADMIN_PAGE_LIMIT));
            return nextTotal;
          });
        }
        showToast('تم إضافة الفيديو بنجاح.', 'success');
      }

      closeForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حفظ الفيديو';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteVideo) return;
    setDeleting(true);
    try {
      const token = await getToken();
      await apiRequest(
        `/api/admin/vulnerabilities/${encodeURIComponent(confirmDeleteVideo.id)}`,
        {
          method: 'DELETE',
          token,
        }
      );
      const deletedId = confirmDeleteVideo.id;
      showToast('تم حذف الفيديو بنجاح.', 'success');
      if (editingId === deletedId) {
        closeForm();
      }
      setConfirmDeleteVideo(null);
      const remainingOnPage = videos.filter((v) => v.id !== deletedId);
      setVideos(remainingOnPage);
      setTotal((prevTotal) => {
        const nextTotal = Math.max(0, prevTotal - 1);
        const nextPages = nextTotal === 0 ? 0 : Math.ceil(nextTotal / ADMIN_PAGE_LIMIT);
        setTotalPages(nextPages);
        if (remainingOnPage.length === 0 && page > 1) {
          setPage((p) => Math.max(1, p - 1));
        }
        return nextTotal;
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حذف الفيديو';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="glass-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--info-bg)] text-[var(--link-and-active)] border border-[var(--info-border)]">
            <Video className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[var(--ink)]">
              إدارة فيديوهات الثغرات ({total.toLocaleString('en-US')})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              إضافة وتعديل وحذف فيديوهات مكتبة الثغرات وحالة نشرها
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={formOpen && !editingId ? closeForm : openAddForm}
          className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-xs sm:text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors shrink-0"
        >
          {formOpen && !editingId ? (
            <>
              <X className="h-4 w-4" />
              <span>إغلاق الفورم</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>إضافة فيديو</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}

      {/* Add / Edit Video Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="glass-card rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[var(--divider)] pb-3">
            <h3 className="text-base font-extrabold text-[var(--ink)]">
              {editingId ? 'تعديل الفيديو' : 'إضافة فيديو جديد'}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-1.5 text-[var(--text-muted)] hover:text-[var(--ink)]"
              aria-label="إغلاق"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm font-semibold text-[var(--danger)]"
            >
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[var(--text-muted)]">
              لينك يوتيوب
            </label>
            <input
              type="text"
              dir="ltr"
              required
              value={form.youtubeUrl}
              onChange={(e) => handleYoutubeUrlChange(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... أو youtu.be/..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => setExtraOptionsOpen((prev) => !prev)}
              aria-expanded={extraOptionsOpen}
              className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-xs font-bold text-[var(--link-and-active)] hover:border-[var(--brand)] hover:text-[var(--ink)] transition-colors"
            >
              <span>خيارات إضافية</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${
                  extraOptionsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {extraOptionsOpen && (
            <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs font-bold text-[var(--text-muted)]">
                    العنوان
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, title: e.target.value }))
                    }
                    placeholder="اختياري — يُجلب تلقائياً من يوتيوب لو فاضي"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[var(--text-muted)]">
                    الماركة
                  </label>
                  <select
                    value={form.brand}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, brand: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                  >
                    {BRAND_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[var(--text-muted)]">
                    التصنيف
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, category: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[var(--text-muted)]">
                    النوع
                  </label>
                  <select
                    value={form.kind}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, kind: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                  >
                    {KIND_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[var(--text-muted)]">
                    اللغة
                  </label>
                  <select
                    value={form.lang}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, lang: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                  >
                    {LANG_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[var(--text-muted)]">
                    تاجات مفصولة بفاصلة
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.tagsText}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, tagsText: e.target.value }))
                    }
                    placeholder="samsung, android, frp_bypass, android 15"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[var(--text-muted)]">
                    التاريخ
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    value={form.publishedOn}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, publishedOn: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, isPublished: e.target.checked }))
                    }
                    className="accent-[var(--brand)]"
                  />
                  <span>منشور</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--text-muted)]">
                  <input
                    type="checkbox"
                    checked={form.isShort}
                    onChange={(e) => {
                      setIsShortTouched(true);
                      setForm((p) => ({ ...p, isShort: e.target.checked }));
                    }}
                    className="accent-[var(--brand)]"
                  />
                  <span>فيديو قصير (YouTube Short)</span>
                </label>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-xl bg-[var(--brand)] px-6 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-60 transition-colors"
            >
              {saving
                ? 'جاري الحفظ...'
                : editingId
                  ? 'حفظ التعديل'
                  : 'إضافة الفيديو'}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--ink)]"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="ابحث بالعنوان أو الماركة أو معرف يوتيوب..."
          aria-label="ابحث في فيديوهات الثغرات"
          className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 pr-10 pl-4 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
        />
      </div>

      {/* Videos Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            جاري تحميل فيديوهات الثغرات...
          </div>
        ) : videos.length === 0 ? (
          <div className="p-10 text-center text-[var(--text-muted)]">
            لا توجد فيديوهات مطابقة حالياً.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3.5 font-bold">العنوان</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">الماركة</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">التصنيف</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">التاريخ</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">الحالة</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--divider)]">
                {videos.map((video) => (
                  <tr
                    key={video.id}
                    className="hover:bg-[var(--surface-muted)]/60 transition-colors"
                  >
                    <td className="px-4 py-3.5 max-w-md">
                      <div className="font-bold text-[var(--ink)] line-clamp-2" dir="auto">
                        {video.title || video.id}
                      </div>
                      <div className="mt-0.5 text-[11px] font-mono text-[var(--text-faint)]" dir="ltr">
                        {video.id}
                        {video.isShort ? ' · Short' : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-[var(--ink)] whitespace-nowrap">
                      {BRAND_DISPLAY[video.brand] || video.brand}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--text-muted)] whitespace-nowrap">
                      {CATEGORY_DISPLAY[video.category] || video.category}
                    </td>
                    <td
                      className="px-4 py-3.5 text-xs font-mono text-[var(--text-muted)] whitespace-nowrap"
                      dir="ltr"
                    >
                      {video.publishedOn || '—'}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold ${
                          video.isPublished
                            ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                            : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]'
                        }`}
                      >
                        {video.isPublished ? 'منشور' : 'مخفي'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(video)}
                          title="تعديل"
                          aria-label={`تعديل ${video.title || video.id}`}
                          className="cursor-pointer rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] p-2 text-[var(--link-and-active)]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteVideo(video)}
                          title="حذف"
                          aria-label={`حذف ${video.title || video.id}`}
                          className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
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

      {/* Delete Confirmation Modal */}
      {confirmDeleteVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد حذف الفيديو"
          onClick={() => {
            if (!deleting) setConfirmDeleteVideo(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card w-full max-w-md rounded-2xl border border-[var(--danger-border)] bg-[var(--surface)] p-6 space-y-4 shadow-[var(--shadow)]"
          >
            <h3 className="text-lg font-extrabold text-[var(--ink)]">
              تأكيد حذف الفيديو
            </h3>
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              هل أنت متأكد من حذف الفيديو التالي نهائياً من مكتبة الثغرات؟
            </p>
            <div
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs font-bold text-[var(--link-and-active)]"
              dir="auto"
            >
              {confirmDeleteVideo.title || confirmDeleteVideo.id}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteVideo(null)}
                className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--ink)] disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="cursor-pointer rounded-xl bg-[var(--danger)] px-4 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:opacity-90 disabled:opacity-50"
              >
                {deleting ? 'جاري الحذف...' : 'تأكيد الحذف'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
