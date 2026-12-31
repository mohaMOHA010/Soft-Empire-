import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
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
  { label: 'الأجهزة المدعومة', path: '/supported-devices' },
  { label: 'الثغرات', path: '/vulnerabilities' },
  { label: 'أعطال الصيانة', path: '/maintenance' },
  { label: 'فيديوهات خاصة بالموقع', path: '/site-videos' },
  { label: 'isp', path: '/isp' },
  { label: 'مشاكل وحلول', path: '/problems' },
  { label: 'الكورسات', path: '/courses' },
  { label: 'السيرفرات', path: '/servers' },
  { label: 'المخططات', path: '/boardviews' },
  { label: 'من نحن', path: '/about' },
  { label: 'تواصل معنا', path: '/contact' },
];

const DESKTOP_EXTRA_LINKS = [
  { label: 'الأجهزة المدعومة', path: '/supported-devices', inlineFrom: 'xl' as const },
  { label: 'الكورسات', path: '/courses', inlineFrom: 'lg' as const },
  { label: 'المخططات', path: '/boardviews', inlineFrom: 'xl' as const },
];

const DESKTOP_MORE_LINKS = [
  { label: 'الأجهزة المدعومة', path: '/supported-devices', hideFrom: 'xl' as const },
  { label: 'المخططات', path: '/boardviews', hideFrom: 'xl' as const },
  { label: 'السيرفرات', path: '/servers' },
  { label: 'الثغرات', path: '/vulnerabilities' },
  { label: 'أعطال الصيانة', path: '/maintenance' },
  { label: 'فيديوهات خاصة بالموقع', path: '/site-videos' },
  { label: 'isp', path: '/isp' },
  { label: 'مشاكل وحلول', path: '/problems' },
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
  const { isDark, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UnifiedSearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const megaContainerRef = useRef<HTMLDivElement | null>(null);
  const moreContainerRef = useRef<HTMLDivElement | null>(null);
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
        moreContainerRef.current &&
        !moreContainerRef.current.contains(e.target as Node)
      ) {
        setMoreOpen(false);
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
          fetch(
            resolveApiUrl(`/api/vulnerabilities?q=${encodeURIComponent(q)}&limit=4`),
            {
              credentials: 'include',
              signal: controller.signal,
            }
          )
            .then((r) => (r.ok ? r.json() : { videos: [] }))
            .catch(() => ({ videos: [] })),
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
        for (const v of vulnList.slice(0, 4)) {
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
    setMoreOpen(false);
    setUserMenuOpen(false);
    setSearchOpen(false);
    onNavigate(path);
  };

  const handleGoToSystemSection = () => {
    const wasMobileOpen = mobileOpen;
    setMobileOpen(false);
    setMegaOpen(false);
    setMoreOpen(false);
    setUserMenuOpen(false);
    setSearchOpen(false);

    const scrollToTarget = () => {
      const target = document.getElementById('mobile-shop-system');
      if (!target) return;
      const header = document.querySelector('header');
      const headerHeight = header
        ? Math.min(header.getBoundingClientRect().height, 100)
        : 68;
      const targetPaddingTop =
        Number.parseFloat(window.getComputedStyle(target).paddingTop) || 0;
      const targetTop =
        target.getBoundingClientRect().top +
        targetPaddingTop +
        window.scrollY -
        headerHeight -
        12;
      window.scrollTo({
        top: Math.max(0, targetTop),
        behavior: 'smooth',
      });
    };

    if (currentPath === '/' || currentPath === '') {
      if (wasMobileOpen) {
        // Wait for React to close and unmount the mobile drawer before measuring offsets.
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            window.setTimeout(scrollToTarget, 60);
          });
        });
      } else {
        scrollToTarget();
      }
      return;
    }
    window.sessionStorage.setItem('se_scroll_to', 'mobile-shop-system');
    onNavigate('/');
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
          'site_videos.manage',
          'isp_videos.manage',
          'submissions.manage',
          'comments.manage',
          'problems.manage',
          'support.manage',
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

  const moreActive = DESKTOP_MORE_LINKS.some((l) => isActive(l.path));

  return (
    <header className="se-theme-transition sticky top-0 z-50 w-full border-b border-[var(--divider)] bg-[var(--bg)]">
      <div className="mx-auto flex h-[68px] w-full max-w-7xl min-w-0 items-center justify-between gap-2 lg:gap-4 px-3 sm:px-6 lg:px-8">
        {/* Brand Logo Mark */}
        <button
          type="button"
          onClick={() => handleGo('/')}
          aria-label="Soft Empire (إمبراطورية السوفت) - الصفحة الرئيسية"
          className="cursor-pointer whitespace-nowrap shrink-0 rounded-xl px-1 py-1 hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
        >
          <BrandLogo responsiveCompact size="navbar" />
        </button>

        {/* Desktop Nav Links + Services Mega-Menu + More Dropdown */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden lg:flex min-w-0 items-center gap-3 xl:gap-4 text-xs xl:text-[13.5px] font-semibold"
        >
          <button
            type="button"
            onClick={handleGoToSystemSection}
            className="cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border border-[var(--brand)]/40 bg-[var(--brand)]/10 px-2.5 xl:px-3 py-1 text-[var(--link-and-active)] font-bold transition-colors hover:border-[var(--brand)]/70 hover:bg-[var(--brand)]/18 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            <span>سيستم إدارة محلات الموبايلات</span>
            <span className="rounded-full bg-[#F5C451] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-[#0B1F1C]">
              جديد
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleGo('/')}
            className={`cursor-pointer whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] rounded-t ${
              isActive('/')
                ? 'border-[var(--brand)] text-[var(--link-and-active)] font-bold'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--ink)] hover:border-[var(--border)]'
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
              className={`cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] rounded-t ${
                servicesActive
                  ? 'border-[var(--brand)] text-[var(--link-and-active)] font-bold'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--ink)] hover:border-[var(--border)]'
              }`}
            >
              <span>الخدمات</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  megaOpen ? 'rotate-180 text-[var(--link-and-active)]' : ''
                }`}
              />
            </button>

            {megaOpen && (
              <div className="absolute right-0 top-full pt-2 w-[620px] z-50">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
                  <div className="flex items-center justify-between border-b border-[var(--divider)] pb-3 mb-4">
                    <div>
                      <p className="text-xs font-semibold text-[var(--link-and-active)]">
                        متجر الخدمات الرقمية
                      </p>
                      <p className="text-sm font-bold text-[var(--ink)]">
                        اختر القسم المطلوب للطلب والتفعيل الفوري
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleGo('/services')}
                      className="cursor-pointer whitespace-nowrap text-xs font-bold text-[var(--link-and-active)] hover:text-[var(--brand-hover)]"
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
                        className="cursor-pointer flex items-start gap-3 rounded-xl border border-transparent bg-[var(--bg)] p-3 text-right hover:border-[var(--brand)] hover:bg-[var(--surface-muted)] transition-colors"
                      >
                        <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--link-and-active)]">
                          <ServiceCategoryIcon
                            name={sec.iconName}
                            className="h-4 w-4"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--ink)]">
                            {sec.name}
                          </div>
                          <p className="text-xs text-[var(--text-muted)] line-clamp-1 mt-0.5">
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

          {DESKTOP_EXTRA_LINKS.map((link) => {
            const active = isActive(link.path);
            return (
              <button
                key={link.path}
                type="button"
                onClick={() => handleGo(link.path)}
                className={`${
                  link.inlineFrom === 'xl' ? 'hidden xl:inline-flex' : 'inline-flex'
                } cursor-pointer whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] rounded-t ${
                  active
                    ? 'border-[var(--brand)] text-[var(--link-and-active)] font-bold'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--ink)] hover:border-[var(--border)]'
                }`}
              >
                {link.label}
              </button>
            );
          })}

          {/* More Dropdown for secondary links so navbar never overflows */}
          <div
            ref={moreContainerRef}
            className="relative"
            onMouseEnter={() => setMoreOpen(true)}
            onMouseLeave={() => setMoreOpen(false)}
          >
            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              aria-expanded={moreOpen}
              className={`cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] rounded-t ${
                moreActive
                  ? 'border-[var(--brand)] text-[var(--link-and-active)] font-bold'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--ink)] hover:border-[var(--border)]'
              }`}
            >
              <span>المزيد</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  moreOpen ? 'rotate-180 text-[var(--link-and-active)]' : ''
                }`}
              />
            </button>

            {moreOpen && (
              <div className="absolute left-0 top-full pt-2 w-60 z-50">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[var(--shadow)] space-y-0.5">
                  {DESKTOP_MORE_LINKS.map((link) => {
                    const active = isActive(link.path);
                    return (
                      <button
                        key={link.path}
                        type="button"
                        onClick={() => handleGo(link.path)}
                        className={`${
                          link.hideFrom === 'xl' ? 'xl:hidden block' : 'block'
                        } cursor-pointer w-full rounded-xl px-3.5 py-2.5 text-right text-sm transition-colors ${
                          active
                            ? 'bg-[var(--surface-muted)] text-[var(--link-and-active)] font-bold'
                            : 'text-[var(--ink)] hover:bg-[var(--surface-muted)] font-semibold'
                        }`}
                      >
                        {link.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </nav>

        {/* Actions: Search + Theme Toggle + User Menu / Login + Mobile Hamburger */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="البحث الموحّد في المنصة"
            title="البحث الموحّد"
            className="cursor-pointer inline-flex h-11 w-11 items-center justify-center rounded-[14px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
            aria-pressed={isDark}
            title={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
            className="cursor-pointer inline-flex h-11 w-11 items-center justify-center rounded-[14px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--link-and-active)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            {isDark ? (
              <Sun className="h-[18px] w-[18px]" strokeWidth={1.8} />
            ) : (
              <Moon className="h-[18px] w-[18px]" strokeWidth={1.8} />
            )}
          </button>

          {isSignedIn ? (
            <div ref={userMenuRef} className="relative hidden lg:block">
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                className="cursor-pointer inline-flex h-11 items-center gap-2 whitespace-nowrap shrink-0 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:border-[var(--brand)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
              >
                <UserIcon className="h-4 w-4 text-[var(--link-and-active)] shrink-0" />
                <span className="max-w-[130px] truncate">{displayName}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[var(--text-muted)] transition-transform ${
                    userMenuOpen ? 'rotate-180 text-[var(--link-and-active)]' : ''
                  }`}
                />
              </button>

              {userMenuOpen && (
                <div className="absolute left-0 top-full pt-2 w-56 z-50">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[var(--shadow)] space-y-1">
                    {user && (
                      <div className="px-3 py-2 border-b border-[var(--divider)] mb-1">
                        <div className="text-xs font-bold text-[var(--ink)] truncate">
                          {displayName}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate" dir="ltr">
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
                            ? 'bg-[var(--surface-muted)] text-[var(--link-and-active)] font-bold'
                            : 'text-[var(--ink)] hover:bg-[var(--surface-muted)]'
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
                      className="cursor-pointer flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors border-t border-[var(--divider)] mt-1 pt-2"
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
              className="hidden lg:inline-flex cursor-pointer h-11 items-center justify-center whitespace-nowrap shrink-0 rounded-[14px] bg-[var(--brand)] px-4 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            >
              تسجيل الدخول
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileOpen}
            className="lg:hidden cursor-pointer inline-flex h-11 w-11 items-center justify-center rounded-[14px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" strokeWidth={1.8} />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.8} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[var(--divider)] bg-[var(--surface)] px-4 py-4 space-y-2 max-h-[82vh] overflow-y-auto">
          <button
            type="button"
            onClick={handleGoToSystemSection}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--brand)]/40 bg-[var(--brand)]/10 px-4 py-3 text-right text-sm font-bold text-[var(--link-and-active)] transition-colors hover:bg-[var(--brand)]/18"
          >
            <span>سيستم إدارة محلات الموبايلات</span>
            <span className="shrink-0 rounded-full bg-[#F5C451] px-2 py-0.5 text-[11px] font-extrabold leading-none text-[#0B1F1C]">
              جديد
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleGo('/')}
            className={`block w-full text-right rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
              isActive('/')
                ? 'bg-[var(--surface-muted)] text-[var(--link-and-active)] border border-[var(--border)] font-bold'
                : 'text-[var(--ink)] hover:bg-[var(--surface-muted)]'
            }`}
          >
            الرئيسية
          </button>

          {/* Mobile Accordion for Services */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
            <button
              type="button"
              onClick={() => setMobileServicesOpen((p) => !p)}
              aria-expanded={mobileServicesOpen}
              className="flex w-full items-center justify-between px-4 py-3 text-sm font-bold text-[var(--ink)]"
            >
              <span>الخدمات (متجر الخدمات الرقمية)</span>
              <ChevronDown
                className={`h-4 w-4 text-[var(--link-and-active)] transition-transform ${
                  mobileServicesOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {mobileServicesOpen && (
              <div className="border-t border-[var(--divider)] px-3 py-2 space-y-1">
                {STORE_SECTION_CARDS.map((sec) => (
                  <button
                    key={sec.slug}
                    type="button"
                    onClick={() => handleGo(`/services/${sec.slug}`)}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-right text-sm text-[var(--ink)] hover:bg-[var(--surface-muted)]"
                  >
                    <ServiceCategoryIcon
                      name={sec.iconName}
                      className="h-4 w-4 shrink-0 text-[var(--link-and-active)]"
                    />
                    <span>{sec.name}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleGo('/services')}
                  className="block w-full rounded-lg px-3 py-2 text-right text-xs font-bold text-[var(--link-and-active)]"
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
                    ? 'bg-[var(--surface-muted)] text-[var(--link-and-active)] border border-[var(--border)] font-bold'
                    : 'text-[var(--ink)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                {link.label}
              </button>
            );
          })}

          <div className="pt-2 border-t border-[var(--divider)] space-y-2">
            {isSignedIn ? (
              <>
                <div className="px-2 py-1 text-xs font-bold text-[var(--link-and-active)]">
                  {displayName}
                </div>
                {permittedLinks.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleGo(item.path)}
                    className="block w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-center text-sm font-semibold text-[var(--ink)] hover:border-[var(--brand)]"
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
                  className="block w-full rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-2.5 text-center text-sm font-semibold text-[var(--danger)]"
                >
                  تسجيل الخروج
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleGo('/login')}
                className="block w-full rounded-xl bg-[var(--brand)] px-4 py-3 text-center text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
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
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 p-4 pt-16 sm:pt-24"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
            <div className="flex items-center gap-2 border-b border-[var(--divider)] px-4 py-3">
              <Search className="h-5 w-5 shrink-0 text-[var(--link-and-active)]" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث في أعطال الصيانة، الثغرات، الخدمات، والكورسات..."
                aria-label="ابحث في أعطال الصيانة، الثغرات، الخدمات، والكورسات"
                className="flex-1 bg-transparent text-sm sm:text-base text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="إغلاق البحث"
                className="cursor-pointer inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto p-3">
              {searchQuery.trim().length < 2 ? (
                <div className="space-y-3 p-3">
                  <p className="text-xs font-bold text-[var(--text-muted)]">
                    أقسام البحث السريع:
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => handleGo('/maintenance')}
                      className="cursor-pointer rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3 py-2.5 text-xs font-bold text-[var(--warning)] hover:opacity-90"
                    >
                      أعطال الصيانة
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGo('/vulnerabilities')}
                      className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-xs font-bold text-[var(--link-and-active)] hover:border-[var(--brand)]"
                    >
                      مكتبة الثغرات
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGo('/services')}
                      className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-xs font-bold text-[var(--link-and-active)] hover:border-[var(--brand)]"
                    >
                      خدمات المتجر
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGo('/courses')}
                      className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)]"
                    >
                      الكورسات
                    </button>
                  </div>
                </div>
              ) : searchLoading ? (
                <div className="py-8 text-center text-sm text-[var(--text-muted)]">
                  جاري البحث في أقسام المنصة...
                </div>
              ) : searchResults.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <p className="text-sm font-bold text-[var(--ink)]">
                    مفيش نتائج مطابقة لـ «{searchQuery.trim()}»
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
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
                      className="cursor-pointer flex w-full items-center justify-between gap-3 rounded-xl border border-transparent bg-[var(--bg)] px-3.5 py-2.5 text-right hover:border-[var(--border)] hover:bg-[var(--surface-muted)] transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-bold text-[var(--ink)] truncate" dir="auto">
                          {res.title}
                        </div>
                        {res.subtitle && (
                          <div className="text-xs text-[var(--text-muted)] truncate" dir="auto">
                            {res.subtitle}
                          </div>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold border ${
                          res.accent === 'amber'
                            ? 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                            : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--link-and-active)]'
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
