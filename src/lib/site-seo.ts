import { siteConfig } from '../config/site.config';
import type { SeedCar } from '../db/seed-data';
import { serializeJsonLdSafe } from './car-seo';

export const SITE_DEFAULT_ORIGIN = 'https://mutaimotors.co.ke';
export const AUTODEALER_JSON_LD_ID = 'mutai-autodealer-json-ld';

export interface PageSeoMetadata {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website';
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  twitterCard: 'summary_large_image';
  robots: string;
  includeAutoDealerSchema: boolean;
}

export interface SitemapCarEntry {
  slug: string;
  status: SeedCar['status'];
  updatedAt?: string;
}

function normalizeOrigin(origin?: string): string {
  const candidate = (origin ?? SITE_DEFAULT_ORIGIN).trim();
  if (!candidate) return SITE_DEFAULT_ORIGIN;
  return candidate.replace(/\/+$/, '');
}

function normalizePathname(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned || '/';
}

export function getPageSeoMetadata(
  pathname: string,
  origin: string = SITE_DEFAULT_ORIGIN,
): PageSeoMetadata {
  const cleanOrigin = normalizeOrigin(origin);
  const path = normalizePathname(pathname);
  const defaultOgImage = `${cleanOrigin}/placeholders/car-front-900.webp`;

  switch (path) {
    case '/':
      return {
        title: `${siteConfig.name} — Used Cars in Nakuru, Kenya | Trusted Car Dealer`,
        description:
          'Looking for clean used cars in Nakuru? Mutai Motors is an independent car dealer in Nakuru offering inspected Toyota, Mazda, Subaru, and Honda vehicles with verified logbooks and clear KSh prices.',
        canonicalUrl: `${cleanOrigin}/`,
        ogType: 'website',
        ogTitle: `${siteConfig.name} — Quality Used Cars in Nakuru, Kenya`,
        ogDescription:
          'Mechanically inspected foreign and locally used cars in Nakuru. Verified logbooks, plain KSh pricing, and direct WhatsApp enquiries with Joseph Mutai.',
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: true,
      };

    case '/cars':
      return {
        title: `Used Cars for Sale in Nakuru | ${siteConfig.name}`,
        description:
          'Browse inspected used cars in Nakuru by make, budget, year, and mileage. Buy a Toyota in Nakuru or compare SUVs, saloons, pickups, and hybrids with verified NTSA logbooks.',
        canonicalUrl: `${cleanOrigin}/cars`,
        ogType: 'website',
        ogTitle: `Available Used Cars in Nakuru | ${siteConfig.name}`,
        ogDescription:
          'Filter inspected vehicles on our Nakuru yard by make, price in KSh, mileage, and fuel type.',
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: false,
      };

    case '/sell':
    case '/sell-or-trade-in':
      return {
        title: `Sell or Trade In Your Car in Nakuru | ${siteConfig.name}`,
        description:
          'Sell your car or trade it in for a newer vehicle in Nakuru. Send your vehicle details and photos to Joseph Mutai for an honest market valuation in KSh.',
        canonicalUrl: `${cleanOrigin}/sell`,
        ogType: 'website',
        ogTitle: `Sell or Trade In Your Car | ${siteConfig.name} Nakuru`,
        ogDescription:
          'Get a straightforward market valuation for your car in Nakuru or put it towards your next vehicle.',
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: false,
      };

    case '/finance':
      return {
        title: `Car Finance Calculator Kenya (KSh) | ${siteConfig.name} Nakuru`,
        description:
          'Estimate monthly KSh car finance repayments for used cars in Nakuru. Adjust deposit, interest rate, and loan period, then send the figures to Mutai Motors on WhatsApp.',
        canonicalUrl: `${cleanOrigin}/finance`,
        ogType: 'website',
        ogTitle: `Car Finance Calculator (KSh) | ${siteConfig.name}`,
        ogDescription:
          'Plan your deposit and monthly KSh instalments for bank asset finance or Sacco car loans in Nakuru.',
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: false,
      };

    case '/test-drive':
      return {
        title: `Book a Test Drive in Nakuru | ${siteConfig.name}`,
        description:
          'Book a test drive at Mutai Motors in Nakuru, Monday to Saturday. Inspect the car in person, check the original logbook, and drive it on local Nakuru roads.',
        canonicalUrl: `${cleanOrigin}/test-drive`,
        ogType: 'website',
        ogTitle: `Book a Test Drive in Nakuru | ${siteConfig.name}`,
        ogDescription:
          'Choose a vehicle and time slot so Joseph has the car parked out front and ready when you arrive in Nakuru.',
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: false,
      };

    case '/about':
      return {
        title: `About ${siteConfig.name} — Trusted Car Dealer in Nakuru, Kenya`,
        description:
          'Meet Joseph Mutai and see how Mutai Motors inspects every vehicle, verifies original logbooks, and helps buyers find dependable used cars in Nakuru.',
        canonicalUrl: `${cleanOrigin}/about`,
        ogType: 'website',
        ogTitle: `About ${siteConfig.name} | Independent Car Dealer in Nakuru`,
        ogDescription:
          'Plain dealing, mechanical checks on real Nakuru roads, and full NTSA TIMS transfer support from Joseph Mutai.',
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: false,
      };

    case '/contact':
      return {
        title: `Contact ${siteConfig.name} — Car Dealer in Nakuru, Kenya`,
        description:
          'Visit our Nakuru showroom, call Joseph Mutai, or chat on WhatsApp. Open Monday to Saturday 8:00 to 18:00 for car viewings, finance invoices, and trade-ins.',
        canonicalUrl: `${cleanOrigin}/contact`,
        ogType: 'website',
        ogTitle: `Contact ${siteConfig.name} in Nakuru`,
        ogDescription:
          'Call, WhatsApp, or visit our Nakuru yard Monday to Saturday from 8:00 to 18:00.',
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: true,
      };

    case '/styleguide':
      return {
        title: `Design System | ${siteConfig.name}`,
        description: `Internal design system and component reference for ${siteConfig.name}.`,
        canonicalUrl: `${cleanOrigin}/styleguide`,
        ogType: 'website',
        ogTitle: `Design System | ${siteConfig.name}`,
        ogDescription: `Internal component reference for ${siteConfig.name}.`,
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'noindex, nofollow',
        includeAutoDealerSchema: false,
      };

    default:
      return {
        title: `Page Not Found | ${siteConfig.name}`,
        description:
          'The car or page you looked for is no longer available. Browse current inspected used cars in Nakuru at Mutai Motors.',
        canonicalUrl: `${cleanOrigin}${path}`,
        ogType: 'website',
        ogTitle: `Page Not Found | ${siteConfig.name}`,
        ogDescription: 'Browse currently available inspected used cars in Nakuru at Mutai Motors.',
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'noindex, nofollow',
        includeAutoDealerSchema: false,
      };
  }
}

