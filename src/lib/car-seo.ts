import { siteConfig } from '../config/site.config.ts';
import type { SeedCar } from '../db/seed-data.ts';
import { formatMileage, formatPrice } from './format.ts';
import { getCarImageUrl } from './images.ts';

const JSON_LD_SCRIPT_ID = 'mutai-car-json-ld';

export interface CarSeoMetadata {
  title: string;
  description: string;
  canonicalUrl: string;
  ogImage: string;
  ogTitle: string;
  ogDescription: string;
  jsonLd: Record<string, unknown>;
}

function mapSchemaAvailability(status: SeedCar['status']): string {
  switch (status) {
    case 'sold':
      return 'https://schema.org/SoldOut';
    case 'reserved':
      return 'https://schema.org/LimitedAvailability';
    case 'arriving':
      return 'https://schema.org/PreOrder';
    case 'available':
    default:
      return 'https://schema.org/InStock';
  }
}

function resolveAbsoluteUrl(pathOrUrl: string, origin: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${cleanOrigin}${cleanPath}`;
}

export function buildCarSeoMetadata(car: SeedCar, origin: string): CarSeoMetadata {
  const vehicleName = `${car.year} ${car.make} ${car.model}`;
  const formattedPrice = formatPrice(car.price);
  const formattedMileage = formatMileage(car.mileageKm);

  const title = `${vehicleName} — ${formattedPrice} | ${siteConfig.name}`;
  const description = `${vehicleName} for sale in ${siteConfig.city}, ${siteConfig.country} at ${formattedPrice}. ${formattedMileage}, ${car.fuel}, ${car.transmission}, ${car.condition.toLowerCase()}. Inspected with verified logbook.`;

  const canonicalUrl = resolveAbsoluteUrl(`/cars/${car.slug}`, origin);
  const primaryImage = car.images[0];
  const rawImagePath = primaryImage
    ? getCarImageUrl(primaryImage.r2Key, 900)
    : '/placeholders/car-front-900.webp';
  const ogImage = resolveAbsoluteUrl(rawImagePath, origin);

  const ogTitle = `${vehicleName} — ${formattedPrice}`;
  const ogDescription = `${formattedMileage} · ${car.fuel} · ${car.transmission} · ${car.condition}. Inspect in ${siteConfig.city} with ${siteConfig.name}.`;

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['Car', 'Product'],
    name: vehicleName,
    description: car.description,
    url: canonicalUrl,
    image: car.images.map((img) => resolveAbsoluteUrl(getCarImageUrl(img.r2Key, 900), origin)),
    brand: {
      '@type': 'Brand',
      name: car.make,
    },
    model: car.model,
    vehicleModelDate: String(car.year),
    bodyType: car.bodyType,
    color: car.colour,
    fuelType: car.fuel,
    vehicleTransmission: car.transmission,
    driveWheelConfiguration: car.drive,
    vehicleEngine: {
      '@type': 'EngineSpecification',
      engineDisplacement: {
        '@type': 'QuantitativeValue',
        value: car.engineCc,
        unitCode: 'CMQ',
      },
    },
    mileageFromOdometer: {
      '@type': 'QuantitativeValue',
      value: car.mileageKm,
      unitCode: 'KMT',
    },
    itemCondition:
      car.condition === 'New'
        ? 'https://schema.org/NewCondition'
        : 'https://schema.org/UsedCondition',
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      price: car.price,
      priceCurrency: 'KES',
      availability: mapSchemaAvailability(car.status),
      seller: {
        '@type': 'AutoDealer',
        name: siteConfig.name,
        telephone: siteConfig.phone,
        address: {
          '@type': 'PostalAddress',
          streetAddress: siteConfig.address,
          addressLocality: siteConfig.city,
          addressCountry: 'KE',
        },
      },
    },
  };

  return {
    title,
    description,
    canonicalUrl,
    ogImage,
    ogTitle,
    ogDescription,
    jsonLd,
  };
}

export function serializeJsonLdSafe(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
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

export function applyCarDocumentSeo(seo: CarSeoMetadata): void {
  if (typeof document === 'undefined') return;

  document.title = seo.title;
  upsertMeta('name', 'description', seo.description);
  upsertMeta('name', 'robots', 'index, follow');
  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:site_name', siteConfig.name);
  upsertMeta('property', 'og:locale', 'en_KE');
  upsertMeta('property', 'og:title', seo.ogTitle);
  upsertMeta('property', 'og:description', seo.ogDescription);
  upsertMeta('property', 'og:image', seo.ogImage);
  upsertMeta('property', 'og:url', seo.canonicalUrl);
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', seo.ogTitle);
  upsertMeta('name', 'twitter:description', seo.ogDescription);
  upsertMeta('name', 'twitter:image', seo.ogImage);
  upsertCanonical(seo.canonicalUrl);

  let script = document.getElementById(JSON_LD_SCRIPT_ID) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = JSON_LD_SCRIPT_ID;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = serializeJsonLdSafe(seo.jsonLd);
}

export function removeCarJsonLd(): void {
  if (typeof document === 'undefined') return;
  const script = document.getElementById(JSON_LD_SCRIPT_ID);
  if (script) {
    script.remove();
  }
}
