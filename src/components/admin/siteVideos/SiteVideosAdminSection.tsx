import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { apiRequest } from '../../../lib/api';
import {
  UNSUPPORTED_VIDEO_URL_ERROR,
  getVideoPlatformLabel,
  parseVideoUrl,
} from '../../../lib/youtube';
import type { SiteVideoItem, SiteVideoStatus } from '../../../types';
import { VideoPlatformMedia } from '../../video/VideoPlatformMedia';
import { SharedDeleteModal } from '../shared/SharedDeleteModal';
import { SharedEditModal } from '../shared/SharedEditModal';

const ADMIN_PAGE_LIMIT = 12;

function isSafeThumbInput(raw: string): boolean {
  if (!raw) return true;
  if (raw.startsWith('/')) return !raw.startsWith('//');
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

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
  const { getToken, hasPermission } = useAuth();
  const { showToast } = useToast();

  const canDelete = hasPermission('site_videos.delete');

  const [items, setItems] = useState<SiteVideoItem[]>([]);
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loadingEditDetail, setLoadingEditDetail] = useState(false);
  const [thumbTouched, setThumbTouched] = useState(false);
  const [isShortTouched, setIsShortTouched] = useState(false);
  const [form, setForm] = useState(createInitialForm);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] =
    useState<SiteVideoItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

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
    setForm(createInitialForm());
    setFormOpen(true);
    setFormError(null);
    setError(null);
  };

  const openEditForm = async (item: SiteVideoItem) => {
    setEditingId(item.id);
    setThumbTouched(Boolean(item.thumbnailUrl));
    setIsShortTouched(false);
    setForm({
      videoUrl:
        item.sourceUrl ||
        item.videoUrl ||
        (item.youtubeId
          ? item.isShort
            ? `https://www.youtube.com/shorts/${item.youtubeId}`
            : `https://www.youtube.com/watch?v=${item.youtubeId}`
          : ''),
      youtubeId: item.youtubeId || '',
      thumbnailUrl: item.thumbnailUrl || '',
      isShort: item.source === 'youtube' ? Boolean(item.isShort) : false,
      title: item.title || '',
      slug: item.slug || '',
      summary: item.summary || '',
      description: item.description || '',
      status: item.status || 'draft',
    });
    setFormOpen(true);
    setFormError(null);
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
    setFormError(null);
    setForm(createInitialForm());
  };

  const handleVideoUrlChange = (rawValue: string) => {
    setFormError(null);
    const trimmed = rawValue.trim();

    if (!trimmed) {
      setForm((prev) => ({
        ...prev,
        videoUrl: rawValue,
        youtubeId: '',
        thumbnailUrl: thumbTouched ? prev.thumbnailUrl : '',
        isShort: isShortTouched ? prev.isShort : false,
      }));
      return;
    }

    const parsed = parseVideoUrl(trimmed);
    if (!parsed.valid || !parsed.source) {
      setForm((prev) => ({
        ...prev,
        videoUrl: rawValue,
        youtubeId: '',
        thumbnailUrl: thumbTouched ? prev.thumbnailUrl : '',
        isShort: isShortTouched ? prev.isShort : false,
      }));
      return;
    }

    setForm((prev) => ({
      ...prev,
      videoUrl: rawValue,
      youtubeId: parsed.youtubeId || '',
      thumbnailUrl: thumbTouched ? prev.thumbnailUrl : parsed.thumbnailUrl,
      isShort:
        parsed.source === 'youtube'
          ? isShortTouched
            ? prev.isShort
            : parsed.isShort
          : false,
    }));
  };

  const parsedVideo = useMemo(
    () => parseVideoUrl(form.videoUrl),
    [form.videoUrl]
  );

  const fieldErrors = useMemo(() => {
    const errors: {
      videoUrl?: string;
      title?: string;
      thumbnailUrl?: string;
    } = {};

    if (!form.videoUrl.trim()) {
      errors.videoUrl =
        'يرجى لصق رابط فيديو (يوتيوب أو تيك توك أو فيسبوك).';
    } else if (!parsedVideo.valid || !parsedVideo.source) {
      errors.videoUrl = parsedVideo.error || UNSUPPORTED_VIDEO_URL_ERROR;
    }

    const titleTrimmed = form.title.trim();
    if (parsedVideo.valid && parsedVideo.source === 'facebook') {
      if (titleTrimmed.length < 2) {
        errors.title = 'العنوان مطلوب (حرفين على الأقل) لروابط فيسبوك.';
      }
    } else if (titleTrimmed && titleTrimmed.length < 2) {
      errors.title = 'إذا أدخلت عنواناً يجب أن يكون حرفين على الأقل.';
    }

    const thumbTrimmed = form.thumbnailUrl.trim();
    if (thumbTrimmed && !isSafeThumbInput(thumbTrimmed)) {
      errors.thumbnailUrl =
        'رابط الصورة المصغرة غير صالح (يسمح بـ https:// أو http:// أو مسار داخلي).';
    }

    return errors;
  }, [form.thumbnailUrl, form.title, form.videoUrl, parsedVideo]);

  const isFormValid = Object.keys(fieldErrors).length === 0;

  const saveVideo = async (targetStatus: SiteVideoStatus) => {
    if (!isFormValid || loadingEditDetail) return;
    setFormError(null);
    setError(null);
    setSaving(true);
    try {
      const token = await getToken();
      const payload = {
        videoUrl: form.videoUrl.trim(),
        source: parsedVideo.source,
        sourceId: parsedVideo.sourceId || '',
        sourceUrl: parsedVideo.sourceUrl || form.videoUrl.trim(),
        youtubeId:
          parsedVideo.source === 'youtube' ? parsedVideo.youtubeId : null,
        thumbnailUrl: (
          form.thumbnailUrl.trim() || parsedVideo.thumbnailUrl
        ).trim(),
        isShort: parsedVideo.source === 'youtube' ? form.isShort : false,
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
    await saveVideo('published');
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
    if (!confirmDeleteItem || !canDelete) return;
    setDeleting(true);
    setDeleteError(null);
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
      setDeleteError(msg);
      showToast(msg, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const previewThumbUrl =
    form.thumbnailUrl.trim() ||
    (parsedVideo.valid ? parsedVideo.thumbnailUrl : '');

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
              اضغط على أي صف للتعديل، أو أضف فيديو من يوتيوب أو تيك توك أو فيسبوك
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="cursor-pointer inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-xs sm:text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة فيديو للموقع</span>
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
                    onClick={() => void openEditForm(item)}
                    className="cursor-pointer hover:bg-[var(--surface-muted)]/60 transition-colors"
                  >
                    <td className="px-4 py-3.5 max-w-md">
                      <div className="flex items-center gap-3">
                        <div className="hidden sm:block w-20 shrink-0 overflow-hidden rounded-lg border border-[var(--border)]">
                          <VideoPlatformMedia
                            source={item.source}
                            thumbnailUrl={item.thumbnailUrl}
                            youtubeId={item.youtubeId}
                            title={item.title || item.slug}
                            isShort={item.isShort}
                            showPlayOverlay={false}
                          />
                        </div>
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
                        {item.source === 'youtube' && item.isShort
                          ? 'Shorts'
                          : getVideoPlatformLabel(item.source)}
                      </span>
                    </td>
                    <td
                      className="px-4 py-3.5 whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={togglingId === item.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleStatus(item);
                        }}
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
                    <td
                      className="px-4 py-3.5 whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2">
                        {item.status === 'published' && onNavigate && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onNavigate(
                                `/site-videos/${encodeURIComponent(item.slug)}`
                              );
                            }}
                            title="عرض في الموقع"
                            aria-label={`عرض ${item.title || item.slug}`}
                            className="cursor-pointer rounded-lg border border-[var(--warning-border)] bg-[var(--warning-bg)] p-2 text-[var(--warning)]"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void openEditForm(item);
                          }}
                          title="تعديل"
                          aria-label={`تعديل ${item.title || item.slug}`}
                          className="cursor-pointer rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] p-2 text-[var(--link-and-active)]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteError(null);
                              setConfirmDeleteItem(item);
                            }}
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

      {/* Shared Edit / Add Modal */}
      <SharedEditModal
        open={formOpen}
        title={editingId ? 'تعديل فيديو الموقع' : 'إضافة فيديو خاص بالموقع'}
        subtitle="عدّل بيانات الفيديو؛ زر الحفظ يظل معطلاً حتى تصبح جميع الحقول صحيحة."
        onClose={closeForm}
        onSubmit={handleSubmit}
        submitLabel={
          saving ? 'جاري الحفظ...' : editingId ? 'حفظ ونشر' : 'نشر الفيديو'
        }
        isValid={isFormValid && !loadingEditDetail}
        saving={saving}
        error={formError}
        extraActions={
          <button
            type="button"
            disabled={saving || loadingEditDetail || !isFormValid}
            onClick={() => void saveVideo('draft')}
            className="cursor-pointer min-h-[42px] rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-2.5 text-sm font-bold text-[var(--warning)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            حفظ كمسودة
          </button>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="site-video-url-input"
              className="block text-xs font-bold text-[var(--text-muted)]"
            >
              رابط الفيديو (يوتيوب أو تيك توك أو فيسبوك)
            </label>
            <input
              id="site-video-url-input"
              type="text"
              dir="ltr"
              value={form.videoUrl}
              onChange={(e) => handleVideoUrlChange(e.target.value)}
              aria-invalid={Boolean(fieldErrors.videoUrl)}
              aria-describedby={
                fieldErrors.videoUrl ? 'site-video-url-error' : undefined
              }
              placeholder="youtube.com/... أو tiktok.com/... أو facebook.com/... أو fb.watch/..."
              className={`w-full min-h-[42px] rounded-xl border bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:outline-none ${
                fieldErrors.videoUrl
                  ? 'border-[var(--danger)] focus:border-[var(--danger)]'
                  : 'border-[var(--border)] focus:border-[var(--brand)]'
              }`}
            />

            {fieldErrors.videoUrl && (
              <p
                id="site-video-url-error"
                role="alert"
                className="text-xs font-semibold text-[var(--danger)] pt-0.5"
              >
                {fieldErrors.videoUrl}
              </p>
            )}

            {!fieldErrors.videoUrl && parsedVideo.valid && parsedVideo.source && (
              <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
                <div className="w-24 shrink-0 overflow-hidden rounded-lg border border-[var(--border)]">
                  <VideoPlatformMedia
                    source={parsedVideo.source}
                    thumbnailUrl={previewThumbUrl}
                    youtubeId={parsedVideo.youtubeId}
                    title={form.title || getVideoPlatformLabel(parsedVideo.source)}
                    isShort={parsedVideo.source === 'youtube' ? form.isShort : false}
                    showPlayOverlay={false}
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[var(--link-and-active)]">
                      {parsedVideo.source === 'youtube'
                        ? form.isShort
                          ? 'تم اكتشاف YouTube Short'
                          : 'فيديو يوتيوب'
                        : getVideoPlatformLabel(parsedVideo.source)}
                    </span>
                    {parsedVideo.sourceId ? (
                      <span className="font-mono text-[var(--text-muted)]" dir="ltr">
                        ID: {parsedVideo.sourceId}
                      </span>
                    ) : parsedVideo.needsServerResolve ? (
                      <span className="text-[var(--text-muted)]">
                        رابط مختصر — سيتم فكه عند الحفظ
                      </span>
                    ) : null}
                  </div>
                  <p
                    className="truncate font-mono text-[11px] text-[var(--text-faint)]"
                    dir="ltr"
                  >
                    {parsedVideo.sourceUrl}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="site-video-title-input"
              className="block text-xs font-bold text-[var(--text-muted)]"
            >
              عنوان الفيديو
            </label>
            <input
              id="site-video-title-input"
              type="text"
              value={form.title}
              onChange={(e) =>
                setForm((p) => ({ ...p, title: e.target.value }))
              }
              aria-invalid={Boolean(fieldErrors.title)}
              placeholder={
                parsedVideo.source === 'facebook'
                  ? 'مطلوب لروابط فيسبوك'
                  : 'اختياري مع يوتيوب وتيك توك (يُجلب تلقائياً لو فاضي)'
              }
              className={`w-full min-h-[42px] rounded-xl border bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:outline-none ${
                fieldErrors.title
                  ? 'border-[var(--danger)] focus:border-[var(--danger)]'
                  : 'border-[var(--border)] focus:border-[var(--brand)]'
              }`}
            />
            {fieldErrors.title && (
              <p className="text-xs font-semibold text-[var(--danger)]">
                {fieldErrors.title}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="site-video-thumb-input"
              className="block text-xs font-bold text-[var(--text-muted)]"
            >
              رابط الصورة المصغرة (اختياري)
            </label>
            <input
              id="site-video-thumb-input"
              type="text"
              dir="ltr"
              value={form.thumbnailUrl}
              onChange={(e) => {
                setThumbTouched(e.target.value.trim().length > 0);
                setForm((p) => ({ ...p, thumbnailUrl: e.target.value }));
              }}
              aria-invalid={Boolean(fieldErrors.thumbnailUrl)}
              placeholder="يُجلب تلقائياً عند توفره"
              className={`w-full min-h-[42px] rounded-xl border bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:outline-none ${
                fieldErrors.thumbnailUrl
                  ? 'border-[var(--danger)] focus:border-[var(--danger)]'
                  : 'border-[var(--border)] focus:border-[var(--brand)]'
              }`}
            />
            {fieldErrors.thumbnailUrl && (
              <p className="text-xs font-semibold text-[var(--danger)]">
                {fieldErrors.thumbnailUrl}
              </p>
            )}
          </div>

          {(!parsedVideo.valid || parsedVideo.source === 'youtube') && (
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
          )}

          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="site-video-summary-input"
              className="block text-xs font-bold text-[var(--text-muted)]"
            >
              ملخص سريع (اختياري)
            </label>
            <input
              id="site-video-summary-input"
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
            <label
              htmlFor="site-video-desc-input"
              className="block text-xs font-bold text-[var(--text-muted)]"
            >
              الوصف التفصيلي (اختياري)
            </label>
            <textarea
              id="site-video-desc-input"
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
      </SharedEditModal>

      {/* Shared Delete Confirmation Modal */}
      {canDelete && (
        <SharedDeleteModal
          open={Boolean(confirmDeleteItem)}
          title="تأكيد الحذف النهائي للفيديو"
          description="هل أنت متأكد من حذف هذا الفيديو نهائياً من قسم فيديوهات الموقع؟ لا يمكن التراجع عن هذا الإجراء."
          itemName={confirmDeleteItem?.title || confirmDeleteItem?.slug || ''}
          deleting={deleting}
          error={deleteError}
          onCancel={() => {
            setDeleteError(null);
            setConfirmDeleteItem(null);
          }}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
