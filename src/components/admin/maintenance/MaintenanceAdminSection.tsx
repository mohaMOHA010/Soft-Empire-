import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { apiRequest } from '../../../lib/api';
import type {
  MaintenanceFaultItem,
  MaintenanceSeverity,
  MaintenanceStatus,
} from '../../../types';

const ADMIN_PAGE_LIMIT = 12;

const BRAND_OPTIONS = [
  { value: 'samsung', label: 'سامسونج (Samsung)' },
  { value: 'apple', label: 'أبل / آيفون (Apple)' },
  { value: 'xiaomi', label: 'شاومي (Xiaomi)' },
  { value: 'oppo', label: 'أوبو (OPPO)' },
  { value: 'huawei', label: 'هواوي (Huawei)' },
  { value: 'vivo', label: 'فيفو (Vivo)' },
  { value: 'realme', label: 'ريلمي (Realme)' },
  { value: 'infinix', label: 'إنفينكس (Infinix)' },
  { value: 'sony', label: 'سوني (Sony)' },
  { value: 'generic', label: 'أخرى (Generic)' },
];

const DEVICE_TYPE_OPTIONS = [
  { value: 'mobile', label: 'هواتف أندرويد (Mobile)' },
  { value: 'iphone', label: 'آيفون / آيباد (iPhone / iPad)' },
  { value: 'laptop', label: 'لابتوب (Laptop)' },
  { value: 'tablet', label: 'تابلت (Tablet)' },
  { value: 'multi', label: 'متعدد الأجهزة' },
];

const SEVERITY_OPTIONS: Array<{ value: MaintenanceSeverity; label: string }> = [
  { value: 'low', label: 'منخفض' },
  { value: 'medium', label: 'متوسط' },
  { value: 'high', label: 'عالي' },
  { value: 'critical', label: 'حرج' },
];

const BRAND_DISPLAY: Record<string, string> = {
  samsung: 'سامسونج',
  apple: 'أبل',
  xiaomi: 'شاومي',
  oppo: 'أوبو',
  huawei: 'هواوي',
  vivo: 'فيفو',
  realme: 'ريلمي',
  infinix: 'إنفينكس',
  sony: 'سوني',
  generic: 'أخرى',
};

const DEVICE_DISPLAY: Record<string, string> = {
  mobile: 'أندرويد',
  iphone: 'آيفون',
  laptop: 'لابتوب',
  tablet: 'تابلت',
  multi: 'متعدد',
};

const SEVERITY_DISPLAY: Record<MaintenanceSeverity, string> = {
  low: 'منخفض',
  medium: 'متوسط',
  high: 'عالي',
  critical: 'حرج',
};

function createInitialForm() {
  return {
    videoUrl: '',
    title: '',
    slug: '',
    summary: '',
    description: '',
    deviceType: 'mobile',
    brand: 'generic',
    severity: 'medium' as MaintenanceSeverity,
    thumbnailUrl: '',
    status: 'published' as MaintenanceStatus,
  };
}

