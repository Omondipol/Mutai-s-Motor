import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { D1Database } from '@cloudflare/workers-types';
import { createDb } from './index';
import {
  getCarBySlug,
  getCarFilterCounts,
  getFeaturedCars,
  getNewestCars,
  getSimilarCars,
  incrementCarViews,
  listCars,
} from './queries';
import { seedDatabase } from './seed';
import { SEED_CARS } from './seed-data';

/**
 * Lightweight D1-compatible test adapter over Node's built-in node:sqlite
 * that counts executed SQL statements so we can assert the <= 2 query budget.
 */
function createTestD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  let queryCount = 0;

  const makeStatement = (sqlText: string, boundParams: unknown[] = []) => ({
    bind(...params: unknown[]) {
      return makeStatement(sqlText, params);
    },
    async all() {
      queryCount += 1;
      const stmt = sqlite.prepare(sqlText);
      const results = stmt.all(...(boundParams as never[]));
      return { results, success: true, meta: {} };
    },
    async raw() {
      queryCount += 1;
      const stmt = sqlite.prepare(sqlText);
      const rows = stmt.all(...(boundParams as never[])) as Record<string, unknown>[];
      return rows.map((row) => Object.values(row));
    },
    async first(colName?: string) {
      queryCount += 1;
      const stmt = sqlite.prepare(sqlText);
      const row = stmt.get(...(boundParams as never[])) as Record<string, unknown> | undefined;
      if (!row) return null;
      return colName ? row[colName] : row;
    },
    async run() {
      queryCount += 1;
      const stmt = sqlite.prepare(sqlText);
      const info = stmt.run(...(boundParams as never[]));
      return { results: [], success: true, meta: { changes: info.changes } };
    },
  });

  const d1 = {
    prepare(sqlText: string) {
      return makeStatement(sqlText);
    },
    async exec(sqlScript: string) {
      sqlite.exec(sqlScript);
      return { count: 1, duration: 0 };
    },
    async batch(statements: Array<{ all: () => Promise<unknown> }>) {
      return Promise.all(statements.map((stmt) => stmt.all()));
    },
  } as unknown as D1Database;

  return {
    sqlite,
    d1,
    resetCount() {
      queryCount = 0;
    },
    getCount() {
      return queryCount;
    },
  };
}

