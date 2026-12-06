import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { HomePage } from './pages/HomePage';
import { CoursesPage } from './pages/CoursesPage';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { ServersCatalogPage } from './pages/ServersCatalogPage';
import { BrandServersPage } from './pages/BrandServersPage';
import { CoursePlayerPage } from './pages/CoursePlayerPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { ServicesStorePage } from './pages/ServicesStorePage';
import { BoardviewsBrandsPage } from './pages/BoardviewsBrandsPage';
import { BoardviewsBrandModelsPage } from './pages/BoardviewsBrandModelsPage';
import { BoardviewsModelDetailPage } from './pages/BoardviewsModelDetailPage';
import { BoardviewsDeviceCircuitsPage } from './pages/BoardviewsDeviceCircuitsPage';
import { BoardviewsCircuitSectionsPage } from './pages/BoardviewsCircuitSectionsPage';

const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const BoardviewViewerPage = lazy(() =>
  import('./pages/BoardviewViewerPage').then((m) => ({
    default: m.BoardviewViewerPage,
  }))
);

function RouteLoadingFallback({ viewer = false }: { viewer?: boolean }) {
  return (
    <div
      className={
        viewer
          ? 'fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#05070E] text-white'
          : 'mx-auto flex min-h-[50vh] max-w-7xl flex-col items-center justify-center gap-3 px-4 py-16 text-white'
      }
    >
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#2F6BFF]/30 border-t-[#22D3EE]" />
      <p className="text-sm font-bold text-slate-300">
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

  const navigate = useCallback((path: string) => {
    if (path !== getCurrentFullLocation()) {
      window.history.pushState({}, '', path);
      setLocationStr(path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const url = new URL(locationStr, window.location.origin);
  const pathname = url.pathname;
  const searchParams = url.searchParams;
  const isViewerRoute = pathname.startsWith('/boardviews/viewer/');

  const renderPage = () => {
    if (pathname === '/' || pathname === '') {
      return <HomePage onNavigate={navigate} />;
    }
    if (pathname === '/services') {
      return <ServicesStorePage onNavigate={navigate} />;
    }
    if (pathname.startsWith('/services/')) {
      const slug = decodeURIComponent(
        pathname.replace('/services/', '').split('/')[0]
      );
      return <ServicesStorePage sectionSlug={slug} onNavigate={navigate} />;
    }
    if (pathname === '/courses') {
      return <CoursesPage onNavigate={navigate} />;
    }
    if (pathname.startsWith('/courses/')) {
      const slug = decodeURIComponent(
        pathname.replace('/courses/', '').split('/')[0]
      );
      return <CourseDetailPage slug={slug} onNavigate={navigate} />;
    }
    if (pathname === '/servers') {
      return <ServersCatalogPage onNavigate={navigate} />;
    }
    if (pathname.startsWith('/servers/')) {
      const slug = decodeURIComponent(
        pathname.replace('/servers/', '').split('/')[0]
      );
      return <BrandServersPage slug={slug} onNavigate={navigate} />;
    }
    if (pathname.startsWith('/player/')) {
      const slug = decodeURIComponent(
        pathname.replace('/player/', '').split('/')[0]
      );
      const lessonParam = searchParams.get('lesson');
      const initialLessonId = lessonParam ? Number(lessonParam) : undefined;
      return (
        <CoursePlayerPage
          slug={slug}
          initialLessonId={initialLessonId}
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/auth') {
      const redirect = searchParams.get('redirect') || undefined;
      return <AuthPage redirectPath={redirect} onNavigate={navigate} />;
    }
    if (pathname === '/dashboard') {
      const tabParam = searchParams.get('tab') || undefined;
      return <DashboardPage initialTab={tabParam} onNavigate={navigate} />;
    }
    if (pathname === '/about') {
      return <AboutPage onNavigate={navigate} />;
    }
    if (pathname === '/contact') {
      return <ContactPage />;
    }
    if (pathname === '/admin') {
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <AdminPage onNavigate={navigate} />
        </Suspense>
      );
    }
    if (pathname === '/boardviews' || pathname === '/boardviews/') {
      return <BoardviewsBrandsPage onNavigate={navigate} />;
    }
    if (pathname.startsWith('/boardviews/viewer/')) {
      const boardId = decodeURIComponent(
        pathname.replace('/boardviews/viewer/', '').split('/')[0]
      );
      const sectionSlug = searchParams.get('section') || undefined;
      const compDesignator = searchParams.get('comp') || undefined;
      return (
        <Suspense fallback={<RouteLoadingFallback viewer />}>
          <BoardviewViewerPage
            boardId={boardId}
            initialSectionSlug={sectionSlug}
            initialComponentDesignator={compDesignator}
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
          <BoardviewsDeviceCircuitsPage
            boardId={deviceParts[0]}
            onNavigate={navigate}
          />
        );
      }
      if (deviceParts.length >= 3 && deviceParts[1] === 'circuit') {
        return (
          <BoardviewsCircuitSectionsPage
            boardId={deviceParts[0]}
            circuitSlug={deviceParts[2]}
            onNavigate={navigate}
          />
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
          <BoardviewsBrandModelsPage
            brandSlug={parts[0]}
            onNavigate={navigate}
          />
        );
      }
      if (parts.length >= 2) {
        return (
          <BoardviewsModelDetailPage
            brandSlug={parts[0]}
            modelSlug={parts[1]}
            onNavigate={navigate}
          />
        );
      }
    }

    return <HomePage onNavigate={navigate} />;
  };

  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <ToastProvider>
          <div className="min-h-screen flex flex-col bg-[#0A0E1A] text-slate-100">
            {!isViewerRoute && (
              <Navbar currentPath={pathname} onNavigate={navigate} />
            )}

            <main className="flex-1">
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

            {!isViewerRoute && <Footer onNavigate={navigate} />}
            {!isViewerRoute && <FloatingWhatsApp />}
          </div>
        </ToastProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
