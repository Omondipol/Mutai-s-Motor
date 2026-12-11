import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { MutaiDb } from './index.ts';
import {
  carImages,
  cars,
  type BodyType,
  type CarImageRow,
  type CarListingStatus,
  type CarRow,
  type ConditionType,
  type DriveType,
  type FuelType,
  type TransmissionType,
} from './schema.ts';

export type CarWithImages = CarRow & {
  images: CarImageRow[];
};

export type CarSortOption = 'newest' | 'price-asc' | 'price-desc' | 'year-desc' | 'mileage-asc';

export interface CarFilterParams {
  search?: string;
  make?: string;
  model?: string;
  bodyType?: BodyType;
  fuel?: FuelType;
  transmission?: TransmissionType;
  drive?: DriveType;
  condition?: ConditionType;
  /** Defaults to 'active' (available, reserved, arriving). Pass 'all' to include sold cars. */
  status?: CarListingStatus | 'active' | 'all';
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  maxYear?: number;
  minMileageKm?: number;
  maxMileageKm?: number;
  priceDropOnly?: boolean;
  featuredOnly?: boolean;
  sort?: CarSortOption;
  page?: number;
  pageSize?: number;
}

export interface ListCarsResult {
  cars: CarWithImages[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CarFilterCounts {
  totalInScope: number;
  makes: Record<string, number>;
  modelsByMake: Record<string, Record<string, number>>;
  fuels: Record<FuelType, number>;
  transmissions: Record<TransmissionType, number>;
  bodyTypes: Record<BodyType, number>;
  drives: Record<DriveType, number>;
  conditions: Record<ConditionType, number>;
  bounds: {
    minPrice: number;
    maxPrice: number;
    minYear: number;
    maxYear: number;
    minMileageKm: number;
    maxMileageKm: number;
  };
}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function escapeLikePattern(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function parseAggregatedImages(rawJson: string | null | undefined): CarImageRow[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as CarImageRow[])
      .filter((img) => img && typeof img.r2Key === 'string')
      .sort((a, b) => a.position - b.position || a.id - b.id);
  } catch {
    return [];
  }
}

/**
 * Attaches ordered car_images rows to a list of cars in a single batched D1 query.
 */
async function attachImages(db: MutaiDb, carRows: CarRow[]): Promise<CarWithImages[]> {
  if (carRows.length === 0) {
    return [];
  }

  const carIds = carRows.map((car) => car.id);
  const imageRows = await db
    .select()
    .from(carImages)
    .where(inArray(carImages.carId, carIds))
    .orderBy(asc(carImages.position), asc(carImages.id));

  const imagesByCarId = new Map<number, CarImageRow[]>();
  for (const image of imageRows) {
    const existing = imagesByCarId.get(image.carId);
    if (existing) {
      existing.push(image);
    } else {
      imagesByCarId.set(image.carId, [image]);
    }
  }

  return carRows.map((car) => ({
    ...car,
    images: imagesByCarId.get(car.id) ?? [],
  }));
}

function buildOrderBy(sort: CarSortOption) {
  switch (sort) {
    case 'price-asc':
      return [asc(cars.price), desc(cars.createdAt)];
    case 'price-desc':
      return [desc(cars.price), desc(cars.createdAt)];
    case 'year-desc':
      return [desc(cars.year), asc(cars.mileageKm)];
    case 'mileage-asc':
      return [asc(cars.mileageKm), desc(cars.year)];
    case 'newest':
    default:
      return [desc(cars.createdAt), desc(cars.id)];
  }
}

/**
 * Lists cars with optional filters, search, sorting, and pagination.
 * Executes in 1 single D1 query (cars + window total count + correlated JSON images).
 */
export async function listCars(
  db: MutaiDb,
  filters: CarFilterParams = {},
): Promise<ListCarsResult> {
  const page = clampInt(filters.page, 1, 1, 500);
  const pageSize = clampInt(filters.pageSize, 12, 1, 48);
  const offset = (page - 1) * pageSize;
  const sort: CarSortOption = filters.sort ?? 'newest';

  const conditions: SQL[] = [];

  const statusFilter = filters.status ?? 'active';
  if (statusFilter === 'active') {
    conditions.push(ne(cars.status, 'sold'));
  } else if (statusFilter !== 'all') {
    conditions.push(eq(cars.status, statusFilter));
  }

  if (filters.make?.trim()) {
    conditions.push(sql`lower(${cars.make}) = lower(${filters.make.trim()})`);
  }
  if (filters.model?.trim()) {
    conditions.push(sql`lower(${cars.model}) = lower(${filters.model.trim()})`);
  }
  if (filters.bodyType) {
    conditions.push(eq(cars.bodyType, filters.bodyType));
  }
  if (filters.fuel) {
    conditions.push(eq(cars.fuel, filters.fuel));
  }
  if (filters.transmission) {
    conditions.push(eq(cars.transmission, filters.transmission));
  }
  if (filters.drive) {
    conditions.push(eq(cars.drive, filters.drive));
  }
  if (filters.condition) {
    conditions.push(eq(cars.condition, filters.condition));
  }
  if (typeof filters.minPrice === 'number' && Number.isFinite(filters.minPrice)) {
    conditions.push(gte(cars.price, Math.max(0, Math.floor(filters.minPrice))));
  }
  if (typeof filters.maxPrice === 'number' && Number.isFinite(filters.maxPrice)) {
    conditions.push(lte(cars.price, Math.max(0, Math.floor(filters.maxPrice))));
  }
  if (typeof filters.minYear === 'number' && Number.isFinite(filters.minYear)) {
    conditions.push(gte(cars.year, Math.floor(filters.minYear)));
  }
  if (typeof filters.maxYear === 'number' && Number.isFinite(filters.maxYear)) {
    conditions.push(lte(cars.year, Math.floor(filters.maxYear)));
  }
  if (typeof filters.minMileageKm === 'number' && Number.isFinite(filters.minMileageKm)) {
    conditions.push(gte(cars.mileageKm, Math.max(0, Math.floor(filters.minMileageKm))));
  }
  if (typeof filters.maxMileageKm === 'number' && Number.isFinite(filters.maxMileageKm)) {
    conditions.push(lte(cars.mileageKm, Math.max(0, Math.floor(filters.maxMileageKm))));
  }
  if (filters.priceDropOnly) {
    conditions.push(isNotNull(cars.previousPrice));
  }
  if (filters.featuredOnly) {
    conditions.push(eq(cars.featured, true));
  }

  if (filters.search?.trim()) {
    const pattern = `%${escapeLikePattern(filters.search.trim().toLowerCase())}%`;
    const searchClause = or(
      sql`lower(${cars.make}) LIKE ${pattern} ESCAPE '\\'`,
      sql`lower(${cars.model}) LIKE ${pattern} ESCAPE '\\'`,
      sql`lower(${cars.colour}) LIKE ${pattern} ESCAPE '\\'`,
      sql`lower(${cars.make} || ' ' || ${cars.model}) LIKE ${pattern} ESCAPE '\\'`,
      sql`CAST(${cars.year} AS TEXT) LIKE ${pattern} ESCAPE '\\'`,
    );
    if (searchClause) {
      conditions.push(searchClause);
    }
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const imagesJsonSql = sql<string>`COALESCE(
    (
      SELECT json_group_array(
        json_object(
          'id', ci.id,
          'carId', ci.car_id,
          'r2Key', ci.r2_key,
          'position', ci.position,
          'altText', ci.alt_text
        )
      )
      FROM car_images AS ci
      WHERE ci.car_id = "cars"."id"
    ),
    '[]'
  )`;

  const rows = await db
    .select({
      car: cars,
      totalCount: sql<number>`count(*) over()`,
      imagesJson: imagesJsonSql,
    })
    .from(cars)
    .where(whereClause)
    .orderBy(...buildOrderBy(sort))
    .limit(pageSize)
    .offset(offset);

  const total = rows.length > 0 ? Number(rows[0].totalCount) : 0;
  const hydratedCars: CarWithImages[] = rows.map((row) => ({
    ...row.car,
    images: parseAggregatedImages(row.imagesJson),
  }));

  return {
    cars: hydratedCars,
    total,
    page,
    pageSize,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
  };
}

interface FilterCountRow {
  facet: string;
  key1: string | null;
  key2: string | null;
  cnt: number;
}

/**
 * Computes all sidebar filter counts and numeric range bounds in 1 single D1 SQL query.
 */
export async function getCarFilterCounts(
  db: MutaiDb,
  options: { includeSold?: boolean } = {},
): Promise<CarFilterCounts> {
  const statusPredicate = options.includeSold ? sql`1 = 1` : sql`status != 'sold'`;

  const rows = await db.all<FilterCountRow>(sql`
    WITH scoped AS (
      SELECT make, model, fuel, transmission, body_type, drive, condition, price, year, mileage_km
      FROM cars
      WHERE ${statusPredicate}
    )
    SELECT 'make_model' AS facet, make AS key1, model AS key2, COUNT(*) AS cnt FROM scoped GROUP BY make, model
    UNION ALL
    SELECT 'fuel' AS facet, fuel AS key1, NULL AS key2, COUNT(*) AS cnt FROM scoped GROUP BY fuel
    UNION ALL
    SELECT 'transmission' AS facet, transmission AS key1, NULL AS key2, COUNT(*) AS cnt FROM scoped GROUP BY transmission
    UNION ALL
    SELECT 'body_type' AS facet, body_type AS key1, NULL AS key2, COUNT(*) AS cnt FROM scoped GROUP BY body_type
    UNION ALL
    SELECT 'drive' AS facet, drive AS key1, NULL AS key2, COUNT(*) AS cnt FROM scoped GROUP BY drive
    UNION ALL
    SELECT 'condition' AS facet, condition AS key1, NULL AS key2, COUNT(*) AS cnt FROM scoped GROUP BY condition
    UNION ALL
    SELECT 'bounds' AS facet,
      CAST(COALESCE(MIN(price), 0) AS TEXT) || '|' || CAST(COALESCE(MAX(price), 0) AS TEXT) || '|' || CAST(COALESCE(MIN(year), 2012) AS TEXT) AS key1,
      CAST(COALESCE(MAX(year), 2022) AS TEXT) || '|' || CAST(COALESCE(MIN(mileage_km), 0) AS TEXT) || '|' || CAST(COALESCE(MAX(mileage_km), 0) AS TEXT) AS key2,
      COUNT(*) AS cnt
    FROM scoped
  `);

  const counts: CarFilterCounts = {
    totalInScope: 0,
    makes: {},
    modelsByMake: {},
    fuels: { Petrol: 0, Diesel: 0, Hybrid: 0, Electric: 0 },
    transmissions: { Automatic: 0, Manual: 0 },
    bodyTypes: {
      SUV: 0,
      Saloon: 0,
      Hatchback: 0,
      Pickup: 0,
      Van: 0,
      'Station wagon': 0,
    },
    drives: { '2WD': 0, '4WD': 0, AWD: 0 },
    conditions: { 'Foreign used': 0, 'Locally used': 0, New: 0 },
    bounds: {
      minPrice: 0,
      maxPrice: 7000000,
      minYear: 2012,
      maxYear: 2022,
      minMileageKm: 0,
      maxMileageKm: 200000,
    },
  };

  for (const row of rows) {
    const cnt = Number(row.cnt) || 0;
    if (row.facet === 'make_model' && row.key1 && row.key2) {
      counts.makes[row.key1] = (counts.makes[row.key1] ?? 0) + cnt;
      if (!counts.modelsByMake[row.key1]) {
        counts.modelsByMake[row.key1] = {};
      }
      counts.modelsByMake[row.key1][row.key2] = cnt;
    } else if (row.facet === 'fuel' && row.key1 && row.key1 in counts.fuels) {
      counts.fuels[row.key1 as FuelType] = cnt;
    } else if (row.facet === 'transmission' && row.key1 && row.key1 in counts.transmissions) {
      counts.transmissions[row.key1 as TransmissionType] = cnt;
    } else if (row.facet === 'body_type' && row.key1 && row.key1 in counts.bodyTypes) {
      counts.bodyTypes[row.key1 as BodyType] = cnt;
    } else if (row.facet === 'drive' && row.key1 && row.key1 in counts.drives) {
      counts.drives[row.key1 as DriveType] = cnt;
    } else if (row.facet === 'condition' && row.key1 && row.key1 in counts.conditions) {
      counts.conditions[row.key1 as ConditionType] = cnt;
    } else if (row.facet === 'bounds') {
      counts.totalInScope = cnt;
      if (row.key1 && row.key2) {
        const [minPrice, maxPrice, minYear] = row.key1.split('|').map(Number);
        const [maxYear, minMileageKm, maxMileageKm] = row.key2.split('|').map(Number);
        counts.bounds = {
          minPrice: Number.isFinite(minPrice) ? minPrice : 0,
          maxPrice: Number.isFinite(maxPrice) ? maxPrice : 7000000,
          minYear: Number.isFinite(minYear) ? minYear : 2012,
          maxYear: Number.isFinite(maxYear) ? maxYear : 2022,
          minMileageKm: Number.isFinite(minMileageKm) ? minMileageKm : 0,
          maxMileageKm: Number.isFinite(maxMileageKm) ? maxMileageKm : 200000,
        };
      }
    }
  }

  return counts;
}

/**
 * Fetches one car by its unique slug with ordered images.
 * Executes 1 query if missing, or 2 queries total when found.
 */
export async function getCarBySlug(db: MutaiDb, slug: string): Promise<CarWithImages | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;

  const [car] = await db.select().from(cars).where(eq(cars.slug, cleanSlug)).limit(1);
  if (!car) return null;

  const images = await db
    .select()
    .from(carImages)
    .where(eq(carImages.carId, car.id))
    .orderBy(asc(carImages.position), asc(carImages.id));

  return { ...car, images };
}

/**
 * Fetches featured non-sold cars for the homepage showcase.
 * Executes 1 to 2 queries total.
 */
export async function getFeaturedCars(db: MutaiDb, limit = 4): Promise<CarWithImages[]> {
  const safeLimit = clampInt(limit, 4, 1, 12);

  const rows = await db
    .select()
    .from(cars)
    .where(and(eq(cars.featured, true), ne(cars.status, 'sold')))
    .orderBy(desc(cars.createdAt), desc(cars.id))
    .limit(safeLimit);

  return attachImages(db, rows);
}

/**
 * Increments a vehicle's view count in 1 lightweight atomic SQL UPDATE.
 * Intended to be invoked off the critical render path (e.g. via sendBeacon / waitUntil).
 */
export async function incrementCarViews(db: MutaiDb, slug: string): Promise<void> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return;