function setupMigratedAndSeededDb() {
  const harness = createTestD1();
  const migrationSql = fs.readFileSync(path.resolve(process.cwd(), 'drizzle/0000_init.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.resolve(process.cwd(), 'drizzle/seed.sql'), 'utf8');

  for (const statement of migrationSql.split('--> statement-breakpoint')) {
    const trimmed = statement.trim();
    if (trimmed) {
      harness.sqlite.exec(trimmed);
    }
  }
  harness.sqlite.exec(seedSql);

  const db = createDb(harness.d1);
  return { ...harness, db };
}

test('migration creates all 7 required D1 tables and seed populates 20 realistic cars', async () => {
  const { sqlite, db } = setupMigratedAndSeededDb();

  const tableRows = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .all() as Array<{ name: string }>;
  const tableNames = new Set(tableRows.map((row) => row.name));

  for (const expectedTable of [
    'cars',
    'car_images',
    'enquiries',
    'test_drives',
    'trade_ins',
    'admin_users',
    'sessions',
  ]) {
    assert.equal(tableNames.has(expectedTable), true, `Missing table ${expectedTable}`);
  }

  const allCars = await listCars(db, { status: 'all', pageSize: 48 });
  assert.equal(allCars.total, 20);
  assert.equal(allCars.cars.length, 20);

  // Verify exact Block 2 distribution
  assert.equal(allCars.cars.filter((c) => c.featured).length, 4);
  assert.equal(
    allCars.cars.filter((c) => c.previousPrice !== null && c.previousPrice > c.price).length,
    3,
  );
  assert.equal(allCars.cars.filter((c) => c.status === 'reserved').length, 2);
  assert.equal(allCars.cars.filter((c) => c.status === 'sold' && c.soldAt !== null).length, 2);
  assert.equal(
    allCars.cars.filter((c) => c.status === 'arriving' && c.arrivalDate !== null).length,
    2,
  );

  // Verify believable years, distinct descriptions, and 3 placeholder images each
  const descriptions = new Set<string>();
  for (const car of allCars.cars) {
    assert.ok(car.year >= 2012 && car.year <= 2022, `Unexpected year ${car.year}`);
    assert.equal(car.images.length, 3, `Expected 3 placeholder images for ${car.slug}`);
    assert.ok(car.images[0].r2Key.startsWith('placeholders/'));
    descriptions.add(car.description);
  }
  assert.equal(descriptions.size, 20, 'Each car description must be unique');

  // Re-running Drizzle seedDatabase must be idempotent
  const repeat = await seedDatabase(db);
  assert.equal(repeat.insertedCars, 0);
  assert.equal(repeat.skippedCars, SEED_CARS.length);
});

test('public query functions each execute in at most 2 database queries and filter/sort accurately', async () => {
  const { db, resetCount, getCount } = setupMigratedAndSeededDb();

  // 1. listCars with filters + sorting
  resetCount();
  const suvLowToHigh = await listCars(db, {
    bodyType: 'SUV',
    sort: 'price-asc',
    pageSize: 10,
  });
  assert.ok(getCount() <= 2, `listCars ran ${getCount()} queries (max 2)`);
  assert.ok(suvLowToHigh.cars.length >= 4);
  for (let i = 1; i < suvLowToHigh.cars.length; i += 1) {
    assert.ok(suvLowToHigh.cars[i].price >= suvLowToHigh.cars[i - 1].price);
    assert.equal(suvLowToHigh.cars[i].bodyType, 'SUV');
  }

  // Price drop filter
  resetCount();
  const priceDrops = await listCars(db, { priceDropOnly: true });
  assert.ok(getCount() <= 2);
  assert.equal(priceDrops.total, 3);

  // Parameterized search safely rejects SQL injection string
  resetCount();
  const injectionResult = await listCars(db, { search: "' OR 1=1 --" });
  assert.equal(injectionResult.total, 0);
  assert.equal(getCount(), 1, 'Empty search result should stop after 1 query');

  // 2. getCarBySlug
  resetCount();
  const harrier = await getCarBySlug(db, '2019-toyota-harrier-premium');
  assert.ok(getCount() <= 2, `getCarBySlug ran ${getCount()} queries (max 2)`);
  assert.ok(harrier);
  assert.equal(harrier.price, 3200000);
  assert.equal(harrier.images.length, 3);

  resetCount();
  const missing = await getCarBySlug(db, 'non-existent-slug');
  assert.equal(missing, null);
  assert.equal(getCount(), 1);

  // 3. getFeaturedCars
  resetCount();
  const featured = await getFeaturedCars(db, 4);
  assert.ok(getCount() <= 2, `getFeaturedCars ran ${getCount()} queries (max 2)`);
  assert.equal(featured.length, 4);
  assert.ok(featured.every((car) => car.featured && car.status !== 'sold'));

  // 4. getNewestCars
  resetCount();
  const newest = await getNewestCars(db, 6);
  assert.ok(getCount() <= 2, `getNewestCars ran ${getCount()} queries (max 2)`);
  assert.equal(newest.length, 6);
  assert.ok(newest.every((car) => car.status !== 'sold'));
  assert.ok(newest[0].createdAt >= newest[newest.length - 1].createdAt);

  // 5. getSimilarCars
  resetCount();
  const similar = await getSimilarCars(db, harrier, 3);
  assert.ok(getCount() <= 2, `getSimilarCars ran ${getCount()} queries (max 2)`);
  assert.equal(similar.length, 3);
  assert.ok(similar.every((car) => car.id !== harrier.id && car.status !== 'sold'));
  assert.equal(similar[0].bodyType, 'SUV');
});

test('cars page database budget stays at 1 query for list and 1 query for filter counts', async () => {
  const { db, resetCount, getCount } = setupMigratedAndSeededDb();

  resetCount();
  const page1 = await listCars(db, {
    make: 'Toyota',
    minMileageKm: 60000,
    maxMileageKm: 120000,
    sort: 'mileage-asc',
    pageSize: 12,
  });
  assert.equal(getCount(), 1, `listCars should execute in 1 query (got ${getCount()})`);
  assert.ok(page1.cars.length > 0);
  assert.ok(page1.cars.every((car) => car.make === 'Toyota' && car.images.length === 3));

  resetCount();
  const activeCounts = await getCarFilterCounts(db, { includeSold: false });
  assert.equal(getCount(), 1, `getCarFilterCounts should execute in 1 query (got ${getCount()})`);
  assert.equal(activeCounts.totalInScope, 18);
  assert.equal(activeCounts.bodyTypes.SUV, 7);
  assert.ok(activeCounts.makes.Toyota >= 6);
  assert.ok(activeCounts.bounds.minPrice > 0 && activeCounts.bounds.maxPrice > activeCounts.bounds.minPrice);

  resetCount();
  const allCounts = await getCarFilterCounts(db, { includeSold: true });
  assert.equal(getCount(), 1);
  assert.equal(allCounts.totalInScope, 20);

  // Lightweight view increment executes in 1 atomic UPDATE query
  const before = await getCarBySlug(db, '2019-toyota-harrier-premium');
  assert.ok(before);
  resetCount();
  await incrementCarViews(db, '2019-toyota-harrier-premium');
  assert.equal(getCount(), 1, 'incrementCarViews should execute in 1 query');
  const after = await getCarBySlug(db, '2019-toyota-harrier-premium');
  assert.ok(after);
  assert.equal(after.views, before.views + 1);
});
