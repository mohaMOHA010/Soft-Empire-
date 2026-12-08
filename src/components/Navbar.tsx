import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';
import { ServiceCategoryIcon, STORE_SECTION_CARDS } from './ServiceIcon';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

const NAV_LINKS = [
  { label: 'الرئيسية', path: '/' },
  { label: 'الثغرات', path: '/vulnerabilities' },
  { label: 'الكورسات', path: '/courses' },
  { label: 'السيرفرات', path: '/servers' },
  { label: 'المخططات', path: '/boardviews' },
  { label: 'من نحن', path: '/about' },
  { label: 'تواصل معنا', path: '/contact' },
];

export function Navbar({ currentPath, onNavigate }: NavbarProps) {
  const { dbUser, firebaseUser } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);
  const megaContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        megaContainerRef.current &&
        !megaContainerRef.current.contains(e.target as Node)
      ) {
        setMegaOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleGo = (path: string) => {
    setMobileOpen(false);
    setMegaOpen(false);
    onNavigate(path);
  };

  const isActive = (path: string) => {
    if (path === '/') return currentPath === '/';
    return currentPath.startsWith(path);
  };

  const servicesActive = currentPath.startsWith('/services');

  return (
    <header className="sticky top-0 z-50 border-b border-sky-400/15 bg-[#0A0E1A]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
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
          className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium"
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

        {/* Zone 3: 1 primary action (desktop) + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          {firebaseUser ? (
            <button
              type="button"
              onClick={() => handleGo('/dashboard')}
              className="hidden md:inline-flex cursor-pointer items-center justify-center whitespace-nowrap shrink-0 rounded-xl bg-[#2F6BFF] px-4 py-2 text-sm font-semibold text-white shadow-[0_0_20px_-4px_rgba(47,107,255,0.7)] hover:bg-[#2558DB] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {dbUser?.role === 'admin' ? 'لوحة الطالب والإدارة' : 'لوحة الطالب'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleGo('/auth')}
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
            {firebaseUser ? (
              <>
                <button
                  type="button"
                  onClick={() => handleGo('/dashboard')}
                  className="block w-full rounded-xl bg-[#2F6BFF] px-4 py-3 text-center text-sm font-semibold text-white"
                >
                  لوحة الطالب وطلباتي
                </button>
                {dbUser?.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => handleGo('/admin')}
                    className="block w-full rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-3 text-center text-sm font-semibold text-cyan-300"
                  >
                    لوحة الإدارة
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleGo('/auth')}
                className="block w-full rounded-xl bg-[#2F6BFF] px-4 py-3 text-center text-sm font-semibold text-white"
              >
                تسجيل الدخول / حساب جديد
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
