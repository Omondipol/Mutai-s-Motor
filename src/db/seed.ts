import fs from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import type { MutaiDb } from './index.ts';
import { carImages, cars } from './schema.ts';
import { SEED_CARS } from './seed-data.ts';

/**
 * Seeds the 20 sample vehicles and their placeholder image records idempotently via Drizzle.
 */
export async function seedDatabase(db: MutaiDb): Promise<{ insertedCars: number; skippedCars: number }> {
  let insertedCars = 0;
  let skippedCars = 0;

  for (const car of SEED_CARS) {
    const existing = await db
      .select({ id: cars.id })
      .from(cars)
      .where(eq(cars.slug, car.slug))
      .limit(1);

    if (existing.length > 0) {
      skippedCars += 1;
      continue;
    }

    const [inserted] = await db
      .insert(cars)
      .values({
        slug: car.slug,
        make: car.make,
        model: car.model,
        year: car.year,
        price: car.price,
        previousPrice: car.previousPrice,
        mileageKm: car.mileageKm,
        fuel: car.fuel,
        transmission: car.transmission,
        bodyType: car.bodyType,
        engineCc: car.engineCc,
        drive: car.drive,
        colour: car.colour,
        condition: car.condition,
        registrationStatus: car.registrationStatus,
        description: car.description,
        features: car.features,
        inspection: car.inspection,
        status: car.status,
        featured: car.featured,
        arrivalDate: car.arrivalDate,
        views: car.views,
        createdAt: car.createdAt,
        updatedAt: car.updatedAt,
        soldAt: car.soldAt,
      })
      .returning({ id: cars.id });

    if (inserted && car.images.length > 0) {
      await db.insert(carImages).values(
        car.images.map((img) => ({
          carId: inserted.id,
          r2Key: img.r2Key,
          position: img.position,
          altText: img.altText,
        })),
      );
    }

    insertedCars += 1;
  }

  return { insertedCars, skippedCars };
}

function sqlEscape(value: string | number | boolean | null): string {
  if (value === null) return 'NULL';
  if (typeof value === 'boolean') return value ? '1' : '0';
  if (typeof value === 'number') return String(value);
  return `'${value.replace(/'/g, "''")}'`;
}

/**
 * Generates an idempotent SQL seed file suitable for `wrangler d1 execute --local --file=./drizzle/seed.sql`.
 */
export function buildSeedSql(): string {
  const lines: string[] = [
    '-- Mutai Motors sample stock seed (20 Kenyan-market vehicles)',
    '-- Run locally: npx wrangler d1 execute mutai-motors-db --local --file=./drizzle/seed.sql',
    '',
  ];

  for (const car of SEED_CARS) {
    lines.push(
      `INSERT OR IGNORE INTO cars (` +
        `slug, make, model, year, price, previous_price, mileage_km, fuel, transmission, ` +
        `body_type, engine_cc, drive, colour, condition, registration_status, description, ` +
        `features, inspection, status, featured, arrival_date, views, created_at, updated_at, sold_at` +
        `) VALUES (` +
        [
          sqlEscape(car.slug),
          sqlEscape(car.make),
          sqlEscape(car.model),
          sqlEscape(car.year),
          sqlEscape(car.price),
          sqlEscape(car.previousPrice),
          sqlEscape(car.mileageKm),
          sqlEscape(car.fuel),
          sqlEscape(car.transmission),
          sqlEscape(car.bodyType),
          sqlEscape(car.engineCc),
          sqlEscape(car.drive),
          sqlEscape(car.colour),
          sqlEscape(car.condition),
          sqlEscape(car.registrationStatus),
          sqlEscape(car.description),
          sqlEscape(JSON.stringify(car.features)),
          sqlEscape(JSON.stringify(car.inspection)),
          sqlEscape(car.status),
          sqlEscape(car.featured),
          sqlEscape(car.arrivalDate),
          sqlEscape(car.views),
          sqlEscape(car.createdAt),
          sqlEscape(car.updatedAt),
          sqlEscape(car.soldAt),
        ].join(', ') +
        `);`,
    );

    for (const img of car.images) {
      lines.push(
        `INSERT INTO car_images (car_id, r2_key, position, alt_text) ` +
          `SELECT id, ${sqlEscape(img.r2Key)}, ${sqlEscape(img.position)}, ${sqlEscape(img.altText)} ` +
          `FROM cars WHERE slug = ${sqlEscape(car.slug)} ` +
          `AND NOT EXISTS (` +
          `SELECT 1 FROM car_images WHERE car_id = cars.id AND position = ${sqlEscape(img.position)}` +
          `);`,
      );
    }

    lines.push('');
  }

  return lines.join('\n');
}

// CLI entry point: `npx tsx src/db/seed.ts` writes ./drizzle/seed.sql
const isMainModule =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isMainModule) {
  const outPath = path.resolve(process.cwd(), 'drizzle/seed.sql');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buildSeedSql(), 'utf8');
  console.log(`Wrote ${SEED_CARS.length} sample vehicles to ${outPath}`);
}
