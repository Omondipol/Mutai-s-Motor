import type { SeedCar } from '../db/seed-data.ts';
import { serializeJsonLdSafe } from './car-seo.ts';
import { DEFAULT_SITE_SETTINGS, isSafeHttpUrl, type SiteSettings } from './site-settings-schema.ts';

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
  settings: SiteSettings = DEFAULT_SITE_SETTINGS,
): PageSeoMetadata {
  const cleanOrigin = normalizeOrigin(origin);
  const path = normalizePathname(pathname);
  const defaultOgImage = `${cleanOrigin}/placeholders/car-front-900.webp`;

  switch (path) {
    case '/':
      return {
        title: `${settings.name} — Used Cars in ${settings.city}, ${settings.country} | Trusted Car Dealer`,
        description: `Looking for clean used cars in ${settings.city}? ${settings.name} is an independent car dealer in ${settings.city} offering inspected Toyota, Mazda, Subaru, and Honda vehicles with verified logbooks and clear KSh prices.`,
        canonicalUrl: `${cleanOrigin}/`,
        ogType: 'website',
        ogTitle: `${settings.name} — Quality Used Cars in ${settings.city}, ${settings.country}`,
        ogDescription: `Mechanically inspected foreign and locally used cars in ${settings.city}. Verified logbooks, plain KSh pricing, and direct WhatsApp enquiries with ${settings.owner}.`,
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: true,
      };

    case '/cars':
      return {
        title: `Used Cars for Sale in ${settings.city} | ${settings.name}`,
        description: `Browse inspected used cars in ${settings.city} by make, budget, year, and mileage. Compare SUVs, saloons, pickups, and hybrids with verified NTSA logbooks.`,
        canonicalUrl: `${cleanOrigin}/cars`,
        ogType: 'website',
        ogTitle: `Available Used Cars in ${settings.city} | ${settings.name}`,
        ogDescription: `Filter inspected vehicles on our ${settings.city} yard by make, price in KSh, mileage, and fuel type.`,
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: false,
      };

    case '/sell':
    case '/sell-or-trade-in':
      return {
        title: `Sell or Trade In Your Car in ${settings.city} | ${settings.name}`,
        description: `Sell your car or trade it in for a newer vehicle in ${settings.city}. Send your vehicle details and photos to ${settings.owner} for an honest market valuation in KSh.`,
        canonicalUrl: `${cleanOrigin}/sell`,
        ogType: 'website',
        ogTitle: `Sell or Trade In Your Car | ${settings.name} ${settings.city}`,
        ogDescription: `Get a straightforward market valuation for your car in ${settings.city} or put it towards your next vehicle.`,
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: false,
      };

    case '/finance':
      return {
        title: `Car Finance Calculator ${settings.country} (KSh) | ${settings.name} ${settings.city}`,
        description: `Estimate monthly KSh car finance repayments for used cars in ${settings.city}. Adjust deposit, interest rate, and loan period, then send the figures to ${settings.name} on WhatsApp.`,
        canonicalUrl: `${cleanOrigin}/finance`,
        ogType: 'website',
        ogTitle: `Car Finance Calculator (KSh) | ${settings.name}`,
        ogDescription: `Plan your deposit and monthly KSh instalments for bank asset finance or Sacco car loans in ${settings.city}.`,
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: false,
      };

    case '/test-drive':
      return {
        title: `Book a Test Drive in ${settings.city} | ${settings.name}`,
        description: `Book a test drive at ${settings.name} in ${settings.city} (${settings.hours.summary}). Inspect the car in person, check the original logbook, and drive it on local roads.`,
        canonicalUrl: `${cleanOrigin}/test-drive`,
        ogType: 'website',
        ogTitle: `Book a Test Drive in ${settings.city} | ${settings.name}`,
        ogDescription: `Choose a vehicle and time slot so ${settings.owner} has the car parked out front and ready when you arrive in ${settings.city}.`,
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: false,
      };

    case '/about':
      return {
        title: `About ${settings.name} — Trusted Car Dealer in ${settings.city}, ${settings.country}`,
        description: `Meet ${settings.owner} and see how ${settings.name} inspects every vehicle, verifies original logbooks, and helps buyers find dependable used cars in ${settings.city}.`,
        canonicalUrl: `${cleanOrigin}/about`,
        ogType: 'website',
        ogTitle: `About ${settings.name} | Independent Car Dealer in ${settings.city}`,
        ogDescription: `Plain dealing, mechanical checks on local roads, and full NTSA TIMS transfer support from ${settings.owner}.`,
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: false,
      };

    case '/contact':
      return {
        title: `Contact ${settings.name} — Car Dealer in ${settings.city}, ${settings.country}`,
        description: `Visit our ${settings.city} showroom (${settings.address}), call ${settings.owner} on ${settings.phoneDisplay}, or chat on WhatsApp. ${settings.hours.weekdays}.`,
        canonicalUrl: `${cleanOrigin}/contact`,
        ogType: 'website',
        ogTitle: `Contact ${settings.name} in ${settings.city}`,
        ogDescription: `Call ${settings.phoneDisplay}, WhatsApp, or visit our ${settings.city} yard (${settings.hours.summary}).`,
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: true,
      };

    case '/privacy':
      return {
        title: `Privacy Policy | ${settings.name} ${settings.city}`,
        description: `Read how ${settings.name} in ${settings.city} collects, uses, and protects your enquiry, test-drive, and trade-in details under Kenya's Data Protection Act, 2019.`,
        canonicalUrl: `${cleanOrigin}/privacy`,
        ogType: 'website',
        ogTitle: `Privacy Policy | ${settings.name}`,
        ogDescription: `How ${settings.name} handles personal information under Kenya's Data Protection Act, 2019.`,
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: false,
      };

    case '/terms':
      return {
        title: `Terms of Use | ${settings.name} ${settings.city}`,
        description: `Terms for browsing used cars, requesting finance estimates, reserving vehicles, and arranging test drives with ${settings.name} in ${settings.city}, ${settings.country}.`,
        canonicalUrl: `${cleanOrigin}/terms`,
        ogType: 'website',
        ogTitle: `Terms of Use | ${settings.name}`,
        ogDescription: `Website terms of use for ${settings.name} in ${settings.city}, ${settings.country}.`,
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'index, follow',
        includeAutoDealerSchema: false,
      };

    default:
      return {
        title: `Page Not Found | ${settings.name}`,
        description: `The car or page you looked for is no longer available. Browse current inspected used cars in ${settings.city} at ${settings.name}.`,
        canonicalUrl: `${cleanOrigin}${path}`,
        ogType: 'website',
        ogTitle: `Page Not Found | ${settings.name}`,
        ogDescription: `Browse currently available inspected used cars in ${settings.city} at ${settings.name}.`,
        ogImage: defaultOgImage,
        twitterCard: 'summary_large_image',
        robots: 'noindex, nofollow',
        includeAutoDealerSchema: false,
      };
  }
}