export function MaintenanceAdminSection({
  onNavigate,
}: {
  onNavigate?: (path: string) => void;
}) {
  const { getToken } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<MaintenanceFaultItem[]>([]);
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
  const [form, setForm] = useState(createInitialForm);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] =
    useState<MaintenanceFaultItem | null>(null);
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
        items: MaintenanceFaultItem[];
        total?: number;
        totalPages?: number;
      }>(`/api/admin/maintenance?${params.toString()}`, { token });
      const list = Array.isArray(res?.items) ? res.items : [];
      setItems(list);
      setTotal(Number(res?.total ?? list.length));
      setTotalPages(Number(res?.totalPages ?? 0));
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر تحميل قائمة أعطال الصيانة'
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
    setForm(createInitialForm());
    setFormOpen(true);
    setFormError(null);
    setError(null);
  };

  const openEditForm = async (item: MaintenanceFaultItem) => {
    setEditingId(item.id);
    setForm({
      videoUrl: item.videoUrl || '',
      title: item.title || '',
      slug: item.slug || '',
      summary: item.summary || '',
      description: item.description || '',
      deviceType: item.deviceType || 'mobile',
      brand: item.brand || 'generic',
      severity: item.severity || 'medium',
      thumbnailUrl: item.thumbnailUrl || '',
      status: item.status || 'draft',
    });
    setFormOpen(true);
    setFormError(null);
    setError(null);

    if (!item.description) {
      setLoadingEditDetail(true);
      try {
        const token = await getToken();
        const detail = await apiRequest<{ item?: MaintenanceFaultItem }>(
          `/api/admin/maintenance/${encodeURIComponent(item.id)}`,
          { token }
        );
        if (detail?.item) {
          setForm((prev) => ({
            ...prev,
            description: detail.item?.description || prev.description,
          }));
        }
      } catch {
        // Keep existing summary/fields if detail hydration fails
      } finally {
        setLoadingEditDetail(false);
      }
    }
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setLoadingEditDetail(false);
    setFormError(null);
    setForm(createInitialForm());
  };

  const saveFault = async (targetStatus: MaintenanceStatus) => {
    setSaving(true);
    setFormError(null);
    setError(null);
    try {
      const token = await getToken();
      const payload = {
        videoUrl: form.videoUrl.trim(),
        title: form.title.trim(),
        slug: form.slug.trim(),
        summary: form.summary.trim(),
        description: form.description.trim(),
        deviceType: form.deviceType || 'mobile',
        brand: form.brand || 'generic',
        severity: form.severity || 'medium',
        thumbnailUrl: form.thumbnailUrl.trim(),
        status: targetStatus,
      };

      if (editingId) {
        const res = await apiRequest<{
          ok: boolean;
          item?: MaintenanceFaultItem | null;
        }>(`/api/admin/maintenance/${encodeURIComponent(editingId)}`, {
          method: 'PUT',
          token,
          body: payload,
        });
        if (res?.item) {
          const updated = res.item;
          setItems((prev) =>
            prev.map((row) => (row.id === updated.id ? updated : row))
          );
        }
        showToast('تم تحديث عطل الصيانة بنجاح.', 'success');
      } else {
        const res = await apiRequest<{
          ok: boolean;
          item?: MaintenanceFaultItem | null;
        }>('/api/admin/maintenance', {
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
            ? 'تم نشر عطل الصيانة بنجاح.'
            : 'تم حفظ عطل الصيانة كمسودة.',
          'success'
        );
      }

      closeForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حفظ عطل الصيانة';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveFault(form.status);
  };

  const handleToggleStatus = async (item: MaintenanceFaultItem) => {
    if (togglingId) return;
    const nextStatus: MaintenanceStatus =
      item.status === 'published' ? 'draft' : 'published';
    setTogglingId(item.id);
    try {
      const token = await getToken();
      const res = await apiRequest<{
        ok: boolean;
        item?: MaintenanceFaultItem | null;
      }>(`/api/admin/maintenance/${encodeURIComponent(item.id)}`, {
        method: 'PUT',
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
          ? 'تم نشر العطل وظهوره على الموقع.'
          : 'تم إلغاء النشر وإعادته للمسودة.',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تغيير حالة النشر',
        'error'
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem) return;
    setDeleting(true);
    try {
      const token = await getToken();
      await apiRequest(
        `/api/admin/maintenance/${encodeURIComponent(confirmDeleteItem.id)}`,
        {
          method: 'DELETE',
          token,
        }
      );
      const deletedId = confirmDeleteItem.id;
      showToast('تم حذف عطل الصيانة بنجاح.', 'success');
      if (editingId === deletedId) {
        closeForm();
      }
      setConfirmDeleteItem(null);
      const remainingOnPage = items.filter((row) => row.id !== deletedId);
      setItems(remainingOnPage);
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
      const msg = err instanceof Error ? err.message : 'تعذر حذف عطل الصيانة';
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
          <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]">
            <Wrench className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[var(--ink)]">
              إدارة أعطال الصيانة ({total.toLocaleString('en-US')})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              إضافة وتعديل ونشر شروحات وفيديوهات أعطال الصيانة (روابط يوتيوب أو MP4 مباشر)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={formOpen && !editingId ? closeForm : openAddForm}
          className="cursor-pointer inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-xs sm:text-sm font-bold text-[var(--accent-ink)] hover:opacity-90 transition-opacity shrink-0"
        >
          {formOpen && !editingId ? (
            <>
              <X className="h-4 w-4" />
              <span>إغلاق الفورم</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>إضافة فيديو عطل</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger)]">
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
              {editingId ? 'تعديل عطل الصيانة' : 'إضافة فيديو عطل صيانة جديد'}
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
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-bold text-[var(--text-muted)]">
                رابط الفيديو (يوتيوب أو رابط MP4 مباشر)
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.videoUrl}
                onChange={(e) => {
                  setFormError(null);
                  setForm((p) => ({ ...p, videoUrl: e.target.value }));
                }}
                placeholder="https://www.youtube.com/watch?v=... أو https://.../video.mp4"
                className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-bold text-[var(--text-muted)]">
                عنوان العطل
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) =>
                  setForm((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="اختياري مع يوتيوب (يُجلب تلقائياً لو فاضي)، ومطلوب مع الروابط المباشرة"
                className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-muted)]">
                نوع الجهاز
              </label>
              <select
                value={form.deviceType}
                onChange={(e) =>
                  setForm((p) => ({ ...p, deviceType: e.target.value }))
                }
                className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                {DEVICE_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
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
                className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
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
                درجة الخطورة
              </label>
              <select
                value={form.severity}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    severity: e.target.value as MaintenanceSeverity,
                  }))
                }
                className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                {SEVERITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-muted)]">
                رابط الصورة المصغرة (اختياري)
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.thumbnailUrl}
                onChange={(e) =>
                  setForm((p) => ({ ...p, thumbnailUrl: e.target.value }))
                }
                placeholder="يُستخرج تلقائياً من يوتيوب لو فاضي"
                className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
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
                placeholder="وصف مختصر يظهر في كارت العطل"
                className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-bold text-[var(--text-muted)]">
                الوصف التفصيلي وخطوات الصيانة (اختياري)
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
                    : 'اكتب خطوات التشخيص أو القياسات والملاحظات الفنية...'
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
                  onClick={() => void saveFault('published')}
                  className="cursor-pointer min-h-[42px] rounded-xl bg-[var(--accent)] px-5 py-2 text-xs sm:text-sm font-bold text-[var(--accent-ink)] hover:opacity-90 disabled:opacity-60"
                >
                  {saving ? 'جاري الحفظ...' : 'حفظ ونشر'}
                </button>
                <button
                  type="button"
                  disabled={saving || loadingEditDetail}
                  onClick={() => void saveFault('draft')}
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
                  onClick={() => void saveFault('published')}
                  className="cursor-pointer min-h-[42px] rounded-xl bg-[var(--accent)] px-5 py-2 text-xs sm:text-sm font-bold text-[var(--accent-ink)] hover:opacity-90 disabled:opacity-60"
                >
                  {saving ? 'جاري النشر...' : 'نشر الفيديو'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveFault('draft')}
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
          placeholder="ابحث بعنوان العطل أو الماركة أو نوع الجهاز..."
          aria-label="ابحث في أعطال الصيانة"
          className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 pr-10 pl-4 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
        />
      </div>

      {/* Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            جاري تحميل أعطال الصيانة...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-[var(--text-muted)]">
            لا توجد أعطال صيانة مطابقة حالياً.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3.5 font-bold">العنوان</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">الماركة / الجهاز</th>
                  <th className="px-4 py-3.5 font-bold whitespace-nowrap">الخطورة</th>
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
                      <div className="font-bold text-[var(--ink)] line-clamp-2" dir="auto">
                        {item.title || item.slug}
                      </div>
                      <div
                        className="mt-0.5 text-[11px] font-mono text-[var(--text-faint)] truncate max-w-xs"
                        dir="ltr"
                      >
                        /{item.slug}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--text-muted)] whitespace-nowrap">
                      <span className="font-semibold text-[var(--warning)]">
                        {BRAND_DISPLAY[item.brand] || item.brand}
                      </span>
                      {' · '}
                      <span>{DEVICE_DISPLAY[item.deviceType] || item.deviceType}</span>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-[var(--ink)] whitespace-nowrap">
                      {SEVERITY_DISPLAY[item.severity] || item.severity}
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
                              onNavigate(`/maintenance/${encodeURIComponent(item.slug)}`)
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
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteItem(item)}
                          title="حذف"
                          aria-label={`حذف ${item.title || item.slug}`}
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
      {confirmDeleteItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد حذف عطل الصيانة"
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
              تأكيد حذف عطل الصيانة
            </h3>
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              هل أنت متأكد من حذف هذا الشرح نهائياً من قسم أعطال الصيانة؟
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
