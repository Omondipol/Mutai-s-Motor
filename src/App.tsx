import React, { Suspense, lazy, useEffect, useState } from 'react';
import { LiveCarsProvider } from './lib/live-cars';
import { LiveSiteSettingsProvider, useSiteSettings } from './lib/live-site-settings';
import { RouterProvider, useRouter } from './lib/router';
import { getPageSkeletonVariant, getRouteTransitionKey } from './lib/scroll-helpers';
import {
  applyPageSeo,
  getPageSeoMetadata,
  removeAutoDealerJsonLd,
  SITE_DEFAULT_ORIGIN,
} from './lib/site-seo';
import { SiteLayout } from './components/layout/SiteLayout';
import {
  CarDetailSkeleton,
  CarsCatalogueSkeleton,
  ContentPageSkeleton,
} from './components/ui';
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
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
const AdminApp = lazy(() => import('./pages/AdminApp').then((m) => ({ default: m.AdminApp })));

function PageLoadingFallback({ pathname }: { pathname: string }) {
  const variant = getPageSkeletonVariant(pathname);
  if (variant === 'cars') {
    return <CarsCatalogueSkeleton />;
  }
  if (variant === 'car-detail') {
    return <CarDetailSkeleton />;
  }
  return <ContentPageSkeleton />;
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
  const { settings } = useSiteSettings();
  const normalized = getRouteTransitionKey(pathname);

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
    const seo = getPageSeoMetadata(normalized, origin, settings);
    applyPageSeo(seo, origin, settings);
  }, [normalized, settings]);

  return (
    <div key={normalized} data-testid="route-transition-view" className="mm-route-enter">
      {normalized === '/' ? (
        <HomePage />
      ) : (
        <Suspense fallback={<PageLoadingFallback pathname={normalized} />}>
          {normalized === '/cars' ? (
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
      )}
    </div>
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
      <LiveSiteSettingsProvider>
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
      </LiveSiteSettingsProvider>
    </RouterProvider>
  );
}
