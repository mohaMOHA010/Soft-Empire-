import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  BarChart3,
  CheckSquare,
  Cpu,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Globe,
  History,
  ImagePlus,
  Layers,
  Lock,
  Search,
  Smartphone,
  Trash2,
  Upload,
  UploadCloud,
  Users,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { apiRequest, resolveApiUrl } from '../../../lib/api';
import { BoardviewUploaderPanel } from './BoardviewUploaderPanel';
import type {
  AdminBvBoard,
  AdminBvBrand,
  AdminBvModel,
  BoardviewsAdminOverviewResponse,
} from './types';

type SubTab =
  | 'dashboard'
  | 'brands'
  | 'models'
  | 'boards'
  | 'uploader'
  | 'audit';

const ACTION_LABELS: Record<string, string> = {
  create_brand: 'إضافة ماركة',
  update_brand: 'تحديث ماركة',
  delete_brand: 'حذف ماركة',
  create_model: 'إضافة موديل',
  update_model: 'تحديث موديل',
  delete_model: 'حذف موديل',
  bulk_import_models_csv: 'استيراد CSV للموديلات',
  bulk_edit_models: 'تعديل جماعي للموديلات',
  create_board: 'إضافة بوردة',
  update_board: 'تحديث بوردة',
  publish_board: 'نشر مخطط',
  unpublish_board: 'إلغاء نشر مخطط',
  upload_and_publish_board: 'رفع ونشر بيانات مخطط',
  upload_board_draft: 'رفع مخطط كمسودة',
  delete_board: 'حذف مخطط',
};

const ACCESS_LABELS: Record<string, string> = {
  free: 'مجاني',
  pro: 'مشترك Pro',
  vip: 'VIP',
};

const STATUS_LABELS: Record<string, string> = {
  available: 'متاح ومنشور',
  draft: 'مسودة',
  coming_soon: 'قريبًا',
  updating: 'قيد التحديث',
};

function readSafeRasterImage(
  file: File,
  onSuccess: (dataUrl: string) => void,
  onError: (msg: string) => void
) {
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
  if (!allowed.includes(file.type)) {
    onError('يرجى اختيار صورة PNG أو JPG أو WebP فقط');
    return;
  }
  if (file.size > 600 * 1024) {
    onError('الحد الأقصى لحجم الصورة 600 كيلوبايت');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      onSuccess(reader.result);
    }
  };
  reader.readAsDataURL(file);
}