export function buildAutoDealerJsonLd(
  origin: string = SITE_DEFAULT_ORIGIN,
): Record<string, unknown> {
  const cleanOrigin = normalizeOrigin(origin);
  return {
    '@context': 'https://schema.org',
    '@type': 'AutoDealer',
    '@id': `${cleanOrigin}/#autodealer`,
    name: siteConfig.name,
    description: siteConfig.aboutBlurb,
    url: `${cleanOrigin}/`,
    image: `${cleanOrigin}/placeholders/car-front-900.webp`,
    telephone: siteConfig.phone,
    email: siteConfig.email,
    priceRange: 'KSh 800,000 - KSh 6,500,000',
    currenciesAccepted: 'KES',
    founder: {
      '@type': 'Person',
      name: siteConfig.owner,
    },
    address: {
      '@type': 'PostalAddress',
      streetAddress: siteConfig.address,
      addressLocality: siteConfig.city,
      addressRegion: 'Nakuru County',
      addressCountry: 'KE',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: siteConfig.coordinates.lat,
      longitude: siteConfig.coordinates.lng,
    },
    areaServed: [
      { '@type': 'City', name: 'Nakuru' },
      { '@type': 'City', name: 'Naivasha' },
      { '@type': 'City', name: 'Eldoret' },
      { '@type': 'Country', name: 'Kenya' },
    ],
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
        ],
        opens: '08:00',
        closes: '18:00',
      },
    ],
    sameAs: siteConfig.socialLinks.map((item) => item.href),
  };
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function removeAutoDealerJsonLd(): void {
  if (typeof document === 'undefined') return;
  const script = document.getElementById(AUTODEALER_JSON_LD_ID);
  if (script) {
    script.remove();
  }
}

