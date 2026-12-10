import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_CARS } from '../db/seed-data';
import {
  buildSourcingWhatsAppMessage,
  computeFilterCounts,
  countActiveFilters,
  DEFAULT_CARS_FILTER_STATE,
  filterAndSortCars,
  getCarPhotoBadges,
  isJustArrived,
  parseCarsUrlFilters,
  serializeCarsUrlFilters,
  type CarsFilterState,
} from './cars-catalogue';
import { MAX_COMPARE_CARS, toggleCompareSlug, toggleFavouriteSlug } from './car-collections';

test('URL query parsing and serialization round-trip all /cars filters and sort', () => {
  const state: CarsFilterState = {
    make: 'Toyota',
    model: 'Harrier Premium',
    minYear: 2016,
    maxYear: 2021,
    minPrice: 1500000,
    maxPrice: 4000000,
    minMileage: 40000,
    maxMileage: 110000,
    fuel: 'Petrol',
    transmission: 'Automatic',
    bodyType: 'SUV',
    drive: '2WD',
    condition: 'Foreign used',
    includeSold: true,
    sort: 'price-asc',
  };

  const url = serializeCarsUrlFilters(state);
  assert.ok(url.startsWith('/cars?'));
  const parsed = parseCarsUrlFilters(url.replace('/cars', ''));
  assert.deepEqual(parsed, state);
  assert.equal(countActiveFilters(parsed), 11);

  // Default state serializes cleanly to /cars with no query string
  assert.equal(serializeCarsUrlFilters(DEFAULT_CARS_FILTER_STATE), '/cars');
  assert.equal(countActiveFilters(DEFAULT_CARS_FILTER_STATE), 0);
});

test('filterAndSortCars applies all filters, excludes sold by default, and sorts accurately', () => {
  // Default excludes sold cars (18 active out of 20)
  const active = filterAndSortCars(SEED_CARS, DEFAULT_CARS_FILTER_STATE);
  assert.equal(active.length, 18);
  assert.ok(active.every((car) => car.status !== 'sold'));

  // Including sold returns all 20
  const all = filterAndSortCars(SEED_CARS, { ...DEFAULT_CARS_FILTER_STATE, includeSold: true });
  assert.equal(all.length, 20);

  // Price low to high
  const priceAsc = filterAndSortCars(SEED_CARS, { ...DEFAULT_CARS_FILTER_STATE, sort: 'price-asc' });
  for (let i = 1; i < priceAsc.length; i += 1) {
    assert.ok(priceAsc[i].price >= priceAsc[i - 1].price);
  }

  // Price high to low
  const priceDesc = filterAndSortCars(SEED_CARS, { ...DEFAULT_CARS_FILTER_STATE, sort: 'price-desc' });
  for (let i = 1; i < priceDesc.length; i += 1) {
    assert.ok(priceDesc[i].price <= priceDesc[i - 1].price);
  }

  // Lowest mileage
  const mileageAsc = filterAndSortCars(SEED_CARS, {
    ...DEFAULT_CARS_FILTER_STATE,
    sort: 'mileage-asc',
  });
  for (let i = 1; i < mileageAsc.length; i += 1) {
    assert.ok(mileageAsc[i].mileageKm >= mileageAsc[i - 1].mileageKm);
  }

  // Newest year
  const yearDesc = filterAndSortCars(SEED_CARS, { ...DEFAULT_CARS_FILTER_STATE, sort: 'year-desc' });
  for (let i = 1; i < yearDesc.length; i += 1) {
    assert.ok(yearDesc[i].year <= yearDesc[i - 1].year);
  }

  // Combined multi-facet filter
  const filtered = filterAndSortCars(SEED_CARS, {
    ...DEFAULT_CARS_FILTER_STATE,
    make: 'Toyota',
    bodyType: 'SUV',
    minYear: 2018,
    minMileage: 30000,
    maxMileage: 90000,
  });
  assert.ok(filtered.length >= 2);
  assert.ok(
    filtered.every(
      (car) =>
        car.make === 'Toyota' &&
        car.bodyType === 'SUV' &&
        car.year >= 2018 &&
        car.mileageKm >= 30000 &&
        car.mileageKm <= 90000,
    ),
  );
});

