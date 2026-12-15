import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SEED_CARS } from '../db/seed-data';
import {
  buildAutoDealerJsonLd,
  buildSitemapXml,
  getPageSeoMetadata,
  SITE_DEFAULT_ORIGIN,
} from './site-seo';
import {
  buildCfBeaconConfig,
  isValidCfAnalyticsToken,
  shouldTrackPath,
} from './analytics';

function hexToRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = hexToRelativeLuminance(fgHex);
  const l2 = hexToRelativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('Block 10 — SEO metadata, sitemap, AutoDealer schema, analytics & WCAG contrast', () => {
  it('provides unique titles, meta descriptions, canonical URLs, and OG/Twitter metadata for every public page', () => {
    const publicRoutes = ['/', '/cars', '/sell', '/finance', '/test-drive', '/about', '/contact', '/privacy', '/terms'];
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    const canonicals = new Set<string>();

    for (const route of publicRoutes) {
      const seo = getPageSeoMetadata(route, SITE_DEFAULT_ORIGIN);
      assert.ok(seo.title.length >= 25 && seo.title.length <= 75, `Title length check failed for ${route}: ${seo.title}`);
      assert.ok(seo.description.length >= 90 && seo.description.length <= 210, `Description length check failed for ${route}`);
      assert.ok(seo.canonicalUrl.startsWith(SITE_DEFAULT_ORIGIN), `Canonical must start with origin for ${route}`);
      assert.equal(seo.robots, 'index, follow', `Public route ${route} should be indexable`);
      assert.equal(seo.twitterCard, 'summary_large_image');
      assert.ok(seo.ogImage.endsWith('.webp'), `OG image should be set for ${route}`);

      assert.ok(!titles.has(seo.title), `Duplicate title on ${route}`);
      assert.ok(!descriptions.has(seo.description), `Duplicate description on ${route}`);
      assert.ok(!canonicals.has(seo.canonicalUrl), `Duplicate canonical on ${route}`);
      titles.add(seo.title);
      descriptions.add(seo.description);
      canonicals.add(seo.canonicalUrl);
    }

    assert.equal(getPageSeoMetadata('/', SITE_DEFAULT_ORIGIN).includeAutoDealerSchema, true);
    assert.equal(getPageSeoMetadata('/contact', SITE_DEFAULT_ORIGIN).includeAutoDealerSchema, true);
    assert.equal(getPageSeoMetadata('/cars', SITE_DEFAULT_ORIGIN).includeAutoDealerSchema, false);
    assert.equal(getPageSeoMetadata('/styleguide', SITE_DEFAULT_ORIGIN).robots, 'noindex, nofollow');
    assert.equal(getPageSeoMetadata('/missing-route', SITE_DEFAULT_ORIGIN).robots, 'noindex, nofollow');
  });

  it('builds valid Schema.org AutoDealer JSON-LD with Nakuru coordinates, hours, address, and phone', () => {
    const schema = buildAutoDealerJsonLd(SITE_DEFAULT_ORIGIN);
    assert.equal(schema['@type'], 'AutoDealer');
    assert.equal(schema.name, 'Mutai Motors');
    assert.ok(typeof schema.telephone === 'string' && schema.telephone.startsWith('+254'));

    const address = schema.address as Record<string, unknown>;
    assert.equal(address.addressLocality, 'Nakuru');
    assert.equal(address.addressCountry, 'KE');

    const geo = schema.geo as Record<string, number>;
    assert.ok(geo.latitude < 0 && geo.latitude > -1, 'Nakuru latitude should be around -0.30');
    assert.ok(geo.longitude > 35 && geo.longitude < 37, 'Nakuru longitude should be around 36.08');

    const hours = schema.openingHoursSpecification as Array<Record<string, unknown>>;
    assert.equal(hours.length, 1);
    assert.equal(hours[0].opens, '08:00');
    assert.equal(hours[0].closes, '18:00');
    assert.ok((hours[0].dayOfWeek as string[]).includes('Saturday'));
    assert.ok(!(hours[0].dayOfWeek as string[]).includes('Sunday'));
  });

  it('generates sitemap.xml containing all public routes and available cars, excluding sold cars and /admin', () => {
    const xml = buildSitemapXml(SITE_DEFAULT_ORIGIN, SEED_CARS);
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
    assert.ok(xml.includes('<loc>https://mutaimotors.co.ke/</loc>'));
    assert.ok(xml.includes('<loc>https://mutaimotors.co.ke/cars</loc>'));
    assert.ok(xml.includes('<loc>https://mutaimotors.co.ke/about</loc>'));
    assert.ok(xml.includes('<loc>https://mutaimotors.co.ke/contact</loc>'));
    assert.ok(xml.includes('<loc>https://mutaimotors.co.ke/privacy</loc>'));
    assert.ok(xml.includes('<loc>https://mutaimotors.co.ke/terms</loc>'));

    const availableCars = SEED_CARS.filter((c) => c.status === 'available');
    assert.ok(availableCars.length >= 10, 'Expected at least 10 available cars');
    for (const car of availableCars) {
      assert.ok(
        xml.includes(`<loc>https://mutaimotors.co.ke/cars/${car.slug}</loc>`),
        `Available car ${car.slug} missing from sitemap.xml`,
      );
    }

    const soldCars = SEED_CARS.filter((c) => c.status === 'sold');
    for (const car of soldCars) {
      assert.ok(
        !xml.includes(`/cars/${car.slug}</loc>`),
        `Sold car ${car.slug} should not be in sitemap.xml`,
      );
    }

    assert.ok(!xml.includes('/admin'), 'Admin routes must never appear in sitemap.xml');
    assert.ok(!xml.includes('/styleguide'), 'Styleguide must not appear in sitemap.xml');
  });

  it('blocks /admin and references sitemap.xml in public/robots.txt', () => {
    const robotsPath = path.resolve(process.cwd(), 'public/robots.txt');
    const content = fs.readFileSync(robotsPath, 'utf-8');
    assert.match(content, /Disallow:\s*\/admin/i);
    assert.match(content, /Disallow:\s*\/api\/admin/i);
    assert.match(content, /Sitemap:\s*https:\/\/mutaimotors\.co\.ke\/sitemap\.xml/i);
  });

  it('validates Cloudflare Web Analytics token and excludes /admin from tracking', () => {
    assert.equal(isValidCfAnalyticsToken(''), false);
    assert.equal(isValidCfAnalyticsToken('short'), false);
    assert.equal(isValidCfAnalyticsToken('a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4'), true);
    assert.equal(
      buildCfBeaconConfig('a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4'),
      '{"token":"a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4","spa":true}',
    );
    assert.equal(shouldTrackPath('/'), true);
    assert.equal(shouldTrackPath('/cars/2019-toyota-harrier-premium'), true);
    assert.equal(shouldTrackPath('/admin'), false);
    assert.equal(shouldTrackPath('/admin/cars'), false);
  });

  it('meets WCAG 2.1 AA >= 4.5:1 contrast across all Mutai Motors text/surface token pairings', () => {
    const pairs: Array<{ label: string; fg: string; bg: string }> = [
      { label: 'Midnight text on Bone', fg: '#0E1116', bg: '#F5F3EE' },
      { label: 'Midnight text on White surface', fg: '#0E1116', bg: '#FFFFFF' },
      { label: 'Ink secondary on White surface', fg: '#4E5663', bg: '#FFFFFF' },
      { label: 'Ink secondary on Bone', fg: '#4E5663', bg: '#F5F3EE' },
      { label: 'Placeholder text on White surface', fg: '#5B6472', bg: '#FFFFFF' },
      { label: 'White text on Signal red button', fg: '#FFFFFF', bg: '#D62828' },
      { label: 'Signal red price on White card', fg: '#D62828', bg: '#FFFFFF' },
      { label: 'Signal error text on Bone', fg: '#B81F1F', bg: '#F5F3EE' },
      { label: 'Brass dark eyebrow on White', fg: '#7C5F30', bg: '#FFFFFF' },
      { label: 'Brass dark eyebrow on Bone', fg: '#7C5F30', bg: '#F5F3EE' },
      { label: 'Brass eyebrow on Midnight', fg: '#B8935A', bg: '#0E1116' },
      { label: 'Brass eyebrow on Graphite', fg: '#B8935A', bg: '#1C222B' },
      { label: 'Steel text on Midnight', fg: '#8A94A3', bg: '#0E1116' },
      { label: 'Steel text on Graphite', fg: '#8A94A3', bg: '#1C222B' },
      { label: 'Reserved badge text on light badge bg', fg: '#5C441E', bg: '#F3EBD9' },
      { label: 'Sold badge text on light badge bg', fg: '#3F4752', bg: '#E8E4DC' },
    ];

    for (const pair of pairs) {
      const ratio = contrastRatio(pair.fg, pair.bg);
      assert.ok(
        ratio >= 4.5,
        `Contrast ratio for "${pair.label}" (${pair.fg} on ${pair.bg}) is ${ratio.toFixed(2)}:1 — must be >= 4.5:1`,
      );
    }
  });
});
