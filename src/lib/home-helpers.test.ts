import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_CARS } from '../db/seed-data';
import {
  buildCarsSearchUrl,
  buildNotifyWhatsAppMessage,
  filterCatalogueCars,
  formatArrivalDate,
  getBodyTypeStockCounts,
  getModelsForMake,
  getUniqueMakes,
  parseCarsSearchParams,
} from './home-helpers';

test('getUniqueMakes and dependent getModelsForMake exclude sold cars', () => {
  const makes = getUniqueMakes(SEED_CARS);
  assert.ok(makes.includes('Toyota'));
  assert.ok(makes.includes('Mazda'));
  assert.equal(makes.includes('Ford'), false, 'Only Ford is sold');
  assert.equal(makes.includes('Volkswagen'), false, 'Only VW is sold');

  assert.deepEqual(getModelsForMake(SEED_CARS, ''), []);
  const mazdaModels = getModelsForMake(SEED_CARS, 'Mazda');
  assert.deepEqual(mazdaModels, ['CX-5 2.0L Touring', 'Demio 1.3 SkyActiv']);
});

test('buildCarsSearchUrl and parseCarsSearchParams round-trip cleanly', () => {
  const url = buildCarsSearchUrl({
    make: 'Toyota',
    model: 'Harrier Premium',
    budget: '2m-3.5m',
  });
  assert.equal(
    url,
    '/cars?make=Toyota&model=Harrier+Premium&minPrice=2000000&maxPrice=3500000',
  );

  const parsed = parseCarsSearchParams(url.split('?')[1]);
  assert.deepEqual(parsed, {
    make: 'Toyota',
    model: 'Harrier Premium',
    bodyType: undefined,
    minPrice: 2000000,
    maxPrice: 3500000,
  });

  const matched = filterCatalogueCars(SEED_CARS, parsed);
  assert.equal(matched.length, 1);
  assert.equal(matched[0].slug, '2019-toyota-harrier-premium');

  // Model is ignored if make is empty
  assert.equal(buildCarsSearchUrl({ make: '', model: 'Harrier Premium' }), '/cars');
});

test('getBodyTypeStockCounts sums active non-sold vehicles across all 6 body types', () => {
  const counts = getBodyTypeStockCounts(SEED_CARS);
  const totalActive = Object.values(counts).reduce((sum, count) => sum + count, 0);
  assert.equal(totalActive, 18); // 20 total minus 2 sold
  assert.equal(counts.SUV, 7);
  assert.equal(counts.Saloon, 1);
  assert.equal(counts.Hatchback, 5);
  assert.equal(counts.Pickup, 2);
  assert.equal(counts.Van, 2);
  assert.equal(counts['Station wagon'], 1);
});

test('formatArrivalDate and buildNotifyWhatsAppMessage format British English output', () => {
  assert.equal(formatArrivalDate('2027-01-12'), '12 January 2027');
  const message = buildNotifyWhatsAppMessage({
    year: 2018,
    make: 'Toyota',
    model: 'Noah Si WxB',
    price: 2380000,
    arrivalDate: '2027-01-12',
  });
  assert.ok(message.includes('2018 Toyota Noah Si WxB'));
  assert.ok(message.includes('KSh 2,380,000'));
  assert.ok(message.includes('12 January 2027'));
});
