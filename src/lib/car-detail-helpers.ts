import type { CarInspection } from '../db/schema';
import type { SeedCar } from '../db/seed-data';
import { formatMileage, formatPrice } from './format';
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from './site-settings-schema';

export interface InspectionCheckItem {
  key: string;
  label: string;
  checked: boolean;
}

export interface InspectionSummaryData {
  items: InspectionCheckItem[];
  passedCount: number;
  totalCount: number;
  inspectedBy?: string;
  inspectedAtFormatted?: string;
}

export function formatBritishDate(isoDate?: string | null): string | undefined {
  if (!isoDate) return undefined;
  const dateOnly = isoDate.includes('T') ? isoDate : `${isoDate}T00:00:00Z`;
  const parsed = new Date(dateOnly);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

/**
 * Normalizes a CarInspection record into the 9 buyer-facing checklist items
 * plus optional inspector credit and formatted inspection date.
 */
export function getInspectionChecklist(inspection: CarInspection): InspectionSummaryData {
  const items: InspectionCheckItem[] = [
    { key: 'engine', label: 'Engine', checked: inspection.engine ?? inspection.engineAndGearbox },
    { key: 'gearbox', label: 'Gearbox', checked: inspection.gearbox ?? inspection.engineAndGearbox },
    { key: 'brakes', label: 'Brakes', checked: inspection.brakes ?? inspection.suspensionAndBrakes },
    {
      key: 'suspension',
      label: 'Suspension',
      checked: inspection.suspension ?? inspection.suspensionAndBrakes,
    },
    { key: 'tyres', label: 'Tyres', checked: inspection.tyres ?? inspection.tyresAndSpare },
    {
      key: 'electrics',
      label: 'Electrics',
      checked: inspection.electrics ?? inspection.electricalAndLights,
    },
    { key: 'airConditioning', label: 'Air conditioning', checked: inspection.airConditioning },
    {
      key: 'accidentHistory',
      label: 'Accident history',
      checked: inspection.accidentHistory ?? inspection.bodyAndPaint,
    },
    {
      key: 'ownershipDocuments',
      label: 'Ownership documents',
      checked: inspection.ownershipDocuments ?? inspection.logbookAndChassisMatch,
    },
  ];

  const passedCount = items.filter((item) => item.checked).length;

  return {
    items,
    passedCount,
    totalCount: items.length,
    inspectedBy: inspection.inspectedBy?.trim() || undefined,
    inspectedAtFormatted: formatBritishDate(inspection.inspectedAt),
  };
}

/**
 * Ranks similar non-sold cars by matching body type, make, and ±30% price proximity.
 * Mirrors getSimilarCars in src/db/queries.ts.
 */
export function getSimilarSeedCars(
  allCars: SeedCar[],
  currentCar: Pick<SeedCar, 'slug' | 'make' | 'bodyType' | 'price'>,
  limit = 3,
): SeedCar[] {
  const minBand = Math.floor(currentCar.price * 0.7);
  const maxBand = Math.ceil(currentCar.price * 1.3);

  const candidates = allCars.filter(
    (car) => car.slug !== currentCar.slug && car.status !== 'sold',
  );

  const scoreOf = (car: SeedCar): number => {
    let score = 0;
    if (car.bodyType === currentCar.bodyType) score += 3;
    if (car.make.toLowerCase() === currentCar.make.toLowerCase()) score += 2;
    if (car.price >= minBand && car.price <= maxBand) score += 2;
    return score;
  };

  return [...candidates]
    .sort((a, b) => {
      const scoreDiff = scoreOf(b) - scoreOf(a);
      if (scoreDiff !== 0) return scoreDiff;
      const priceDistDiff =
        Math.abs(a.price - currentCar.price) - Math.abs(b.price - currentCar.price);
      if (priceDistDiff !== 0) return priceDistDiff;
      return b.createdAt.localeCompare(a.createdAt);
    })
    .slice(0, Math.max(0, limit));
}

export function buildCarEnquiryWhatsAppMessage(
  car: SeedCar,
  pageUrl?: string,
  settings: SiteSettings = DEFAULT_SITE_SETTINGS,
): string {
  const title = `${car.year} ${car.make} ${car.model}`;
  const linkSuffix = pageUrl ? ` (${pageUrl})` : '';
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  return `Hello ${ownerFirst}, I am interested in the ${title} listed at ${formatPrice(car.price)} on ${settings.name}${linkSuffix}. Is it available for viewing in ${settings.city}?`;
}

export function buildCarSoldSourcingMessage(
  car: SeedCar,
  settings: SiteSettings = DEFAULT_SITE_SETTINGS,
): string {
  const title = `${car.year} ${car.make} ${car.model}`;
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  return `Hello ${ownerFirst}, I saw that the ${title} on ${settings.name} has been sold. Could you let me know if you have or can source a similar ${car.make} ${car.model} in ${settings.city}?`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a clean, self-contained printable HTML specification sheet for offline download.
 */
export function generateCarSpecSheetHtml(
  car: SeedCar,
  pageUrl: string,
  settings: SiteSettings = DEFAULT_SITE_SETTINGS,
): string {
  const title = `${car.year} ${car.make} ${car.model}`;
  const inspection = getInspectionChecklist(car.inspection);

  const specs: Array<[string, string]> = [
    ['Make', car.make],
    ['Model', car.model],
    ['Year', String(car.year)],
    ['Price', formatPrice(car.price)],
    ['Mileage', formatMileage(car.mileageKm)],
    ['Fuel', car.fuel],
    ['Transmission', car.transmission],
    ['Engine size', `${car.engineCc.toLocaleString('en-KE')} cc`],
    ['Drive', car.drive],
    ['Body type', car.bodyType],
    ['Colour', car.colour],
    ['Condition', car.condition],
    ['Registration', car.registrationStatus],
  ];

  const specRowsHtml = specs
    .map(
      ([label, val]) =>
        `<tr><th style="text-align:left;padding:8px 12px;border-bottom:1px solid #E2DDD4;color:#4E5663;width:36%;">${escapeHtml(label)}</th><td style="padding:8px 12px;border-bottom:1px solid #E2DDD4;font-weight:500;">${escapeHtml(val)}</td></tr>`,
    )
    .join('');

  const featuresHtml = car.features
    .map((feat) => `<li style="margin-bottom:4px;">${escapeHtml(feat)}</li>`)
    .join('');

  const inspectionHtml = inspection.items
    .map(
      (item) =>
        `<li style="margin-bottom:4px;">${item.checked ? '[Checked]' : '[Pending]'} ${escapeHtml(item.label)}</li>`,
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} — ${escapeHtml(settings.name)} Spec Sheet</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Inter", sans-serif; color: #0E1116; background: #FFFFFF; margin: 0; padding: 32px; line-height: 1.5; }
    .wrap { max-width: 760px; margin: 0 auto; }
    .head { background: #0E1116; color: #F5F3EE; padding: 20px 24px; border-radius: 8px; display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 12px; }
    .brand { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; border-bottom: 2px solid #B8935A; padding-bottom: 4px; }
    .price { color: #D62828; font-size: 24px; font-weight: 700; margin: 4px 0 0; }
    h1 { font-size: 26px; margin: 20px 0 4px; }
    h2 { font-size: 16px; margin: 24px 0 10px; padding-bottom: 6px; border-bottom: 1px solid #E2DDD4; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    ul { columns: 2; padding-left: 18px; font-size: 14px; }
    .footer { margin-top: 28px; padding-top: 14px; border-top: 1px solid #E2DDD4; font-size: 13px; color: #4E5663; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="head">
      <div class="brand">${escapeHtml(settings.name)}</div>
      <div style="font-size:13px;">${escapeHtml(settings.address)}, ${escapeHtml(settings.country)} · ${escapeHtml(settings.phoneDisplay)}</div>
    </div>
    <h1>${escapeHtml(title)}</h1>
    <p class="price">${escapeHtml(formatPrice(car.price))}</p>
    <p style="font-size:14px;color:#4E5663;">${escapeHtml(car.description)}</p>
    <h2>Vehicle specifications</h2>
    <table><tbody>${specRowsHtml}</tbody></table>
    <h2>Features</h2>
    <ul>${featuresHtml}</ul>
    <h2>Inspection summary</h2>
    <ul>${inspectionHtml}</ul>
    ${
      inspection.inspectedBy
        ? `<p style="font-size:13px;color:#4E5663;">Inspected by ${escapeHtml(inspection.inspectedBy)}${inspection.inspectedAtFormatted ? ` on ${escapeHtml(inspection.inspectedAtFormatted)}` : ''}.</p>`
        : ''
    }
    <div class="footer">
      <div><strong>${escapeHtml(settings.name)}</strong> — ${escapeHtml(settings.hours.summary)} · ${escapeHtml(settings.email)}</div>
      <div>Listing URL: ${escapeHtml(pageUrl)}</div>
    </div>
  </div>
</body>
</html>`;
}