  await db
    .update(cars)
    .set({ views: sql`${cars.views} + 1` })
    .where(eq(cars.slug, cleanSlug));
}

/**
 * Fetches the newest non-sold listings ordered by creation date.
 * Executes 1 to 2 queries total.
 */
export async function getNewestCars(db: MutaiDb, limit = 6): Promise<CarWithImages[]> {
  const safeLimit = clampInt(limit, 6, 1, 24);

  const rows = await db
    .select()
    .from(cars)
    .where(ne(cars.status, 'sold'))
    .orderBy(desc(cars.createdAt), desc(cars.id))
    .limit(safeLimit);

  return attachImages(db, rows);
}

/**
 * Fetches similar non-sold vehicles ranked by matching body type, make, and price proximity.
 * Executes 1 to 2 queries total.
 */
export async function getSimilarCars(
  db: MutaiDb,
  car: Pick<CarRow, 'id' | 'make' | 'bodyType' | 'price'>,
  limit = 3,
): Promise<CarWithImages[]> {
  const safeLimit = clampInt(limit, 3, 1, 12);
  const minBand = Math.floor(car.price * 0.7);
  const maxBand = Math.ceil(car.price * 1.3);

  const relevanceScore = sql<number>`(
    (CASE WHEN ${cars.bodyType} = ${car.bodyType} THEN 3 ELSE 0 END) +
    (CASE WHEN lower(${cars.make}) = lower(${car.make}) THEN 2 ELSE 0 END) +
    (CASE WHEN ${cars.price} BETWEEN ${minBand} AND ${maxBand} THEN 2 ELSE 0 END)
  )`;

  const priceDistance = sql<number>`abs(${cars.price} - ${car.price})`;

  const rows = await db
    .select()
    .from(cars)
    .where(and(ne(cars.id, car.id), ne(cars.status, 'sold')))
    .orderBy(desc(relevanceScore), asc(priceDistance), desc(cars.createdAt))
    .limit(safeLimit);

  return attachImages(db, rows);
}
