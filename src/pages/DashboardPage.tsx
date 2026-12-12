import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  Crown,
  Heart,
  History,
  LogOut,
  MessageSquare,
  PlayCircle,
  RefreshCw,
  Save,
  Settings,
  ShoppingBag,
  Sparkles,
  Unlock,
  Users,
  Video,
  Wallet as WalletIcon,
  WifiOff,
  Wrench,
  XCircle,
  ScrollText,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { listOfflineCachedBoards, type CachedBoardEntry } from '../lib/boardviewCache';
import { FadeSlideUp, ResilientImage } from '../components/MotionPrimitives';
import { ServiceOrderModal } from '../components/ServiceOrderModal';
import { BoardviewsPaywallModal } from '../components/boardviews/BoardviewsPaywallModal';
import {
  BOARDVIEW_PAYMENT_LABELS,
  BoardviewPaymentMethod,
  BoardviewsUserDashboardSummary,
  DashboardCourseItem,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  StoreOrder,
  StoreService,
  Wallet,
  WalletTransaction,
} from '../types';

type DashboardTab = 'courses' | 'orders' | 'wallet' | 'subscriptions';

export function DashboardPage({
  initialTab,
  onNavigate,
}: {
  initialTab?: string;
  onNavigate: (path: string, options?: { replace?: boolean }) => void;
}) {
  const {
    user,
    permissions,
    firebaseUser,
    dbUser,
    loading: authLoading,
    getToken,
    logout,
    refreshProfile,
    hasPermission,
    hasAnyPermission,
  } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<DashboardTab>(
    initialTab === 'orders'
      ? 'orders'
      : initialTab === 'wallet'
        ? 'wallet'
        : initialTab === 'subscriptions'
          ? 'subscriptions'
          : 'courses'
  );

  const [courses, setCourses] = useState<DashboardCourseItem[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [bvDashboard, setBvDashboard] =
    useState<BoardviewsUserDashboardSummary | null>(null);
  const [offlineCached, setOfflineCached] = useState<CachedBoardEntry[]>([]);
  const [paywallOpen, setPaywallOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Wallet Top-Up
  const [topupAmount, setTopupAmount] = useState(500);
  const [topupMethod, setTopupMethod] = useState('فودافون كاش');
  const [toppingUp, setToppingUp] = useState(false);

  // Reorder modal
  const [reorderTarget, setReorderTarget] = useState<{
    service: StoreService;
    inputs: Record<string, string>;
  } | null>(null);

  useEffect(() => {
    if (
      initialTab === 'orders' ||
      initialTab === 'wallet' ||
      initialTab === 'courses' ||
      initialTab === 'subscriptions'
    ) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (dbUser) {
      setDisplayName(dbUser.displayName || '');
      setPhone(dbUser.phone || '');
    }
  }, [dbUser]);

  const loadDashboardData = useCallback(async () => {
    if (user) {
      setLoading(false);
      return;
    }
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await getToken();
      const [dashData, ordersData, walletData, bvSummary] = await Promise.all([
        apiRequest<{ enrolledCourses: DashboardCourseItem[] }>('/api/dashboard', {
          token,
        }),
        apiRequest<StoreOrder[]>('/api/store/orders', { token }),
        apiRequest<{ wallet: Wallet; transactions: WalletTransaction[] }>(
          '/api/store/wallet',
          { token }
        ),
        apiRequest<BoardviewsUserDashboardSummary>('/api/boardviews/dashboard', {
          token,
        }).catch(() => null),
      ]);
      setCourses(dashData.enrolledCourses);
      setOrders(ordersData);
      setWallet(walletData.wallet);
      setTransactions(walletData.transactions);
      setBvDashboard(bvSummary);
      setOfflineCached(listOfflineCachedBoards());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل لوحة الطالب');
    } finally {
      setLoading(false);
    }
  }, [user, firebaseUser, getToken]);

  useEffect(() => {
    if (authLoading) return;
    if (!user && !firebaseUser) {
      onNavigate('/login?next=%2Fdashboard', { replace: true });
      return;
    }
    if (user && user.role === 'user') {
      onNavigate('/no-access', { replace: true });
      return;
    }
    loadDashboardData();
  }, [authLoading, user, firebaseUser, onNavigate, loadDashboardData]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const token = await getToken();
      await apiRequest('/api/me', {
        method: 'PATCH',
        token,
        body: { displayName, phone },
      });
      await refreshProfile();
      showToast('تم حفظ بيانات الملف الشخصي بنجاح.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تحديث البيانات',
        'error'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setToppingUp(true);
    try {
      const token = await getToken();
      await apiRequest('/api/store/wallet/topup', {
        method: 'POST',
        token,
        body: { amountEgp: topupAmount, paymentMethod: topupMethod },
      });
      showToast(`تم شحن المحفظة بمبلغ ${topupAmount} ج.م بنجاح.`, 'success');
      await loadDashboardData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر شحن المحفظة',
        'error'
      );
    } finally {
      setToppingUp(false);
    }
  };

  const handleReorder = async (order: StoreOrder) => {
    if (!order.serviceId) {
      onNavigate(`/services/${order.categorySlug}`);
      return;
    }
    try {
      const srv = await apiRequest<StoreService>(
        `/api/store/services/${order.serviceId}`
      );
      let parsedInputs: Record<string, string> = {};
      try {
        parsedInputs = JSON.parse(order.inputValuesJson || '{}');
      } catch {
        parsedInputs = {};
      }
      setReorderTarget({ service: srv, inputs: parsedInputs });
    } catch {
      onNavigate(`/services/${order.categorySlug}`);
    }
  };

  const renderOrderStatus = (status: string) => {
    const label = ORDER_STATUS_LABELS[status] || status;
    if (status === 'completed') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          <span>{label}</span>
        </span>
      );
    }
    if (status === 'in_progress') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300">
          <RefreshCw className="h-4 w-4" />
          <span>{label}</span>
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-300">
          <XCircle className="h-4 w-4" />
          <span>{label}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
        <Clock className="h-4 w-4" />
        <span>{label}</span>
      </span>
    );
  };

  if (authLoading || loading || (!user && !firebaseUser) || user?.role === 'user') {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="glass-card h-80 rounded-3xl animate-pulse" />
      </div>
    );
  }

  if (user && (user.role === 'staff' || user.role === 'admin')) {
    const staffCards: Array<{
      id: string;
      title: string;
      description: string;
      actionLabel: string;
      path: string | null;
      icon: typeof ShoppingBag;
    }> = [];

    if (hasAnyPermission('orders.view', 'orders.edit')) {
      staffCards.push({
        id: 'orders',
        title: 'طلبات الزوار ومراجعة التحويلات',
        description: hasPermission('orders.edit')
          ? 'مراجعة مراجع الدفع وتحديث حالات الطلبات والتنفيذ.'
          : 'استعراض طلبات الزوار ومراجعة تفاصيل التحويل (عرض فقط).',
        actionLabel: 'فتح إدارة الطلبات',
        path: '/admin/orders',
        icon: ShoppingBag,
      });
    }

    if (
      hasAnyPermission(
        'users.view',
        'users.invite',
        'users.manage',
        'permissions.manage'
      )
    ) {
      staffCards.push({
        id: 'users',
        title: 'الموظفون والصلاحيات',
        description: 'إدارة حسابات الموظفين، إرسال الدعوات، وتعديل الصلاحيات.',
        actionLabel: 'فتح قائمة المستخدمين',
        path: '/admin/users',
        icon: Users,
      });
    }

    if (hasPermission('audit.view')) {
      staffCards.push({
        id: 'audit',
        title: 'سجل المراجعة',
        description: 'متابعة سجل الدخول وتعديلات الحالات والصلاحيات.',
        actionLabel: 'عرض سجل المراجعة',
        path: '/admin/audit',
        icon: ScrollText,
      });
    }

    if (hasPermission('maintenance.manage')) {
      staffCards.push({
        id: 'maintenance',
        title: 'إدارة الصيانة',
        description: 'إضافة وتعديل ونشر شروحات وفيديوهات أعطال الصيانة.',
        actionLabel: 'إدارة الصيانة',
        path: '/admin/maintenance',
        icon: Wrench,
      });
    }

    if (hasPermission('videos.manage')) {
      staffCards.push({
        id: 'vulnerabilities',
        title: 'فيديوهات الثغرات',
        description: 'إدارة ونشر فيديوهات الثغرات وحماية الأجهزة.',
        actionLabel: 'فتح فيديوهات الثغرات',
        path: '/admin/vulnerabilities',
        icon: Video,
      });
    }

    if (hasPermission('services.manage')) {
      staffCards.push({
        id: 'services',
        title: 'إدارة خدمات المتجر والأقسام',
        description: 'إدارة الخدمات والأسعار والأقسام في المتجر.',
        actionLabel: 'فتح خدمات المتجر',
        path: '/admin/store_services',
        icon: Settings,
      });
    }

    if (hasPermission('courses.manage')) {
      staffCards.push({
        id: 'courses',
        title: 'إدارة الكورسات والدروس',
        description: 'إضافة وتعديل الكورسات والدروس التعليمية.',
        actionLabel: 'فتح إدارة الكورسات',
        path: '/admin/courses',
        icon: BookOpen,
      });
    }

    if (hasPermission('boardviews.manage')) {
      staffCards.push({
        id: 'boardviews',
        title: 'إدارة المخططات (Boardviews)',
        description: 'رفع وتحديث ملفات المخططات والأقسام والماركات.',
        actionLabel: 'فتح إدارة المخططات',
        path: '/admin/boardviews',
        icon: Cpu,
      });
    }

    if (hasPermission('servers.manage')) {
      staffCards.push({
        id: 'servers',
        title: 'سيرفرات الكتالوج',
        description: 'إدارة خدمات السيرفرات حسب الماركة.',
        actionLabel: 'فتح سيرفرات الكتالوج',
        path: '/admin/servers',
        icon: Sparkles,
      });
    }

    if (hasPermission('users.manage') || hasPermission('messages.view')) {
      staffCards.push({
        id: 'messages',
        title: 'رسائل التواصل',
        description: 'استعراض رسائل العملاء الواردة من صفحة التواصل.',
        actionLabel: 'فتح الرسائل',
        path: '/admin/messages',
        icon: MessageSquare,
      });
    }

    const canAccessAdminPanel =
      user.role === 'admin' ||
      hasAnyPermission(
        'orders.view',
        'boardviews.manage',
        'videos.manage',
        'maintenance.manage',
        'services.manage',
        'courses.manage',
        'servers.manage',
        'users.manage',
        'audit.view'
      );

    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
        <FadeSlideUp>
          <div className="glass-card rounded-3xl p-7 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-cyan-300">
                {user.role === 'admin' ? 'لوحة تحكم المدير' : 'لوحة عمل الموظف'}
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                أهلاً بك، {user.name || user.email}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-400">
                <span dir="ltr">{user.email}</span>
                <span aria-hidden="true">·</span>
                <span className="text-cyan-300 font-bold">
                  {permissions.length} صلاحية مفعلة
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {canAccessAdminPanel && (
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="cursor-pointer inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 text-sm font-bold text-cyan-200 hover:bg-cyan-500/25 transition-colors"
                >
                  <Settings className="h-4 w-4" />
                  <span>{user.role === 'admin' ? 'لوحة الإدارة الكاملة' : 'لوحة الإدارة'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  onNavigate('/');
                }}
                className="cursor-pointer inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:text-white transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>
        </FadeSlideUp>

        {staffCards.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center space-y-3">
            <h2 className="text-lg font-extrabold text-white">
              لا توجد صلاحيات مفعلة لحسابك حالياً
            </h2>
            <p className="text-sm text-slate-400">
              تواصل مع مدير النظام لتفعيل الصلاحيات المطلوبة لحسابك.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {staffCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.id}
                  className="glass-card rounded-2xl p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-2.5">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#2F6BFF]/15 text-cyan-300">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h2 className="text-lg font-extrabold text-white">{card.title}</h2>
                    <p className="text-sm text-slate-400 leading-relaxed">
                      {card.description}
                    </p>
                  </div>

                  {card.path ? (
                    <button
                      type="button"
                      onClick={() => onNavigate(card.path!)}
                      className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl bg-[#2F6BFF] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#2459DF] transition-colors"
                    >
                      <span>{card.actionLabel}</span>
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                  ) : (
                    <div className="inline-flex items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-300">
                      {card.actionLabel}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (!firebaseUser) {
    return null;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      {/* Header Banner */}
      <FadeSlideUp>
        <div className="glass-card rounded-3xl p-7 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-cyan-300">لوحة الطالب والعميل</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              أهلاً بك في Soft Empire، {dbUser?.displayName || firebaseUser.email}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-400">
              <span dir="ltr">{dbUser?.email || firebaseUser.email}</span>
              <span aria-hidden="true">·</span>
              <span className="text-cyan-300 font-bold font-mono tabular-nums">
                رصيد المحفظة: {(wallet?.balanceEgp ?? 0).toLocaleString('en-US')} ج.م
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {dbUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="cursor-pointer inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 text-sm font-bold text-cyan-200 hover:bg-cyan-500/25 transition-colors"
              >
                <Settings className="h-4 w-4" />
                <span>لوحة الإدارة</span>
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await logout();
                onNavigate('/');
              }}
              className="cursor-pointer inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:text-white transition-colors"
            >
              <LogOut className="h-4 w-4" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>
      </FadeSlideUp>

      {/* Dashboard Tabs */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="أقسام لوحة الطالب">
        {(
          [
            { id: 'courses', label: `كورساتي (${courses.length})`, icon: BookOpen },
            { id: 'subscriptions', label: 'اشتراكاتي والمخططات', icon: Crown },
            { id: 'orders', label: `طلباتي (${orders.length})`, icon: ShoppingBag },
            { id: 'wallet', label: 'المحفظة والمعاملات', icon: WalletIcon },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(t.id)}
              className={`cursor-pointer inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-bold transition-colors ${
                active
                  ? 'bg-[#2F6BFF] text-white shadow-[0_0_20px_-4px_rgba(47,107,255,0.7)]'
                  : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="glass-card rounded-2xl p-6 text-rose-300">{error}</div>
      )}

      {/* TAB 1: COURSES + PROFILE */}
      {activeTab === 'courses' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <section className="lg:col-span-8 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-white">كورساتي المسجلة</h2>
              <button
                type="button"
                onClick={() => onNavigate('/courses')}
                className="cursor-pointer text-sm font-semibold text-cyan-300 hover:text-white"
              >
                تصفح المزيد
              </button>
            </div>

            {courses.length === 0 ? (
              <div className="glass-card rounded-2xl p-10 text-center space-y-4">
                <BookOpen className="mx-auto h-10 w-10 text-[#2F6BFF]" />
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-white">
                    لم تسجل في أي كورس بعد
                  </h3>
                  <p className="text-sm text-slate-400">
                    اختر مسارك الأول في السوفت وير أو الهارد وير أو السيرفرات وابدأ التعلم فوراً.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('/courses')}
                  className="cursor-pointer rounded-xl bg-[#2F6BFF] px-6 py-2.5 text-sm font-bold text-white"
                >
                  استكشاف الكورسات
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {courses.map((item) => (
                  <article
                    key={item.enrollmentId}
                    className="glass-card rounded-2xl overflow-hidden flex flex-col sm:flex-row"
                  >
                    <div className="sm:w-52 shrink-0">
                      <ResilientImage
                        src={item.course.imageUrl}
                        alt={item.course.title}
                        className="h-44 sm:h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
                      <div className="space-y-2">
                        <h3 className="text-lg font-extrabold text-white">
                          {item.course.title}
                        </h3>
                        <p className="text-xs text-slate-400">
                          المحاضر: {item.course.instructorName} · {item.course.duration}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-slate-300">
                          <span>نسبة الإنجاز</span>
                          <span className="font-mono tabular-nums text-cyan-300 font-bold">
                            {item.completedLessons} / {item.totalLessons} ({item.progressPercent}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-l from-cyan-400 to-[#2F6BFF]"
                            style={{ width: `${item.progressPercent}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/player/${item.course.slug}`)}
                          className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[#2F6BFF] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#2459DF]"
                        >
                          <PlayCircle className="h-4 w-4" />
                          <span>متابعة المشاهدة</span>
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <aside className="lg:col-span-4">
            <form
              onSubmit={handleSaveProfile}
              className="glass-card rounded-2xl p-6 space-y-5"
            >
              <h2 className="text-lg font-extrabold text-white">بيانات المتدرب</h2>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">
                  الاسم الكامل (للشهادة)
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                  className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-4 py-2.5 text-sm text-white focus:border-[#2F6BFF] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">
                  رقم الهاتف / الواتساب
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+20 10..."
                  className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-[#2F6BFF] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-xl bg-[#2F6BFF] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#2459DF] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>{savingProfile ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
              </button>
            </form>
          </aside>
        </div>
      )}

      {/* TAB 2: ORDERS ("طلباتي") */}
      {activeTab === 'orders' && (
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-white">
              طلباتي في متجر الخدمات
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/services')}
              className="cursor-pointer text-sm font-semibold text-cyan-300 hover:text-white"
            >
              طلب خدمة جديدة
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="glass-card rounded-2xl p-12 text-center space-y-4">
              <ShoppingBag className="mx-auto h-10 w-10 text-[#2F6BFF]" />
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white">لا توجد طلبات حتى الآن</h3>
                <p className="text-sm text-slate-400">
                  تصفح خدمات FRP و iCloud وفك الشفرة وتفعيلات الأدوات وشحن الألعاب لبدء طلبك الأول.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/services')}
                className="cursor-pointer rounded-xl bg-[#2F6BFF] px-6 py-2.5 text-sm font-bold text-white"
              >
                تصفح متجر الخدمات
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                let inputs: Record<string, string> = {};
                try {
                  inputs = JSON.parse(order.inputValuesJson || '{}');
                } catch {
                  inputs = {};
                }
                return (
                  <div
                    key={order.id}
                    className="glass-card rounded-2xl p-6 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span className="font-mono text-cyan-300 font-bold" dir="ltr">
                            {order.orderCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {new Date(order.createdAt).toLocaleDateString('ar-EG')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {PAYMENT_METHOD_LABELS[order.paymentMethod] ||
                              order.paymentMethod}
                          </span>
                        </div>
                        <h3 className="mt-1 text-base sm:text-lg font-extrabold text-white" dir="auto">
                          {order.serviceName}
                        </h3>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        {renderOrderStatus(order.status)}
                        <span className="text-base font-extrabold text-white font-mono tabular-nums">
                          {order.currency === 'USD'
                            ? `$${order.amountUsd}`
                            : `${order.amountEgp.toLocaleString('en-US')} ج.م`}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
                      {Object.entries(inputs).map(([k, v]) => (
                        <div
                          key={k}
                          className="rounded-xl bg-slate-900/60 px-3.5 py-2 flex justify-between gap-2"
                        >
                          <span className="text-slate-400 uppercase font-mono">{k}:</span>
                          <span className="font-mono text-white truncate" dir="ltr">
                            {v}
                          </span>
                        </div>
                      ))}
                    </div>

                    {(order.resultOutput || order.adminNotes) && (
                      <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 p-4 space-y-1 text-xs">
                        {order.resultOutput && (
                          <div>
                            <span className="font-bold text-cyan-200">نتيجة التنفيذ / الكود: </span>
                            <span className="font-mono text-white" dir="auto">
                              {order.resultOutput}
                            </span>
                          </div>
                        )}
                        {order.adminNotes && (
                          <div className="text-slate-300">
                            <span className="font-bold text-white">ملاحظات الإدارة: </span>
                            {order.adminNotes}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleReorder(order)}
                        className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-sky-400/25 bg-slate-900/70 px-4 py-2 text-xs font-bold text-sky-300 hover:border-cyan-400 hover:text-white transition-colors"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>إعادة الطلب</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: WALLET */}
      {activeTab === 'wallet' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-5">
            <div className="glass-card rounded-3xl p-7 space-y-3">
              <p className="text-xs font-semibold text-cyan-300">الرصيد المتاح</p>
              <div className="text-4xl font-extrabold text-white font-mono tabular-nums">
                {(wallet?.balanceEgp ?? 0).toLocaleString('en-US')} ج.م
              </div>
              <p className="text-xs leading-6 text-slate-400">
                استخدم رصيد محفظتك للدفع الفوري في جميع أقسام المتجر دون انتظار مراجعة التحويل.
              </p>
            </div>

            <form
              onSubmit={handleTopUp}
              className="glass-card rounded-3xl p-6 space-y-4"
            >
              <h2 className="text-lg font-extrabold text-white">شحن رصيد المحفظة</h2>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">
                  المبلغ بالجنيه المصري (ج.م)
                </label>
                <input
                  type="number"
                  min={50}
                  max={50000}
                  required
                  value={topupAmount}
                  onChange={(e) => setTopupAmount(Number(e.target.value))}
                  className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-4 py-2.5 text-sm font-mono text-white"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {[250, 500, 1000, 2500].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTopupAmount(preset)}
                    className="cursor-pointer rounded-lg border border-sky-400/20 bg-slate-900/70 px-3 py-1.5 text-xs font-mono text-slate-200 hover:border-cyan-400"
                  >
                    {preset} ج.م
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">
                  وسيلة الشحن
                </label>
                <select
                  value={topupMethod}
                  onChange={(e) => setTopupMethod(e.target.value)}
                  className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/80 px-4 py-2.5 text-sm text-white"
                >
                  <option value="فودافون كاش">فودافون كاش</option>
                  <option value="إنستا باي (InstaPay)">إنستا باي (InstaPay)</option>
                  <option value="فوري (Fawry)">فوري (Fawry)</option>
                  <option value="بطاقة بنكية">بطاقة بنكية</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={toppingUp}
                className="cursor-pointer w-full rounded-xl bg-[#2F6BFF] px-5 py-3 text-sm font-bold text-white hover:bg-[#2459DF] disabled:opacity-60"
              >
                {toppingUp ? 'جاري الشحن...' : 'شحن الرصيد الآن'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 glass-card rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-white">سجل المعاملات المالية</h2>
            {transactions.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">
                لا توجد معاملات مسجلة في محفظتك بعد.
              </p>
            ) : (
              <div className="space-y-2.5">
                {transactions.map((tx) => {
                  const isCredit = tx.amountEgp >= 0;
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800/80 bg-[#0A0E1A]/60 px-4 py-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            isCredit
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">
                            {tx.description}
                          </div>
                          <div className="text-xs text-slate-400">
                            {tx.paymentMethod} ·{' '}
                            {new Date(tx.createdAt).toLocaleDateString('ar-EG')}
                          </div>
                        </div>
                      </div>
                      <span
                        dir="ltr"
                        className={`text-sm font-extrabold font-mono tabular-nums shrink-0 ${
                          isCredit ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {isCredit ? `+${tx.amountEgp}` : tx.amountEgp} ج.م
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: BOARDVIEWS SUBSCRIPTIONS, CREDITS, FAVORITES, RECENT & NOTES */}
      {activeTab === 'subscriptions' && (
        <section className="space-y-8">
          {/* Top KPI Summary Grid */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {/* Active Plan Card */}
            <div className="glass-card rounded-3xl p-6 flex flex-col justify-between gap-4 border border-[#2F6BFF]/30">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#22D3EE]">
                    اشتراك المخططات الحالي
                  </span>
                  <Crown className="h-5 w-5 text-amber-300" />
                </div>
                {bvDashboard?.accessStatus.activeSubscription ? (
                  <>
                    <h2 className="text-lg font-extrabold text-white">
                      {bvDashboard.accessStatus.activeSubscription.planName}
                    </h2>
                    <p className="text-xs text-emerald-300 font-semibold">
                      نشط · متبقي{' '}
                      <span className="font-mono font-bold">
                        {bvDashboard.accessStatus.activeSubscription.daysRemaining}
                      </span>{' '}
                      يوم (ينتهي{' '}
                      {new Date(
                        bvDashboard.accessStatus.activeSubscription.expiresAt
                      ).toLocaleDateString('ar-EG')}
                      )
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="text-lg font-extrabold text-white">
                      الباقة المجانية
                    </h2>
                    <p className="text-xs text-slate-400">
                      تتيح لك مشاهدة {bvDashboard?.accessStatus.dailyLimit ?? 5} مخططات
                      مجانية يومياً + 3 لوحات تجريبية.
                    </p>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setPaywallOpen(true)}
                className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl bg-[#2F6BFF] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#2459DF]"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {bvDashboard?.accessStatus.activeSubscription
                    ? 'ترقية أو تمديد الباقة'
                    : 'ترقية إلى Pro / VIP الآن'}
                </span>
              </button>
            </div>

            {/* Per-Model Credits Card */}
            <div className="glass-card rounded-3xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-cyan-300">
                    رصيد فتح الموديلات
                  </span>
                  <Coins className="h-5 w-5 text-emerald-300" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-extrabold text-white tabular-nums">
                    {bvDashboard?.accessStatus.creditsBalance ?? 0}
                  </span>
                  <span className="text-xs font-semibold text-slate-400">
                    رصيد موديل متاح
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  كل 1 رصيد يفتح جميع لوحات أي موديل مدفوع بشكل دائم.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPaywallOpen(true)}
                className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-4 py-2.5 text-xs font-extrabold text-cyan-200 hover:bg-cyan-500/20"
              >
                <Coins className="h-4 w-4" />
                <span>شراء باقة رصيد موديلات</span>
              </button>
            </div>

            {/* Daily Limit & Offline Cache Card */}
            <div className="glass-card rounded-3xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">
                    الاستهلاك اليومي والكاش الأوفلاين
                  </span>
                  <Cpu className="h-5 w-5 text-[#2F6BFF]" />
                </div>
                {bvDashboard?.accessStatus.hasUnlimitedDaily ? (
                  <div className="text-sm font-extrabold text-emerald-300">
                    مشاهدة يومية غير محدودة
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300">المخططات المفتوحة اليوم</span>
                      <span className="font-mono font-bold text-cyan-300" dir="ltr">
                        {bvDashboard?.accessStatus.usedToday ?? 0} /{' '}
                        {bvDashboard?.accessStatus.dailyLimit ?? 5}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-cyan-400 to-[#2F6BFF]"
                        style={{
                          width: `${Math.min(
                            100,
                            ((bvDashboard?.accessStatus.usedToday ?? 0) /
                              (bvDashboard?.accessStatus.dailyLimit ?? 5)) *
                              100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-slate-900/60 px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-300">
                    <WifiOff className="h-3.5 w-3.5 text-amber-300" />
                    <span>مخططات محفوظة أوفلاين</span>
                  </span>
                  <span className="font-mono font-bold text-white">
                    {offlineCached.length}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('/boardviews')}
                className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-bold text-slate-200 hover:text-white"
              >
                <span>تصفح مكتبة المخططات</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Unlocked Models with Credits */}
          {(bvDashboard?.unlockedModels.length ?? 0) > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-base font-extrabold text-white">
                <Unlock className="h-5 w-5 text-emerald-300" />
                <span>الموديلات المفتوحة بالرصيد ({bvDashboard?.unlockedModels.length})</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {bvDashboard?.unlockedModels.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onNavigate(`/boardviews/${item.brandSlug}/${item.modelSlug}`)
                    }
                    className="glass-card rounded-2xl p-4 text-right transition hover:border-emerald-400/45 flex items-center gap-3"
                  >
                    <ResilientImage
                      src={item.imageUrl}
                      alt={item.modelName}
                      className="h-12 w-16 shrink-0 rounded-xl object-cover bg-slate-900"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-extrabold text-white" dir="ltr">
                        {item.modelName}
                      </div>
                      <div className="text-xs text-slate-400">
                        {item.brandNameAr} · {item.year}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Favorites + Recently Opened Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Favorites */}
            <div className="glass-card rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="inline-flex items-center gap-2 text-base font-extrabold text-white">
                  <Heart className="h-5 w-5 text-rose-400 fill-rose-400" />
                  <span>الموديلات المفضلة ({bvDashboard?.favorites.length ?? 0})</span>
                </h3>
              </div>
              {(bvDashboard?.favorites.length ?? 0) === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  لم تضف أي موديلات للمفضلة بعد. اضغط أيقونة القلب على أي موديل لحفظه هنا.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto">
                  {bvDashboard?.favorites.map((fav) => (
                    <button
                      key={fav.id}
                      type="button"
                      onClick={() =>
                        fav.brand &&
                        fav.model &&
                        onNavigate(`/boardviews/${fav.brand.slug}/${fav.model.slug}`)
                      }
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-slate-900/60 p-3 text-right transition hover:border-[#2F6BFF]/45"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-white" dir="ltr">
                          {fav.model?.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {fav.brand?.nameAr} · {fav.model?.chipset}
                        </div>
                      </div>
                      <ArrowLeft className="h-4 w-4 shrink-0 text-[#22D3EE]" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Recently Opened */}
            <div className="glass-card rounded-3xl p-6 space-y-4">
              <h3 className="inline-flex items-center gap-2 text-base font-extrabold text-white">
                <History className="h-5 w-5 text-[#22D3EE]" />
                <span>المخططات المفتوحة مؤخراً ({bvDashboard?.recentViews.length ?? 0})</span>
              </h3>
              {(bvDashboard?.recentViews.length ?? 0) === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  سيظهر هنا سجل آخر الموديلات التي استعرضت مخططاتها.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto">
                  {bvDashboard?.recentViews.map((rv) => (
                    <button
                      key={rv.id}
                      type="button"
                      onClick={() =>
                        rv.brand &&
                        rv.model &&
                        onNavigate(`/boardviews/${rv.brand.slug}/${rv.model.slug}`)
                      }
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-slate-900/60 p-3 text-right transition hover:border-[#22D3EE]/45"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-white" dir="ltr">
                          {rv.model?.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {rv.brand?.nameAr} ·{' '}
                          {new Date(rv.viewedAt).toLocaleDateString('ar-EG')}
                        </div>
                      </div>
                      <ArrowLeft className="h-4 w-4 shrink-0 text-[#22D3EE]" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Saved Technician Notes + Offline Cached Boards */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Saved Notes */}
            <div className="glass-card rounded-3xl p-6 space-y-4">
              <h3 className="inline-flex items-center gap-2 text-base font-extrabold text-white">
                <MessageSquare className="h-5 w-5 text-[#2F6BFF]" />
                <span>ملاحظاتي الفنية المحفوظة ({bvDashboard?.savedNotes.length ?? 0})</span>
              </h3>
              {(bvDashboard?.savedNotes.length ?? 0) === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  لم تحفظ ملاحظات فنية بعد. يمكنك إضافة ملاحظات الأعطال والقياسات من صفحة أي موديل.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto">
                  {bvDashboard?.savedNotes.map((note) => (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() =>
                        onNavigate(`/boardviews/${note.brandSlug}/${note.modelSlug}`)
                      }
                      className="block w-full rounded-2xl border border-white/[0.07] bg-slate-900/60 p-3.5 text-right transition hover:border-[#2F6BFF]/45"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#22D3EE]">{note.pinTag}</span>
                        <span className="font-mono text-slate-400" dir="ltr">
                          {note.modelName}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-bold text-white">{note.title}</div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-300">
                        {note.content}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Subscription & Credit Purchase History */}
            <div className="glass-card rounded-3xl p-6 space-y-4">
              <h3 className="text-base font-extrabold text-white">
                سجل الاشتراكات وعمليات الدفع
              </h3>
              {(bvDashboard?.subscriptionHistory.length ?? 0) === 0 &&
              (bvDashboard?.creditPurchases.length ?? 0) === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  لا توجد اشتراكات أو عمليات شراء رصيد مسجلة بعد.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto">
                  {bvDashboard?.subscriptionHistory.map((sub) => (
                    <div
                      key={`sub-${sub.id}`}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-slate-900/60 p-3.5 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white">{sub.planName}</div>
                        <div className="mt-0.5 text-slate-400">
                          {BOARDVIEW_PAYMENT_LABELS[
                            sub.paymentMethod as BoardviewPaymentMethod
                          ] || sub.paymentMethod}{' '}
                          · {new Date(sub.startsAt).toLocaleDateString('ar-EG')}
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <div className="font-mono font-bold text-emerald-300">
                          {sub.priceEgp} ج.م
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {sub.status === 'active' ? 'نشط' : 'منتهي / مستبدل'}
                        </div>
                      </div>
                    </div>
                  ))}
                  {bvDashboard?.creditPurchases.map((cp) => (
                    <div
                      key={`cp-${cp.id}`}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-slate-900/60 p-3.5 text-xs"
                    >
                      <div>
                        <div className="font-bold text-cyan-200">
                          شحن {cp.creditsAdded} رصيد موديلات
                        </div>
                        <div className="mt-0.5 text-slate-400">
                          {BOARDVIEW_PAYMENT_LABELS[
                            cp.paymentMethod as BoardviewPaymentMethod
                          ] || cp.paymentMethod}{' '}
                          · {new Date(cp.createdAt).toLocaleDateString('ar-EG')}
                        </div>
                      </div>
                      <div className="font-mono font-bold text-white shrink-0">
                        {cp.priceEgp} ج.م
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Reorder Modal */}
      <ServiceOrderModal
        service={reorderTarget?.service || null}
        currency="EGP"
        initialInputs={reorderTarget?.inputs}
        onClose={() => {
          setReorderTarget(null);
          loadDashboardData();
        }}
        onNavigate={onNavigate}
      />

      {/* Boardviews Paywall Modal */}
      <BoardviewsPaywallModal
        open={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        onNavigate={onNavigate}
        accessStatus={bvDashboard?.accessStatus ?? null}
        onAccessUpdated={() => {
          loadDashboardData();
        }}
      />
    </div>
  );
}
