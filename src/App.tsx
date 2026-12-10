import React, { useEffect } from 'react';
import { siteConfig } from './config/site.config';
import { RouterProvider, useRouter } from './lib/router';
import { SiteLayout } from './components/layout/SiteLayout';
import { HomeShellPage } from './pages/HomeShellPage';
import { StyleguidePage } from './pages/StyleguidePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { CarDetailStubPage } from './pages/CarDetailStubPage';
import { SectionStubPage } from './pages/SectionStubPage';

function RouteView() {
  const { pathname } = useRouter();
  const normalized = pathname.replace(/\/+$/, '') || '/';

  useEffect(() => {
    const titles: Record<string, string> = {
      '/': `${siteConfig.name} — Quality Pre-Owned Cars in Nakuru, Kenya`,
      '/cars': `Available Cars | ${siteConfig.name}`,
      '/sell-or-trade-in': `Sell or Trade In | ${siteConfig.name}`,
      '/finance': `Car Finance | ${siteConfig.name}`,
      '/about': `About Us | ${siteConfig.name}`,
      '/contact': `Contact | ${siteConfig.name}`,
      '/styleguide': `Styleguide | ${siteConfig.name}`,
    };

    if (titles[normalized]) {
      document.title = titles[normalized];
    } else if (/^\/cars\/[^/]+$/.test(normalized)) {
      document.title = `Vehicle Details | ${siteConfig.name}`;
    } else {
      document.title = `This page has found a new owner | ${siteConfig.name}`;
    }
  }, [normalized]);

  if (normalized === '/') {
    return <HomeShellPage />;
  }
  if (normalized === '/styleguide') {
    return <StyleguidePage />;
  }
  if (normalized === '/cars') {
    return <SectionStubPage section="cars" />;
  }
  if (/^\/cars\/([^/]+)$/.test(normalized)) {
    const slug = normalized.replace('/cars/', '');
    return <CarDetailStubPage slug={slug} />;
  }
  if (normalized === '/sell-or-trade-in') {
    return <SectionStubPage section="sell-or-trade-in" />;
  }
  if (normalized === '/finance') {
    return <SectionStubPage section="finance" />;
  }
  if (normalized === '/about') {
    return <SectionStubPage section="about" />;
  }
  if (normalized === '/contact') {
    return <SectionStubPage section="contact" />;
  }

  return <NotFoundPage />;
}

export default function App() {
  return (
    <RouterProvider>
      <SiteLayout>
        <RouteView />
      </SiteLayout>
    </RouterProvider>
  );
}