export function applyPageSeo(seo: PageSeoMetadata, origin: string = SITE_DEFAULT_ORIGIN): void {
  if (typeof document === 'undefined') return;

  document.title = seo.title;
  upsertMeta('name', 'description', seo.description);
  upsertMeta('name', 'robots', seo.robots);
  upsertMeta('property', 'og:type', seo.ogType);
  upsertMeta('property', 'og:site_name', siteConfig.name);
  upsertMeta('property', 'og:locale', 'en_KE');
  upsertMeta('property', 'og:title', seo.ogTitle);
  upsertMeta('property', 'og:description', seo.ogDescription);
  upsertMeta('property', 'og:url', seo.canonicalUrl);
  upsertMeta('property', 'og:image', seo.ogImage);
  upsertMeta('name', 'twitter:card', seo.twitterCard);
  upsertMeta('name', 'twitter:title', seo.ogTitle);
  upsertMeta('name', 'twitter:description', seo.ogDescription);
  upsertMeta('name', 'twitter:image', seo.ogImage);
  upsertCanonical(seo.canonicalUrl);

  if (seo.includeAutoDealerSchema) {
    let script = document.getElementById(AUTODEALER_JSON_LD_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = AUTODEALER_JSON_LD_ID;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = serializeJsonLdSafe(buildAutoDealerJsonLd(origin));
  } else {
    removeAutoDealerJsonLd();
  }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatSitemapDate(iso?: string): string {
  if (!iso) return new Date().toISOString().slice(0, 10);
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return parsed.toISOString().slice(0, 10);
}

const STATIC_SITEMAP_ROUTES: Array<{ path: string; changefreq: string; priority: string }> = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/cars', changefreq: 'daily', priority: '0.9' },
  { path: '/sell', changefreq: 'monthly', priority: '0.7' },
  { path: '/finance', changefreq: 'monthly', priority: '0.7' },
  { path: '/test-drive', changefreq: 'monthly', priority: '0.7' },
  { path: '/about', changefreq: 'monthly', priority: '0.6' },
  { path: '/contact', changefreq: 'monthly', priority: '0.7' },
];

export function buildSitemapXml(
  origin: string,
  cars: SitemapCarEntry[],
  fallbackDate?: string,
): string {
  const cleanOrigin = normalizeOrigin(origin);
  const today = formatSitemapDate(fallbackDate);

  const staticEntries = STATIC_SITEMAP_ROUTES.map(
    (route) => `  <url>
    <loc>${escapeXml(`${cleanOrigin}${route.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`,
  );

  const seenSlugs = new Set<string>();
  const carEntries = cars
    .filter((car) => car.status === 'available' || car.status === 'arriving')
    .filter((car) => {
      if (!car.slug || seenSlugs.has(car.slug)) return false;
      seenSlugs.add(car.slug);
      return true;
    })
    .map(
      (car) => `  <url>
    <loc>${escapeXml(`${cleanOrigin}/cars/${encodeURIComponent(car.slug)}`)}</loc>
    <lastmod>${formatSitemapDate(car.updatedAt)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`,
    );

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...staticEntries,
    ...carEntries,
    '</urlset>',
    '',
  ].join('\n');
}
