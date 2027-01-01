import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { HomePage } from './pages/HomePage';

const ServicesStorePage = lazy(() =>
  import('./pages/ServicesStorePage').then((m) => ({
    default: m.ServicesStorePage,
  }))
);
const CoursesPage = lazy(() =>
  import('./pages/CoursesPage').then((m) => ({ default: m.CoursesPage }))
);
const CourseDetailPage = lazy(() =>
  import('./pages/CourseDetailPage').then((m) => ({
    default: m.CourseDetailPage,
  }))
);
const ServersCatalogPage = lazy(() =>
  import('./pages/ServersCatalogPage').then((m) => ({
    default: m.ServersCatalogPage,
  }))
);
const BrandServersPage = lazy(() =>
  import('./pages/BrandServersPage').then((m) => ({
    default: m.BrandServersPage,
  }))
);
const CoursePlayerPage = lazy(() =>
  import('./pages/CoursePlayerPage').then((m) => ({
    default: m.CoursePlayerPage,
  }))
);
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const BoardviewsBrandsPage = lazy(() =>
  import('./pages/BoardviewsBrandsPage').then((m) => ({
    default: m.BoardviewsBrandsPage,
  }))
);
const BoardviewsBrandModelsPage = lazy(() =>
  import('./pages/BoardviewsBrandModelsPage').then((m) => ({
    default: m.BoardviewsBrandModelsPage,
  }))
);
const BoardviewsModelDetailPage = lazy(() =>
  import('./pages/BoardviewsModelDetailPage').then((m) => ({
    default: m.BoardviewsModelDetailPage,
  }))
);
const BoardviewsDeviceCircuitsPage = lazy(() =>
  import('./pages/BoardviewsDeviceCircuitsPage').then((m) => ({
    default: m.BoardviewsDeviceCircuitsPage,
  }))
);
const BoardviewsCircuitSectionsPage = lazy(() =>
  import('./pages/BoardviewsCircuitSectionsPage').then((m) => ({
    default: m.BoardviewsCircuitSectionsPage,
  }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const BoardviewPartPage = lazy(() => import('./pages/BoardviewPartPage').then((m) => ({ default: m.BoardviewPartPage })));
const BoardPhotoTestPage = lazy(() =>
  import('./pages/BoardPhotoTestPage').then((m) => ({
    default: m.BoardPhotoTestPage,
  }))
);

const BoardviewViewerPage = lazy(() =>
  import('./pages/BoardviewViewerPage').then((m) => ({
    default: m.BoardviewViewerPage,
  }))
);
const TrackOrderPage = lazy(() =>
  import('./pages/TrackOrderPage').then((m) => ({
    default: m.TrackOrderPage,
  }))
);
const AdminOrdersPage = lazy(() =>
  import('./pages/AdminOrdersPage').then((m) => ({
    default: m.AdminOrdersPage,
  }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({
    default: m.LoginPage,
  }))
);
const NoAccessPage = lazy(() =>
  import('./pages/NoAccessPage').then((m) => ({
    default: m.NoAccessPage,
  }))
);
const AccountPage = lazy(() =>
  import('./pages/AccountPage').then((m) => ({
    default: m.AccountPage,
  }))
);
const AdminUsersPage = lazy(() =>
  import('./pages/AdminUsersPage').then((m) => ({
    default: m.AdminUsersPage,
  }))
);
const AdminUserPermissionsPage = lazy(() =>
  import('./pages/AdminUserPermissionsPage').then((m) => ({
    default: m.AdminUserPermissionsPage,
  }))
);
const AdminAuditPage = lazy(() =>
  import('./pages/AdminAuditPage').then((m) => ({
    default: m.AdminAuditPage,
  }))
);
const VulnerabilitiesPage = lazy(() =>
  import('./pages/VulnerabilitiesPage').then((m) => ({
    default: m.VulnerabilitiesPage,
  }))
);
const MaintenancePage = lazy(() =>
  import('./pages/MaintenancePage').then((m) => ({
    default: m.MaintenancePage,
  }))
);
const MaintenanceDetailPage = lazy(() =>
  import('./pages/MaintenanceDetailPage').then((m) => ({
    default: m.MaintenanceDetailPage,
  }))
);
const SiteVideosPage = lazy(() =>
  import('./pages/SiteVideosPage').then((m) => ({
    default: m.SiteVideosPage,
  }))
);
const SiteVideoDetailPage = lazy(() =>
  import('./pages/SiteVideoDetailPage').then((m) => ({
    default: m.SiteVideoDetailPage,
  }))
);
const IspPage = lazy(() =>
  import('./pages/IspPage').then((m) => ({
    default: m.IspPage,
  }))
);
const IspDetailPage = lazy(() =>
  import('./pages/IspDetailPage').then((m) => ({
    default: m.IspDetailPage,
  }))
);
const ProblemsPage = lazy(() =>
  import('./pages/ProblemsPage').then((m) => ({
    default: m.ProblemsPage,
  }))
);
const ProblemDetailPage = lazy(() =>
  import('./pages/ProblemDetailPage').then((m) => ({
    default: m.ProblemDetailPage,
  }))
);
const SupportedDevicesPage = lazy(() => import('./pages/SupportedDevicesPage'));
const AdminSupportedDevicesPage = lazy(
  () => import('./pages/AdminSupportedDevicesPage')
);
const ShopSystemPage = lazy(() =>
  import('./pages/ShopSystemPage').then((m) => ({
    default: m.ShopSystemPage,
  }))
);
const HowItWorksPage = lazy(() =>
  import('./pages/HowItWorksPage').then((m) => ({
    default: m.HowItWorksPage,
  }))
);

function RouteLoadingFallback({ viewer = false }: { viewer?: boolean }) {
  return (
    <div
      className={
        viewer
          ? 'fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#07100E] text-white'
          : 'mx-auto flex min-h-[50vh] max-w-7xl flex-col items-center justify-center gap-3 px-4 py-16 text-[var(--ink)]'
      }
    >
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--brand)]" />
      <p
        className={
          viewer
            ? 'text-sm font-bold text-[#B9C9C4]'
            : 'text-sm font-bold text-[var(--text-muted)]'
        }
      >
        {viewer ? 'جاري تحميل محرك عرض المخططات...' : 'جاري تحميل الصفحة...'}
      </p>
    </div>
  );
}

function getCurrentFullLocation() {
  return window.location.pathname + window.location.search;
}

export default function App() {
  const [locationStr, setLocationStr] = useState(getCurrentFullLocation);

  useEffect(() => {
    const onPopState = () => {
      setLocationStr(getCurrentFullLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback(
    (path: string, options?: { replace?: boolean }) => {
      if (path !== getCurrentFullLocation()) {
        if (options?.replace) {
          window.history.replaceState({}, '', path);
        } else {
          window.history.pushState({}, '', path);
        }
        setLocationStr(path);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const url = new URL(locationStr, window.location.origin);
  const pathname = url.pathname;
  const searchParams = url.searchParams;
  const isViewerRoute = pathname.startsWith('/boardviews/viewer/');
  const isPhotoTestRoute = pathname === '/photo-test' || pathname === '/photo-test/';
  const isBareRoute = isViewerRoute || isPhotoTestRoute;

  const renderPage = () => {
    if (pathname === '/' || pathname === '') {
      return <HomePage onNavigate={navigate} />;
    }
    if (pathname === '/services') {
      const secParam = searchParams.get('section');
      const parsedSec =
        secParam && /^\d+$/.test(secParam) ? Number(secParam) : undefined;
      const qParam = searchParams.get('q') || '';
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <ServicesStorePage
            initialSectionId={parsedSec}
            initialQuery={qParam}
            onNavigate={navigate}
          />
        </Suspense>
      );
    }
    if (pathname.startsWith('/services/')) {
      const slug = decodeURIComponent(
        pathname.replace('/services/', '').split('/')[0]
      );
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <ServicesStorePage sectionSlug={slug} onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/vulnerabilities' || pathname === '/vulnerabilities/') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <VulnerabilitiesPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/maintenance' || pathname === '/maintenance/') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <MaintenancePage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname.startsWith('/maintenance/')) {
      const slug = decodeURIComponent(
        pathname.replace('/maintenance/', '').split('/')[0] || ''
      );
      if (slug) {
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <MaintenanceDetailPage slug={slug} onNavigate={navigate} />
          </Suspense>
        );
      }
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <MaintenancePage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/supported-devices' || pathname === '/supported-devices/') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <SupportedDevicesPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/shop-system' || pathname === '/shop-system/') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <ShopSystemPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/how-it-works' || pathname === '/how-it-works/') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <HowItWorksPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/site-videos' || pathname === '/site-videos/') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <SiteVideosPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname.startsWith('/site-videos/')) {
      const slug = decodeURIComponent(
        pathname.replace('/site-videos/', '').split('/')[0] || ''
      );
      if (slug) {
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <SiteVideoDetailPage slug={slug} onNavigate={navigate} />
          </Suspense>
        );
      }
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <SiteVideosPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/isp' || pathname === '/isp/') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <IspPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname.startsWith('/isp/')) {
      const slug = decodeURIComponent(
        pathname.replace('/isp/', '').split('/')[0] || ''
      );
      if (slug) {
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <IspDetailPage slug={slug} onNavigate={navigate} />
          </Suspense>
        );
      }
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <IspPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/problems' || pathname === '/problems/') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <ProblemsPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname.startsWith('/problems/')) {
      const slug = decodeURIComponent(
        pathname.replace('/problems/', '').split('/')[0] || ''
      );
      if (slug) {
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <ProblemDetailPage slug={slug} onNavigate={navigate} />
          </Suspense>
        );
      }
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <ProblemsPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/courses') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <CoursesPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname.startsWith('/courses/')) {
      const slug = decodeURIComponent(
        pathname.replace('/courses/', '').split('/')[0]
      );
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <CourseDetailPage slug={slug} onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/servers') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <ServersCatalogPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname.startsWith('/servers/')) {
      const slug = decodeURIComponent(
        pathname.replace('/servers/', '').split('/')[0]
      );
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <BrandServersPage slug={slug} onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname.startsWith('/player/')) {
      const slug = decodeURIComponent(
        pathname.replace('/player/', '').split('/')[0]
      );
      const lessonParam = searchParams.get('lesson');
      const initialLessonId = lessonParam ? Number(lessonParam) : undefined;
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <CoursePlayerPage
            slug={slug}
            initialLessonId={initialLessonId}
            onNavigate={navigate}
          />
        </Suspense>
      );
    }
    if (pathname === '/login' || pathname === '/signup') {
      const nextParam = searchParams.get('next') || undefined;
      const inviteParam = searchParams.get('invite') || undefined;
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <LoginPage
            nextPath={nextParam}
            inviteToken={inviteParam}
            initialMode={pathname === '/signup' ? 'signup' : 'login'}
            onNavigate={navigate}
          />
        </Suspense>
      );
    }
    if (pathname === '/account') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <AccountPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/no-access') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <NoAccessPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/auth') {
      const redirect = searchParams.get('redirect') || undefined;
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <AuthPage redirectPath={redirect} onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/dashboard') {
      const tabParam = searchParams.get('tab') || undefined;
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <DashboardPage initialTab={tabParam} onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/about') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <AboutPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/contact') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <ContactPage />
        </Suspense>
      );
    }
    if (pathname === '/track') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <TrackOrderPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/admin/orders') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <AdminOrdersPage onNavigate={navigate} />
        </Suspense>
      );
    }
    const adminUserPermMatch = pathname.match(
      /^\/admin\/users\/([^/]+?)(?:\/permissions)?\/?$/
    );
    if (adminUserPermMatch) {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <AdminUserPermissionsPage
            userId={decodeURIComponent(adminUserPermMatch[1])}
            onNavigate={navigate}
          />
        </Suspense>
      );
    }
    if (pathname === '/admin/users' || pathname === '/admin/users/') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <AdminUsersPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/admin/audit' || pathname === '/admin/audit/') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <AdminAuditPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/admin/supported-devices' || pathname === '/admin/supported-devices/') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <AdminSupportedDevicesPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/admin' || pathname === '/admin/') {
      const tabParam = searchParams.get('tab') || undefined;
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <AdminPage initialTab={tabParam} onNavigate={navigate} />
        </Suspense>
      );
    }
    const adminTabMatch = pathname.match(
      /^\/admin\/(store_orders|boardviews|vulnerabilities|maintenance|site_videos|isp|submissions|comments|problems|store_services|store_categories|courses|lessons|brands|servers|messages)\/?$/
    );
    if (adminTabMatch) {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <AdminPage initialTab={adminTabMatch[1]} onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/boardviews' || pathname === '/boardviews/') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <BoardviewsBrandsPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname.startsWith('/boardviews/part/')) {
      const partSegments = pathname
        .replace('/boardviews/part/', '')
        .split('/')
        .filter(Boolean)
        .map((segment) => decodeURIComponent(segment));
      if (partSegments.length >= 3) {
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <BoardviewPartPage
              brandSlug={partSegments[0]}
              modelSlug={partSegments[1]}
              designator={partSegments[2]}
              onNavigate={navigate}
            />
          </Suspense>
        );
      }
    }
    if (pathname === '/photo-test' || pathname === '/photo-test/') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <BoardPhotoTestPage />
        </Suspense>
      );
    }
    if (pathname.startsWith('/boardviews/viewer/')) {
      const boardId = decodeURIComponent(
        pathname.replace('/boardviews/viewer/', '').split('/').slice(0, 2).join('/')
      );
      const sectionSlug = searchParams.get('section') || undefined;
      const compDesignator = searchParams.get('comp') || undefined;
      const netName = searchParams.get('net') || undefined;
      return (
        <Suspense fallback={<RouteLoadingFallback viewer />}>
          <BoardviewViewerPage
            boardId={boardId}
            initialSectionSlug={sectionSlug}
            initialComponentDesignator={compDesignator}
            initialNetName={netName}
            onNavigate={navigate}
          />
        </Suspense>
      );
    }
    if (pathname.startsWith('/boardviews/device/')) {
      const deviceParts = pathname
        .replace('/boardviews/device/', '')
        .split('/')
        .filter(Boolean)
        .map((segment) => decodeURIComponent(segment));
      if (deviceParts.length === 1) {
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <BoardviewsDeviceCircuitsPage
              boardId={deviceParts[0]}
              onNavigate={navigate}
            />
          </Suspense>
        );
      }
      if (deviceParts.length >= 3 && deviceParts[1] === 'circuit') {
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <BoardviewsCircuitSectionsPage
              boardId={deviceParts[0]}
              circuitSlug={deviceParts[2]}
              onNavigate={navigate}
            />
          </Suspense>
        );
      }
    }
    if (pathname.startsWith('/boardviews/')) {
      const parts = pathname
        .replace('/boardviews/', '')
        .split('/')
        .filter(Boolean)
        .map((segment) => decodeURIComponent(segment));
      if (parts.length === 1) {
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <BoardviewsBrandModelsPage
              brandSlug={parts[0]}
              onNavigate={navigate}
            />
          </Suspense>
        );
      }
      if (parts.length >= 2) {
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <BoardviewsModelDetailPage
              brandSlug={parts[0]}
              modelSlug={parts[1]}
              initialTab={searchParams.get('tab') || undefined}
              initialPartCode={searchParams.get('part') || undefined}
              onNavigate={navigate}
            />
          </Suspense>
        );
      }
    }

    return <HomePage onNavigate={navigate} />;
  };

  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <div className="se-theme-transition min-h-screen w-full min-w-0 overflow-x-clip flex flex-col bg-[var(--bg)] text-[var(--ink)]">
              {!isBareRoute && (
                <Navbar currentPath={pathname} onNavigate={navigate} />
              )}

              <main className="flex-1 min-w-0 overflow-x-clip">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={pathname}
                    initial={{ opacity: 0, y: isViewerRoute ? 0 : 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: isViewerRoute ? 0 : -6 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {renderPage()}
                  </motion.div>
                </AnimatePresence>
              </main>

              {!isBareRoute && <Footer onNavigate={navigate} />}
              {!isBareRoute && <FloatingWhatsApp />}
            </div>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
