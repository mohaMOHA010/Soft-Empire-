import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { apiRequest } from '../../../lib/api';
import {
  buildYouTubeFallbackThumbnailUrl,
  parseYouTubeUrl,
} from '../../../lib/youtube';
import type { SiteVideoItem, SiteVideoStatus } from '../../../types';

const ADMIN_PAGE_LIMIT = 12;

function createInitialForm() {
  return {
    videoUrl: '',
    youtubeId: '',
    thumbnailUrl: '',
    isShort: false,
    title: '',
    slug: '',
    summary: '',
    description: '',
    status: 'published' as SiteVideoStatus,
  };
}

export function SiteVideosAdminSection({
  onNavigate,
}: {
  onNavigate?: (path: string) => void;
}) {
  const { user, dbUser, getToken } = useAuth();
  const { showToast } = useToast();

  const isAdmin = user?.role === 'admin' || dbUser?.role === 'admin';

  const [items, setItems] = useState<SiteVideoItem[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loadingEditDetail, setLoadingEditDetail] = useState(false);
  const [thumbTouched, setThumbTouched] = useState(false);
  const [isShortTouched, setIsShortTouched] = useState(false);
  const [previewFallbackThumb, setPreviewFallbackThumb] = useState(false);
  const [form, setForm] = useState(createInitialForm);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] =
    useState<SiteVideoItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadItems = useCallback(async () => {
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
        items: SiteVideoItem[];
        total?: number;
        totalPages?: number;
      }>(`/api/admin/site-videos?${params.toString()}`, { token });
      const list = Array.isArray(res?.items) ? res.items : [];
      setItems(list);
      setTotal(Number(res?.total ?? list.length));
      setTotalPages(Number(res?.totalPages ?? 0));
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر تحميل قائمة فيديوهات الموقع'
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, getToken, page]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const openAddForm = () => {
    setEditingId(null);
    setLoadingEditDetail(false);
    setThumbTouched(false);
    setIsShortTouched(false);
    setPreviewFallbackThumb(false);
    setForm(createInitialForm());
    setFormOpen(true);
    setFormError(null);
    setUrlError(null);
    setError(null);
  };

  const openEditForm = async (item: SiteVideoItem) => {
    setEditingId(item.id);
    setThumbTouched(false);
    setIsShortTouched(false);
    setPreviewFallbackThumb(false);
    setForm({
      videoUrl:
        item.videoUrl ||
        (item.youtubeId
          ? item.isShort
            ? `https://www.youtube.com/shorts/${item.youtubeId}`
            : `https://www.youtube.com/watch?v=${item.youtubeId}`
          : ''),
      youtubeId: item.youtubeId || '',
      thumbnailUrl: item.thumbnailUrl || '',
      isShort: Boolean(item.isShort),
      title: item.title || '',
      slug: item.slug || '',
      summary: item.summary || '',
      description: item.description || '',
      status: item.status || 'draft',
    });
    setFormOpen(true);
    setFormError(null);
    setUrlError(null);
    setError(null);

    if (!item.description) {
      setLoadingEditDetail(true);
      try {
        const token = await getToken();
        const detail = await apiRequest<{ item?: SiteVideoItem }>(
          `/api/admin/site-videos/${encodeURIComponent(item.id)}`,
          { token }
        );
        if (detail?.item) {
          setForm((prev) => ({
            ...prev,
            description: detail.item?.description || prev.description,
          }));
        }
      } catch {
        // Keep existing fields if detail fetch fails
      } finally {
        setLoadingEditDetail(false);
      }
    }
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setLoadingEditDetail(false);
    setThumbTouched(false);
    setIsShortTouched(false);
    setPreviewFallbackThumb(false);
    setFormError(null);
    setUrlError(null);
    setForm(createInitialForm());
  };

  const handleVideoUrlChange = (rawValue: string) => {
    setFormError(null);
    setPreviewFallbackThumb(false);
    const trimmed = rawValue.trim();

    if (!trimmed) {
      setUrlError(null);
      setForm((prev) => ({
        ...prev,
        videoUrl: rawValue,
        youtubeId: '',
        thumbnailUrl: thumbTouched ? prev.thumbnailUrl : '',
        isShort: isShortTouched ? prev.isShort : false,
      }));
      return;
    }

    const parsed = parseYouTubeUrl(trimmed);
    if (!parsed.valid || !parsed.youtubeId) {
      setUrlError(
        parsed.error ||
          'رابط يوتيوب غير صحيح. الصق رابط watch أو youtu.be أو shorts.'
      );
      setForm((prev) => ({
        ...prev,
        videoUrl: rawValue,
        youtubeId: '',
        thumbnailUrl: thumbTouched ? prev.thumbnailUrl : '',
        isShort: isShortTouched ? prev.isShort : false,
      }));
      return;
    }

    setUrlError(null);
    setForm((prev) => ({
      ...prev,
      videoUrl: rawValue,
      youtubeId: parsed.youtubeId || '',
      thumbnailUrl: thumbTouched ? prev.thumbnailUrl : parsed.thumbnailUrl,
      isShort: isShortTouched ? prev.isShort : parsed.isShort,
    }));
  };

  const saveVideo = async (targetStatus: SiteVideoStatus) => {
    setFormError(null);
    setError(null);

    const parsed = parseYouTubeUrl(form.videoUrl);
    if (!parsed.valid || !parsed.youtubeId) {
      const msg =
        parsed.error ||
        'رابط يوتيوب غير صحيح. الصق رابط watch أو youtu.be أو shorts.';
      setUrlError(msg);
      setFormError(msg);
      return;
    }
    setUrlError(null);

    setSaving(true);
    try {
      const token = await getToken();
      const payload = {
        videoUrl: form.videoUrl.trim(),
        youtubeId: parsed.youtubeId,
        thumbnailUrl: (form.thumbnailUrl || parsed.thumbnailUrl).trim(),
        isShort: form.isShort,
        title: form.title.trim(),
        slug: form.slug.trim(),
        summary: form.summary.trim(),
        description: form.description.trim(),
        status: targetStatus,
      };

      if (editingId) {
        const res = await apiRequest<{
          ok: boolean;
          item?: SiteVideoItem | null;
        }>(`/api/site-videos/${encodeURIComponent(editingId)}`, {
          method: 'PATCH',
          token,
          body: payload,
        });
        if (res?.item) {
          const updated = res.item;
          setItems((prev) =>
            prev.map((row) => (row.id === updated.id ? updated : row))
          );
        }
        showToast('تم تحديث الفيديو بنجاح.', 'success');
      } else {
        const res = await apiRequest<{
          ok: boolean;
          item?: SiteVideoItem | null;
        }>('/api/site-videos', {
          method: 'POST',
          token,
          body: payload,
        });
        if (res?.item) {
          const created = res.item;
          setItems((prev) =>
            [created, ...prev.filter((row) => row.id !== created.id)].slice(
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
        showToast(
          targetStatus === 'published'
            ? 'تم نشر الفيديو بنجاح.'
            : 'تم حفظ الفيديو كمسودة.',
          'success'
        );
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveVideo(form.status);
  };

  const handleToggleStatus = async (item: SiteVideoItem) => {
    if (togglingId) return;
    const nextStatus: SiteVideoStatus =
      item.status === 'published' ? 'draft' : 'published';
    setTogglingId(item.id);
    try {
      const token = await getToken();
      const res = await apiRequest<{
        ok: boolean;
        item?: SiteVideoItem | null;
      }>(`/api/site-videos/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        token,
        body: { status: nextStatus },
      });
      if (res?.item) {
        const updated = res.item;
        setItems((prev) =>
          prev.map((row) => (row.id === updated.id ? updated : row))
        );
      } else {
        setItems((prev) =>
          prev.map((row) =>
            row.id === item.id ? { ...row, status: nextStatus } : row
          )
        );
      }
      showToast(
        nextStatus === 'published'
          ? 'تم نشر الفيديو وظهوره على الموقع.'
          : 'تم إلغاء النشر وإعادته للمسودة.',
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تغيير حالة النشر';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem || !isAdmin) return;
    setDeleting(true);
    try {
      const token = await getToken();
      await apiRequest(
        `/api/site-videos/${encodeURIComponent(confirmDeleteItem.id)}`,
        {
          method: 'DELETE',
          token,
        }
      );
      const deletedId = confirmDeleteItem.id;
      showToast('تم حذف الفيديو نهائياً بنجاح.', 'success');
      if (editingId === deletedId) {
        closeForm();
      }
      setConfirmDeleteItem(null);
      const remainingOnPage = items.filter((row) => row.id !== deletedId);
      setItems(remainingOnPage);
      setTotal((prevTotal) => {
        const nextTotal = Math.max(0, prevTotal - 1);
        const nextPages =
          nextTotal === 0 ? 0 : Math.ceil(nextTotal / ADMIN_PAGE_LIMIT);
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

  const previewThumbUrl = form.youtubeId
    ? previewFallbackThumb
      ? buildYouTubeFallbackThumbnailUrl(form.youtubeId)
      : form.thumbnailUrl || `https://i.ytimg.com/vi/${encodeURIComponent(form.youtubeId)}/maxresdefault.jpg`
    : '';

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="glass-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--link-and-active)]">
            <Film className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[var(--ink)]">
              إدارة فيديوهات الموقع ({total.toLocaleString('en-US')})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              إضافة وتعديل ونشر الفيديوهات الخاصة بالموقع من روابط يوتيوب (watch أو youtu.be أو shorts)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={formOpen && !editingId ? closeForm : openAddForm}
          className="cursor-pointer inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-xs sm:text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors shrink-0"
        >
          {formOpen && !editingId ? (
            <>
              <X className="h-4 w-4" />
              <span>إغلاق الفورم</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>إضافة فيديو للموقع</span>
            </>
          )}
        </button>
      </div>

      {/* Top Error Banner */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm font-semibold text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {/* Add / Edit Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="glass-card rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[var(--divider)] pb-3">
            <h3 className="text-base font-extrabold text-[var(--ink)]">
              {editingId ? 'تعديل فيديو الموقع' : 'إضافة فيديو خاص بالموقع'}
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* YouTube URL Input + Inline Validation + Auto Extraction Preview */}
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="site-video-url-input"
                className="block text-xs font-bold text-[var(--text-muted)]"
              >
                رابط فيديو يوتيوب (watch أو youtu.be أو shorts)
              </label>
              <input
                id="site-video-url-input"
                type="text"
                dir="ltr"
                value={form.videoUrl}
                onChange={(e) => handleVideoUrlChange(e.target.value)}
                aria-invalid={Boolean(urlError)}
                aria-describedby={urlError ? 'site-video-url-error' : undefined}
                placeholder="https://www.youtube.com/watch?v=... أو https://youtu.be/... أو https://www.youtube.com/shorts/..."
                className={`w-full min-h-[42px] rounded-xl border bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:outline-none ${
                  urlError
                    ? 'border-[var(--danger)] focus:border-[var(--danger)]'
                    : 'border-[var(--border)] focus:border-[var(--brand)]'
                }`}
              />

              {urlError && (
                <p
                  id="site-video-url-error"
                  role="alert"
                  className="text-xs font-semibold text-[var(--danger)] pt-0.5"
                >
                  {urlError}
                </p>
              )}

              {!urlError && form.youtubeId && (
                <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
                  {previewThumbUrl && (
                    <img
                      src={previewThumbUrl}
                      alt="معاينة الصورة المصغرة"
                      onError={() => setPreviewFallbackThumb(true)}
                      className="h-14 w-24 shrink-0 rounded-lg border border-[var(--border)] object-cover bg-black"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[var(--link-and-active)]">
                        {form.isShort ? 'تم اكتشاف YouTube Short' : 'فيديو يوتيوب عادي'}
                      </span>
                      <span className="font-mono text-[var(--text-muted)]" dir="ltr">
                        ID: {form.youtubeId}
                      </span>
                    </div>
                    <p
                      className="truncate font-mono text-[11px] text-[var(--text-faint)]"
                      dir="ltr"
                    >
                      {form.thumbnailUrl}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-bold text-[var(--text-muted)]">
                عنوان الفيديو
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) =>
                  setForm((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="اختياري مع يوتيوب (يُجلب تلقائياً لو فاضي)"
                className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-muted)]">
                رابط الصورة المصغرة (تلقائي من يوتيوب)
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.thumbnailUrl}
                onChange={(e) => {
                  setThumbTouched(e.target.value.trim().length > 0);
                  setForm((p) => ({ ...p, thumbnailUrl: e.target.value }));
                }}
                placeholder="https://i.ytimg.com/vi/{id}/maxresdefault.jpg"
                className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            <div className="flex items-end pb-1">
              <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-xs font-bold text-[var(--ink)]">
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

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-bold text-[var(--text-muted)]">
                ملخص سريع (اختياري)
              </label>
              <input
                type="text"
                value={form.summary}
                onChange={(e) =>
                  setForm((p) => ({ ...p, summary: e.target.value }))
                }
                placeholder="وصف مختصر يظهر في كارت الفيديو"
                className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-bold text-[var(--text-muted)]">
                الوصف التفصيلي (اختياري)
              </label>
              <textarea
                rows={4}
                disabled={loadingEditDetail}
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder={
                  loadingEditDetail
                    ? 'جاري تحميل الوصف التفصيلي...'
                    : 'اكتب تفاصيل أو ملاحظات الفيديو...'
                }
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            {editingId ? (
              <>
                <button
                  type="button"
                  disabled={saving || loadingEditDetail}
                  onClick={() => void saveVideo('published')}
                  className="cursor-pointer min-h-[42px] rounded-xl bg-[var(--brand)] px-5 py-2 text-xs sm:text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-60"
                >
                  {saving ? 'جاري الحفظ...' : 'حفظ ونشر'}
                </button>
                <button
                  type="button"
                  disabled={saving || loadingEditDetail}
                  onClick={() => void saveVideo('draft')}
                  className="cursor-pointer min-h-[42px] rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-5 py-2 text-xs sm:text-sm font-bold text-[var(--warning)] disabled:opacity-60"
                >
                  حفظ كمسودة
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveVideo('published')}
                  className="cursor-pointer min-h-[42px] rounded-xl bg-[var(--brand)] px-5 py-2 text-xs sm:text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-60"
                >
                  {saving ? 'جاري النشر...' : 'نشر الفيديو'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveVideo('draft')}
                  className="cursor-pointer min-h-[42px] rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-5 py-2 text-xs sm:text-sm font-bold text-[var(--warning)] disabled:opacity-60"
                >
                  حفظ كمسودة
                </button>
              </>
            )}

            <button
              type="button"
              onClick={closeForm}
              className="cursor-pointer min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-2 text-xs sm:text-sm font-bold text-[var(--text-muted)] hover:text-[var(--ink)]"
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
          placeholder="ابحث بعنوان الفيديو أو الملخص أو معرف يوتيوب..."
          aria-label="ابحث في فيديوهات الموقع"
          className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 pr-10 pl-4 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
        />
      </div>

      {/* Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            جاري تحميل فيديوهات الموقع...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-[var(--text-muted)]">
            لا توجد فيديوهات مطابقة حالياً.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3.5 font-bold">الفيديو</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">النوع</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">الحالة</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--divider)]">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[var(--surface-muted)]/60 transition-colors"
                  >
                    <td className="px-4 py-3.5 max-w-md">
                      <div className="flex items-center gap-3">
                        {item.thumbnailUrl && (
                          <img
                            src={item.thumbnailUrl}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="hidden sm:block h-11 w-20 shrink-0 rounded-lg border border-[var(--border)] object-cover bg-black"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-[var(--ink)] line-clamp-2" dir="auto">
                            {item.title || item.slug}
                          </div>
                          <div
                            className="mt-0.5 text-[11px] font-mono text-[var(--text-faint)] truncate max-w-xs"
                            dir="ltr"
                          >
                            /{item.slug}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          item.isShort
                            ? 'text-[var(--warning)]'
                            : 'text-[var(--link-and-active)]'
                        }
                      >
                        {item.isShort ? 'Shorts' : 'فيديو عادي'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={togglingId === item.id}
                        onClick={() => void handleToggleStatus(item)}
                        className={`cursor-pointer inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors disabled:opacity-50 ${
                          item.status === 'published'
                            ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                            : 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                        }`}
                        title={
                          item.status === 'published'
                            ? 'إلغاء النشر (تحويل لمسودة)'
                            : 'نشر الآن'
                        }
                      >
                        {item.status === 'published' ? (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            <span>منشور</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            <span>مسودة</span>
                          </>
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {item.status === 'published' && onNavigate && (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate(`/site-videos/${encodeURIComponent(item.slug)}`)
                            }
                            title="عرض في الموقع"
                            aria-label={`عرض ${item.title || item.slug}`}
                            className="cursor-pointer rounded-lg border border-[var(--warning-border)] bg-[var(--warning-bg)] p-2 text-[var(--warning)]"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void openEditForm(item)}
                          title="تعديل"
                          aria-label={`تعديل ${item.title || item.slug}`}
                          className="cursor-pointer rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] p-2 text-[var(--link-and-active)]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteItem(item)}
                            title="حذف نهائي"
                            aria-label={`حذف ${item.title || item.slug}`}
                            className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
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

      {/* Admin-only Delete Confirmation Modal */}
      {isAdmin && confirmDeleteItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد حذف الفيديو"
          onClick={() => {
            if (!deleting) setConfirmDeleteItem(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card w-full max-w-md rounded-2xl border border-[var(--danger-border)] bg-[var(--surface)] p-6 space-y-4 shadow-[var(--shadow)]"
          >
            <h3 className="text-lg font-extrabold text-[var(--ink)]">
              تأكيد الحذف النهائي للفيديو
            </h3>
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              هل أنت متأكد من حذف هذا الفيديو نهائياً من قسم فيديوهات الموقع؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs font-bold text-[var(--warning)]"
              dir="auto"
            >
              {confirmDeleteItem.title || confirmDeleteItem.slug}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteItem(null)}
                className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--ink)] disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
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
