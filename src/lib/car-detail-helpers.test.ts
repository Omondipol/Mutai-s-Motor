import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_CARS } from '../db/seed-data';
import {
  buildCarEnquiryWhatsAppMessage,
  generateCarSpecSheetHtml,
  getInspectionChecklist,
  getSimilarSeedCars,
} from './car-detail-helpers';
import { buildCarSeoMetadata, serializeJsonLdSafe } from './car-seo';

test('getInspectionChecklist returns all 9 required inspection items and inspector metadata', () => {
  const harrier = SEED_CARS.find((c) => c.slug === '2019-toyota-harrier-premium')!;
  const summary = getInspectionChecklist(harrier.inspection);

  assert.equal(summary.totalCount, 9);
  assert.equal(summary.passedCount, 9);
  assert.deepEqual(
    summary.items.map((item) => item.label),
    [
      'Engine',
      'Gearbox',
      'Brakes',
      'Suspension',
      'Tyres',
      'Electrics',
      'Air conditioning',
      'Accident history',
      'Ownership documents',
    ],
  );
  assert.equal(summary.inspectedBy, 'Mutai Motors Nakuru Workshop');
  assert.equal(summary.inspectedAtFormatted, '6 December 2026');

  // Legacy fallback without granular keys
  const fallback = getInspectionChecklist({
    engineAndGearbox: true,
    suspensionAndBrakes: false,
    tyresAndSpare: true,
    airConditioning: true,
    electricalAndLights: true,
    bodyAndPaint: false,
    logbookAndChassisMatch: true,
    nakuruRoadTest: true,
  });
  assert.equal(fallback.items.find((i) => i.key === 'brakes')?.checked, false);
  assert.equal(fallback.items.find((i) => i.key === 'accidentHistory')?.checked, false);
  assert.equal(fallback.items.find((i) => i.key === 'ownershipDocuments')?.checked, true);
  assert.equal(fallback.inspectedBy, undefined);
});

test('getSimilarSeedCars excludes current car and sold cars and prioritises matching body type', () => {
  const harrier = SEED_CARS.find((c) => c.slug === '2019-toyota-harrier-premium')!;
  const similar = getSimilarSeedCars(SEED_CARS, harrier, 3);

  assert.equal(similar.length, 3);
  assert.ok(similar.every((car) => car.slug !== harrier.slug && car.status !== 'sold'));
  assert.equal(similar[0].bodyType, 'SUV');

  const soldCar = SEED_CARS.find((c) => c.status === 'sold')!;
  const soldAlternatives = getSimilarSeedCars(SEED_CARS, soldCar, 3);
  assert.equal(soldAlternatives.length, 3);
  assert.ok(soldAlternatives.every((car) => car.status !== 'sold'));
});

test('buildCarSeoMetadata generates unique title, description, WhatsApp OG tags, and Car JSON-LD', () => {
  const harrier = SEED_CARS.find((c) => c.slug === '2019-toyota-harrier-premium')!;
  const seo = buildCarSeoMetadata(harrier, 'https://mutaimotors.co.ke');

  assert.ok(seo.title.includes('2019 Toyota Harrier Premium'));
  assert.ok(seo.title.includes('KSh 3,200,000'));
  assert.ok(seo.description.includes('Nakuru'));
  assert.equal(seo.canonicalUrl, 'https://mutaimotors.co.ke/cars/2019-toyota-harrier-premium');
  assert.equal(seo.ogImage, 'https://mutaimotors.co.ke/placeholders/car-front-900.webp');
  assert.equal(seo.ogTitle, '2019 Toyota Harrier Premium — KSh 3,200,000');

  const offers = seo.jsonLd.offers as Record<string, unknown>;
  assert.equal(offers.price, 3200000);
  assert.equal(offers.priceCurrency, 'KES');
  assert.equal(offers.availability, 'https://schema.org/InStock');

  // Sold car gets SoldOut availability
  const soldCar = SEED_CARS.find((c) => c.status === 'sold')!;
  const soldSeo = buildCarSeoMetadata(soldCar, 'https://mutaimotors.co.ke');
  assert.equal((soldSeo.jsonLd.offers as Record<string, unknown>).availability, 'https://schema.org/SoldOut');

  // JSON-LD serialization escapes < to prevent script breakout
  const escaped = serializeJsonLdSafe({ note: '</script><script>alert(1)</script>' });
  assert.ok(!escaped.includes('</script>'));
});

test('generateCarSpecSheetHtml and WhatsApp enquiry message include formatted details safely', () => {
  const prado = SEED_CARS.find((c) => c.slug === '2018-toyota-land-cruiser-prado-tx')!;
  const html = generateCarSpecSheetHtml(prado, 'https://mutaimotors.co.ke/cars/2018-toyota-land-cruiser-prado-tx');
  assert.ok(html.includes('2018 Toyota Land Cruiser Prado TX'));
  assert.ok(html.includes('KSh 6,450,000'));
  assert.ok(html.includes('72,000 km'));
  assert.ok(html.includes('Mutai Motors Nakuru Workshop'));

  const msg = buildCarEnquiryWhatsAppMessage(prado, 'https://mutaimotors.co.ke/cars/2018-toyota-land-cruiser-prado-tx');
  assert.ok(msg.includes('2018 Toyota Land Cruiser Prado TX'));
  assert.ok(msg.includes('KSh 6,450,000'));
});
