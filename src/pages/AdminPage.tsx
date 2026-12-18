import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { SubmissionsAdminSection } from '../components/admin/submissions/SubmissionsAdminSection';
import { CommentsAdminSection } from '../components/admin/comments/CommentsAdminSection';
import { ProblemsAdminSection } from '../components/admin/problems/ProblemsAdminSection';
import { UsersAdminSection } from '../components/admin/users/UsersAdminSection';
import { SharedEditModal } from '../components/admin/shared/SharedEditModal';
import { SharedDeleteModal } from '../components/admin/shared/SharedDeleteModal';

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;
const HEX_COLOR_REGEX = /^#[0-9a-f]{6}$/i;

function isSafePathOrUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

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
  | 'submissions'
  | 'comments'
  | 'problems'
  | 'users'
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
  submissions: 'submissions.manage',
  comments: 'comments.manage',
  problems: 'problems.manage',
  users: 'users.view',
  audit: 'audit.view',
};

const ADMIN_TAB_ORDER: AdminTab[] = [
  'store_orders',
  'boardviews',
  'vulnerabilities',
  'maintenance',
  'site_videos',
  'isp',
  'submissions',
  'comments',
  'problems',
  'store_services',
  'store_categories',
  'courses',
  'lessons',
  'brands',
  'servers',
  'messages',
  'users',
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
      if (tabId === 'brands') {
        return hasAnyPermission('boardviews.manage', 'services.manage');
      }
      if (tabId === 'messages') {
        return hasAnyPermission('messages.view', 'users.manage');
      }
      return hasPermission(ADMIN_TAB_PERMISSIONS[tabId]);
    },
    [hasAnyPermission, hasPermission, isAdmin]
  );

  const canDeleteServices = isAdmin || hasPermission('services.delete');
  const canDeleteCourses = isAdmin || hasPermission('courses.delete');
  const canDeleteLessons = isAdmin || hasPermission('lessons.delete');
  const canDeleteBrands = isAdmin || hasPermission('brands.delete');
  const canDeleteServers = isAdmin || hasPermission('servers.delete');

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

  // Modal Open & Saving States
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState<number | null>(null);
  const [courseSaving, setCourseSaving] = useState(false);
  const [courseModalError, setCourseModalError] = useState<string | null>(null);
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
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState<number | null>(null);
  const [lessonSaving, setLessonSaving] = useState(false);
  const [lessonModalError, setLessonModalError] = useState<string | null>(null);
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
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [editingBrandId, setEditingBrandId] = useState<number | null>(null);
  const [brandSaving, setBrandSaving] = useState(false);
  const [brandModalError, setBrandModalError] = useState<string | null>(null);
  const [brandForm, setBrandForm] = useState({
    slug: '',
    name: '',
    nameAr: '',
    tagline: '',
    accentColor: '#2F6BFF',
  });

  // Server service form state
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [editingServerId, setEditingServerId] = useState<number | null>(null);
  const [serverSaving, setServerSaving] = useState(false);
  const [serverModalError, setServerModalError] = useState<string | null>(null);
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
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
  const [categorySaving, setCategorySaving] = useState(false);
  const [categoryModalError, setCategoryModalError] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState({
    slug: '',
    name: '',
    description: '',
    iconName: 'ShieldOff',
    accentColor: '#2F6BFF',
    isActive: true,
  });

  // Store Service Form
  const [storeServiceModalOpen, setStoreServiceModalOpen] = useState(false);
  const [editingStoreServiceId, setEditingStoreServiceId] = useState<number | null>(
    null
  );
  const [storeServiceSaving, setStoreServiceSaving] = useState(false);
  const [storeServiceModalError, setStoreServiceModalError] = useState<string | null>(
    null
  );
  const [storeServiceForm, setStoreServiceForm] = useState({
    categoryId: 0,
    brandName: 'Samsung',
    name: '',
    shortDesc: '',
    fullDesc: '',
    serviceType: 'تخطي حساب جوجل',
    priceEgp: 350,
    priceUsd: '7.00',
    deliveryTime: 'فوري · 10 دقائق',
    status: 'available',
    isPopular: false,
  });

  // Shared Delete Modal Target
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'store_service' | 'store_category' | 'course' | 'lesson' | 'brand' | 'server';
    id: number;
    name: string;
    endpoint: string;
  } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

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
      'messages.view',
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

  // Per-field live validation objects
  const storeServiceFieldErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (!storeServiceForm.categoryId || storeServiceForm.categoryId <= 0) {
      errs.categoryId = 'يرجى اختيار القسم';
    }
    if (storeServiceForm.brandName.trim().length < 2) {
      errs.brandName = 'يرجى إدخال اسم الماركة أو الأداة (حرفان على الأقل)';
    }
    if (storeServiceForm.serviceType.trim().length < 2) {
      errs.serviceType = 'يرجى تحديد نوع الخدمة';
    }
    if (storeServiceForm.name.trim().length < 2) {
      errs.name = 'يرجى إدخال اسم الخدمة (حرفان على الأقل)';
    }
    if (!Number.isFinite(storeServiceForm.priceEgp) || storeServiceForm.priceEgp <= 0) {
      errs.priceEgp = 'السعر بالجنيه يجب أن يكون رقمًا أكبر من صفر';
    }
    const usdNum = Number(storeServiceForm.priceUsd);
    if (!storeServiceForm.priceUsd.trim() || !Number.isFinite(usdNum) || usdNum < 0) {
      errs.priceUsd = 'أدخل قيمة صالحة بالدولار';
    }
    return errs;
  }, [storeServiceForm]);
  const isStoreServiceValid = Object.keys(storeServiceFieldErrors).length === 0;

  const categoryFieldErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (!editingCategoryId) {
      if (!SLUG_REGEX.test(categoryForm.slug.trim())) {
        errs.slug = 'الرابط يجب أن يحتوي على حروف إنجليزية وأرقام وشرطات فقط (مثل frp-unlock)';
      }
    }
    if (categoryForm.name.trim().length < 2) {
      errs.name = 'يرجى إدخال اسم القسم (حرفان على الأقل)';
    }
    if (categoryForm.accentColor.trim() && !HEX_COLOR_REGEX.test(categoryForm.accentColor.trim())) {
      errs.accentColor = 'لون التمييز يجب أن يكون بصيغة Hex مثل #2F6BFF';
    }
    return errs;
  }, [categoryForm, editingCategoryId]);
  const isCategoryValid = Object.keys(categoryFieldErrors).length === 0;

  const courseFieldErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (!editingCourseId) {
      if (!SLUG_REGEX.test(courseForm.slug.trim())) {
        errs.slug = 'الرابط يجب أن يحتوي على حروف إنجليزية وأرقام وشرطات فقط';
      }
    }
    if (courseForm.title.trim().length < 2) {
      errs.title = 'يرجى إدخال عنوان الكورس (حرفان على الأقل)';
    }
    if (!courseForm.duration.trim()) {
      errs.duration = 'يرجى إدخال مدة الكورس';
    }
    if (!Number.isFinite(courseForm.price) || courseForm.price < 0) {
      errs.price = 'السعر يجب أن يكون صفرًا أو رقمًا موجبًا';
    }
    if (!isSafePathOrUrl(courseForm.imageUrl)) {
      errs.imageUrl = 'رابط الصورة غير صالح';
    }
    return errs;
  }, [courseForm, editingCourseId]);
  const isCourseValid = Object.keys(courseFieldErrors).length === 0;

  const lessonFieldErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (!lessonForm.courseId || lessonForm.courseId <= 0) {
      errs.courseId = 'يرجى اختيار الكورس';
    }
    if (lessonForm.title.trim().length < 2) {
      errs.title = 'يرجى إدخال عنوان الدرس (حرفان على الأقل)';
    }
    if (!Number.isFinite(lessonForm.durationMinutes) || lessonForm.durationMinutes < 1) {
      errs.durationMinutes = 'المدة بالدقائق يجب أن تكون 1 على الأقل';
    }
    if (!Number.isFinite(lessonForm.sortOrder) || lessonForm.sortOrder < 1) {
      errs.sortOrder = 'الترتيب يجب أن يكون 1 على الأقل';
    }
    if (!isSafeHttpUrl(lessonForm.videoUrl)) {
      errs.videoUrl = 'رابط الفيديو يجب أن يبدأ بـ http:// أو https://';
    }
    return errs;
  }, [lessonForm]);
  const isLessonValid = Object.keys(lessonFieldErrors).length === 0;

  const brandFieldErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (!editingBrandId) {
      if (!SLUG_REGEX.test(brandForm.slug.trim())) {
        errs.slug = 'الرابط يجب أن يحتوي على حروف إنجليزية وأرقام وشرطات فقط';
      }
    }
    if (brandForm.name.trim().length < 2) {
      errs.name = 'يرجى إدخال اسم الماركة بالإنجليزية (حرفان على الأقل)';
    }
    if (brandForm.nameAr.trim().length < 2) {
      errs.nameAr = 'يرجى إدخال اسم الماركة بالعربية (حرفان على الأقل)';
    }
    if (brandForm.accentColor.trim() && !HEX_COLOR_REGEX.test(brandForm.accentColor.trim())) {
      errs.accentColor = 'لون التمييز يجب أن يكون بصيغة Hex مثل #2F6BFF';
    }
    return errs;
  }, [brandForm, editingBrandId]);
  const isBrandValid = Object.keys(brandFieldErrors).length === 0;

  const serverFieldErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (!serverForm.brandId || serverForm.brandId <= 0) {
      errs.brandId = 'يرجى اختيار الماركة';
    }
    if (serverForm.name.trim().length < 2) {
      errs.name = 'يرجى إدخال اسم الخدمة (حرفان على الأقل)';
    }
    if (!serverForm.priceLabel.trim()) {
      errs.priceLabel = 'يرجى إدخال السعر الظاهر للخدمة';
    }
    return errs;
  }, [serverForm]);
  const isServerValid = Object.keys(serverFieldErrors).length === 0;

  // Open modal helpers
  const openCreateCourseModal = () => {
    setEditingCourseId(null);
    setCourseModalError(null);
    setCourseForm({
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
    setCourseModalOpen(true);
  };

  const openEditCourseModal = (c: Course) => {
    setEditingCourseId(c.id);
    setCourseModalError(null);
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
    setCourseModalOpen(true);
  };

  const openCreateLessonModal = () => {
    setEditingLessonId(null);
    setLessonModalError(null);
    setLessonForm({
      courseId: courses[0]?.id || 0,
      title: '',
      description: '',
      durationMinutes: 25,
      sortOrder: lessons.length + 1,
      videoUrl:
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      isFreePreview: false,
    });
    setLessonModalOpen(true);
  };

  const openEditLessonModal = (l: Lesson) => {
    setEditingLessonId(l.id);
    setLessonModalError(null);
    setLessonForm({
      courseId: l.courseId,
      title: l.title,
      description: l.description,
      durationMinutes: l.durationMinutes,
      sortOrder: l.sortOrder,
      videoUrl: l.videoUrl,
      isFreePreview: l.isFreePreview,
    });
    setLessonModalOpen(true);
  };

  const openCreateBrandModal = () => {
    setEditingBrandId(null);
    setBrandModalError(null);
    setBrandForm({
      slug: '',
      name: '',
      nameAr: '',
      tagline: '',
      accentColor: '#2F6BFF',
    });
    setBrandModalOpen(true);
  };

  const openEditBrandModal = (b: Brand) => {
    setEditingBrandId(b.id);
    setBrandModalError(null);
    setBrandForm({
      slug: b.slug,
      name: b.name,
      nameAr: b.nameAr,
      tagline: b.tagline,
      accentColor: b.accentColor,
    });
    setBrandModalOpen(true);
  };

  const openCreateServerModal = () => {
    setEditingServerId(null);
    setServerModalError(null);
    setServerForm({
      brandId: brands[0]?.id || 0,
      name: '',
      description: '',
      serviceType: 'FRP',
      priceLabel: '300 ج.م',
      deliveryTime: 'فوري · 10 دقائق',
      isPopular: false,
    });
    setServerModalOpen(true);
  };

  const openEditServerModal = (s: ServerService) => {
    setEditingServerId(s.id);
    setServerModalError(null);
    setServerForm({
      brandId: s.brandId,
      name: s.name,
      description: s.description,
      serviceType: s.serviceType,
      priceLabel: s.priceLabel,
      deliveryTime: s.deliveryTime,
      isPopular: s.isPopular,
    });
    setServerModalOpen(true);
  };

  const openCreateCategoryModal = () => {
    setEditingCategoryId(null);
    setCategoryModalError(null);
    setCategoryForm({
      slug: '',
      name: '',
      description: '',
      iconName: 'ShieldOff',
      accentColor: '#2F6BFF',
      isActive: true,
    });
    setCategoryModalOpen(true);
  };

  const openEditCategoryModal = (c: ServiceCategory) => {
    setEditingCategoryId(c.id);
    setCategoryModalError(null);
    setCategoryForm({
      slug: c.slug,
      name: c.name,
      description: c.description,
      iconName: c.iconName,
      accentColor: c.accentColor,
      isActive: c.isActive,
    });
    setCategoryModalOpen(true);
  };

  const openCreateStoreServiceModal = () => {
    setEditingStoreServiceId(null);
    setStoreServiceModalError(null);
    setStoreServiceForm({
      categoryId: storeCategories[0]?.id || 0,
      brandName: 'Samsung',
      name: '',
      shortDesc: '',
      fullDesc: '',
      serviceType: 'تخطي حساب جوجل',
      priceEgp: 350,
      priceUsd: '7.00',
      deliveryTime: 'فوري · 10 دقائق',
      status: 'available',
      isPopular: false,
    });
    setStoreServiceModalOpen(true);
  };

  const openEditStoreServiceModal = (s: StoreService) => {
    setEditingStoreServiceId(s.id);
    setStoreServiceModalError(null);
    setStoreServiceForm({
      categoryId: s.categoryId,
      brandName: s.brandName,
      name: s.name,
      shortDesc: s.shortDesc,
      fullDesc: s.fullDesc || s.shortDesc,
      serviceType: s.serviceType,
      priceEgp: s.priceEgp,
      priceUsd: s.priceUsd,
      deliveryTime: s.deliveryTime,
      status: s.status,
      isPopular: s.isPopular,
    });
    setStoreServiceModalOpen(true);
  };

  // Helper to recompute category servicesCount locally
  const syncCategoryServiceCounts = useCallback((servicesList: StoreService[]) => {
    const countMap = new Map<number, number>();
    for (const s of servicesList) {
      countMap.set(s.categoryId, (countMap.get(s.categoryId) || 0) + 1);
    }
    setStoreCategories((prev) =>
      prev.map((cat) => ({
        ...cat,
        servicesCount: countMap.get(cat.id) || 0,
      }))
    );
  }, []);

  // Existing Platform Handlers (Local state update, zero follow-up GET)
  const handleCourseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isCourseValid) return;
    setCourseSaving(true);
    setCourseModalError(null);
    try {
      const token = await getToken();
      if (editingCourseId) {
        const updated = await apiRequest<Course>(
          `/api/admin/courses/${editingCourseId}`,
          {
            method: 'PUT',
            token,
            body: courseForm,
          }
        );
        setCourses((prev) =>
          prev.map((item) => (item.id === editingCourseId ? { ...item, ...updated } : item))
        );
        notify('تم تحديث الكورس بنجاح.');
      } else {
        const created = await apiRequest<Course>('/api/admin/courses', {
          method: 'POST',
          token,
          body: courseForm,
        });
        setCourses((prev) => [...prev, created]);
        notify('تم إضافة الكورس بنجاح.');
      }
      setEditingCourseId(null);
      setCourseModalOpen(false);
    } catch (err) {
      setCourseModalError(err instanceof Error ? err.message : 'تعذر حفظ الكورس');
    } finally {
      setCourseSaving(false);
    }
  };

  const handleLessonSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isLessonValid) return;
    setLessonSaving(true);
    setLessonModalError(null);
    try {
      const token = await getToken();
      if (editingLessonId) {
        const updated = await apiRequest<Lesson>(
          `/api/admin/lessons/${editingLessonId}`,
          {
            method: 'PUT',
            token,
            body: lessonForm,
          }
        );
        setLessons((prev) =>
          prev.map((item) => (item.id === editingLessonId ? { ...item, ...updated } : item))
        );
        notify('تم تحديث الدرس بنجاح.');
      } else {
        const created = await apiRequest<Lesson>('/api/admin/lessons', {
          method: 'POST',
          token,
          body: lessonForm,
        });
        setLessons((prev) => [...prev, created]);
        notify('تم إضافة الدرس بنجاح.');
      }
      setEditingLessonId(null);
      setLessonModalOpen(false);
    } catch (err) {
      setLessonModalError(err instanceof Error ? err.message : 'تعذر حفظ الدرس');
    } finally {
      setLessonSaving(false);
    }
  };

  const handleBrandSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isBrandValid) return;
    setBrandSaving(true);
    setBrandModalError(null);
    try {
      const token = await getToken();
      if (editingBrandId) {
        const updated = await apiRequest<Brand>(
          `/api/admin/brands/${editingBrandId}`,
          {
            method: 'PUT',
            token,
            body: brandForm,
          }
        );
        setBrands((prev) =>
          prev.map((item) => (item.id === editingBrandId ? { ...item, ...updated } : item))
        );
        setServers((prev) =>
          prev.map((srv) =>
            srv.brandId === editingBrandId
              ? { ...srv, brandName: updated.name, brandNameAr: updated.nameAr }
              : srv
          )
        );
        notify('تم تحديث الماركة بنجاح.');
      } else {
        const created = await apiRequest<Brand>('/api/admin/brands', {
          method: 'POST',
          token,
          body: brandForm,
        });
        setBrands((prev) => [...prev, created]);
        notify('تم إضافة الماركة بنجاح.');
      }
      setEditingBrandId(null);
      setBrandModalOpen(false);
    } catch (err) {
      setBrandModalError(err instanceof Error ? err.message : 'تعذر حفظ الماركة');
    } finally {
      setBrandSaving(false);
    }
  };

  const handleServerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isServerValid) return;
    setServerSaving(true);
    setServerModalError(null);
    try {
      const token = await getToken();
      const matchedBrand = brands.find((b) => b.id === Number(serverForm.brandId));
      if (editingServerId) {
        const updated = await apiRequest<ServerService>(
          `/api/admin/servers/${editingServerId}`,
          {
            method: 'PUT',
            token,
            body: serverForm,
          }
        );
        const enriched: ServerService = {
          ...updated,
          brandName: updated.brandName || matchedBrand?.name,
          brandNameAr: updated.brandNameAr || matchedBrand?.nameAr,
          brandSlug: updated.brandSlug || matchedBrand?.slug,
        };
        setServers((prev) =>
          prev.map((item) => (item.id === editingServerId ? enriched : item))
        );
        notify('تم تحديث خدمة السيرفر بنجاح.');
      } else {
        const created = await apiRequest<ServerService>('/api/admin/servers', {
          method: 'POST',
          token,
          body: serverForm,
        });
        const enriched: ServerService = {
          ...created,
          brandName: created.brandName || matchedBrand?.name,
          brandNameAr: created.brandNameAr || matchedBrand?.nameAr,
          brandSlug: created.brandSlug || matchedBrand?.slug,
        };
        setServers((prev) => [...prev, enriched]);
        notify('تم إضافة خدمة السيرفر بنجاح.');
      }
      setEditingServerId(null);
      setServerModalOpen(false);
    } catch (err) {
      setServerModalError(err instanceof Error ? err.message : 'تعذر حفظ الخدمة');
    } finally {
      setServerSaving(false);
    }
  };

  // Store Admin Handlers (Local state update, zero follow-up GET)
  const handleCategorySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isCategoryValid) return;
    setCategorySaving(true);
    setCategoryModalError(null);
    try {
      const token = await getToken();
      if (editingCategoryId) {
        const updated = await apiRequest<ServiceCategory>(
          `/api/admin/store/categories/${editingCategoryId}`,
          {
            method: 'PUT',
            token,
            body: categoryForm,
          }
        );
        setStoreCategories((prev) =>
          prev.map((item) =>
            item.id === editingCategoryId
              ? { ...item, ...updated, servicesCount: item.servicesCount ?? 0 }
              : item
          )
        );
        setStoreServices((prev) =>
          prev.map((srv) =>
            srv.categoryId === editingCategoryId
              ? { ...srv, categoryName: updated.name, categorySlug: updated.slug }
              : srv
          )
        );
        notify('تم تحديث القسم بنجاح.');
      } else {
        const created = await apiRequest<ServiceCategory>('/api/admin/store/categories', {
          method: 'POST',
          token,
          body: categoryForm,
        });
        setStoreCategories((prev) => [...prev, { ...created, servicesCount: 0 }]);
        notify('تم إضافة القسم بنجاح.');
      }
      setEditingCategoryId(null);
      setCategoryModalOpen(false);
    } catch (err) {
      setCategoryModalError(err instanceof Error ? err.message : 'تعذر حفظ القسم');
    } finally {
      setCategorySaving(false);
    }
  };

  const handleStoreServiceSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isStoreServiceValid) return;
    setStoreServiceSaving(true);
    setStoreServiceModalError(null);
    try {
      const token = await getToken();
      const matchedCat = storeCategories.find(
        (c) => c.id === Number(storeServiceForm.categoryId)
      );
      if (editingStoreServiceId) {
        const updated = await apiRequest<StoreService>(
          `/api/admin/store/services/${editingStoreServiceId}`,
          {
            method: 'PUT',
            token,
            body: storeServiceForm,
          }
        );
        const enriched: StoreService = {
          ...updated,
          categoryName: updated.categoryName || matchedCat?.name,
          categorySlug: updated.categorySlug || matchedCat?.slug,
        };
        const nextList = storeServices.map((item) =>
          item.id === editingStoreServiceId ? enriched : item
        );
        setStoreServices(nextList);
        syncCategoryServiceCounts(nextList);
        notify('تم تحديث خدمة المتجر بنجاح.');
      } else {
        const created = await apiRequest<StoreService>('/api/admin/store/services', {
          method: 'POST',
          token,
          body: storeServiceForm,
        });
        const enriched: StoreService = {
          ...created,
          categoryName: created.categoryName || matchedCat?.name,
          categorySlug: created.categorySlug || matchedCat?.slug,
        };
        const nextList = [...storeServices, enriched];
        setStoreServices(nextList);
        syncCategoryServiceCounts(nextList);
        notify('تم إضافة خدمة المتجر بنجاح.');
      }
      setEditingStoreServiceId(null);
      setStoreServiceModalOpen(false);
    } catch (err) {
      setStoreServiceModalError(err instanceof Error ? err.message : 'تعذر حفظ الخدمة');
    } finally {
      setStoreServiceSaving(false);
    }
  };

  const handleBulkPriceSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      const catId = bulkCategoryId === 'all' ? undefined : Number(bulkCategoryId);
      const res = await apiRequest<{ updatedCount: number }>(
        '/api/admin/store/services/bulk-price',
        {
          method: 'POST',
          token,
          body: {
            categoryId: catId,
            mode: bulkMode,
            amount: bulkAmount,
          },
        }
      );
      setStoreServices((prev) =>
        prev.map((s) => {
          if (catId && s.categoryId !== catId) return s;
          const nextEgp =
            bulkMode === 'percent'
              ? Math.max(10, Math.round(s.priceEgp * (1 + bulkAmount / 100)))
              : Math.max(10, Math.round(s.priceEgp + bulkAmount));
          return {
            ...s,
            priceEgp: nextEgp,
            priceUsd: (nextEgp / 50).toFixed(2),
          };
        })
      );
      notify(`تم تحديث أسعار ${res.updatedCount} خدمة بنجاح.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث الأسعار');
    }
  };

  const handleCsvImport = async (e: FormEvent) => {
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
      const updated = await apiRequest<StoreOrder>(`/api/admin/store/orders/${orderId}`, {
        method: 'PUT',
        token,
        body: edit,
      });
      setStoreOrders((prev) =>
        prev.map((ord) => (Number(ord.id) === Number(orderId) ? { ...ord, ...updated } : ord))
      );
      notify('تم تحديث حالة الطلب وإشعار العميل.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث الطلب');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      const token = await getToken();
      await apiRequest(deleteTarget.endpoint, { method: 'DELETE', token });

      if (deleteTarget.kind === 'store_service') {
        const nextList = storeServices.filter((s) => s.id !== deleteTarget.id);
        setStoreServices(nextList);
        syncCategoryServiceCounts(nextList);
      } else if (deleteTarget.kind === 'store_category') {
        setStoreCategories((prev) => prev.filter((c) => c.id !== deleteTarget.id));
        setStoreServices((prev) => prev.filter((s) => s.categoryId !== deleteTarget.id));
      } else if (deleteTarget.kind === 'course') {
        setCourses((prev) => prev.filter((c) => c.id !== deleteTarget.id));
        setLessons((prev) => prev.filter((l) => l.courseId !== deleteTarget.id));
      } else if (deleteTarget.kind === 'lesson') {
        setLessons((prev) => prev.filter((l) => l.id !== deleteTarget.id));
      } else if (deleteTarget.kind === 'brand') {
        setBrands((prev) => prev.filter((b) => b.id !== deleteTarget.id));
        setServers((prev) => prev.filter((s) => s.brandId !== deleteTarget.id));
      } else if (deleteTarget.kind === 'server') {
        setServers((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      }

      notify('تم الحذف بنجاح.');
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'تعذر الحذف');
    } finally {
      setDeleteLoading(false);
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
    { id: 'submissions', label: 'مراجعة التقديمات' },
    { id: 'comments', label: 'التعليقات' },
    { id: 'problems', label: 'مشاكل وحلول' },
    { id: 'store_services', label: `خدمات المتجر (${storeServices.length})` },
    { id: 'store_categories', label: `أقسام المتجر (${storeCategories.length})` },
    { id: 'courses', label: `الكورسات (${courses.length})` },
    { id: 'lessons', label: `الدروس (${lessons.length})` },
    { id: 'brands', label: `الماركات (${brands.length})` },
    { id: 'servers', label: `سيرفرات الكتالوج (${servers.length})` },
    { id: 'messages', label: `الرسائل (${messages.length})` },
    { id: 'users', label: 'المستخدمون' },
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

      {/* USERS ADMIN SECTION */}
      {tab === 'users' && canAccessTab('users') && (
        <UsersAdminSection onNavigate={onNavigate} />
      )}

      {/* SUBMISSIONS ADMIN SECTION */}
      {tab === 'submissions' && canAccessTab('submissions') && (
        <SubmissionsAdminSection />
      )}

      {/* COMMENTS ADMIN SECTION */}
      {tab === 'comments' && canAccessTab('comments') && (
        <CommentsAdminSection />
      )}

      {/* PROBLEMS ADMIN SECTION */}
      {tab === 'problems' && canAccessTab('problems') && (
        <ProblemsAdminSection />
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

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[var(--ink)]">
                  خدمات المتجر ({storeServices.length})
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  اضغط على أي خدمة لفتح نافذة التحرير الفوري، أو أضف خدمة جديدة.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateStoreServiceModal}
                className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-xs sm:text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة خدمة متجر</span>
              </button>
            </div>

            {storeServices.length === 0 ? (
              <div className="glass-card rounded-2xl p-10 text-center text-sm text-[var(--text-muted)]">
                لا توجد خدمات مسجلة في المتجر حتى الآن.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {storeServices.map((s) => (
                  <div
                    key={s.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => openEditStoreServiceModal(s)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openEditStoreServiceModal(s);
                      }
                    }}
                    className="glass-card cursor-pointer rounded-2xl p-4 flex items-center justify-between gap-4 hover:border-[var(--brand)] transition-colors text-right"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--ink)] truncate" dir="auto">
                        {s.name}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {s.categoryName || 'متجر'} · {s.brandName} ·{' '}
                        <span className="font-mono font-bold text-[var(--link-and-active)]">
                          {s.priceEgp} ج.م
                        </span>{' '}
                        · {s.status}
                      </div>
                    </div>
                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        aria-label={`تعديل ${s.name}`}
                        onClick={() => openEditStoreServiceModal(s)}
                        className="cursor-pointer rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] p-2 text-[var(--link-and-active)] hover:opacity-85"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      {canDeleteServices && (
                        <button
                          type="button"
                          aria-label={`حذف ${s.name}`}
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget({
                              kind: 'store_service',
                              id: s.id,
                              name: s.name,
                              endpoint: `/api/admin/store/services/${s.id}`,
                            });
                          }}
                          className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)] hover:opacity-85"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* STORE TAB C: CATEGORIES CRUD */}
      {tab === 'store_categories' && canAccessTab('store_categories') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--ink)]">
                أقسام المتجر ({storeCategories.length})
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                اضغط على أي قسم لتعديل بياناته أو حالته.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateCategoryModal}
              className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-xs sm:text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة قسم خدمة</span>
            </button>
          </div>

          {storeCategories.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center text-sm text-[var(--text-muted)]">
              لا توجد أقسام خدمات مسجلة بعد.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {storeCategories.map((c) => (
                <div
                  key={c.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openEditCategoryModal(c)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openEditCategoryModal(c);
                    }
                  }}
                  className="glass-card cursor-pointer rounded-2xl p-4 flex items-center justify-between gap-4 hover:border-[var(--brand)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--ink)]">{c.name}</div>
                    <div className="mt-0.5 text-xs text-[var(--text-muted)] truncate">
                      {c.slug} · {c.servicesCount || 0} خدمة ·{' '}
                      {c.isActive ? 'نشط' : 'مخفي'}
                    </div>
                  </div>
                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      aria-label={`تعديل ${c.name}`}
                      onClick={() => openEditCategoryModal(c)}
                      className="cursor-pointer rounded-lg border border-[var(--info-border)] bg-[var(--info-bg)] p-2 text-[var(--link-and-active)] hover:opacity-85"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {canDeleteServices && (
                      <button
                        type="button"
                        aria-label={`حذف ${c.name}`}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget({
                            kind: 'store_category',
                            id: c.id,
                            name: c.name,
                            endpoint: `/api/admin/store/categories/${c.id}`,
                          });
                        }}
                        className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)] hover:opacity-85"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* EXISTING TAB 1: COURSES */}
      {tab === 'courses' && canAccessTab('courses') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--ink)]">
                الكورسات التدريبية ({courses.length})
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                اضغط على أي كورس لفتح نافذة التعديل الشاملة.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateCourseModal}
              className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-xs sm:text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة كورس</span>
            </button>
          </div>

          {courses.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center text-sm text-[var(--text-muted)]">
              لا توجد كورسات مضافة بعد.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {courses.map((c) => (
                <div
                  key={c.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openEditCourseModal(c)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openEditCourseModal(c);
                    }
                  }}
                  className="glass-card cursor-pointer rounded-2xl p-4 flex items-center justify-between gap-4 hover:border-[var(--brand)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--ink)] truncate">{c.title}</div>
                    <div className="mt-0.5 text-xs text-[var(--text-muted)] font-mono">
                      {c.slug} · {c.price} {c.currency || 'ج.م'} · {c.duration}
                    </div>
                  </div>
                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      aria-label={`تعديل ${c.title}`}
                      onClick={() => openEditCourseModal(c)}
                      className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--link-and-active)] hover:bg-[var(--surface-muted)]"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {canDeleteCourses && (
                      <button
                        type="button"
                        aria-label={`حذف ${c.title}`}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget({
                            kind: 'course',
                            id: c.id,
                            name: c.title,
                            endpoint: `/api/admin/courses/${c.id}`,
                          });
                        }}
                        className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)] hover:opacity-85"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* EXISTING TAB 2: LESSONS */}
      {tab === 'lessons' && canAccessTab('lessons') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--ink)]">
                الدروس التدريبية ({lessons.length})
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                اضغط على أي درس لتعديل بياناته ورابط الفيديو والترتيب.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateLessonModal}
              className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-xs sm:text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة درس</span>
            </button>
          </div>

          {lessons.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center text-sm text-[var(--text-muted)]">
              لا توجد دروس مضافة بعد.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {lessons.map((l) => {
                const parentCourse = courses.find((c) => c.id === l.courseId);
                return (
                  <div
                    key={l.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => openEditLessonModal(l)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openEditLessonModal(l);
                      }
                    }}
                    className="glass-card cursor-pointer rounded-2xl p-4 flex items-center justify-between gap-4 hover:border-[var(--brand)] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--ink)] truncate">{l.title}</div>
                      <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {parentCourse?.title || `كورس #${l.courseId}`} · {l.durationMinutes}{' '}
                        دقيقة · #{l.sortOrder}
                      </div>
                    </div>
                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        aria-label={`تعديل ${l.title}`}
                        onClick={() => openEditLessonModal(l)}
                        className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--link-and-active)] hover:bg-[var(--surface-muted)]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      {canDeleteLessons && (
                        <button
                          type="button"
                          aria-label={`حذف ${l.title}`}
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget({
                              kind: 'lesson',
                              id: l.id,
                              name: l.title,
                              endpoint: `/api/admin/lessons/${l.id}`,
                            });
                          }}
                          className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)] hover:opacity-85"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* EXISTING TAB 3: BRANDS */}
      {tab === 'brands' && canAccessTab('brands') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--ink)]">
                الماركات المدعومة ({brands.length})
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                اضغط على أي ماركة لفتح نافذة التحرير السريع.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateBrandModal}
              className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-xs sm:text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة ماركة</span>
            </button>
          </div>

          {brands.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center text-sm text-[var(--text-muted)]">
              لا توجد ماركات مضافة بعد.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {brands.map((b) => (
                <div
                  key={b.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openEditBrandModal(b)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openEditBrandModal(b);
                    }
                  }}
                  className="glass-card cursor-pointer rounded-2xl p-4 flex items-center justify-between gap-4 hover:border-[var(--brand)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--ink)]">
                      {b.name} — {b.nameAr}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--text-muted)] truncate">
                      {b.tagline || b.slug}
                    </div>
                  </div>
                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      aria-label={`تعديل ${b.name}`}
                      onClick={() => openEditBrandModal(b)}
                      className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--link-and-active)] hover:bg-[var(--surface-muted)]"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {canDeleteBrands && (
                      <button
                        type="button"
                        aria-label={`حذف ${b.name}`}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget({
                            kind: 'brand',
                            id: b.id,
                            name: `${b.name} (${b.nameAr})`,
                            endpoint: `/api/admin/brands/${b.id}`,
                          });
                        }}
                        className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)] hover:opacity-85"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* EXISTING TAB 4: CATALOG SERVERS */}
      {tab === 'servers' && canAccessTab('servers') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--ink)]">
                خدمات وسيرفرات الكتالوج ({servers.length})
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                اضغط على أي خدمة سيرفر لتعديلها فوراً.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateServerModal}
              className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-xs sm:text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة خدمة سيرفر</span>
            </button>
          </div>

          {servers.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center text-sm text-[var(--text-muted)]">
              لا توجد خدمات سيرفر مضافة بعد.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {servers.map((s) => (
                <div
                  key={s.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openEditServerModal(s)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openEditServerModal(s);
                    }
                  }}
                  className="glass-card cursor-pointer rounded-2xl p-4 flex items-center justify-between gap-4 hover:border-[var(--brand)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--ink)] truncate" dir="auto">
                      {s.name}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {s.brandName || `ماركة #${s.brandId}`} · {s.serviceType} ·{' '}
                      {s.priceLabel}
                    </div>
                  </div>
                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      aria-label={`تعديل ${s.name}`}
                      onClick={() => openEditServerModal(s)}
                      className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--link-and-active)] hover:bg-[var(--surface-muted)]"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {canDeleteServers && (
                      <button
                        type="button"
                        aria-label={`حذف ${s.name}`}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget({
                            kind: 'server',
                            id: s.id,
                            name: s.name,
                            endpoint: `/api/admin/servers/${s.id}`,
                          });
                        }}
                        className="cursor-pointer rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2 text-[var(--danger)] hover:opacity-85"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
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

      {/* SHARED EDIT MODAL: STORE SERVICE */}
      <SharedEditModal
        open={storeServiceModalOpen}
        title={editingStoreServiceId ? 'تعديل خدمة متجر' : 'إضافة خدمة متجر جديدة'}
        subtitle="عدّل بيانات الخدمة وسعرها وسيتم حفظ التغيير وتحديث القائمة محلياً فوراً."
        onClose={() => {
          if (!storeServiceSaving) {
            setStoreServiceModalOpen(false);
            setEditingStoreServiceId(null);
          }
        }}
        onSubmit={handleStoreServiceSubmit}
        submitLabel={editingStoreServiceId ? 'حفظ التعديل' : 'إضافة الخدمة'}
        isValid={isStoreServiceValid}
        saving={storeServiceSaving}
        error={storeServiceModalError}
      >
        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">القسم</label>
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
            <option value={0}>اختر القسم...</option>
            {storeCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {storeServiceFieldErrors.categoryId && (
            <p className="text-xs font-bold text-[var(--danger)]">
              {storeServiceFieldErrors.categoryId}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              الماركة / الأداة
            </label>
            <input
              type="text"
              value={storeServiceForm.brandName}
              onChange={(e) =>
                setStoreServiceForm((p) => ({ ...p, brandName: e.target.value }))
              }
              placeholder="Samsung"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            {storeServiceFieldErrors.brandName && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {storeServiceFieldErrors.brandName}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              نوع الخدمة
            </label>
            <input
              type="text"
              value={storeServiceForm.serviceType}
              onChange={(e) =>
                setStoreServiceForm((p) => ({ ...p, serviceType: e.target.value }))
              }
              placeholder="تخطي حساب جوجل"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
            />
            {storeServiceFieldErrors.serviceType && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {storeServiceFieldErrors.serviceType}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">اسم الخدمة</label>
          <input
            type="text"
            value={storeServiceForm.name}
            onChange={(e) =>
              setStoreServiceForm((p) => ({ ...p, name: e.target.value }))
            }
            placeholder="اسم الخدمة"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
          {storeServiceFieldErrors.name && (
            <p className="text-xs font-bold text-[var(--danger)]">
              {storeServiceFieldErrors.name}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">وصف مختصر</label>
          <textarea
            rows={2}
            value={storeServiceForm.shortDesc}
            onChange={(e) =>
              setStoreServiceForm((p) => ({ ...p, shortDesc: e.target.value }))
            }
            placeholder="وصف مختصر"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              السعر (ج.م)
            </label>
            <input
              type="number"
              value={storeServiceForm.priceEgp}
              onChange={(e) =>
                setStoreServiceForm((p) => ({
                  ...p,
                  priceEgp: Number(e.target.value),
                  priceUsd: Number.isFinite(Number(e.target.value))
                    ? (Number(e.target.value) / 50).toFixed(2)
                    : p.priceUsd,
                }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {storeServiceFieldErrors.priceEgp && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {storeServiceFieldErrors.priceEgp}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              السعر (USD)
            </label>
            <input
              type="text"
              dir="ltr"
              value={storeServiceForm.priceUsd}
              onChange={(e) =>
                setStoreServiceForm((p) => ({ ...p, priceUsd: e.target.value }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {storeServiceFieldErrors.priceUsd && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {storeServiceFieldErrors.priceUsd}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">الحالة</label>
            <select
              value={storeServiceForm.status}
              onChange={(e) =>
                setStoreServiceForm((p) => ({ ...p, status: e.target.value }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              <option value="available">متاح</option>
              <option value="coming_soon">قريبًا</option>
              <option value="unavailable">غير متاح</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">
            زمن التنفيذ
          </label>
          <input
            type="text"
            value={storeServiceForm.deliveryTime}
            onChange={(e) =>
              setStoreServiceForm((p) => ({ ...p, deliveryTime: e.target.value }))
            }
            placeholder="مثال: فوري · 10 دقائق"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
          <input
            type="checkbox"
            checked={storeServiceForm.isPopular}
            onChange={(e) =>
              setStoreServiceForm((p) => ({ ...p, isPopular: e.target.checked }))
            }
            className="accent-[var(--brand)]"
          />
          <span>خدمة مميزة / الأكثر طلباً</span>
        </label>
      </SharedEditModal>

      {/* SHARED EDIT MODAL: STORE CATEGORY */}
      <SharedEditModal
        open={categoryModalOpen}
        title={editingCategoryId ? 'تعديل قسم خدمة' : 'إضافة قسم خدمة جديد'}
        onClose={() => {
          if (!categorySaving) {
            setCategoryModalOpen(false);
            setEditingCategoryId(null);
          }
        }}
        onSubmit={handleCategorySubmit}
        submitLabel={editingCategoryId ? 'حفظ التعديل' : 'إضافة القسم'}
        isValid={isCategoryValid}
        saving={categorySaving}
        error={categoryModalError}
      >
        {!editingCategoryId && (
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              الرابط (Slug)
            </label>
            <input
              type="text"
              dir="ltr"
              value={categoryForm.slug}
              onChange={(e) =>
                setCategoryForm((p) => ({ ...p, slug: e.target.value }))
              }
              placeholder="cloud-backup"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {categoryFieldErrors.slug && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {categoryFieldErrors.slug}
              </p>
            )}
          </div>
        )}

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">اسم القسم</label>
          <input
            type="text"
            value={categoryForm.name}
            onChange={(e) =>
              setCategoryForm((p) => ({ ...p, name: e.target.value }))
            }
            placeholder="اسم القسم"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
          {categoryFieldErrors.name && (
            <p className="text-xs font-bold text-[var(--danger)]">
              {categoryFieldErrors.name}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">وصف القسم</label>
          <textarea
            rows={3}
            value={categoryForm.description}
            onChange={(e) =>
              setCategoryForm((p) => ({ ...p, description: e.target.value }))
            }
            placeholder="وصف القسم"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">الأيقونة</label>
            <select
              value={categoryForm.iconName}
              onChange={(e) =>
                setCategoryForm((p) => ({ ...p, iconName: e.target.value }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              <option value="ShieldOff">ShieldOff</option>
              <option value="Cloud">Cloud</option>
              <option value="KeyRound">KeyRound</option>
              <option value="Terminal">Terminal</option>
              <option value="Cpu">Cpu</option>
              <option value="Gamepad2">Gamepad2</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              لون التمييز (Hex)
            </label>
            <input
              type="text"
              dir="ltr"
              value={categoryForm.accentColor}
              onChange={(e) =>
                setCategoryForm((p) => ({ ...p, accentColor: e.target.value }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {categoryFieldErrors.accentColor && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {categoryFieldErrors.accentColor}
              </p>
            )}
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
          <input
            type="checkbox"
            checked={categoryForm.isActive}
            onChange={(e) =>
              setCategoryForm((p) => ({ ...p, isActive: e.target.checked }))
            }
            className="accent-[var(--brand)]"
          />
          <span>القسم نشط ومفعل في المتجر</span>
        </label>
      </SharedEditModal>

      {/* SHARED EDIT MODAL: COURSE */}
      <SharedEditModal
        open={courseModalOpen}
        title={editingCourseId ? 'تعديل الكورس' : 'إضافة كورس جديد'}
        onClose={() => {
          if (!courseSaving) {
            setCourseModalOpen(false);
            setEditingCourseId(null);
          }
        }}
        onSubmit={handleCourseSubmit}
        submitLabel={editingCourseId ? 'حفظ التعديل' : 'إضافة الكورس'}
        isValid={isCourseValid}
        saving={courseSaving}
        error={courseModalError}
      >
        {!editingCourseId && (
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              الرابط (Slug)
            </label>
            <input
              type="text"
              dir="ltr"
              value={courseForm.slug}
              onChange={(e) => setCourseForm((p) => ({ ...p, slug: e.target.value }))}
              placeholder="advanced-bga"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {courseFieldErrors.slug && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {courseFieldErrors.slug}
              </p>
            )}
          </div>
        )}

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">
            عنوان الكورس
          </label>
          <input
            type="text"
            value={courseForm.title}
            onChange={(e) => setCourseForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="عنوان الكورس"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
          {courseFieldErrors.title && (
            <p className="text-xs font-bold text-[var(--danger)]">
              {courseFieldErrors.title}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">التصنيف</label>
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
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">المستوى</label>
            <input
              type="text"
              value={courseForm.level}
              onChange={(e) => setCourseForm((p) => ({ ...p, level: e.target.value }))}
              placeholder="متوسط"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">المدة</label>
            <input
              type="text"
              value={courseForm.duration}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, duration: e.target.value }))
              }
              placeholder="30 ساعة"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {courseFieldErrors.duration && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {courseFieldErrors.duration}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              السعر (ج.م)
            </label>
            <input
              type="number"
              value={courseForm.price}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, price: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {courseFieldErrors.price && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {courseFieldErrors.price}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              اسم المحاضر
            </label>
            <input
              type="text"
              value={courseForm.instructorName}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, instructorName: e.target.value }))
              }
              placeholder="اسم المحاضر"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              المسمى الوظيفي للمحاضر
            </label>
            <input
              type="text"
              value={courseForm.instructorTitle}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, instructorTitle: e.target.value }))
              }
              placeholder="مدرب معتمد"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">
            رابط صورة الكورس
          </label>
          <input
            type="text"
            dir="ltr"
            value={courseForm.imageUrl}
            onChange={(e) =>
              setCourseForm((p) => ({ ...p, imageUrl: e.target.value }))
            }
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
          {courseFieldErrors.imageUrl && (
            <p className="text-xs font-bold text-[var(--danger)]">
              {courseFieldErrors.imageUrl}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">وصف مختصر</label>
          <textarea
            rows={2}
            value={courseForm.shortDesc}
            onChange={(e) =>
              setCourseForm((p) => ({ ...p, shortDesc: e.target.value }))
            }
            placeholder="وصف مختصر"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">
            الوصف التفصيلي
          </label>
          <textarea
            rows={3}
            value={courseForm.description}
            onChange={(e) =>
              setCourseForm((p) => ({ ...p, description: e.target.value }))
            }
            placeholder="الوصف التفصيلي"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>
      </SharedEditModal>

      {/* SHARED EDIT MODAL: LESSON */}
      <SharedEditModal
        open={lessonModalOpen}
        title={editingLessonId ? 'تعديل الدرس' : 'إضافة درس جديد'}
        onClose={() => {
          if (!lessonSaving) {
            setLessonModalOpen(false);
            setEditingLessonId(null);
          }
        }}
        onSubmit={handleLessonSubmit}
        submitLabel={editingLessonId ? 'حفظ التعديل' : 'إضافة الدرس'}
        isValid={isLessonValid}
        saving={lessonSaving}
        error={lessonModalError}
      >
        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">الكورس</label>
          <select
            value={lessonForm.courseId}
            onChange={(e) =>
              setLessonForm((p) => ({ ...p, courseId: Number(e.target.value) }))
            }
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          >
            <option value={0}>اختر الكورس...</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          {lessonFieldErrors.courseId && (
            <p className="text-xs font-bold text-[var(--danger)]">
              {lessonFieldErrors.courseId}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">
            عنوان الدرس
          </label>
          <input
            type="text"
            value={lessonForm.title}
            onChange={(e) => setLessonForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="عنوان الدرس"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
          {lessonFieldErrors.title && (
            <p className="text-xs font-bold text-[var(--danger)]">
              {lessonFieldErrors.title}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              المدة بالدقائق
            </label>
            <input
              type="number"
              value={lessonForm.durationMinutes}
              onChange={(e) =>
                setLessonForm((p) => ({
                  ...p,
                  durationMinutes: Number(e.target.value),
                }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {lessonFieldErrors.durationMinutes && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {lessonFieldErrors.durationMinutes}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">الترتيب</label>
            <input
              type="number"
              value={lessonForm.sortOrder}
              onChange={(e) =>
                setLessonForm((p) => ({ ...p, sortOrder: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {lessonFieldErrors.sortOrder && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {lessonFieldErrors.sortOrder}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">
            رابط الفيديو (MP4 / URL)
          </label>
          <input
            type="url"
            dir="ltr"
            value={lessonForm.videoUrl}
            onChange={(e) =>
              setLessonForm((p) => ({ ...p, videoUrl: e.target.value }))
            }
            placeholder="https://..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
          {lessonFieldErrors.videoUrl && (
            <p className="text-xs font-bold text-[var(--danger)]">
              {lessonFieldErrors.videoUrl}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">وصف الدرس</label>
          <textarea
            rows={3}
            value={lessonForm.description}
            onChange={(e) =>
              setLessonForm((p) => ({ ...p, description: e.target.value }))
            }
            placeholder="وصف الدرس"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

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
      </SharedEditModal>

      {/* SHARED EDIT MODAL: BRAND */}
      <SharedEditModal
        open={brandModalOpen}
        title={editingBrandId ? 'تعديل الماركة' : 'إضافة ماركة جديدة'}
        onClose={() => {
          if (!brandSaving) {
            setBrandModalOpen(false);
            setEditingBrandId(null);
          }
        }}
        onSubmit={handleBrandSubmit}
        submitLabel={editingBrandId ? 'حفظ التعديل' : 'إضافة الماركة'}
        isValid={isBrandValid}
        saving={brandSaving}
        error={brandModalError}
      >
        {!editingBrandId && (
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              الرابط (Slug)
            </label>
            <input
              type="text"
              dir="ltr"
              value={brandForm.slug}
              onChange={(e) => setBrandForm((p) => ({ ...p, slug: e.target.value }))}
              placeholder="oneplus"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {brandFieldErrors.slug && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {brandFieldErrors.slug}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              الاسم بالإنجليزية
            </label>
            <input
              type="text"
              dir="ltr"
              value={brandForm.name}
              onChange={(e) => setBrandForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Samsung"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {brandFieldErrors.name && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {brandFieldErrors.name}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              الاسم بالعربية
            </label>
            <input
              type="text"
              value={brandForm.nameAr}
              onChange={(e) =>
                setBrandForm((p) => ({ ...p, nameAr: e.target.value }))
              }
              placeholder="سامسونج"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {brandFieldErrors.nameAr && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {brandFieldErrors.nameAr}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">
            وصف خدمات الماركة
          </label>
          <textarea
            rows={2}
            value={brandForm.tagline}
            onChange={(e) =>
              setBrandForm((p) => ({ ...p, tagline: e.target.value }))
            }
            placeholder="وصف خدمات الماركة"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">
            لون التمييز (Hex)
          </label>
          <input
            type="text"
            dir="ltr"
            value={brandForm.accentColor}
            onChange={(e) =>
              setBrandForm((p) => ({ ...p, accentColor: e.target.value }))
            }
            placeholder="#2F6BFF"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm font-mono text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
          {brandFieldErrors.accentColor && (
            <p className="text-xs font-bold text-[var(--danger)]">
              {brandFieldErrors.accentColor}
            </p>
          )}
        </div>
      </SharedEditModal>

      {/* SHARED EDIT MODAL: CATALOG SERVER SERVICE */}
      <SharedEditModal
        open={serverModalOpen}
        title={editingServerId ? 'تعديل خدمة السيرفر' : 'إضافة خدمة سيرفر جديدة'}
        onClose={() => {
          if (!serverSaving) {
            setServerModalOpen(false);
            setEditingServerId(null);
          }
        }}
        onSubmit={handleServerSubmit}
        submitLabel={editingServerId ? 'حفظ التعديل' : 'إضافة الخدمة'}
        isValid={isServerValid}
        saving={serverSaving}
        error={serverModalError}
      >
        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">الماركة</label>
          <select
            value={serverForm.brandId}
            onChange={(e) =>
              setServerForm((p) => ({ ...p, brandId: Number(e.target.value) }))
            }
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          >
            <option value={0}>اختر الماركة...</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.nameAr})
              </option>
            ))}
          </select>
          {serverFieldErrors.brandId && (
            <p className="text-xs font-bold text-[var(--danger)]">
              {serverFieldErrors.brandId}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              اسم الخدمة
            </label>
            <input
              type="text"
              value={serverForm.name}
              onChange={(e) =>
                setServerForm((p) => ({ ...p, name: e.target.value }))
              }
              placeholder="اسم الخدمة"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {serverFieldErrors.name && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {serverFieldErrors.name}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              نوع الخدمة
            </label>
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
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              السعر الظاهر
            </label>
            <input
              type="text"
              value={serverForm.priceLabel}
              onChange={(e) =>
                setServerForm((p) => ({ ...p, priceLabel: e.target.value }))
              }
              placeholder="350 ج.م"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            {serverFieldErrors.priceLabel && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {serverFieldErrors.priceLabel}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[var(--ink)]">
              زمن التنفيذ
            </label>
            <input
              type="text"
              value={serverForm.deliveryTime}
              onChange={(e) =>
                setServerForm((p) => ({ ...p, deliveryTime: e.target.value }))
              }
              placeholder="فوري · 10 دقائق"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-[var(--ink)]">
            وصف الخدمة
          </label>
          <textarea
            rows={3}
            value={serverForm.description}
            onChange={(e) =>
              setServerForm((p) => ({ ...p, description: e.target.value }))
            }
            placeholder="وصف الخدمة"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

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
      </SharedEditModal>

      {/* SHARED DELETE CONFIRMATION MODAL */}
      <SharedDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget?.name || ''}
        deleting={deleteLoading}
        error={deleteError}
        onCancel={() => {
          if (!deleteLoading) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
