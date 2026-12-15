import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileSpreadsheet,
  Percent,
  Plus,
  RefreshCw,
  ScrollText,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import {
  AuditLogItem,
  Brand,
  ContactMessageItem,
  Course,
  Lesson,
  ORDER_STATUS_LABELS,
  ServerService,
  ServiceCategory,
  StoreOrder,
  StoreService,
} from '../types';

import { BoardviewsAdminSection } from '../components/admin/boardviews/BoardviewsAdminSection';
import { VulnerabilitiesAdminSection } from '../components/admin/vulnerabilities/VulnerabilitiesAdminSection';
import { MaintenanceAdminSection } from '../components/admin/maintenance/MaintenanceAdminSection';
import { SiteVideosAdminSection } from '../components/admin/siteVideos/SiteVideosAdminSection';
import { IspAdminSection } from '../components/admin/isp/IspAdminSection';

type AdminTab =
  | 'boardviews'
  | 'vulnerabilities'
  | 'maintenance'
  | 'site_videos'
  | 'isp'
  | 'courses'
  | 'lessons'
  | 'brands'
  | 'servers'
  | 'store_categories'
  | 'store_services'
  | 'store_orders'
  | 'messages'
  | 'audit';

const ADMIN_TAB_PERMISSIONS: Record<AdminTab, string> = {
  store_orders: 'orders.view',
  boardviews: 'boardviews.manage',
  vulnerabilities: 'videos.manage',
  maintenance: 'maintenance.manage',
  site_videos: 'site_videos.manage',
  isp: 'isp_videos.manage',
  store_services: 'services.manage',
  store_categories: 'services.manage',
  courses: 'courses.manage',
  lessons: 'courses.manage',
  brands: 'boardviews.manage',
  servers: 'servers.manage',
  messages: 'users.manage',
  audit: 'audit.view',
};

const ADMIN_TAB_ORDER: AdminTab[] = [
  'store_orders',
  'boardviews',
  'vulnerabilities',
  'maintenance',
  'site_videos',
  'isp',
  'store_services',
  'store_categories',
  'courses',
  'lessons',
  'brands',
  'servers',
  'messages',
  'audit',
];

