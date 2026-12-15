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
import { MAP_LOAD_ERROR_MESSAGE, resolveMapDirectionsUrl } from './lib/map-fallback';
import { SiteLayout } from './components/layout/SiteLayout';
import {
  ButtonLink,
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
const PrivacyPage = lazy(() =>
  import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })),
);
const TermsPage = lazy(() =>
  import('./pages/TermsPage').then((m) => ({ default: m.TermsPage })),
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
          ) : normalized === '/privacy' ? (
            <PrivacyPage />
          ) : normalized === '/terms' ? (
            <TermsPage />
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

function MapFallbackBanner() {
  const { settings } = useSiteSettings();
  const directionsHref = resolveMapDirectionsUrl(settings.directionsUrl);

  return (
    <div
      role="status"
      data-testid="map-load-fallback-banner"
      className="bg-bone border-b border-line text-midnight px-4 py-2.5 text-xs md:text-sm sticky top-0 z-50 shadow-sm"
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-3">
        <span>{MAP_LOAD_ERROR_MESSAGE}</span>
        <ButtonLink
          href={directionsHref}
          target="_blank"
          rel="noopener noreferrer"
          variant="primary"
          size="sm"
        >
          Get directions
        </ButtonLink>
      </div>
    </div>
  );
}

export default function App() {
  const [mapLoadFailed, setMapLoadFailed] = useState(false);

  useEffect(() => {
    const onMapError = () => setMapLoadFailed(true);
    window.addEventListener('gmp-quota-exceeded', onMapError);
    return () => window.removeEventListener('gmp-quota-exceeded', onMapError);
  }, []);

  return (
    <RouterProvider>
      <LiveSiteSettingsProvider>
        <LiveCarsProvider>
          {mapLoadFailed ? <MapFallbackBanner /> : null}
          <AppShell />
        </LiveCarsProvider>
      </LiveSiteSettingsProvider>
    </RouterProvider>
  );
}