export function BoardviewsAdminSection({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { getToken } = useAuth();
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<SubTab>('dashboard');
  const [data, setData] = useState<BoardviewsAdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploaderTargetBoardId, setUploaderTargetBoardId] = useState<
    number | null
  >(null);

  // --- Brand Form State ---
  const [editingBrandId, setEditingBrandId] = useState<number | null>(null);
  const [brandForm, setBrandForm] = useState({
    slug: '',
    nameEn: '',
    nameAr: '',
    logoUrl: '',
    tagline: '',
    accentColor: '#2F6BFF',
    sortOrder: 10,
  });

  // --- Model Form + Filter + Bulk State ---
  const [editingModelId, setEditingModelId] = useState<number | null>(null);
  const [modelForm, setModelForm] = useState({
    brandId: 0,
    name: '',
    slug: '',
    series: '',
    year: 2024,
    chipset: '',
    imageUrl: '',
    isPublished: true,
  });
  const [modelBrandFilter, setModelBrandFilter] = useState<string>('all');
  const [modelPubFilter, setModelPubFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [modelSearch, setModelSearch] = useState('');
  const [selectedModelIds, setSelectedModelIds] = useState<number[]>([]);
  const [bulkEditForm, setBulkEditForm] = useState({
    series: '',
    year: '',
    chipset: '',
  });
  const [modelCsvText, setModelCsvText] = useState(
    'brandSlug,name,slug,series,year,chipset,isPublished\nsamsung,Galaxy A56 5G (SM-A566B),galaxy-a56-5g,Galaxy A,2025,Exynos 1580,true\nxiaomi,Redmi Note 14 Pro (24090RA29G),redmi-note-14-pro,Redmi Note,2025,Dimensity 7300 Ultra,false'
  );

  // --- Board Form + Filter State ---
  const [editingBoardId, setEditingBoardId] = useState<number | null>(null);
  const [boardForm, setBoardForm] = useState({
    modelId: 0,
    boardVersion: 'Main Board Rev 1.0',
    sideViews: '["top","bottom"]',
    status: 'available',
    accessLevel: 'free',
    isPublished: true,
  });
  const [boardSearch, setBoardSearch] = useState('');
  const [boardStatusFilter, setBoardStatusFilter] = useState<string>('all');

  // --- Audit Filter ---
  const [auditFilter, setAuditFilter] = useState<string>('all');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const res = await apiRequest<BoardviewsAdminOverviewResponse>(
        '/api/admin/boardviews/overview',
        { token }
      );
      setData(res);
      if (res.brands.length > 0) {
        setModelForm((p) =>
          p.brandId ? p : { ...p, brandId: res.brands[0].id }
        );
      }
      if (res.models.length > 0) {
        setBoardForm((p) =>
          p.modelId ? p : { ...p, modelId: res.models[0].id }
        );
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تحميل إدارة المخططات',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [getToken, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  // --- Brand Handlers ---
  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      if (editingBrandId) {
        await apiRequest(`/api/admin/boardviews/brands/${editingBrandId}`, {
          method: 'PUT',
          token,
          body: brandForm,
        });
        showToast('تم تحديث الماركة بنجاح', 'success');
      } else {
        await apiRequest('/api/admin/boardviews/brands', {
          method: 'POST',
          token,
          body: brandForm,
        });
        showToast('تمت إضافة الماركة بنجاح', 'success');
      }
      setEditingBrandId(null);
      setBrandForm({
        slug: '',
        nameEn: '',
        nameAr: '',
        logoUrl: '',
        tagline: '',
        accentColor: '#2F6BFF',
        sortOrder: 10,
      });
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ الماركة', 'error');
    }
  };

  const handleMoveBrandOrder = async (brand: AdminBvBrand, delta: number) => {
    try {
      const token = await getToken();
      await apiRequest(`/api/admin/boardviews/brands/${brand.id}`, {
        method: 'PUT',
        token,
        body: { sortOrder: Math.max(1, brand.sortOrder + delta) },
      });
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تغيير الترتيب', 'error');
    }
  };

  const handleDeleteBrand = async (brand: AdminBvBrand) => {
    try {
      const token = await getToken();
      await apiRequest(`/api/admin/boardviews/brands/${brand.id}`, {
        method: 'DELETE',
        token,
      });
      showToast('تم حذف الماركة', 'success');
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حذف الماركة', 'error');
    }
  };

  // --- Model Handlers ---
  const handleSaveModel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      if (editingModelId) {
        await apiRequest(`/api/admin/boardviews/models/${editingModelId}`, {
          method: 'PUT',
          token,
          body: modelForm,
        });
        showToast('تم تحديث بيانات الموديل', 'success');
      } else {
        await apiRequest('/api/admin/boardviews/models', {
          method: 'POST',
          token,
          body: modelForm,
        });
        showToast('تمت إضافة الموديل بنجاح', 'success');
      }
      setEditingModelId(null);
      setModelForm((p) => ({
        ...p,
        name: '',
        slug: '',
        series: '',
        chipset: '',
        imageUrl: '',
        isPublished: true,
      }));
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ الموديل', 'error');
    }
  };

  const handleDeleteModel = async (model: AdminBvModel) => {
    try {
      const token = await getToken();
      await apiRequest(`/api/admin/boardviews/models/${model.id}`, {
        method: 'DELETE',
        token,
      });
      showToast('تم حذف الموديل', 'success');
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حذف الموديل', 'error');
    }
  };

  const handleToggleModelPublish = async (model: AdminBvModel) => {
    try {
      const token = await getToken();
      await apiRequest(`/api/admin/boardviews/models/${model.id}`, {
        method: 'PUT',
        token,
        body: { isPublished: !model.isPublished },
      });
      showToast(
        !model.isPublished ? 'تم نشر الموديل للزوار' : 'تم تحويل الموديل إلى مسودة',
        'success'
      );
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تغيير حالة النشر', 'error');
    }
  };

  const handleBulkEditModels = async (overridePublish?: boolean) => {
    if (selectedModelIds.length === 0) {
      showToast('يرجى تحديد موديل واحد على الأقل', 'error');
      return;
    }
    try {
      const token = await getToken();
      const res = await apiRequest<{ updatedCount: number }>(
        '/api/admin/boardviews/models/bulk-edit',
        {
          method: 'POST',
          token,
          body: {
            modelIds: selectedModelIds,
            ...(bulkEditForm.series.trim() ? { series: bulkEditForm.series.trim() } : {}),
            ...(bulkEditForm.year.trim() ? { year: Number(bulkEditForm.year) } : {}),
            ...(bulkEditForm.chipset.trim() ? { chipset: bulkEditForm.chipset.trim() } : {}),
            ...(overridePublish !== undefined ? { isPublished: overridePublish } : {}),
          },
        }
      );
      showToast(`تم تعديل ${res.updatedCount} موديل بنجاح`, 'success');
      setSelectedModelIds([]);
      setBulkEditForm({ series: '', year: '', chipset: '' });
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تنفيذ التعديل الجماعي', 'error');
    }
  };

  const handleModelsCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const lines = modelCsvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        showToast('أدخل سطر العناوين وصف واحد على الأقل', 'error');
        return;
      }
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim());
        return {
          brandSlug: cols[0] || '',
          name: cols[1] || '',
          slug: cols[2] || '',
          series: cols[3] || 'General',
          year: Number(cols[4]) || 2024,
          chipset: cols[5] || 'Snapdragon',
          isPublished: cols[6] !== 'false' && cols[6] !== '0',
        };
      });
      const token = await getToken();
      const res = await apiRequest<{
        createdCount: number;
        updatedCount: number;
        skipped: string[];
      }>('/api/admin/boardviews/models/import-csv', {
        method: 'POST',
        token,
        body: { rows },
      });
      showToast(
        `تم استيراد ${res.createdCount} موديل جديد وتحديث ${res.updatedCount} موديل`,
        'success'
      );
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر استيراد ملف CSV', 'error');
    }
  };

  // --- Board Handlers ---
  const handleSaveBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      if (editingBoardId) {
        await apiRequest(`/api/admin/boardviews/boards/${editingBoardId}`, {
          method: 'PUT',
          token,
          body: boardForm,
        });
        showToast('تم تحديث نسخة البوردة بنجاح', 'success');
      } else {
        await apiRequest('/api/admin/boardviews/boards', {
          method: 'POST',
          token,
          body: boardForm,
        });
        showToast('تمت إضافة نسخة البوردة بنجاح', 'success');
      }
      setEditingBoardId(null);
      setBoardForm((p) => ({
        ...p,
        boardVersion: 'Main Board Rev 1.0',
        status: 'available',
        accessLevel: 'free',
        isPublished: true,
      }));
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ البوردة', 'error');
    }
  };

  const handleToggleBoardPublish = async (board: AdminBvBoard) => {
    const nextPublished = !(board.isPublished && board.status !== 'draft');
    try {
      const token = await getToken();
      await apiRequest(`/api/admin/boardviews/boards/${board.id}`, {
        method: 'PUT',
        token,
        body: {
          isPublished: nextPublished,
          status: nextPublished ? 'available' : 'draft',
        },
      });
      showToast(
        nextPublished ? 'تم نشر المخطط بنجاح' : 'تم تحويل المخطط إلى مسودة',
        'success'
      );
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحديث حالة النشر', 'error');
    }
  };

  const handleDeleteBoard = async (board: AdminBvBoard) => {
    try {
      const token = await getToken();
      await apiRequest(`/api/admin/boardviews/boards/${board.id}`, {
        method: 'DELETE',
        token,
      });
      showToast('تم حذف البوردة', 'success');
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حذف البوردة', 'error');
    }
  };

  const filteredModels = useMemo(() => {
    if (!data) return [];
    const q = modelSearch.trim().toLowerCase();
    return data.models.filter((m) => {
      if (modelBrandFilter !== 'all' && String(m.brandId) !== modelBrandFilter) {
        return false;
      }
      if (modelPubFilter === 'published' && !m.isPublished) return false;
      if (modelPubFilter === 'draft' && m.isPublished) return false;
      if (q) {
        return (
          m.name.toLowerCase().includes(q) ||
          m.series.toLowerCase().includes(q) ||
          m.chipset.toLowerCase().includes(q) ||
          m.brandNameEn.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data, modelBrandFilter, modelPubFilter, modelSearch]);

  const filteredBoards = useMemo(() => {
    if (!data) return [];
    const q = boardSearch.trim().toLowerCase();
    return data.boards.filter((b) => {
      const isDraft = !b.isPublished || b.status === 'draft';
      if (boardStatusFilter === 'published' && isDraft) return false;
      if (boardStatusFilter === 'draft' && !isDraft) return false;
      if (q) {
        return (
          b.boardVersion.toLowerCase().includes(q) ||
          b.modelName.toLowerCase().includes(q) ||
          b.brandNameEn.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data, boardSearch, boardStatusFilter]);

  const filteredAuditLogs = useMemo(() => {
    if (!data) return [];
    if (auditFilter === 'all') return data.auditLogs;
    return data.auditLogs.filter((l) => l.entityType === auditFilter);
  }, [auditFilter, data]);

  if (loading || !data) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center text-sm text-[var(--text-muted)] animate-pulse">
        جاري تحميل وحدة إدارة مخططات الهواتف...
      </div>
    );
  }

  const maxDailyViews = Math.max(
    1,
    ...data.dashboard.viewsPerDay.map((d) => d.views)
  );

  return (
    <div className="space-y-6">
      {/* Boardviews Admin Sub-navigation */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[var(--shadow)]">
        {(
          [
            { id: 'dashboard', label: 'لوحة الإحصائيات', icon: BarChart3 },
            { id: 'brands', label: `الماركات (${data.brands.length})`, icon: Smartphone },
            { id: 'models', label: `الموديلات والاستيراد (${data.models.length})`, icon: Cpu },
            { id: 'boards', label: `المخططات والمسودات (${data.boards.length})`, icon: Layers },
            { id: 'uploader', label: 'رافع ومحلل المخططات', icon: UploadCloud },
            { id: 'audit', label: `سجل النشاط (${data.auditLogs.length})`, icon: History },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`cursor-pointer inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                subTab === item.id
                  ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. DASHBOARD */}
      {subTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <KpiCard
              icon={<Smartphone className="h-5 w-5 text-[var(--link-and-active)]" />}
              label="الموديلات المنشورة / المسودات"
              value={`${data.dashboard.totals.publishedModelsCount} / ${data.dashboard.totals.draftModelsCount}`}
              hint={`${data.dashboard.totals.brandsCount} ماركة نشطة`}
            />
            <KpiCard
              icon={<Layers className="h-5 w-5 text-[var(--brand)]" />}
              label="المخططات المنشورة / المسودات"
              value={`${data.dashboard.totals.publishedBoardsCount} / ${data.dashboard.totals.draftBoardsCount}`}
              hint={`إجمالي ${data.dashboard.totals.boardsCount} نسخة`}
            />
            <KpiCard
              icon={<Eye className="h-5 w-5 text-[var(--success)]" />}
              label="إجمالي المشاهدات المسجلة"
              value={data.dashboard.totals.totalViews.toLocaleString('en-US')}
              hint="مراقبة التفاعل اليومي"
            />
            <KpiCard
              icon={<Users className="h-5 w-5 text-[var(--warning)]" />}
              label="المستخدمون الجدد (30 يوم)"
              value={data.dashboard.totals.newUsersLast30Days.toLocaleString('en-US')}
              hint={`إجمالي الحسابات: ${data.dashboard.totals.totalUsers}`}
            />
          </div>

          {/* Views Per Day Chart + Recent Uploads */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-[var(--ink)]">
                    المشاهدات اليومية (آخر 14 يومًا)
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    متابعة معدل فتح المخططات من سجل المشاهدات الفعلي
                  </p>
                </div>
                <Activity className="h-5 w-5 text-[var(--link-and-active)]" />
              </div>

              <div className="flex h-48 items-end gap-2 pt-4" dir="ltr">
                {data.dashboard.viewsPerDay.map((day) => {
                  const pct = Math.max(8, Math.round((day.views / maxDailyViews) * 100));
                  return (
                    <div
                      key={day.date}
                      className="group flex flex-1 flex-col items-center gap-1.5 h-full justify-end"
                      title={`${day.date}: ${day.views} مشاهدة`}
                    >
                      <span className="font-mono text-[10px] text-[var(--link-and-active)] opacity-80 group-hover:opacity-100">
                        {day.views}
                      </span>
                      <div
                        className="w-full max-w-[26px] rounded-t-lg bg-[var(--brand)] transition-colors group-hover:bg-[var(--brand-hover)]"
                        style={{ height: `${pct}%` }}
                      />
                      <span className="font-mono text-[9px] text-[var(--text-faint)]">
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-4">
              <h3 className="text-base font-extrabold text-[var(--ink)]">
                أحدث المخططات المرفوعة والمحدثة
              </h3>
              <div className="space-y-2.5 max-h-60 overflow-y-auto">
                {data.dashboard.recentUploads.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--ink)] truncate" dir="ltr">
                        {item.brandNameEn} · {item.modelName}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {item.boardVersion} ·{' '}
                        <span className="font-mono text-[var(--link-and-active)] uppercase font-bold">
                          {item.sourceFormat}
                        </span>
                        {item.componentsCount > 0 && ` · ${item.componentsCount} مكوّن`}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${
                        item.isPublished && item.status !== 'draft'
                          ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                          : 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                      }`}
                    >
                      {item.isPublished && item.status !== 'draft' ? 'منشور' : 'مسودة'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Most Viewed Models + New Users */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 glass-card rounded-2xl p-6 space-y-4">
              <h3 className="text-base font-extrabold text-[var(--ink)]">
                الموديلات الأكثر مشاهدة
              </h3>
              <div className="space-y-2">
                {data.dashboard.mostViewedModels.map((m, idx) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--info-border)] bg-[var(--surface)] font-mono font-bold text-[var(--link-and-active)]">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-[var(--ink)] truncate" dir="ltr">
                          {m.brandNameEn} {m.name}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {m.series} · {m.year} · {m.chipset}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-[var(--success)]">
                        {m.viewsCount} مشاهدة
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/boardviews/${m.brandSlug}/${m.slug}`)}
                        className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
                        title="عرض صفحة الموديل"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-4">
              <h3 className="text-base font-extrabold text-[var(--ink)]">
                أحدث المستخدمين المسجلين
              </h3>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {data.dashboard.newUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--ink)] truncate">
                        {u.displayName || u.email.split('@')[0]}
                      </div>
                      <div className="font-mono text-[11px] text-[var(--text-muted)] truncate" dir="ltr">
                        {u.email}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--link-and-active)]">
                      {u.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. BRANDS CRUD (Logo upload + Order) */}
      {subTab === 'brands' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveBrand}
            className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-4 h-fit"
          >
            <h3 className="text-base font-extrabold text-[var(--ink)]">
              {editingBrandId ? 'تعديل ماركة المخططات' : 'إضافة ماركة جديدة'}
            </h3>

            {!editingBrandId && (
              <input
                type="text"
                required
                dir="ltr"
                value={brandForm.slug}
                onChange={(e) => setBrandForm((p) => ({ ...p, slug: e.target.value }))}
                placeholder="Slug (e.g. oneplus)"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            )}

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                dir="ltr"
                value={brandForm.nameEn}
                onChange={(e) => setBrandForm((p) => ({ ...p, nameEn: e.target.value }))}
                placeholder="English Name"
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
              <input
                type="text"
                required
                value={brandForm.nameAr}
                onChange={(e) => setBrandForm((p) => ({ ...p, nameAr: e.target.value }))}
                placeholder="الاسم بالعربية"
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] text-[var(--text-muted)]">ترتيب العرض</label>
                <input
                  type="number"
                  value={brandForm.sortOrder}
                  onChange={(e) =>
                    setBrandForm((p) => ({ ...p, sortOrder: Number(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--text-muted)]">لون التمييز</label>
                <input
                  type="text"
                  dir="ltr"
                  value={brandForm.accentColor}
                  onChange={(e) =>
                    setBrandForm((p) => ({ ...p, accentColor: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>
            </div>

            {/* Logo Upload + URL */}
            <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--ink)]">شعار الماركة</span>
                <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--info)]">
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>رفع صورة شعار</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        readSafeRasterImage(
                          f,
                          (url) => setBrandForm((p) => ({ ...p, logoUrl: url })),
                          (msg) => showToast(msg, 'error')
                        );
                      }
                    }}
                  />
                </label>
              </div>
              <input
                type="text"
                dir="ltr"
                value={brandForm.logoUrl}
                onChange={(e) => setBrandForm((p) => ({ ...p, logoUrl: e.target.value }))}
                placeholder="/api/boardviews/assets/brand/samsung.svg"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            <input
              type="text"
              value={brandForm.tagline}
              onChange={(e) => setBrandForm((p) => ({ ...p, tagline: e.target.value }))}
              placeholder="وصف مختصر للماركة"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />

            <div className="flex gap-2">
              <button
                type="submit"
                className="cursor-pointer flex-1 rounded-xl bg-[var(--brand)] py-2.5 text-xs font-extrabold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
              >
                {editingBrandId ? 'حفظ التعديلات' : 'إضافة الماركة'}
              </button>
              {editingBrandId && (
                <button
                  type="button"
                  onClick={() => setEditingBrandId(null)}
                  className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--ink)]"
                >
                  إلغاء
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 space-y-2.5 max-h-[680px] overflow-y-auto">
            {data.brands.map((b) => (
              <div
                key={b.id}
                className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="se-logo-frame h-11 w-11 shrink-0 flex items-center justify-center overflow-hidden">
                    <img
                      src={resolveApiUrl(
                        b.logoUrl || `/api/boardviews/assets/brand/${b.slug}.svg`
                      )}
                      alt={b.nameEn}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="font-extrabold text-[var(--ink)] truncate">
                      {b.nameEn || b.name} ({b.nameAr})
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      ترتيب: <span className="font-mono text-[var(--link-and-active)] font-bold">{b.sortOrder}</span> ·{' '}
                      {b.modelsCount} موديل · {b.boardsCount} بوردة
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleMoveBrandOrder(b, -1)}
                    title="تقديم للأعلى"
                    className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-1.5 text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveBrandOrder(b, 1)}
                    title="تأخير للأسفل"
                    className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-1.5 text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBrandId(b.id);
                      setBrandForm({
                        slug: b.slug,
                        nameEn: b.nameEn || b.name,
                        nameAr: b.nameAr,
                        logoUrl: b.logoUrl,
                        tagline: b.tagline,
                        accentColor: b.accentColor,
                        sortOrder: b.sortOrder,
                      });
                    }}
                    className="cursor-pointer rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] p-1.5 text-[var(--link-and-active)]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteBrand(b)}
                    className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-1.5 text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. MODELS CRUD + BULK EDIT + CSV IMPORT */}
      {subTab === 'models' && (
        <div className="space-y-6">
          {/* Bulk CSV Import + Bulk Edit Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleModelsCsvImport}
              className="glass-card rounded-2xl p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="h-5 w-5 text-[var(--success)]" />
                  <h3 className="text-sm font-extrabold text-[var(--ink)]">
                    استيراد الموديلات دفعة واحدة (CSV)
                  </h3>
                </div>
                <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--success)]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>رفع ملف CSV</span>
                  <input
                    type="file"
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const r = new FileReader();
                        r.onload = () => {
                          if (typeof r.result === 'string') setModelCsvText(r.result);
                        };
                        r.readAsText(f);
                      }
                    }}
                  />
                </label>
              </div>
              <textarea
                rows={4}
                dir="ltr"
                value={modelCsvText}
                onChange={(e) => setModelCsvText(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 font-mono text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[var(--success)] px-4 py-2 text-xs font-extrabold text-[var(--on-dark)] dark:text-[#07100E] hover:opacity-90"
                >
                  استيراد الموديلات الآن
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const csv =
                      'brandSlug,name,slug,series,year,chipset,isPublished\nsamsung,Galaxy S25 Ultra (SM-S938B),galaxy-s25-ultra,Galaxy S,2025,Snapdragon 8 Elite,true\n';
                    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'boardviews_models_template.csv';
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="cursor-pointer inline-flex items-center gap-1 text-xs font-bold text-[var(--link-and-active)] hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>تحميل نموذج CSV</span>
                </button>
              </div>
            </form>

            {/* Bulk Edit Selected Models */}
            <div className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckSquare className="h-5 w-5 text-[var(--link-and-active)]" />
                  <h3 className="text-sm font-extrabold text-[var(--ink)]">
                    التعديل الجماعي ({selectedModelIds.length} محدد)
                  </h3>
                </div>
                {selectedModelIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedModelIds([])}
                    className="cursor-pointer text-xs text-[var(--text-muted)] hover:text-[var(--ink)]"
                  >
                    إلغاء التحديد
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={bulkEditForm.series}
                  onChange={(e) =>
                    setBulkEditForm((p) => ({ ...p, series: e.target.value }))
                  }
                  placeholder="تغيير الفئة (Series)"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
                <input
                  type="number"
                  value={bulkEditForm.year}
                  onChange={(e) =>
                    setBulkEditForm((p) => ({ ...p, year: e.target.value }))
                  }
                  placeholder="السنة"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
                <input
                  type="text"
                  value={bulkEditForm.chipset}
                  onChange={(e) =>
                    setBulkEditForm((p) => ({ ...p, chipset: e.target.value }))
                  }
                  placeholder="المعالج (Chipset)"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleBulkEditModels()}
                  className="cursor-pointer rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
                >
                  تطبيق التعديل الجماعي
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkEditModels(true)}
                  className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2 text-xs font-bold text-[var(--success)]"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>نشر المحدد</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkEditModels(false)}
                  className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3 py-2 text-xs font-bold text-[var(--warning)]"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>تحويل لمسودة</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Single Model Create/Edit Form */}
            <form
              onSubmit={handleSaveModel}
              className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-3.5 h-fit"
            >
              <h3 className="text-base font-extrabold text-[var(--ink)]">
                {editingModelId ? 'تعديل موديل هاتف' : 'إضافة موديل جديد'}
              </h3>

              <select
                value={modelForm.brandId}
                onChange={(e) =>
                  setModelForm((p) => ({ ...p, brandId: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                {data.brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nameEn || b.name} ({b.nameAr})
                  </option>
                ))}
              </select>

              <input
                type="text"
                required
                dir="ltr"
                value={modelForm.name}
                onChange={(e) => setModelForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Model Name (e.g. Galaxy S24 Ultra (SM-S928B))"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />

              {!editingModelId && (
                <input
                  type="text"
                  dir="ltr"
                  value={modelForm.slug}
                  onChange={(e) => setModelForm((p) => ({ ...p, slug: e.target.value }))}
                  placeholder="Slug (اختياري — يتولد تلقائياً)"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2 text-xs font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <input
                  type="text"
                  required
                  value={modelForm.series}
                  onChange={(e) => setModelForm((p) => ({ ...p, series: e.target.value }))}
                  placeholder="الفئة (Galaxy A)"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
                <input
                  type="number"
                  required
                  value={modelForm.year}
                  onChange={(e) =>
                    setModelForm((p) => ({ ...p, year: Number(e.target.value) }))
                  }
                  placeholder="السنة"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
                <input
                  type="text"
                  required
                  value={modelForm.chipset}
                  onChange={(e) =>
                    setModelForm((p) => ({ ...p, chipset: e.target.value }))
                  }
                  placeholder="المعالج"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>

              <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--ink)]">صورة الجهاز</span>
                  <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--info)]">
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>رفع صورة</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          readSafeRasterImage(
                            f,
                            (url) => setModelForm((p) => ({ ...p, imageUrl: url })),
                            (msg) => showToast(msg, 'error')
                          );
                        }
                      }}
                    />
                  </label>
                </div>
                <input
                  type="text"
                  dir="ltr"
                  value={modelForm.imageUrl}
                  onChange={(e) =>
                    setModelForm((p) => ({ ...p, imageUrl: e.target.value }))
                  }
                  placeholder="/api/boardviews/assets/model/samsung/galaxy-s24-ultra.svg"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-[var(--ink)]">
                <input
                  type="checkbox"
                  checked={modelForm.isPublished}
                  onChange={(e) =>
                    setModelForm((p) => ({ ...p, isPublished: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[var(--brand)]"
                />
                <span>منشور للزوار (إلغاء التحديد يحفظه كمسودة)</span>
              </label>

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="cursor-pointer flex-1 rounded-xl bg-[var(--brand)] py-2.5 text-xs font-extrabold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
                >
                  {editingModelId ? 'حفظ التعديل' : 'إضافة الموديل'}
                </button>
                {editingModelId && (
                  <button
                    type="button"
                    onClick={() => setEditingModelId(null)}
                    className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--ink)]"
                  >
                    إلغاء
                  </button>
                )}
              </div>
            </form>

            {/* Models Table / List */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
                  <input
                    type="search"
                    value={modelSearch}
                    onChange={(e) => setModelSearch(e.target.value)}
                    placeholder="ابحث بالاسم أو المعالج..."
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pr-9 pl-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>
                <select
                  value={modelBrandFilter}
                  onChange={(e) => setModelBrandFilter(e.target.value)}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                >
                  <option value="all">كل الماركات</option>
                  {data.brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.nameEn || b.name}
                    </option>
                  ))}
                </select>
                <select
                  value={modelPubFilter}
                  onChange={(e) =>
                    setModelPubFilter(e.target.value as 'all' | 'published' | 'draft')
                  }
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                >
                  <option value="all">الكل</option>
                  <option value="published">المنشور فقط</option>
                  <option value="draft">المسودات فقط</option>
                </select>
              </div>

              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {filteredModels.map((m) => {
                  const isSelected = selectedModelIds.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      className={`glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3 ${
                        isSelected ? 'border-[var(--brand)] bg-[var(--surface-muted)]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) =>
                            setSelectedModelIds((prev) =>
                              e.target.checked
                                ? [...prev, m.id]
                                : prev.filter((id) => id !== m.id)
                            )
                          }
                          className="h-4 w-4 accent-[var(--brand)]"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[var(--ink)] text-sm truncate" dir="ltr">
                              {m.brandNameEn} {m.name}
                            </span>
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                                m.isPublished
                                  ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                                  : 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                              }`}
                            >
                              {m.isPublished ? 'منشور' : 'مسودة'}
                            </span>
                          </div>
                          <div className="text-xs text-[var(--text-muted)]">
                            {m.series} · {m.year} · {m.chipset} · {m.actualBoardsCount} بوردة
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleModelPublish(m)}
                          className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--brand)]"
                        >
                          {m.isPublished ? 'إلغاء النشر' : 'نشر'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingModelId(m.id);
                            setModelForm({
                              brandId: m.brandId,
                              name: m.name,
                              slug: m.slug,
                              series: m.series,
                              year: m.year,
                              chipset: m.chipset,
                              imageUrl: m.imageUrl,
                              isPublished: m.isPublished,
                            });
                          }}
                          className="cursor-pointer rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] p-1.5 text-[var(--link-and-active)]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteModel(m)}
                          className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-1.5 text-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. BOARDS CRUD & DRAFTS */}
      {subTab === 'boards' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveBoard}
            className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-4 h-fit"
          >
            <h3 className="text-base font-extrabold text-[var(--ink)]">
              {editingBoardId ? 'تعديل نسخة مخطط (Board)' : 'إضافة نسخة مخطط جديدة'}
            </h3>

            {!editingBoardId && (
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">الموديل</label>
                <select
                  value={boardForm.modelId}
                  onChange={(e) =>
                    setBoardForm((p) => ({ ...p, modelId: Number(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                >
                  {data.models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.brandNameEn} — {m.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <input
              type="text"
              required
              dir="ltr"
              value={boardForm.boardVersion}
              onChange={(e) =>
                setBoardForm((p) => ({ ...p, boardVersion: e.target.value }))
              }
              placeholder="Board Version (e.g. Main Board Rev 1.2)"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">مستوى الوصول</label>
                <select
                  value={boardForm.accessLevel}
                  onChange={(e) =>
                    setBoardForm((p) => ({ ...p, accessLevel: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                >
                  <option value="free">مجاني (Free)</option>
                  <option value="pro">مشترك Pro</option>
                  <option value="vip">VIP</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">الحالة</label>
                <select
                  value={boardForm.status}
                  onChange={(e) => {
                    const nextStatus = e.target.value;
                    setBoardForm((p) => ({
                      ...p,
                      status: nextStatus,
                      isPublished: nextStatus !== 'draft',
                    }));
                  }}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                >
                  <option value="available">متاح ومنشور</option>
                  <option value="draft">مسودة (Draft)</option>
                  <option value="coming_soon">قريبًا</option>
                  <option value="updating">قيد التحديث</option>
                </select>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="cursor-pointer flex-1 rounded-xl bg-[var(--brand)] py-2.5 text-xs font-extrabold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
              >
                {editingBoardId ? 'حفظ التعديلات' : 'إنشاء نسخة البوردة'}
              </button>
              {editingBoardId && (
                <button
                  type="button"
                  onClick={() => setEditingBoardId(null)}
                  className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--ink)]"
                >
                  إلغاء
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
                <input
                  type="search"
                  value={boardSearch}
                  onChange={(e) => setBoardSearch(e.target.value)}
                  placeholder="ابحث بالموديل أو نسخة البوردة..."
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pr-9 pl-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>
              <select
                value={boardStatusFilter}
                onChange={(e) => setBoardStatusFilter(e.target.value)}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                <option value="all">كل المخططات</option>
                <option value="published">المنشور فقط</option>
                <option value="draft">المسودات فقط</option>
              </select>
            </div>

            <div className="space-y-2.5 max-h-[620px] overflow-y-auto">
              {filteredBoards.map((b) => {
                const isPublishedLive = b.isPublished && b.status !== 'draft';
                return (
                  <div
                    key={b.id}
                    className="glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[var(--ink)] text-sm" dir="ltr">
                          {b.brandNameEn} {b.modelName}
                        </span>
                        <span className="rounded border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--link-and-active)]">
                          {ACCESS_LABELS[b.accessLevel] || b.accessLevel}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                            isPublishedLive
                              ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                              : 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                          }`}
                        >
                          {STATUS_LABELS[b.status] || (isPublishedLive ? 'منشور' : 'مسودة')}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--text-muted)] mt-1" dir="ltr">
                        {b.boardVersion} · {b.sourceFormat.toUpperCase()}
                        {b.componentsCount > 0
                          ? ` (${b.componentsCount} comps · ${b.netsCount} nets)`
                          : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setUploaderTargetBoardId(b.id);
                          setSubTab('uploader');
                        }}
                        className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--info)]"
                      >
                        <UploadCloud className="h-3.5 w-3.5" />
                        <span>رفع بيانات</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/boardviews/viewer/${b.id}`)}
                        className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--brand)]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>فتح</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleBoardPublish(b)}
                        className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--brand)]"
                      >
                        {isPublishedLive ? 'إلغاء النشر' : 'نشر'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBoardId(b.id);
                          setBoardForm({
                            modelId: b.modelId,
                            boardVersion: b.boardVersion,
                            sideViews: b.sideViews,
                            status: b.status,
                            accessLevel: b.accessLevel,
                            isPublished: b.isPublished,
                          });
                        }}
                        className="cursor-pointer rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] p-1.5 text-[var(--link-and-active)]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBoard(b)}
                        className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-1.5 text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 5. BOARD DATA UPLOADER + PARSER + LIVE PREVIEW */}
      {subTab === 'uploader' && (
        <BoardviewUploaderPanel
          models={data.models}
          boards={data.boards}
          initialBoardId={uploaderTargetBoardId}
          getToken={getToken}
          onSaved={loadOverview}
        />
      )}

      {/* 6. AUDIT LOG */}
      {subTab === 'audit' && (
        <div className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-[var(--ink)]">
                سجل إجراءات الإدارة (Audit Log)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                توثيق تلقائي لكل عمليات الإضافة والتعديل والحذف والنشر واستيراد الملفات
              </p>
            </div>
            <select
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value)}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              <option value="all">كل العمليات</option>
              <option value="brand">الماركات</option>
              <option value="model">الموديلات</option>
              <option value="board">المخططات</option>
              <option value="csv_import">استيراد CSV</option>
            </select>
          </div>

          {filteredAuditLogs.length === 0 ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-10 text-center text-xs text-[var(--text-muted)]">
              لا توجد عمليات مسجلة في السجل حتى الآن. سيبدأ التوثيق تلقائياً مع أول إجراء إداري.
            </div>
          ) : (
            <div className="space-y-2 max-h-[620px] overflow-y-auto">
              {filteredAuditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-[var(--info-border)] bg-[var(--info-bg)] px-2 py-0.5 font-bold text-[var(--link-and-active)]">
                        {ACTION_LABELS[log.action] || log.action}
                      </span>
                      <span className="font-bold text-[var(--ink)]" dir="auto">
                        {log.entityName}
                      </span>
                      {log.entityId && (
                        <span className="font-mono text-[10px] text-[var(--text-faint)]">
                          #{log.entityId}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      بواسطة: <span className="font-mono text-[var(--ink)]">{log.adminEmail}</span>
                      {' · '}
                      <span className="font-mono text-[10px] text-[var(--text-faint)]" dir="ltr">
                        {log.detailsJson}
                      </span>
                    </div>
                  </div>
                  <div className="font-mono text-[11px] text-[var(--text-muted)] shrink-0" dir="ltr">
                    {new Date(log.createdAt).toLocaleString('en-GB', {
                      dateStyle: 'short',
                      timeStyle: 'medium',
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[var(--text-muted)]">{label}</span>
        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]">
          {icon}
        </div>
      </div>
      <div className="font-mono text-2xl font-extrabold text-[var(--ink)] tabular-nums">
        {value}
      </div>
      <div className="text-[11px] text-[var(--text-muted)]">{hint}</div>
    </div>
  );
}