export function AdminPage({
  initialTab,
  onNavigate,
}: {
  initialTab?: string;
  onNavigate: (path: string, options?: { replace?: boolean }) => void;
}) {
  const {
    user,
    firebaseUser,
    dbUser,
    loading: authLoading,
    getToken,
    hasPermission,
    hasAnyPermission,
  } = useAuth();
  const { showToast } = useToast();

  const isSignedIn = Boolean(user || firebaseUser);
  const isAdmin = user
    ? user.role === 'admin'
    : Boolean(firebaseUser && dbUser?.role === 'admin');

  const canAccessTab = useCallback(
    (tabId: AdminTab) => {
      if (isAdmin) return true;
      return hasPermission(ADMIN_TAB_PERMISSIONS[tabId]);
    },
    [hasPermission, isAdmin]
  );

  const visibleTabIds = useMemo(
    () => ADMIN_TAB_ORDER.filter((id) => canAccessTab(id)),
    [canAccessTab]
  );
  const hasAnyAdminTab = visibleTabIds.length > 0;
  const requestedTab =
    initialTab && initialTab in ADMIN_TAB_PERMISSIONS
      ? (initialTab as AdminTab)
      : undefined;
  const isUnauthorizedRequestedTab = Boolean(
    requestedTab && !canAccessTab(requestedTab)
  );

  const [tab, setTab] = useState<AdminTab>(() => {
    if (requestedTab && canAccessTab(requestedTab)) return requestedTab;
    return visibleTabIds[0] || 'store_orders';
  });
  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [servers, setServers] = useState<ServerService[]>([]);
  const [messages, setMessages] = useState<ContactMessageItem[]>([]);

  // Store state
  const [storeCategories, setStoreCategories] = useState<ServiceCategory[]>([]);
  const [storeServices, setStoreServices] = useState<StoreService[]>([]);
  const [storeOrders, setStoreOrders] = useState<StoreOrder[]>([]);

  // Audit tab state
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditActions, setAuditActions] = useState<string[]>([]);
  const [auditActionFilter, setAuditActionFilter] = useState<string>('all');
  const [auditPage, setAuditPage] = useState<number>(1);
  const [auditTotal, setAuditTotal] = useState<number>(0);
  const [auditTotalPages, setAuditTotalPages] = useState<number>(0);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const initialOverviewLoadedRef = useRef<boolean>(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Course form state
  const [editingCourseId, setEditingCourseId] = useState<number | null>(null);
  const [courseForm, setCourseForm] = useState({
    slug: '',
    title: '',
    category: 'software_online',
    shortDesc: '',
    description: '',
    duration: '30 ساعة',
    level: 'متوسط',
    price: 2500,
    instructorName: '',
    instructorTitle: '',
    imageUrl: '/src/assets/images/course_software_online_1796497859534.jpg',
  });

  // Lesson form state
  const [editingLessonId, setEditingLessonId] = useState<number | null>(null);
  const [lessonForm, setLessonForm] = useState({
    courseId: 0,
    title: '',
    description: '',
    durationMinutes: 25,
    sortOrder: 1,
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    isFreePreview: false,
  });

  // Brand form state
  const [editingBrandId, setEditingBrandId] = useState<number | null>(null);
  const [brandForm, setBrandForm] = useState({
    slug: '',
    name: '',
    nameAr: '',
    tagline: '',
    accentColor: '#2F6BFF',
  });

  // Server service form state
  const [editingServerId, setEditingServerId] = useState<number | null>(null);
  const [serverForm, setServerForm] = useState({
    brandId: 0,
    name: '',
    description: '',
    serviceType: 'FRP',
    priceLabel: '300 ج.م',
    deliveryTime: 'فوري · 10 دقائق',
    isPopular: false,
  });

  // Store Category Form
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
  const [categoryForm, setCategoryForm] = useState({
    slug: '',
    name: '',
    description: '',
    iconName: 'ShieldOff',
    accentColor: '#2F6BFF',
    isActive: true,
  });

  // Store Service Form
  const [editingStoreServiceId, setEditingStoreServiceId] = useState<number | null>(
    null
  );
  const [storeServiceForm, setStoreServiceForm] = useState({
    categoryId: 0,
    brandName: 'Samsung',
    name: '',
    shortDesc: '',
    serviceType: 'تخطي حساب جوجل',
    priceEgp: 350,
    priceUsd: '7.00',
    deliveryTime: 'فوري · 10 دقائق',
    status: 'available',
    isPopular: false,
  });

  // Bulk Price Update
  const [bulkCategoryId, setBulkCategoryId] = useState<string>('all');
  const [bulkMode, setBulkMode] = useState<'percent' | 'fixed'>('percent');
  const [bulkAmount, setBulkAmount] = useState<number>(10);

  // CSV Import
  const [csvText, setCsvText] = useState(
    'categorySlug,brandName,name,shortDesc,serviceType,priceEgp,deliveryTime,status\nfrp,Samsung,Samsung FRP Fast Server,تخطي حساب جوجل بسرعة,تخطي حساب جوجل,340,فوري,available'
  );

  // Order Edit Map
  const [orderEdits, setOrderEdits] = useState<
    Record<
      number,
      { status: string; adminNotes: string; resultOutput: string; refundWallet: boolean }
    >
  >({});

  const needOverview =
    isAdmin ||
    hasAnyPermission(
      'courses.manage',
      'boardviews.manage',
      'servers.manage',
      'users.manage',
      'services.manage'
    );
  const needStoreOverview =
    isAdmin || hasAnyPermission('orders.view', 'services.manage');

  const loadAll = useCallback(async () => {
    if (!needOverview && !needStoreOverview) {
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await getToken();
      const [acadData, storeData] = await Promise.all([
        needOverview
          ? apiRequest<{
              courses: Course[];
              lessons: Lesson[];
              brands: Brand[];
              servers: ServerService[];
              messages: ContactMessageItem[];
            }>('/api/admin/overview', { token })
          : Promise.resolve(null),
        needStoreOverview
          ? apiRequest<{
              categories: ServiceCategory[];
              services: StoreService[];
              orders: StoreOrder[];
            }>('/api/admin/store/overview', { token })
          : Promise.resolve(null),
      ]);

      if (acadData) {
        setCourses(acadData.courses);
        setLessons(acadData.lessons);
        setBrands(acadData.brands);
        setServers(acadData.servers);
        setMessages(acadData.messages);

        if (acadData.courses.length > 0) {
          setLessonForm((prev) =>
            prev.courseId ? prev : { ...prev, courseId: acadData.courses[0].id }
          );
        }
        if (acadData.brands.length > 0) {
          setServerForm((prev) =>
            prev.brandId ? prev : { ...prev, brandId: acadData.brands[0].id }
          );
        }
      }

      if (storeData) {
        setStoreCategories(storeData.categories);
        setStoreServices(storeData.services);
        setStoreOrders(storeData.orders);

        const initialEdits: Record<
          number,
          { status: string; adminNotes: string; resultOutput: string; refundWallet: boolean }
        > = {};
        for (const ord of storeData.orders) {
          initialEdits[ord.id] = {
            status: ord.status,
            adminNotes: ord.adminNotes || '',
            resultOutput: ord.resultOutput || '',
            refundWallet: false,
          };
        }
        setOrderEdits(initialEdits);

        if (storeData.categories.length > 0) {
          setStoreServiceForm((prev) =>
            prev.categoryId
              ? prev
              : { ...prev, categoryId: storeData.categories[0].id }
          );
        }
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل لوحة الإدارة');
    } finally {
      setLoading(false);
    }
  }, [getToken, needOverview, needStoreOverview]);

  const loadAudit = useCallback(async () => {
    if (!canAccessTab('audit')) return;
    setAuditLoading(true);
    setAuditError(null);
    try {
      const token = await getToken();
      const params = new URLSearchParams({
        page: String(auditPage),
        limit: '12',
      });
      if (auditActionFilter && auditActionFilter !== 'all') {
        params.set('action', auditActionFilter);
      }
      const res = await apiRequest<{
        logs: AuditLogItem[];
        actions: string[];
        total?: number;
        totalPages?: number;
      }>(`/api/admin/audit?${params.toString()}`, { token });
      setAuditLogs(res.logs || []);
      setAuditActions(res.actions || []);
      setAuditTotal(Number(res.total ?? res.logs?.length ?? 0));
      setAuditTotalPages(Number(res.totalPages ?? 0));
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'تعذر تحميل سجل المراجعة');
    } finally {
      setAuditLoading(false);
    }
  }, [auditActionFilter, auditPage, canAccessTab, getToken]);

  useEffect(() => {
    if (authLoading) return;
    if (!isSignedIn) {
      const next = encodeURIComponent(
        window.location.pathname + window.location.search
      );
      onNavigate(`/login?next=${next}`, { replace: true });
      return;
    }
    if (!hasAnyAdminTab || isUnauthorizedRequestedTab) {
      onNavigate('/no-access', { replace: true });
      return;
    }
    if (requestedTab && canAccessTab(requestedTab)) {
      setTab(requestedTab);
    } else if (!canAccessTab(tab) && visibleTabIds.length > 0) {
      setTab(visibleTabIds[0]);
    }
  }, [
    authLoading,
    canAccessTab,
    hasAnyAdminTab,
    isSignedIn,
    isUnauthorizedRequestedTab,
    onNavigate,
    requestedTab,
    tab,
    visibleTabIds,
  ]);

  useEffect(() => {
    if (!isSignedIn) {
      initialOverviewLoadedRef.current = false;
      return;
    }
    if (!authLoading && hasAnyAdminTab && !isUnauthorizedRequestedTab) {
      if (!initialOverviewLoadedRef.current) {
        initialOverviewLoadedRef.current = true;
        void loadAll();
      }
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [
    authLoading,
    hasAnyAdminTab,
    isSignedIn,
    isUnauthorizedRequestedTab,
    loadAll,
  ]);

  useEffect(() => {
    if (
      !authLoading &&
      isSignedIn &&
      tab === 'audit' &&
      canAccessTab('audit') &&
      !isUnauthorizedRequestedTab
    ) {
      void loadAudit();
    }
  }, [
    authLoading,
    canAccessTab,
    isSignedIn,
    isUnauthorizedRequestedTab,
    loadAudit,
    tab,
  ]);

  const notify = (msg: string) => {
    showToast(msg, 'success');
  };

  // Existing Platform Handlers
  const handleCourseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      if (editingCourseId) {
        await apiRequest(`/api/admin/courses/${editingCourseId}`, {
          method: 'PUT',
          token,
          body: courseForm,
        });
        notify('تم تحديث الكورس بنجاح.');
      } else {
        await apiRequest('/api/admin/courses', {
          method: 'POST',
          token,
          body: courseForm,
        });
        notify('تم إضافة الكورس بنجاح.');
      }
      setEditingCourseId(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الكورس');
    }
  };

  const handleLessonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      if (editingLessonId) {
        await apiRequest(`/api/admin/lessons/${editingLessonId}`, {
          method: 'PUT',
          token,
          body: lessonForm,
        });
        notify('تم تحديث الدرس بنجاح.');
      } else {
        await apiRequest('/api/admin/lessons', {
          method: 'POST',
          token,
          body: lessonForm,
        });
        notify('تم إضافة الدرس بنجاح.');
      }
      setEditingLessonId(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الدرس');
    }
  };

  const handleBrandSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      if (editingBrandId) {
        await apiRequest(`/api/admin/brands/${editingBrandId}`, {
          method: 'PUT',
          token,
          body: brandForm,
        });
        notify('تم تحديث الماركة بنجاح.');
      } else {
        await apiRequest('/api/admin/brands', {
          method: 'POST',
          token,
          body: brandForm,
        });
        notify('تم إضافة الماركة بنجاح.');
      }
      setEditingBrandId(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الماركة');
    }
  };

  const handleServerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      if (editingServerId) {
        await apiRequest(`/api/admin/servers/${editingServerId}`, {
          method: 'PUT',
          token,
          body: serverForm,
        });
        notify('تم تحديث خدمة السيرفر بنجاح.');
      } else {
        await apiRequest('/api/admin/servers', {
          method: 'POST',
          token,
          body: serverForm,
        });
        notify('تم إضافة خدمة السيرفر بنجاح.');
      }
      setEditingServerId(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الخدمة');
    }
  };

  // Store Admin Handlers
  const handleCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      if (editingCategoryId) {
        await apiRequest(`/api/admin/store/categories/${editingCategoryId}`, {
          method: 'PUT',
          token,
          body: categoryForm,
        });
        notify('تم تحديث القسم بنجاح.');
      } else {
        await apiRequest('/api/admin/store/categories', {
          method: 'POST',
          token,
          body: categoryForm,
        });
        notify('تم إضافة القسم بنجاح.');
      }
      setEditingCategoryId(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ القسم');
    }
  };

  const handleStoreServiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      if (editingStoreServiceId) {
        await apiRequest(`/api/admin/store/services/${editingStoreServiceId}`, {
          method: 'PUT',
          token,
          body: storeServiceForm,
        });
        notify('تم تحديث خدمة المتجر بنجاح.');
      } else {
        await apiRequest('/api/admin/store/services', {
          method: 'POST',
          token,
          body: storeServiceForm,
        });
        notify('تم إضافة خدمة المتجر بنجاح.');
      }
      setEditingStoreServiceId(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الخدمة');
    }
  };

  const handleBulkPriceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      const res = await apiRequest<{ updatedCount: number }>(
        '/api/admin/store/services/bulk-price',
        {
          method: 'POST',
          token,
          body: {
            categoryId: bulkCategoryId === 'all' ? undefined : Number(bulkCategoryId),
            mode: bulkMode,
            amount: bulkAmount,
          },
        }
      );
      notify(`تم تحديث أسعار ${res.updatedCount} خدمة بنجاح.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث الأسعار');
    }
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const lines = csvText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        setError('يرجى إدخال سطر العناوين وصف واحد على الأقل.');
        return;
      }
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim());
        return {
          categorySlug: cols[0] || 'frp',
          brandName: cols[1] || 'عام',
          name: cols[2] || '',
          shortDesc: cols[3] || '',
          serviceType: cols[4] || 'خدمة رقمية',
          priceEgp: Number(cols[5]) || 200,
          deliveryTime: cols[6] || 'فوري',
          status: cols[7] || 'available',
        };
      });
      const token = await getToken();
      const res = await apiRequest<{ importedCount: number }>(
        '/api/admin/store/services/import-csv',
        {
          method: 'POST',
          token,
          body: { rows },
        }
      );
      notify(`تم استيراد ${res.importedCount} خدمة من CSV بنجاح.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر استيراد CSV');
    }
  };

  const handleSaveOrder = async (orderId: number) => {
    const edit = orderEdits[orderId];
    if (!edit) return;
    try {
      const token = await getToken();
      await apiRequest(`/api/admin/store/orders/${orderId}`, {
        method: 'PUT',
        token,
        body: edit,
      });
      notify('تم تحديث حالة الطلب وإشعار العميل.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث الطلب');
    }
  };

  const handleDelete = async (endpoint: string) => {
    try {
      const token = await getToken();
      await apiRequest(endpoint, { method: 'DELETE', token });
      notify('تم الحذف بنجاح.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الحذف');
    }
  };

  if (
    authLoading ||
    loading ||
    !isSignedIn ||
    !hasAnyAdminTab ||
    isUnauthorizedRequestedTab
  ) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="glass-card h-80 rounded-3xl animate-pulse" />
      </div>
    );
  }

  const handleSelectTab = (tabId: AdminTab) => {
    if (!canAccessTab(tabId)) return;
    setTab(tabId);
    if (window.location.pathname.startsWith('/admin/')) {
      onNavigate(`/admin?tab=${encodeURIComponent(tabId)}`, { replace: true });
    } else if (window.location.pathname === '/admin') {
      const nextUrl = `/admin?tab=${encodeURIComponent(tabId)}`;
      window.history.replaceState({}, '', nextUrl);
    }
  };

  const tabItems: Array<{ id: AdminTab; label: string }> = [
    { id: 'store_orders', label: `إدارة الطلبات (${storeOrders.length})` },
    { id: 'boardviews', label: 'إدارة المخططات (Boardviews)' },
    { id: 'vulnerabilities', label: 'فيديوهات الثغرات' },
    { id: 'maintenance', label: 'إدارة الصيانة' },
    { id: 'site_videos', label: 'فيديوهات الموقع' },
    { id: 'isp', label: 'isp' },
    { id: 'store_services', label: `خدمات المتجر (${storeServices.length})` },
    { id: 'store_categories', label: `أقسام المتجر (${storeCategories.length})` },
    { id: 'courses', label: `الكورسات (${courses.length})` },
    { id: 'lessons', label: `الدروس (${lessons.length})` },
    { id: 'brands', label: `الماركات (${brands.length})` },
    { id: 'servers', label: `سيرفرات الكتالوج (${servers.length})` },
    { id: 'messages', label: `الرسائل (${messages.length})` },
    { id: 'audit', label: 'سجل المراجعة' },
  ].filter((item): item is { id: AdminTab; label: string } =>
    canAccessTab(item.id as AdminTab)
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--link-and-active)]">إدارة Soft Empire (إمبراطورية السوفت) والمتجر</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--ink)]">
              لوحة تحكم إدارة Soft Empire الشاملة
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(isAdmin || hasAnyPermission('orders.view', 'orders.edit')) && (
              <button
                type="button"
                onClick={() => onNavigate('/admin/orders')}
                className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] transition-colors"
              >
                طلبات الزوار
              </button>
            )}
            {(isAdmin ||
              hasAnyPermission(
                'users.view',
                'users.invite',
                'users.manage',
                'permissions.manage'
              )) && (
              <button
                type="button"
                onClick={() => onNavigate('/admin/users')}
                className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] transition-colors"
              >
                الموظفون والصلاحيات
              </button>
            )}
            {(isAdmin || hasPermission('audit.view')) && (
              <button
                type="button"
                onClick={() => onNavigate('/admin/audit')}
                className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] transition-colors"
              >
                سجل المراجعة
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`cursor-pointer whitespace-nowrap rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
                tab === item.id
                  ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                  : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}

      {/* BOARDVIEWS ADMIN SECTION */}
      {tab === 'boardviews' && canAccessTab('boardviews') && (
        <BoardviewsAdminSection onNavigate={onNavigate} />
      )}

      {/* VULNERABILITIES ADMIN SECTION */}
      {tab === 'vulnerabilities' && canAccessTab('vulnerabilities') && (
        <VulnerabilitiesAdminSection />
      )}

      {/* MAINTENANCE ADMIN SECTION */}
      {tab === 'maintenance' && canAccessTab('maintenance') && (
        <MaintenanceAdminSection onNavigate={onNavigate} />
      )}

      {/* SITE VIDEOS ADMIN SECTION */}
      {tab === 'site_videos' && canAccessTab('site_videos') && (
        <SiteVideosAdminSection onNavigate={onNavigate} />
      )}

      {/* ISP ADMIN SECTION */}
      {tab === 'isp' && canAccessTab('isp') && (
        <IspAdminSection onNavigate={onNavigate} />
      )}

      {/* STORE TAB A: ORDERS MANAGEMENT */}
      {tab === 'store_orders' && canAccessTab('store_orders') && (
        <div className="space-y-4">
          {storeOrders.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center text-[var(--text-muted)]">
              لا توجد طلبات مسجلة في متجر الخدمات حتى الآن.
            </div>
          ) : (
            storeOrders.map((ord) => {
              const edit = orderEdits[ord.id] || {
                status: ord.status,
                adminNotes: ord.adminNotes || '',
                resultOutput: ord.resultOutput || '',
                refundWallet: false,
              };
              let inputs: Record<string, string> = {};
              try {
                inputs = JSON.parse(ord.inputValuesJson || '{}');
              } catch {
                inputs = {};
              }

              return (
                <div key={ord.id} className="glass-card rounded-2xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider)] pb-3">
                    <div>
                      <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[var(--link-and-active)] font-bold" dir="ltr">
                          {ord.orderCode}
                        </span>
                        <span>·</span>
                        <span>{ord.userName || ord.userEmail}</span>
                        <span>·</span>
                        <span className="font-mono" dir="ltr">
                          {ord.userPhone || ord.userEmail}
                        </span>
                      </div>
                      <h2 className="mt-1 text-base font-extrabold text-[var(--ink)]" dir="auto">
                        {ord.serviceName}
                      </h2>
                    </div>

                    <div className="text-left">
                      <div className="text-base font-extrabold text-[var(--ink)] font-mono tabular-nums">
                        {ord.currency === 'USD'
                          ? `$${ord.amountUsd}`
                          : `${ord.amountEgp.toLocaleString('en-US')} ج.م`}
                      </div>
                      <div className="text-xs font-bold text-[var(--link-and-active)]">
                        {ORDER_STATUS_LABELS[ord.status] || ord.status}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    {Object.entries(inputs).map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 flex justify-between"
                      >
                        <span className="text-[var(--text-muted)] font-mono">{k}:</span>
                        <span className="text-[var(--ink)] font-mono truncate" dir="ltr">
                          {v}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-3 space-y-1">
                      <label className="block text-xs text-[var(--text-muted)]">الحالة</label>
                      <select
                        value={edit.status}
                        onChange={(e) =>
                          setOrderEdits((p) => ({
                            ...p,
                            [ord.id]: { ...edit, status: e.target.value },
                          }))
                        }
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                      >
                        <option value="pending_review">قيد المراجعة</option>
                        <option value="in_progress">قيد التنفيذ</option>
                        <option value="completed">مكتمل</option>
                        <option value="rejected">مرفوض</option>
                      </select>
                    </div>

                    <div className="sm:col-span-4 space-y-1">
                      <label className="block text-xs text-[var(--text-muted)]">
                        نتيجة التنفيذ / الكود المرسل للعميل
                      </label>
                      <input
                        type="text"
                        value={edit.resultOutput}
                        onChange={(e) =>
                          setOrderEdits((p) => ({
                            ...p,
                            [ord.id]: { ...edit, resultOutput: e.target.value },
                          }))
                        }
                        placeholder="أدخل الكود أو رابط التقرير..."
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-3 space-y-1">
                      <label className="block text-xs text-[var(--text-muted)]">ملاحظة الإدارة</label>
                      <input
                        type="text"
                        value={edit.adminNotes}
                        onChange={(e) =>
                          setOrderEdits((p) => ({
                            ...p,
                            [ord.id]: { ...edit, adminNotes: e.target.value },
                          }))
                        }
                        placeholder="ملاحظة للعميل..."
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => handleSaveOrder(ord.id)}
                        className="cursor-pointer w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--brand)] px-3 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>حفظ وإشعار</span>
                      </button>
                    </div>
                  </div>

                  {edit.status === 'rejected' && ord.paymentMethod === 'wallet' && (
                    <label className="flex items-center gap-2 text-xs font-bold text-[var(--warning)]">
                      <input
                        type="checkbox"
                        checked={edit.refundWallet}
                        onChange={(e) =>
                          setOrderEdits((p) => ({
                            ...p,
                            [ord.id]: { ...edit, refundWallet: e.target.checked },
                          }))
                        }
                        className="accent-[var(--brand)]"
                      />
                      <span>استرداد المبلغ تلقائياً لمحفظة العميل عند الرفض</span>
                    </label>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* STORE TAB B: SERVICES CRUD + BULK PRICE + CSV IMPORT */}
      {tab === 'store_services' && canAccessTab('store_services') && (
        <div className="space-y-8">
          {/* Bulk Price + CSV Import Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleBulkPriceSubmit}
              className="glass-card rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Percent className="h-5 w-5 text-[var(--link-and-active)]" />
                <h2 className="text-base font-extrabold text-[var(--ink)]">
                  تحديث جماعي للأسعار (Bulk Price Update)
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={bulkCategoryId}
                  onChange={(e) => setBulkCategoryId(e.target.value)}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                >
                  <option value="all">كل الأقسام</option>
                  {storeCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={bulkMode}
                  onChange={(e) =>
                    setBulkMode(e.target.value as 'percent' | 'fixed')
                  }
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                >
                  <option value="percent">نسبة مئوية (%)</option>
                  <option value="fixed">مبلغ ثابت (ج.م)</option>
                </select>
                <input
                  type="number"
                  value={bulkAmount}
                  onChange={(e) => setBulkAmount(Number(e.target.value))}
                  placeholder="مثال: 10 أو -5"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[var(--brand)] px-5 py-2.5 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
              >
                تطبيق التحديث الجماعي
              </button>
            </form>

            <form
              onSubmit={handleCsvImport}
              className="glass-card rounded-2xl p-6 space-y-3"
            >
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-[var(--success)]" />
                <h2 className="text-base font-extrabold text-[var(--ink)]">
                  استيراد خدمات من CSV
                </h2>
              </div>
              <textarea
                rows={3}
                dir="ltr"
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[var(--success)] px-5 py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:opacity-90"
              >
                استيراد الصفوف الآن
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <form
              onSubmit={handleStoreServiceSubmit}
              className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-3.5 h-fit"
            >
              <h2 className="text-lg font-extrabold text-[var(--ink)]">
                {editingStoreServiceId ? 'تعديل خدمة متجر' : 'إضافة خدمة متجر جديدة'}
              </h2>
              <select
                value={storeServiceForm.categoryId}
                onChange={(e) =>
                  setStoreServiceForm((p) => ({
                    ...p,
                    categoryId: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                {storeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={storeServiceForm.brandName}
                  onChange={(e) =>
                    setStoreServiceForm((p) => ({ ...p, brandName: e.target.value }))
                  }
                  placeholder="الماركة / الأداة"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
                <input
                  type="text"
                  required
                  value={storeServiceForm.serviceType}
                  onChange={(e) =>
                    setStoreServiceForm((p) => ({ ...p, serviceType: e.target.value }))
                  }
                  placeholder="نوع الخدمة"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>
              <input
                type="text"
                required
                value={storeServiceForm.name}
                onChange={(e) =>
                  setStoreServiceForm((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="اسم الخدمة"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
              <textarea
                rows={2}
                value={storeServiceForm.shortDesc}
                onChange={(e) =>
                  setStoreServiceForm((p) => ({ ...p, shortDesc: e.target.value }))
                }
                placeholder="وصف مختصر"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  required
                  value={storeServiceForm.priceEgp}
                  onChange={(e) =>
                    setStoreServiceForm((p) => ({
                      ...p,
                      priceEgp: Number(e.target.value),
                      priceUsd: (Number(e.target.value) / 50).toFixed(2),
                    }))
                  }
                  placeholder="ج.م"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
                <input
                  type="text"
                  value={storeServiceForm.priceUsd}
                  onChange={(e) =>
                    setStoreServiceForm((p) => ({ ...p, priceUsd: e.target.value }))
                  }
                  placeholder="USD"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm font-mono text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                />
                <select
                  value={storeServiceForm.status}
                  onChange={(e) =>
                    setStoreServiceForm((p) => ({ ...p, status: e.target.value }))
                  }
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-2.5 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                >
                  <option value="available">متاح</option>
                  <option value="coming_soon">قريبًا</option>
                  <option value="unavailable">غير متاح</option>
                </select>
              </div>
              <input
                type="text"
                value={storeServiceForm.deliveryTime}
                onChange={(e) =>
                  setStoreServiceForm((p) => ({ ...p, deliveryTime: e.target.value }))
                }
                placeholder="زمن التنفيذ (مثال: فوري · 10 دقائق)"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="cursor-pointer flex-1 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
                >
                  {editingStoreServiceId ? 'حفظ التعديل' : 'إضافة الخدمة'}
                </button>
                {editingStoreServiceId && (
                  <button
                    type="button"
                    onClick={() => setEditingStoreServiceId(null)}
                    className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--ink)]"
                  >
                    إلغاء
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-7 space-y-3 max-h-[650px] overflow-y-auto">
              {storeServices.map((s) => (
                <div
                  key={s.id}
                  className="glass-card rounded-2xl p-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--ink)] truncate" dir="auto">
                      {s.name}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {s.categoryName} · {s.brandName} ·{' '}
                      <span className="font-mono font-bold text-[var(--link-and-active)]">
                        {s.priceEgp} ج.م
                      </span>{' '}
                      · {s.status}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStoreServiceId(s.id);
                        setStoreServiceForm({
                          categoryId: s.categoryId,
                          brandName: s.brandName,
                          name: s.name,
                          shortDesc: s.shortDesc,
                          serviceType: s.serviceType,
                          priceEgp: s.priceEgp,
                          priceUsd: s.priceUsd,
                          deliveryTime: s.deliveryTime,
                          status: s.status,
                          isPopular: s.isPopular,
                        });
                      }}
                      className="cursor-pointer rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] p-2 text-[var(--link-and-active)]"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleDelete(`/api/admin/store/services/${s.id}`)
                      }
                      className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* STORE TAB C: CATEGORIES CRUD */}
      {tab === 'store_categories' && canAccessTab('store_categories') && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleCategorySubmit}
            className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-4 h-fit"
          >
            <h2 className="text-lg font-extrabold text-[var(--ink)]">
              {editingCategoryId ? 'تعديل قسم خدمة' : 'إضافة قسم خدمة جديد'}
            </h2>
            {!editingCategoryId && (
              <input
                type="text"
                required
                dir="ltr"
                value={categoryForm.slug}
                onChange={(e) =>
                  setCategoryForm((p) => ({ ...p, slug: e.target.value }))
                }
                placeholder="Slug (e.g. cloud-backup)"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            )}
            <input
              type="text"
              required
              value={categoryForm.name}
              onChange={(e) =>
                setCategoryForm((p) => ({ ...p, name: e.target.value }))
              }
              placeholder="اسم القسم"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <textarea
              rows={3}
              value={categoryForm.description}
              onChange={(e) =>
                setCategoryForm((p) => ({ ...p, description: e.target.value }))
              }
              placeholder="وصف القسم"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={categoryForm.iconName}
                onChange={(e) =>
                  setCategoryForm((p) => ({ ...p, iconName: e.target.value }))
                }
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                <option value="ShieldOff">ShieldOff</option>
                <option value="Cloud">Cloud</option>
                <option value="KeyRound">KeyRound</option>
                <option value="Terminal">Terminal</option>
                <option value="Cpu">Cpu</option>
                <option value="Gamepad2">Gamepad2</option>
              </select>
              <input
                type="text"
                dir="ltr"
                value={categoryForm.accentColor}
                onChange={(e) =>
                  setCategoryForm((p) => ({ ...p, accentColor: e.target.value }))
                }
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="cursor-pointer flex-1 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
              >
                {editingCategoryId ? 'حفظ التعديل' : 'إضافة القسم'}
              </button>
              {editingCategoryId && (
                <button
                  type="button"
                  onClick={() => setEditingCategoryId(null)}
                  className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--ink)]"
                >
                  إلغاء
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {storeCategories.map((c) => (
              <div
                key={c.id}
                className="glass-card rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[var(--ink)]">{c.name}</div>
                  <div className="text-xs text-[var(--text-muted)] truncate">
                    {c.slug} · {c.servicesCount || 0} خدمة
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategoryId(c.id);
                      setCategoryForm({
                        slug: c.slug,
                        name: c.name,
                        description: c.description,
                        iconName: c.iconName,
                        accentColor: c.accentColor,
                        isActive: c.isActive,
                      });
                    }}
                    className="cursor-pointer rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] p-2 text-[var(--link-and-active)]"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleDelete(`/api/admin/store/categories/${c.id}`)
                    }
                    className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EXISTING TAB 1: COURSES */}
      {tab === 'courses' && canAccessTab('courses') && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleCourseSubmit}
            className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-4 h-fit"
          >
            <h2 className="text-lg font-extrabold text-[var(--ink)]">
              {editingCourseId ? 'تعديل الكورس' : 'إضافة كورس جديد'}
            </h2>
            {!editingCourseId && (
              <input
                type="text"
                required
                dir="ltr"
                value={courseForm.slug}
                onChange={(e) =>
                  setCourseForm((p) => ({ ...p, slug: e.target.value }))
                }
                placeholder="Slug (e.g. advanced-bga)"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            )}
            <input
              type="text"
              required
              value={courseForm.title}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, title: e.target.value }))
              }
              placeholder="عنوان الكورس"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <select
              value={courseForm.category}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, category: e.target.value }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              <option value="software_online">سوفت وير أونلاين</option>
              <option value="software_offline">سوفت وير أوفلاين</option>
              <option value="hardware">هارد وير الموبايل</option>
              <option value="servers">سيرفرات الهواتف</option>
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={courseForm.duration}
                onChange={(e) =>
                  setCourseForm((p) => ({ ...p, duration: e.target.value }))
                }
                placeholder="المدة"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
              <input
                type="number"
                value={courseForm.price}
                onChange={(e) =>
                  setCourseForm((p) => ({ ...p, price: Number(e.target.value) }))
                }
                placeholder="السعر"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>
            <input
              type="text"
              value={courseForm.instructorName}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, instructorName: e.target.value }))
              }
              placeholder="اسم المحاضر"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <textarea
              rows={2}
              value={courseForm.shortDesc}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, shortDesc: e.target.value }))
              }
              placeholder="وصف مختصر"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <textarea
              rows={3}
              value={courseForm.description}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, description: e.target.value }))
              }
              placeholder="الوصف التفصيلي"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="cursor-pointer flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>{editingCourseId ? 'حفظ التعديل' : 'إضافة الكورس'}</span>
              </button>
              {editingCourseId && (
                <button
                  type="button"
                  onClick={() => setEditingCourseId(null)}
                  className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--ink)]"
                >
                  إلغاء
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {courses.map((c) => (
              <div
                key={c.id}
                className="glass-card rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[var(--ink)] truncate">{c.title}</div>
                  <div className="text-xs text-[var(--text-muted)] font-mono">
                    {c.slug} · {c.price} {c.currency}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCourseId(c.id);
                      setCourseForm({
                        slug: c.slug,
                        title: c.title,
                        category: c.category,
                        shortDesc: c.shortDesc,
                        description: c.description,
                        duration: c.duration,
                        level: c.level,
                        price: c.price,
                        instructorName: c.instructorName,
                        instructorTitle: c.instructorTitle,
                        imageUrl: c.imageUrl,
                      });
                    }}
                    className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--link-and-active)] hover:bg-[var(--surface-muted)]"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(`/api/admin/courses/${c.id}`)}
                    className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)] hover:opacity-85"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EXISTING TAB 2: LESSONS */}
      {tab === 'lessons' && canAccessTab('lessons') && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleLessonSubmit}
            className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-4 h-fit"
          >
            <h2 className="text-lg font-extrabold text-[var(--ink)]">
              {editingLessonId ? 'تعديل الدرس' : 'إضافة درس جديد'}
            </h2>
            <select
              value={lessonForm.courseId}
              onChange={(e) =>
                setLessonForm((p) => ({ ...p, courseId: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={lessonForm.title}
              onChange={(e) =>
                setLessonForm((p) => ({ ...p, title: e.target.value }))
              }
              placeholder="عنوان الدرس"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                value={lessonForm.durationMinutes}
                onChange={(e) =>
                  setLessonForm((p) => ({
                    ...p,
                    durationMinutes: Number(e.target.value),
                  }))
                }
                placeholder="المدة بالدقائق"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
              <input
                type="number"
                value={lessonForm.sortOrder}
                onChange={(e) =>
                  setLessonForm((p) => ({ ...p, sortOrder: Number(e.target.value) }))
                }
                placeholder="الترتيب"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>
            <input
              type="url"
              dir="ltr"
              value={lessonForm.videoUrl}
              onChange={(e) =>
                setLessonForm((p) => ({ ...p, videoUrl: e.target.value }))
              }
              placeholder="رابط الفيديو MP4"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <textarea
              rows={3}
              value={lessonForm.description}
              onChange={(e) =>
                setLessonForm((p) => ({ ...p, description: e.target.value }))
              }
              placeholder="وصف الدرس"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <label className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
              <input
                type="checkbox"
                checked={lessonForm.isFreePreview}
                onChange={(e) =>
                  setLessonForm((p) => ({ ...p, isFreePreview: e.target.checked }))
                }
                className="accent-[var(--brand)]"
              />
              <span>معاينة مجانية للزوار</span>
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                className="cursor-pointer flex-1 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
              >
                {editingLessonId ? 'حفظ التعديل' : 'إضافة الدرس'}
              </button>
              {editingLessonId && (
                <button
                  type="button"
                  onClick={() => setEditingLessonId(null)}
                  className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--ink)]"
                >
                  إلغاء
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 space-y-3 max-h-[600px] overflow-y-auto">
            {lessons.map((l) => (
              <div
                key={l.id}
                className="glass-card rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[var(--ink)] truncate">{l.title}</div>
                  <div className="text-xs text-[var(--text-muted)] font-mono">
                    كورس #{l.courseId} · {l.durationMinutes} دقيقة
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingLessonId(l.id);
                      setLessonForm({
                        courseId: l.courseId,
                        title: l.title,
                        description: l.description,
                        durationMinutes: l.durationMinutes,
                        sortOrder: l.sortOrder,
                        videoUrl: l.videoUrl,
                        isFreePreview: l.isFreePreview,
                      });
                    }}
                    className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--link-and-active)] hover:bg-[var(--surface-muted)]"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(`/api/admin/lessons/${l.id}`)}
                    className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)] hover:opacity-85"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EXISTING TAB 3: BRANDS */}
      {tab === 'brands' && canAccessTab('brands') && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleBrandSubmit}
            className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-4 h-fit"
          >
            <h2 className="text-lg font-extrabold text-[var(--ink)]">
              {editingBrandId ? 'تعديل الماركة' : 'إضافة ماركة جديدة'}
            </h2>
            {!editingBrandId && (
              <input
                type="text"
                required
                dir="ltr"
                value={brandForm.slug}
                onChange={(e) =>
                  setBrandForm((p) => ({ ...p, slug: e.target.value }))
                }
                placeholder="Slug (e.g. oneplus)"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            )}
            <input
              type="text"
              required
              dir="ltr"
              value={brandForm.name}
              onChange={(e) =>
                setBrandForm((p) => ({ ...p, name: e.target.value }))
              }
              placeholder="Brand Name (English)"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <input
              type="text"
              required
              value={brandForm.nameAr}
              onChange={(e) =>
                setBrandForm((p) => ({ ...p, nameAr: e.target.value }))
              }
              placeholder="اسم الماركة بالعربية"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <textarea
              rows={2}
              value={brandForm.tagline}
              onChange={(e) =>
                setBrandForm((p) => ({ ...p, tagline: e.target.value }))
              }
              placeholder="وصف خدمات الماركة"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <input
              type="text"
              dir="ltr"
              value={brandForm.accentColor}
              onChange={(e) =>
                setBrandForm((p) => ({ ...p, accentColor: e.target.value }))
              }
              placeholder="#2F6BFF"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="cursor-pointer flex-1 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
              >
                {editingBrandId ? 'حفظ التعديل' : 'إضافة الماركة'}
              </button>
              {editingBrandId && (
                <button
                  type="button"
                  onClick={() => setEditingBrandId(null)}
                  className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--ink)]"
                >
                  إلغاء
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {brands.map((b) => (
              <div
                key={b.id}
                className="glass-card rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[var(--ink)]">
                    {b.name} — {b.nameAr}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] truncate">{b.tagline}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBrandId(b.id);
                      setBrandForm({
                        slug: b.slug,
                        name: b.name,
                        nameAr: b.nameAr,
                        tagline: b.tagline,
                        accentColor: b.accentColor,
                      });
                    }}
                    className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--link-and-active)] hover:bg-[var(--surface-muted)]"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(`/api/admin/brands/${b.id}`)}
                    className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)] hover:opacity-85"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EXISTING TAB 4: CATALOG SERVERS */}
      {tab === 'servers' && canAccessTab('servers') && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleServerSubmit}
            className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-4 h-fit"
          >
            <h2 className="text-lg font-extrabold text-[var(--ink)]">
              {editingServerId ? 'تعديل خدمة السيرفر' : 'إضافة خدمة سيرفر جديدة'}
            </h2>
            <select
              value={serverForm.brandId}
              onChange={(e) =>
                setServerForm((p) => ({ ...p, brandId: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.nameAr})
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={serverForm.name}
              onChange={(e) =>
                setServerForm((p) => ({ ...p, name: e.target.value }))
              }
              placeholder="اسم الخدمة"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <select
              value={serverForm.serviceType}
              onChange={(e) =>
                setServerForm((p) => ({ ...p, serviceType: e.target.value }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              <option value="FRP">FRP</option>
              <option value="IMEI">IMEI</option>
              <option value="Auth">Auth</option>
              <option value="iCloud">iCloud</option>
              <option value="Subscription">Subscription</option>
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={serverForm.priceLabel}
                onChange={(e) =>
                  setServerForm((p) => ({ ...p, priceLabel: e.target.value }))
                }
                placeholder="السعر (مثال: 350 ج.م)"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
              <input
                type="text"
                value={serverForm.deliveryTime}
                onChange={(e) =>
                  setServerForm((p) => ({ ...p, deliveryTime: e.target.value }))
                }
                placeholder="زمن التنفيذ"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>
            <textarea
              rows={3}
              value={serverForm.description}
              onChange={(e) =>
                setServerForm((p) => ({ ...p, description: e.target.value }))
              }
              placeholder="وصف الخدمة"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            <label className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
              <input
                type="checkbox"
                checked={serverForm.isPopular}
                onChange={(e) =>
                  setServerForm((p) => ({ ...p, isPopular: e.target.checked }))
                }
                className="accent-[var(--brand)]"
              />
              <span>الأكثر طلباً</span>
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                className="cursor-pointer flex-1 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
              >
                {editingServerId ? 'حفظ التعديل' : 'إضافة الخدمة'}
              </button>
              {editingServerId && (
                <button
                  type="button"
                  onClick={() => setEditingServerId(null)}
                  className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--ink)]"
                >
                  إلغاء
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 space-y-3 max-h-[600px] overflow-y-auto">
            {servers.map((s) => (
              <div
                key={s.id}
                className="glass-card rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[var(--ink)] truncate" dir="auto">
                    {s.name}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {s.brandName} · {s.serviceType} · {s.priceLabel}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingServerId(s.id);
                      setServerForm({
                        brandId: s.brandId,
                        name: s.name,
                        description: s.description,
                        serviceType: s.serviceType,
                        priceLabel: s.priceLabel,
                        deliveryTime: s.deliveryTime,
                        isPopular: s.isPopular,
                      });
                    }}
                    className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--link-and-active)] hover:bg-[var(--surface-muted)]"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(`/api/admin/servers/${s.id}`)}
                    className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)] hover:opacity-85"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EXISTING TAB 5: MESSAGES */}
      {tab === 'messages' && canAccessTab('messages') && (
        <div className="space-y-3">
          {messages.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center text-[var(--text-muted)]">
              لا توجد رسائل تواصل مستلمة بعد.
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="glass-card rounded-2xl p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[var(--ink)]">
                    {m.name} · <span className="text-[var(--link-and-active)]">{m.subject}</span>
                  </span>
                  <span className="text-xs font-mono text-[var(--text-muted)]" dir="ltr">
                    {m.phone}
                  </span>
                </div>
                <p className="text-sm text-[var(--text-muted)]">{m.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* AUDIT LOG TAB */}
      {tab === 'audit' && canAccessTab('audit') && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--link-and-active)]">
              <ScrollText className="h-4 w-4" />
              <span>سجل المراجعة ({auditTotal.toLocaleString('en-US')})</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={auditActionFilter}
                onChange={(e) => {
                  setAuditActionFilter(e.target.value);
                  setAuditPage(1);
                }}
                className="min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                <option value="all">كل الإجراءات</option>
                {auditActions.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => void loadAudit()}
                className="cursor-pointer inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--link-and-active)] hover:border-[var(--brand)]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${auditLoading ? 'animate-spin' : ''}`}
                />
                <span>تحديث</span>
              </button>
            </div>
          </div>

          {auditError && (
            <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-sm text-[var(--danger)]">
              {auditError}
            </div>
          )}

          {auditLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-16 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] animate-pulse"
                />
              ))}
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center text-sm text-[var(--text-muted)]">
              لا توجد سجلات مطابقة في هذا التصنيف.
            </div>
          ) : (
            <div className="space-y-3">
              {auditLogs.map((row) => (
                <div
                  key={row.id}
                  className="glass-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        dir="ltr"
                        className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--link-and-active)]"
                      >
                        {row.action}
                      </span>
                      <span dir="ltr" className="font-mono text-xs font-bold text-[var(--ink)]">
                        {row.actor_email}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        ← {row.target_type} ({row.target_id})
                      </span>
                    </div>
                    {row.details && row.details !== '{}' && (
                      <p
                        dir="ltr"
                        className="font-mono text-[11px] text-[var(--text-muted)] break-all"
                      >
                        {row.details}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] shrink-0">
                    <span dir="ltr" className="font-mono">
                      {row.ip}
                    </span>
                    <span>·</span>
                    <span>
                      {new Date(row.created_at).toLocaleString('ar-EG', {
                        dateStyle: 'short',
                        timeStyle: 'medium',
                      })}
                    </span>
                  </div>
                </div>
              ))}

              {auditTotalPages > 1 && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
                  <button
                    type="button"
                    disabled={auditPage <= 1}
                    onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                    <span>السابق</span>
                  </button>

                  <span className="px-3 font-mono text-xs font-bold tabular-nums text-[var(--link-and-active)]">
                    {auditPage} / {auditTotalPages}
                  </span>

                  <button
                    type="button"
                    disabled={auditPage >= auditTotalPages}
                    onClick={() =>
                      setAuditPage((p) => Math.min(auditTotalPages, p + 1))
                    }
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span>التالي</span>
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
