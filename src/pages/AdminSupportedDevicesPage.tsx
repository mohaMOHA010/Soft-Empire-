import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, resolveApiUrl } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import { useToast } from '../context/ToastContext';
import { History, Pencil, Plus, RefreshCw, Search, Smartphone, Trash2, X } from 'lucide-react';

type AdminDevice = {
  id: string;
  brand: string;
  modelName: string;
  codes: string[];
  operations: string[];
  chipset: string;
  chipsetFamily: string;
  tool: string;
  notes: string;
  status: string;
  updatedAt: string;
};

type OperationFilter = { key: string; labelAr: string; categorySlug: string; count: number };

type FormState = {
  brand: string;
  modelName: string;
  codesText: string;
  operations: string[];
  chipset: string;
  chipsetFamily: string;
  tool: string;
  notes: string;
  status: 'draft' | 'published';
};

type AdminListResponse = {
  items?: AdminDevice[];
  total?: number;
  totalPages?: number;
};

type HistoryResponse = {
  items?: Array<{ action: string; actor_email: string; details: string; created_at: string }>;
};

const EMPTY_FORM: FormState = {
  brand: '',
  modelName: '',
  codesText: '',
  operations: [],
  chipset: '',
  chipsetFamily: '',
  tool: '',
  notes: '',
  status: 'published',
};

const INPUT_CLASS =
  'min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]';