test('getCarPhotoBadges enforces 14-day Just arrived rule, Price drop, and status badges', () => {
  const refDate = new Date('2026-12-10T12:00:00Z');

  // Within 14 days, no price drop -> Just arrived only
  assert.equal(isJustArrived('2026-12-08T09:15:00Z', refDate), true);
  assert.equal(isJustArrived('2026-11-10T10:00:00Z', refDate), false);

  const recentNoDrop = getCarPhotoBadges(
    { status: 'available', previousPrice: null, price: 3200000, createdAt: '2026-12-08T09:15:00Z' },
    refDate,
  );
  assert.deepEqual(recentNoDrop, ['just-arrived']);

  const recentWithDrop = getCarPhotoBadges(
    { status: 'available', previousPrice: 6750000, price: 6450000, createdAt: '2026-12-07T11:30:00Z' },
    refDate,
  );
  assert.deepEqual(recentWithDrop, ['price-drop', 'just-arrived']);

  const olderNoDrop = getCarPhotoBadges(
    { status: 'available', previousPrice: null, price: 980000, createdAt: '2026-11-22T12:10:00Z' },
    refDate,
  );
  assert.deepEqual(olderNoDrop, []);

  assert.deepEqual(
    getCarPhotoBadges(
      { status: 'reserved', previousPrice: null, price: 1200000, createdAt: '2026-12-08T09:15:00Z' },
      refDate,
    ),
    ['reserved'],
  );
  assert.deepEqual(
    getCarPhotoBadges(
      { status: 'sold', previousPrice: null, price: 1200000, createdAt: '2026-12-08T09:15:00Z' },
      refDate,
    ),
    ['sold'],
  );
  assert.deepEqual(
    getCarPhotoBadges(
      { status: 'arriving', previousPrice: null, price: 2380000, createdAt: '2026-12-08T09:15:00Z' },
      refDate,
    ),
    ['arriving-soon'],
  );
});

test('computeFilterCounts and localStorage collection helpers work accurately', () => {
  const counts = computeFilterCounts(SEED_CARS, false);
  assert.equal(counts.totalInScope, 18);
  assert.equal(counts.bodyTypes.SUV, 7);
  assert.ok(counts.bounds.minPrice > 0 && counts.bounds.maxPrice > counts.bounds.minPrice);

  let favs: string[] = [];
  favs = toggleFavouriteSlug(favs, 'car-a');
  favs = toggleFavouriteSlug(favs, 'car-b');
  assert.deepEqual(favs, ['car-a', 'car-b']);
  favs = toggleFavouriteSlug(favs, 'car-a');
  assert.deepEqual(favs, ['car-b']);

  let cmp: string[] = [];
  cmp = toggleCompareSlug(cmp, 'car-1').slugs;
  cmp = toggleCompareSlug(cmp, 'car-2').slugs;
  cmp = toggleCompareSlug(cmp, 'car-3').slugs;
  assert.equal(cmp.length, MAX_COMPARE_CARS);
  const fourth = toggleCompareSlug(cmp, 'car-4');
  assert.equal(fourth.limitReached, true);
  assert.equal(fourth.slugs.length, 3);

  const msg = buildSourcingWhatsAppMessage({
    ...DEFAULT_CARS_FILTER_STATE,
    make: 'Toyota',
    bodyType: 'Pickup',
    maxPrice: 3000000,
  });
  assert.ok(msg.includes('Toyota'));
  assert.ok(msg.includes('Pickup'));
  assert.ok(msg.includes('KSh 3,000,000'));
});