export function buildAutoDealerJsonLd(
  origin: string = SITE_DEFAULT_ORIGIN,
  settings: SiteSettings = DEFAULT_SITE_SETTINGS,
): Record<string, unknown> {
  const cleanOrigin = normalizeOrigin(origin);
  return {
    '@context': 'https://schema.org',
    '@type': 'AutoDealer',
    '@id': `${cleanOrigin}/#autodealer`,
    name: settings.name,
    description: settings.aboutBlurb,
    url: `${cleanOrigin}/`,
    image: `${cleanOrigin}/placeholders/car-front-900.webp`,
    telephone: settings.phone,
    email: settings.email,
    priceRange: 'KSh 800,000 - KSh 6,500,000',
    currenciesAccepted: 'KES',
    founder: {
      '@type': 'Person',
      name: settings.owner,
    },
    address: {
      '@type': 'PostalAddress',
      streetAddress: settings.address,
      addressLocality: settings.city,
      addressRegion: `${settings.city} County`,
      addressCountry: 'KE',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: settings.coordinates.lat,
      longitude: settings.coordinates.lng,
    },
    areaServed: [
      { '@type': 'City', name: settings.city },
      { '@type': 'City', name: 'Naivasha' },
      { '@type': 'City', name: 'Eldoret' },
      { '@type': 'Country', name: settings.country },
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
    sameAs: settings.socialLinks
      .map((item) => item.href)
      .filter((href) => isSafeHttpUrl(href)),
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

export function applyPageSeo(
  seo: PageSeoMetadata,
  origin: string = SITE_DEFAULT_ORIGIN,
  settings: SiteSettings = DEFAULT_SITE_SETTINGS,
): void {
  if (typeof document === 'undefined') return;

  document.title = seo.title;
  upsertMeta('name', 'description', seo.description);
  upsertMeta('name', 'robots', seo.robots);
  upsertMeta('property', 'og:type', seo.ogType);
  upsertMeta('property', 'og:site_name', settings.name);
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
    script.textContent = serializeJsonLdSafe(buildAutoDealerJsonLd(origin, settings));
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
  { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
  { path: '/terms', changefreq: 'yearly', priority: '0.3' },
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
