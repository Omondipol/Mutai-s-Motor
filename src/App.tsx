import React, { useEffect, useState } from 'react';
import { siteConfig } from './config/site.config';
import { LiveCarsProvider } from './lib/live-cars';
import { RouterProvider, useRouter } from './lib/router';
import { SiteLayout } from './components/layout/SiteLayout';
import { HomePage } from './pages/HomePage';
import { CarsPage } from './pages/CarsPage';
import { StyleguidePage } from './pages/StyleguidePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { CarDetailPage } from './pages/CarDetailPage';
import { ContactPage } from './pages/ContactPage';
import { FinancePage } from './pages/FinancePage';
import { SellTradeInPage } from './pages/SellTradeInPage';
import { TestDrivePage } from './pages/TestDrivePage';
import { SectionStubPage } from './pages/SectionStubPage';
import { AdminApp } from './pages/AdminApp';

function RouteView() {
  const { pathname } = useRouter();
  const normalized = pathname.replace(/\/+$/, '') || '/';

  useEffect(() => {
    const titles: Record<string, string> = {
      '/': `${siteConfig.name} — Quality Pre-Owned Cars in Nakuru, Kenya`,
      '/cars': `Available Cars | ${siteConfig.name}`,
      '/sell': `Sell or Trade In Your Car | ${siteConfig.name}`,
      '/sell-or-trade-in': `Sell or Trade In Your Car | ${siteConfig.name}`,
      '/finance': `Car Finance Calculator | ${siteConfig.name}`,
      '/test-drive': `Book a Test Drive | ${siteConfig.name}`,
      '/about': `About Us | ${siteConfig.name}`,
      '/contact': `Contact Joseph Mutai | ${siteConfig.name}`,
      '/styleguide': `Styleguide | ${siteConfig.name}`,
    };

    if (titles[normalized]) {
      document.title = titles[normalized];
    } else if (!/^\/cars\/[^/]+$/.test(normalized)) {
      document.title = `This page has found a new owner | ${siteConfig.name}`;
    }
  }, [normalized]);

  if (normalized === '/') {
    return <HomePage />;
  }
  if (normalized === '/styleguide') {
    return <StyleguidePage />;
  }
  if (normalized === '/cars') {
    return <CarsPage />;
  }
  if (/^\/cars\/([^/]+)$/.test(normalized)) {
    const slug = normalized.replace('/cars/', '');
    return <CarDetailPage slug={slug} />;
  }
  if (normalized === '/sell' || normalized === '/sell-or-trade-in') {
    return <SellTradeInPage />;
  }
  if (normalized === '/finance') {
    return <FinancePage />;
  }
  if (normalized === '/test-drive') {
    return <TestDrivePage />;
  }
  if (normalized === '/about') {
    return <SectionStubPage section="about" />;
  }
  if (normalized === '/contact') {
    return <ContactPage />;
  }

  return <NotFoundPage />;
}

function AppShell() {
  const { pathname } = useRouter();
  const normalized = pathname.replace(/\/+$/, '') || '/';

  if (normalized === '/admin' || normalized.startsWith('/admin/')) {
    return <AdminApp />;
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