const CAIRO_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Cairo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function formatCairoTime(value: string): string {
  const raw = String(value || '').trim();
  if (!raw) return '';
  // التواريخ بتيجي من D1 بصيغة ISO فيها Z؛ لو مفيش منطقة زمنية بنفترض UTC
  const hasZone = /Z$|[+-]\d{2}:?\d{2}$/.test(raw);
  const date = new Date(hasZone ? raw : `${raw.replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return raw;
  return CAIRO_FORMATTER.format(date);
}

const ACTION_LABELS: Record<string, string> = {
  create: 'إضافة',
  update: 'تعديل',
  delete: 'حذف',
  import: 'استيراد',
};

function actionLabel(action: string): string {
  const raw = String(action || '');
  const key = raw.replace(/^support\./, '').toLowerCase();
  return ACTION_LABELS[key] || raw.replace('support.', '');
}

type Props = { onNavigate: (path: string, options?: { replace?: boolean }) => void };

export default function AdminSupportedDevicesPage({ onNavigate }: Props) {
  const { user, loading, getToken, hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('support.manage');
  const canDelete = hasPermission('support.delete');

  const [items, setItems] = useState<AdminDevice[]>([]);
  const [total, setTotal] = useState(0);
  const [catalogueTotal, setCatalogueTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [operations, setOperations] = useState<OperationFilter[]>([]);

  const [panelOpen, setPanelOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [history, setHistory] = useState<
    Array<{ action: string; actor_email: string; details: string; created_at: string }>
  >([]);

  const [deleteTarget, setDeleteTarget] = useState<AdminDevice | null>(null);
  const [deleteWord, setDeleteWord] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    applySeoMetadata({
      title: 'إدارة الأجهزة المدعومة – Soft Empire',
      description: 'إدارة جدول الأجهزة المدعومة في مكتشف التوافق.',
      path: '/admin/supported-devices',
    });
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      onNavigate('/login?next=%2Fadmin%2Fsupported-devices', { replace: true });
      return;
    }
    if (!canManage) onNavigate('/no-access', { replace: true });
  }, [loading, user, canManage, onNavigate]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setQuery(queryInput);
      setPage(1);
    }, 200);
    return () => window.clearTimeout(handle);
  }, [queryInput]);

  const loadList = useCallback(async () => {
    if (!canManage) return;
    setListLoading(true);
    setListError(null);
    try {
      const token = await getToken();
      const search = new URLSearchParams({ page: String(page), limit: '25' });
      if (query.trim()) search.set('q', query.trim());
      if (statusFilter) search.set('status', statusFilter);
      const data = await apiRequest<AdminListResponse>(
        `/api/admin/support/devices?${search.toString()}`,
        { token }
      );
      setItems(Array.isArray(data?.items) ? data.items : []);
      setTotal(Number(data?.total ?? 0));
      setTotalPages(Number(data?.totalPages ?? 0));
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'تعذر تحميل الأجهزة');
    } finally {
      setListLoading(false);
    }
  }, [canManage, getToken, page, query, statusFilter]);

  useEffect(() => {
    if (!loading && canManage) loadList();
  }, [loading, canManage, loadList]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(resolveApiUrl('/api/support/devices?limit=1'), {
      credentials: 'include',
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        setOperations(
          Array.isArray(data?.filters?.operations) ? data.filters.operations : []
        );
        setCatalogueTotal(Number(data?.total || 0));
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setHistory([]);
    setPanelOpen(true);
  };

  const openEdit = async (device: AdminDevice) => {
    setEditingId(device.id);
    setFormError(null);
    setForm({
      brand: device.brand,
      modelName: device.modelName,
      codesText: device.codes.join(', '),
      operations: device.operations,
      chipset: device.chipset,
      chipsetFamily: device.chipsetFamily,
      tool: device.tool,
      notes: device.notes,
      status: device.status === 'draft' ? 'draft' : 'published',
    });
    setPanelOpen(true);
    try {
      const token = await getToken();
      const data = await apiRequest<HistoryResponse>(
        `/api/admin/support/history?deviceId=${encodeURIComponent(device.id)}`,
        { token }
      );
      setHistory(Array.isArray(data?.items) ? data.items : []);
    } catch {
      setHistory([]);
    }
  };

  const closePanel = () => {
    setPanelOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setHistory([]);
  };

  const save = async () => {
    if (saving) return;
    if (!form.modelName.trim()) {
      setFormError('اسم الموديل مطلوب.');
      return;
    }
    if (!form.brand.trim()) {
      setFormError('الماركة مطلوبة.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const token = await getToken();
      const payload = {
        brand: form.brand.trim(),
        modelName: form.modelName.trim(),
        codes: form.codesText
          .split(/[,|;]/)
          .map((code) => code.trim())
          .filter(Boolean),
        operations: form.operations,
        chipset: form.chipset.trim(),
        chipsetFamily: form.chipsetFamily.trim(),
        tool: form.tool.trim(),
        notes: form.notes.trim(),
        status: form.status,
      };
      if (editingId) {
        await apiRequest(`/api/admin/support/devices/${encodeURIComponent(editingId)}`, {
          method: 'PATCH',
          token,
          body: payload,
        });
        showToast('تم تحديث الجهاز', 'success');
      } else {
        await apiRequest('/api/admin/support/devices', {
          method: 'POST',
          token,
          body: payload,
        });
        showToast('تم إضافة الجهاز', 'success');
      }
      closePanel();
      loadList();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذر الحفظ';
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    if (deleteWord.trim() !== 'حذف') {
      showToast('اكتب كلمة «حذف» للتأكيد', 'error');
      return;
    }
    setDeleting(true);
    try {
      const token = await getToken();
      await apiRequest(`/api/admin/support/devices/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
        token,
      });
      showToast('تم حذف الجهاز', 'success');
      setDeleteTarget(null);
      setDeleteWord('');
      loadList();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر الحذف', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading || !user || !canManage) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-[var(--text-muted)]">
        جاري التحقق من صلاحيات الإدارة...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
            إدارة الأجهزة المدعومة
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            كل تعديل هنا بيظهر في الصفحة العامة فورًا. الأجهزة:{' '}
            {(catalogueTotal || total).toLocaleString('en-US')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadList}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] hover:border-[var(--brand)]"
          >
            <RefreshCw className="h-4 w-4" />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--on-dark)]"
          >
            <Plus className="h-4 w-4" />
            <span>جهاز جديد</span>
          </button>
        </div>
      </div>

      <section className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)] sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
          <input
            type="search"
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
            placeholder="ابحث بالموديل أو الكود أو الماركة..."
            aria-label="ابحث في الأجهزة"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-10 pl-4 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>
        <span className="shrink-0 self-center text-xs font-semibold text-[var(--text-muted)]">
          النتائج: {total.toLocaleString('en-US')}
        </span>
        <select
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--ink)]"
        >
          <option value="">كل الحالات</option>
          <option value="published">منشور</option>
          <option value="draft">مسودة</option>
        </select>
      </section>

      {listError && (
        <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-sm text-[var(--danger)]">
          {listError}
        </div>
      )}

      {panelOpen && (
        <section className="space-y-4 rounded-2xl border border-[var(--brand)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[var(--ink)]">
              {editingId ? 'تعديل جهاز' : 'جهاز جديد'}
            </h2>
            <button
              type="button"
              onClick={closePanel}
              aria-label="إغلاق"
              className="cursor-pointer rounded-xl border border-[var(--border)] p-2 text-[var(--text-muted)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <span>الماركة *</span>
              <input
                value={form.brand}
                onChange={(event) => setForm((prev) => ({ ...prev, brand: event.target.value }))}
                placeholder="Samsung"
                className={INPUT_CLASS}
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <span>اسم الموديل *</span>
              <input
                value={form.modelName}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, modelName: event.target.value }))
                }
                placeholder="Samsung A20s"
                dir="auto"
                className={INPUT_CLASS}
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)] sm:col-span-2">
              <span>أكواد الموديل (بفاصلة)</span>
              <input
                value={form.codesText}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, codesText: event.target.value }))
                }
                placeholder="SM-A207F, SM-A207M"
                dir="ltr"
                className={`${INPUT_CLASS} font-mono`}
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <span>الشيبسِت</span>
              <input
                value={form.chipset}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, chipset: event.target.value }))
                }
                placeholder="MT6765"
                dir="ltr"
                className={INPUT_CLASS}
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <span>عائلة الشيبسِت</span>
              <input
                value={form.chipsetFamily}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, chipsetFamily: event.target.value }))
                }
                placeholder="MediaTek"
                dir="ltr"
                className={INPUT_CLASS}
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <span>الأداة</span>
              <input
                value={form.tool}
                onChange={(event) => setForm((prev) => ({ ...prev, tool: event.target.value }))}
                placeholder="unlocktool"
                dir="ltr"
                className={INPUT_CLASS}
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <span>الحالة</span>
              <select
                value={form.status}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    status: event.target.value === 'draft' ? 'draft' : 'published',
                  }))
                }
                className={INPUT_CLASS}
              >
                <option value="published">منشور</option>
                <option value="draft">مسودة</option>
              </select>
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              العمليات المدعومة ({form.operations.length})
            </span>
            <div className="flex flex-wrap gap-2">
              {operations.map((entry) => {
                const active = form.operations.includes(entry.key);
                return (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        operations: active
                          ? prev.operations.filter((key) => key !== entry.key)
                          : [...prev.operations, entry.key],
                      }))
                    }
                    className={`min-h-[40px] cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-semibold ${
                      active
                        ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]'
                    }`}
                  >
                    {entry.labelAr}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1.5 text-xs font-semibold text-[var(--text-muted)]">
            <span>ملاحظات داخلية</span>
            <textarea
              value={form.notes}
              onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
              rows={3}
              dir="auto"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm leading-6 text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
          </label>

          {history.length > 0 && (
            <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-muted)]">
                <History className="h-3.5 w-3.5" />
                <span>سجل التعديلات</span>
                <span className="text-[10px] font-normal text-[var(--text-faint)]">
                  بتوقيت القاهرة
                </span>
              </p>
              <ul className="space-y-1 text-[11px] text-[var(--text-muted)]">
                {history.map((entry, index) => (
                  <li key={index} className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono" dir="ltr">
                      {formatCairoTime(entry.created_at)}
                    </span>
                    <span>·</span>
                    <span className="font-semibold text-[var(--ink)]" dir="ltr">
                      {entry.actor_email}
                    </span>
                    <span>·</span>
                    <span title={entry.action}>{actionLabel(entry.action)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {formError && (
            <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-xs font-semibold text-[var(--danger)]">
              {formError}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl bg-[var(--brand)] px-6 text-sm font-bold text-[var(--on-dark)] disabled:opacity-60"
            >
              {saving ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'إضافة الجهاز'}
            </button>
            <button
              type="button"
              onClick={closePanel}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] px-5 text-sm font-semibold text-[var(--ink)]"
            >
              إلغاء
            </button>
          </div>
        </section>
      )}

      {deleteTarget && (
        <section className="space-y-3 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-5">
          <p className="text-sm font-bold text-[var(--danger)]">
            حذف «{deleteTarget.modelName}» نهائيًا؟ اكتب كلمة{' '}
            <span className="font-mono">حذف</span> تحت للتأكيد.
          </p>
          <input
            value={deleteWord}
            onChange={(event) => setDeleteWord(event.target.value)}
            placeholder="حذف"
            className="min-h-[44px] w-40 rounded-xl border border-[var(--danger-border)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={confirmDelete}
              disabled={deleting || deleteWord.trim() !== 'حذف'}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl bg-[var(--danger)] px-5 text-sm font-bold text-white disabled:opacity-50"
            >
              {deleting ? 'جاري الحذف...' : 'تأكيد الحذف'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleteTarget(null);
                setDeleteWord('');
              }}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] px-5 text-sm font-semibold text-[var(--ink)]"
            >
              إلغاء
            </button>
          </div>
        </section>
      )}

      {listLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-16 animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface)]"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <Smartphone className="mx-auto h-10 w-10 text-[var(--link-and-active)]" />
          <p className="mt-3 text-lg font-extrabold text-[var(--ink)]">مفيش أجهزة مطابقة</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
          <table className="w-full min-w-[760px] text-right text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs font-bold text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">الموديل</th>
                <th className="px-4 py-3">الماركة</th>
                <th className="px-4 py-3">الأكواد</th>
                <th className="px-4 py-3">العمليات</th>
                <th className="px-4 py-3">الحالة</th>
                <th className="px-4 py-3">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {items.map((device) => (
                <tr key={device.id} className="border-t border-[var(--divider)]">
                  <td className="px-4 py-3 font-semibold text-[var(--ink)]" dir="auto">
                    {device.modelName}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-muted)]">{device.brand}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[var(--text-muted)]" dir="ltr">
                    {device.codes.join(', ') || '—'}
                  </td>
                  <td className="px-4 py-3">
                    {device.operations.length === 0 ? (
                      <span className="rounded-lg border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--warning)]">
                        بدون عمليات
                      </span>
                    ) : (
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        {device.operations.length}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                        device.status === 'published'
                          ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                          : 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                      }`}
                    >
                      {device.status === 'published' ? 'منشور' : 'مسودة'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(device)}
                        aria-label="تعديل"
                        className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-muted)] hover:text-[var(--ink)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!canDelete) {
                            showToast('مالكش صلاحية حذف الأجهزة', 'error');
                            return;
                          }
                          setDeleteTarget(device);
                          setDeleteWord('');
                        }}
                        aria-label="حذف"
                        className="cursor-pointer rounded-lg border border-[var(--danger-border)] p-1.5 text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setPage((value) => Math.max(1, value - 1))}
            disabled={page <= 1}
            className="min-h-[44px] cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"
          >
            السابق
          </button>
          <span className="font-mono text-sm tabular-nums text-[var(--text-muted)]">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
            disabled={page >= totalPages}
            className="min-h-[44px] cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"
          >
            التالي
          </button>
        </div>
      )}
    </div>
  );
}
