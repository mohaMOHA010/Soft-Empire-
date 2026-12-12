import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  LogOut,
  Menu,
  Search,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { resolveApiUrl } from '../lib/api';
import { loadServicesCatalog } from '../lib/servicesCatalog';
import { BrandLogo } from './BrandLogo';
import { ServiceCategoryIcon, STORE_SECTION_CARDS } from './ServiceIcon';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

const NAV_LINKS = [
  { label: 'الرئيسية', path: '/' },
  { label: 'الثغرات', path: '/vulnerabilities' },
  { label: 'أعطال الصيانة', path: '/maintenance' },
  { label: 'الكورسات', path: '/courses' },
  { label: 'السيرفرات', path: '/servers' },
  { label: 'المخططات', path: '/boardviews' },
  { label: 'من نحن', path: '/about' },
  { label: 'تواصل معنا', path: '/contact' },
];

interface UnifiedSearchResult {
  id: string;
  section: string;
  title: string;
  subtitle: string;
  path: string;
  accent: 'amber' | 'cyan' | 'sky';
}

export function Navbar({ currentPath, onNavigate }: NavbarProps) {
  const { user, dbUser, firebaseUser, hasPermission, hasAnyPermission, logout } =
    useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UnifiedSearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const megaContainerRef = useRef<HTMLDivElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        megaContainerRef.current &&
        !megaContainerRef.current.contains(e.target as Node)
      ) {
        setMegaOpen(false);
      }
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(e.target as Node)
      ) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    window.requestAnimationFrame(() => searchInputRef.current?.focus());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchLoading(true);
      try {
        const normQ = q.toLowerCase();
        const [maintRes, vulnRes, coursesRes, catalog] = await Promise.all([
          fetch(
            resolveApiUrl(`/api/maintenance?q=${encodeURIComponent(q)}&limit=5`),
            { credentials: 'include', signal: controller.signal }
          )
            .then((r) => (r.ok ? r.json() : { items: [] }))
            .catch(() => ({ items: [] })),
          fetch(resolveApiUrl('/api/vulnerabilities'), {
            credentials: 'include',
            signal: controller.signal,
          })
            .then((r) => (r.ok ? r.json() : []))
            .catch(() => []),
          fetch(resolveApiUrl('/api/courses'), {
            credentials: 'include',
            signal: controller.signal,
          })
            .then((r) => (r.ok ? r.json() : []))
            .catch(() => []),
          loadServicesCatalog().catch(() => ({ services: [], sections: [] })),
        ]);

        if (controller.signal.aborted) return;

        const results: UnifiedSearchResult[] = [];

        const maintItems = Array.isArray(maintRes?.items) ? maintRes.items : [];
        for (const item of maintItems.slice(0, 5)) {
          results.push({
            id: `m-${item.id}`,
            section: 'أعطال الصيانة',
            title: String(item.title || ''),
            subtitle: `${item.brand || ''} · ${item.deviceType || ''}`.replace(/^\s*·\s*|\s*·\s*$/g, ''),
            path: `/maintenance/${encodeURIComponent(String(item.slug || item.id))}`,
            accent: 'amber',
          });
        }

        const vulnList = Array.isArray(vulnRes)
          ? vulnRes
          : Array.isArray(vulnRes?.videos)
            ? vulnRes.videos
            : [];
        for (const v of vulnList
          .filter(
            (item: { title?: string; brand?: string; category?: string }) =>
              String(item.title || '').toLowerCase().includes(normQ) ||
              String(item.brand || '').toLowerCase().includes(normQ) ||
              String(item.category || '').toLowerCase().includes(normQ)
          )
          .slice(0, 4)) {
          results.push({
            id: `v-${v.id}`,
            section: 'الثغرات',
            title: String(v.title || ''),
            subtitle: String(v.brand || ''),
            path: `/vulnerabilities?v=${encodeURIComponent(String(v.id))}`,
            accent: 'cyan',
          });
        }

        const srvList = Array.isArray(catalog?.services) ? catalog.services : [];
        for (const srv of srvList
          .filter((s) => String(s.name || '').toLowerCase().includes(normQ))
          .slice(0, 4)) {
          results.push({
            id: `s-${srv.id}`,
            section: 'خدمات المتجر',
            title: srv.name,
            subtitle: `${srv.price_egp} ج.م`,
            path: `/services?q=${encodeURIComponent(srv.name)}`,
            accent: 'sky',
          });
        }

        const coursesList = Array.isArray(coursesRes) ? coursesRes : [];
        for (const c of coursesList
          .filter(
            (course: { title?: string; shortDesc?: string }) =>
              String(course.title || '').toLowerCase().includes(normQ) ||
              String(course.shortDesc || '').toLowerCase().includes(normQ)
          )
          .slice(0, 3)) {
          results.push({
            id: `c-${c.id}`,
            section: 'الكورسات',
            title: String(c.title || ''),
            subtitle: String(c.duration || ''),
            path: `/courses/${encodeURIComponent(String(c.slug || ''))}`,
            accent: 'sky',
          });
        }

        setSearchResults(results);
      } finally {
        if (!controller.signal.aborted) {
          setSearchLoading(false);
        }
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchOpen, searchQuery]);

  const handleGo = (path: string) => {
    setMobileOpen(false);
    setMegaOpen(false);
    setUserMenuOpen(false);
    setSearchOpen(false);
    onNavigate(path);
  };

  const isSignedIn = Boolean(user || firebaseUser);
  const displayName =
    user?.name || dbUser?.displayName || user?.email || firebaseUser?.email || 'حسابي';

  const permittedLinks: Array<{ label: string; path: string }> = [];
  if (user) {
    if (user.role === 'admin') {
      permittedLinks.push(
        { label: 'لوحة الإدارة', path: '/admin' },
        { label: 'الموظفون والصلاحيات', path: '/admin/users' },
        { label: 'طلبات الزوار', path: '/admin/orders' },
        { label: 'سجل المراجعة', path: '/admin/audit' },
        { label: 'لوحة المهام', path: '/dashboard' }
      );
    } else if (user.role === 'staff') {
      if (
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
        )
      ) {
        permittedLinks.push({ label: 'لوحة الإدارة', path: '/admin' });
      }
      permittedLinks.push({ label: 'لوحة الموظف', path: '/dashboard' });
      if (hasAnyPermission('orders.view', 'orders.edit')) {
        permittedLinks.push({ label: 'طلبات الزوار', path: '/admin/orders' });
      }
      if (
        hasAnyPermission(
          'users.view',
          'users.invite',
          'users.manage',
          'permissions.manage'
        )
      ) {
        permittedLinks.push({ label: 'الموظفون والصلاحيات', path: '/admin/users' });
      }
      if (hasPermission('audit.view')) {
        permittedLinks.push({ label: 'سجل المراجعة', path: '/admin/audit' });
      }
    } else {
      permittedLinks.push(
        { label: 'حسابي', path: '/account' },
        { label: 'لوحة الطالب', path: '/dashboard' }
      );
    }
  } else if (firebaseUser) {
    permittedLinks.push(
      { label: 'حسابي', path: '/account' },
      { label: 'لوحة الطالب', path: '/dashboard' }
    );
    if (dbUser?.role === 'admin') {
      permittedLinks.push({ label: 'لوحة الإدارة', path: '/admin' });
    }
  }

  const isActive = (path: string) => {
    if (path === '/') return currentPath === '/';
    return currentPath.startsWith(path);
  };

  const servicesActive = currentPath.startsWith('/services');

  return (
    <header className="sticky top-0 z-50 border-b border-sky-400/15 bg-[#0A0E1A]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 lg:gap-6 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleGo('/')}
          aria-label="Soft Empire (إمبراطورية السوفت) - الصفحة الرئيسية"
          className="cursor-pointer whitespace-nowrap shrink-0 hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] rounded-lg px-1 py-1"
        >
          <BrandLogo responsiveCompact size="navbar" />
        </button>

        {/* Zone 2: Clean single-line nav links + Services Mega-Menu */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-3 lg:gap-5 text-xs lg:text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => handleGo('/')}
            className={`cursor-pointer whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] rounded-t ${
              isActive('/')
                ? 'border-[#2F6BFF] text-white font-semibold'
                : 'border-transparent text-slate-300 hover:text-white hover:border-sky-400/40'
            }`}
          >
            الرئيسية
          </button>

          {/* Services Mega-Menu Trigger */}
          <div
            ref={megaContainerRef}
            className="relative"
            onMouseEnter={() => setMegaOpen(true)}
            onMouseLeave={() => setMegaOpen(false)}
          >
            <button
              type="button"
              onClick={() => setMegaOpen((prev) => !prev)}
              aria-expanded={megaOpen}
              className={`cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] rounded-t ${
                servicesActive
                  ? 'border-[#2F6BFF] text-white font-semibold'
                  : 'border-transparent text-slate-300 hover:text-white hover:border-sky-400/40'
              }`}
            >
              <span>الخدمات</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  megaOpen ? 'rotate-180 text-cyan-300' : ''
                }`}
              />
            </button>

            {megaOpen && (
              <div className="absolute right-0 top-full pt-2 w-[620px] z-50">
                <div className="glass-card rounded-2xl p-5 shadow-2xl border border-sky-400/25">
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-3 mb-4">
                    <div>
                      <p className="text-xs font-semibold text-cyan-300">
                        متجر الخدمات الرقمية
                      </p>
                      <p className="text-sm font-bold text-white">
                        اختر القسم المطلوب للطلب والتفعيل الفوري
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleGo('/services')}
                      className="cursor-pointer whitespace-nowrap text-xs font-bold text-sky-300 hover:text-white"
                    >
                      عرض جميع الخدمات
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {STORE_SECTION_CARDS.map((sec) => (
                      <button
                        key={sec.slug}
                        type="button"
                        onClick={() => handleGo(`/services/${sec.slug}`)}
                        className="cursor-pointer flex items-start gap-3 rounded-xl border border-transparent bg-slate-900/50 p-3 text-right hover:border-[#2F6BFF]/40 hover:bg-[#2F6BFF]/10 transition-colors"
                      >
                        <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0A0E1A]/90 border border-sky-400/20">
                          <ServiceCategoryIcon
                            name={sec.iconName}
                            color={sec.accentColor}
                            className="h-4 w-4"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white">
                            {sec.name}
                          </div>
                          <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">
                            {sec.description}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {NAV_LINKS.slice(1).map((link) => {
            const active = isActive(link.path);
            return (
              <button
                key={link.path}
                type="button"
                onClick={() => handleGo(link.path)}
                className={`cursor-pointer whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] rounded-t ${
                  active
                    ? 'border-[#2F6BFF] text-white font-semibold'
                    : 'border-transparent text-slate-300 hover:text-white hover:border-sky-400/40'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Unified Search + Account menu / Login button + mobile toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="البحث الموحّد في المنصة"
            title="البحث الموحّد"
            className="cursor-pointer inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/20 bg-[#0D1324] text-slate-300 hover:border-cyan-400/50 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Search className="h-4 w-4" />
          </button>

          {isSignedIn ? (
            <div ref={userMenuRef} className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                className="cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-sky-400/25 bg-[#0D1324] px-3.5 py-2 text-sm font-semibold text-white hover:border-[#2F6BFF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <UserIcon className="h-4 w-4 text-cyan-300 shrink-0" />
                <span className="max-w-[140px] truncate">{displayName}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                    userMenuOpen ? 'rotate-180 text-cyan-300' : ''
                  }`}
                />
              </button>

              {userMenuOpen && (
                <div className="absolute left-0 top-full pt-2 w-56 z-50">
                  <div className="glass-card rounded-2xl p-2 shadow-2xl border border-sky-400/25 space-y-1">
                    {user && (
                      <div className="px-3 py-2 border-b border-slate-800/80 mb-1">
                        <div className="text-xs font-bold text-white truncate">
                          {displayName}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate" dir="ltr">
                          {user.email}
                        </div>
                      </div>
                    )}
                    {permittedLinks.map((item) => (
                      <button
                        key={item.path}
                        type="button"
                        onClick={() => handleGo(item.path)}
                        className={`cursor-pointer block w-full text-right rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                          currentPath === item.path
                            ? 'bg-[#2F6BFF]/25 text-white'
                            : 'text-slate-200 hover:bg-slate-800/70 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={async () => {
                        setUserMenuOpen(false);
                        await logout();
                        handleGo('/');
                      }}
                      className="cursor-pointer flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/15 transition-colors border-t border-slate-800/80 mt-1 pt-2"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleGo('/login')}
              className="hidden md:inline-flex cursor-pointer items-center justify-center whitespace-nowrap shrink-0 rounded-xl bg-[#2F6BFF] px-4 py-2 text-sm font-semibold text-white shadow-[0_0_20px_-4px_rgba(47,107,255,0.7)] hover:bg-[#2558DB] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              تسجيل الدخول
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/20 bg-slate-900/70 text-slate-200 hover:text-white"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-sky-400/15 bg-[#0B1020]/95 px-4 py-4 space-y-2 max-h-[82vh] overflow-y-auto">
          <button
            type="button"
            onClick={() => handleGo('/')}
            className={`block w-full text-right rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
              isActive('/')
                ? 'bg-[#2F6BFF]/20 text-white border border-[#2F6BFF]/40'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            الرئيسية
          </button>

          {/* Mobile Accordion for Services */}
          <div className="rounded-xl border border-sky-400/15 bg-slate-900/40 overflow-hidden">
            <button
              type="button"
              onClick={() => setMobileServicesOpen((p) => !p)}
              aria-expanded={mobileServicesOpen}
              className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold text-white"
            >
              <span>الخدمات (متجر الخدمات الرقمية)</span>
              <ChevronDown
                className={`h-4 w-4 text-cyan-300 transition-transform ${
                  mobileServicesOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {mobileServicesOpen && (
              <div className="border-t border-slate-800/80 px-3 py-2 space-y-1">
                {STORE_SECTION_CARDS.map((sec) => (
                  <button
                    key={sec.slug}
                    type="button"
                    onClick={() => handleGo(`/services/${sec.slug}`)}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-right text-sm text-slate-200 hover:bg-[#2F6BFF]/15"
                  >
                    <ServiceCategoryIcon
                      name={sec.iconName}
                      color={sec.accentColor}
                      className="h-4 w-4 shrink-0"
                    />
                    <span>{sec.name}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleGo('/services')}
                  className="block w-full rounded-lg px-3 py-2 text-right text-xs font-bold text-cyan-300"
                >
                  عرض جميع أقسام المتجر
                </button>
              </div>
            )}
          </div>

          {NAV_LINKS.slice(1).map((link) => {
            const active = isActive(link.path);
            return (
              <button
                key={link.path}
                type="button"
                onClick={() => handleGo(link.path)}
                className={`block w-full text-right rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[#2F6BFF]/20 text-white border border-[#2F6BFF]/40'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                {link.label}
              </button>
            );
          })}

          <div className="pt-2 border-t border-slate-800/80 space-y-2">
            {isSignedIn ? (
              <>
                <div className="px-2 py-1 text-xs font-bold text-cyan-300">
                  {displayName}
                </div>
                {permittedLinks.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleGo(item.path)}
                    className="block w-full rounded-xl border border-sky-400/20 bg-[#0D1324] px-4 py-2.5 text-center text-sm font-semibold text-white hover:border-[#2F6BFF]"
                  >
                    {item.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    handleGo('/');
                  }}
                  className="block w-full rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-center text-sm font-semibold text-rose-200"
                >
                  تسجيل الخروج
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleGo('/login')}
                className="block w-full rounded-xl bg-[#2F6BFF] px-4 py-3 text-center text-sm font-semibold text-white"
              >
                تسجيل الدخول
              </button>
            )}
          </div>
        </div>
      )}
      {/* Unified Search Modal */}
      {searchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="البحث الموحّد في المنصة"
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 p-4 pt-16 sm:pt-24 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-sky-400/25 bg-[#0D1324] shadow-2xl">
            <div className="flex items-center gap-2 border-b border-slate-800/80 px-4 py-3">
              <Search className="h-5 w-5 shrink-0 text-cyan-300" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث في أعطال الصيانة، الثغرات، الخدمات، والكورسات..."
                aria-label="ابحث في أعطال الصيانة، الثغرات، الخدمات، والكورسات"
                className="flex-1 bg-transparent text-sm sm:text-base text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="إغلاق البحث"
                className="cursor-pointer inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto p-3">
              {searchQuery.trim().length < 2 ? (
                <div className="space-y-3 p-3">
                  <p className="text-xs font-bold text-slate-400">
                    أقسام البحث السريع:
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => handleGo('/maintenance')}
                      className="cursor-pointer rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
                    >
                      أعطال الصيانة
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGo('/vulnerabilities')}
                      className="cursor-pointer rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-2.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/20"
                    >
                      مكتبة الثغرات
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGo('/services')}
                      className="cursor-pointer rounded-xl border border-sky-400/30 bg-[#2F6BFF]/15 px-3 py-2.5 text-xs font-bold text-sky-200 hover:bg-[#2F6BFF]/25"
                    >
                      خدمات المتجر
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGo('/courses')}
                      className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2.5 text-xs font-bold text-slate-200 hover:border-sky-400/40"
                    >
                      الكورسات
                    </button>
                  </div>
                </div>
              ) : searchLoading ? (
                <div className="py-8 text-center text-sm text-slate-400">
                  جاري البحث في أقسام المنصة...
                </div>
              ) : searchResults.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <p className="text-sm font-bold text-white">
                    مفيش نتائج مطابقة لـ «{searchQuery.trim()}»
                  </p>
                  <p className="text-xs text-slate-400">
                    جرّب كلمة أو ماركة مختلفة مثل Samsung أو iPhone أو شحن.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {searchResults.map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => handleGo(res.path)}
                      className="cursor-pointer flex w-full items-center justify-between gap-3 rounded-xl border border-transparent bg-[#0A0E1A]/70 px-3.5 py-2.5 text-right hover:border-sky-400/30 hover:bg-slate-900/90 transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-bold text-white truncate" dir="auto">
                          {res.title}
                        </div>
                        {res.subtitle && (
                          <div className="text-xs text-slate-400 truncate" dir="auto">
                            {res.subtitle}
                          </div>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          res.accent === 'amber'
                            ? 'border border-amber-400/35 bg-amber-500/15 text-amber-200'
                            : res.accent === 'cyan'
                              ? 'border border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
                              : 'border border-sky-400/30 bg-[#2F6BFF]/15 text-sky-200'
                        }`}
                      >
                        {res.section}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
