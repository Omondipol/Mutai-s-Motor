import React, { Suspense, lazy, useEffect, useState } from 'react';
import { LiveCarsProvider } from './lib/live-cars';
import { RouterProvider, useRouter } from './lib/router';
import {
  applyPageSeo,
  getPageSeoMetadata,
  removeAutoDealerJsonLd,
  SITE_DEFAULT_ORIGIN,
} from './lib/site-seo';
import { SiteLayout } from './components/layout/SiteLayout';
import { Container, Skeleton } from './components/ui';
import { HomePage } from './pages/HomePage';

// Code-split secondary routes and the dealer admin area to keep initial mobile load light
const CarsPage = lazy(() => import('./pages/CarsPage').then((m) => ({ default: m.CarsPage })));
const CarDetailPage = lazy(() =>
  import('./pages/CarDetailPage').then((m) => ({ default: m.CarDetailPage })),
);
const SellTradeInPage = lazy(() =>
  import('./pages/SellTradeInPage').then((m) => ({ default: m.SellTradeInPage })),
);
const FinancePage = lazy(() =>
  import('./pages/FinancePage').then((m) => ({ default: m.FinancePage })),
);
const TestDrivePage = lazy(() =>
  import('./pages/TestDrivePage').then((m) => ({ default: m.TestDrivePage })),
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })),
);
const StyleguidePage = lazy(() =>
  import('./pages/StyleguidePage').then((m) => ({ default: m.StyleguidePage })),
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
const AdminApp = lazy(() => import('./pages/AdminApp').then((m) => ({ default: m.AdminApp })));

function PageLoadingFallback() {
  return (
    <div className="bg-bone py-14" aria-busy="true" aria-label="Loading page">
      <Container className="space-y-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-full max-w-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-4">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full hidden lg:block" />
        </div>
      </Container>
    </div>
  );
}

function AdminLoadingFallback() {
  return (
    <div
      className="min-h-screen bg-midnight text-bone flex items-center justify-center p-6"
      aria-busy="true"
    >
      <p className="text-sm text-steel">Loading Mutai Motors admin...</p>
    </div>
  );
}

function RouteView() {
  const { pathname } = useRouter();
  const normalized = pathname.replace(/\/+$/, '') || '/';

  useEffect(() => {
    const isCarDetailRoute = /^\/cars\/[^/]+$/.test(normalized);
    if (isCarDetailRoute) {
      removeAutoDealerJsonLd();
      return;
    }

    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : SITE_DEFAULT_ORIGIN;
    const seo = getPageSeoMetadata(normalized, origin);
    applyPageSeo(seo, origin);
  }, [normalized]);

  if (normalized === '/') {
    return <HomePage />;
  }

  return (
    <Suspense fallback={<PageLoadingFallback />}>
      {normalized === '/styleguide' ? (
        <StyleguidePage />
      ) : normalized === '/cars' ? (
        <CarsPage />
      ) : /^\/cars\/([^/]+)$/.test(normalized) ? (
        <CarDetailPage slug={normalized.replace('/cars/', '')} />
      ) : normalized === '/sell' || normalized === '/sell-or-trade-in' ? (
        <SellTradeInPage />
      ) : normalized === '/finance' ? (
        <FinancePage />
      ) : normalized === '/test-drive' ? (
        <TestDrivePage />
      ) : normalized === '/about' ? (
        <AboutPage />
      ) : normalized === '/contact' ? (
        <ContactPage />
      ) : (
        <NotFoundPage />
      )}
    </Suspense>
  );
}

function AppShell() {
  const { pathname } = useRouter();
  const normalized = pathname.replace(/\/+$/, '') || '/';

  if (normalized === '/admin' || normalized.startsWith('/admin/')) {
    return (
      <Suspense fallback={<AdminLoadingFallback />}>
        <AdminApp />
      </Suspense>
    );
  }

  return (
    <SiteLayout>
      <RouteView />
    </SiteLayout>
  );
}

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  return (
    <RouterProvider>
      <LiveCarsProvider>
        {mapsQuotaExceeded ? (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        ) : null}
        <AppShell />
      </LiveCarsProvider>
    </RouterProvider>
  );
}
