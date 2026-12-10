import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseBackupPayload } from '../src/server/backups';

function sqlValue(value: unknown): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'boolean') return value ? '1' : '0';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'NULL';
    return String(value);
  }
  if (typeof value === 'object') {
    return `'${JSON.stringify(value).replace(/'/g, "''")}'`;
  }
  return `'${String(value).replace(/'/g, "''")}'`;
}

/**
 * Generates an idempotent SQL restore script from a Mutai Motors JSON backup file.
 * Preserves `admin_users` and `sessions` so you stay able to sign in after restoring data.
 */
export function buildRestoreSqlFromBackup(backup: DatabaseBackupPayload): string {
  if (backup.schemaVersion !== 1 || !backup.data || !Array.isArray(backup.data.cars)) {
    throw new Error('Unrecognised backup format. Expected a Mutai Motors schemaVersion 1 JSON backup.');
  }

  const lines: string[] = [
    `-- Mutai Motors D1 restore script generated from backup exported at ${backup.exportedAt}`,
    '-- Preserves admin_users and sessions; replaces showroom inventory and customer inbox tables.',
    'PRAGMA foreign_keys = OFF;',
    'DELETE FROM car_images;',
    'DELETE FROM test_drives;',
    'DELETE FROM enquiries;',
    'DELETE FROM trade_ins;',
    'DELETE FROM cars;',
    '',
  ];

  for (const car of backup.data.cars) {
    lines.push(
      `INSERT INTO cars (id, slug, make, model, year, price, previous_price, mileage_km, fuel, transmission, body_type, engine_cc, drive, colour, condition, registration_status, description, features, inspection, status, featured, arrival_date, views, created_at, updated_at, sold_at) VALUES (${[
        car.id,
        car.slug,
        car.make,
        car.model,
        car.year,
        car.price,
        car.previousPrice ?? null,
        car.mileageKm,
        car.fuel,
        car.transmission,
        car.bodyType,
        car.engineCc,
        car.drive,
        car.colour,
        car.condition,
        car.registrationStatus,
        car.description,
        car.features ?? [],
        car.inspection ?? {},
        car.status,
        car.featured ? 1 : 0,
        car.arrivalDate ?? null,
        car.views ?? 0,
        car.createdAt,
        car.updatedAt,
        car.soldAt ?? null,
      ]
        .map(sqlValue)
        .join(', ')});`,
    );
  }

  for (const img of backup.data.carImages ?? []) {
    lines.push(
      `INSERT INTO car_images (id, car_id, r2_key, position, alt_text) VALUES (${[
        img.id,
        img.carId,
        img.r2Key,
        img.position,
        img.altText,
      ]
        .map(sqlValue)
        .join(', ')});`,
    );
  }

  for (const enq of backup.data.enquiries ?? []) {
    lines.push(
      `INSERT INTO enquiries (id, car_id, name, phone, email, message, source, status, created_at) VALUES (${[
        enq.id,
        enq.carId ?? null,
        enq.name,
        enq.phone,
        enq.email ?? null,
        enq.message,
        enq.source,
        enq.status,
        enq.createdAt,
      ]
        .map(sqlValue)
        .join(', ')});`,
    );
  }

  for (const td of backup.data.testDrives ?? []) {
    lines.push(
      `INSERT INTO test_drives (id, car_id, name, phone, preferred_date, preferred_time, status, created_at) VALUES (${[
        td.id,
        td.carId,
        td.name,
        td.phone,
        td.preferredDate,
        td.preferredTime,
        td.status,
        td.createdAt,
      ]
        .map(sqlValue)
        .join(', ')});`,
    );
  }

  for (const ti of backup.data.tradeIns ?? []) {
    lines.push(
      `INSERT INTO trade_ins (id, name, phone, email, make, model, year, mileage_km, asking_price, notes, photo_keys, status, created_at) VALUES (${[
        ti.id,
        ti.name,
        ti.phone,
        ti.email ?? null,
        ti.make,
        ti.model,
        ti.year,
        ti.mileageKm,
        ti.askingPrice ?? null,
        ti.notes ?? null,
        ti.photoKeys ?? [],
        ti.status,
        ti.createdAt,
      ]
        .map(sqlValue)
        .join(', ')});`,
    );
  }

  lines.push('', 'PRAGMA foreign_keys = ON;', '');
  return lines.join('\n');
}

function runCli() {
  const [inputArg, outputArg] = process.argv.slice(2);
  if (!inputArg) {
    console.error('Usage: npx tsx scripts/restore-backup.ts <path-to-backup.json> [output-restore.sql]');
    process.exit(1);
  }

  const inputPath = path.resolve(process.cwd(), inputArg);
  const outputPath = path.resolve(process.cwd(), outputArg ?? 'restore-backup.sql');

  const raw = fs.readFileSync(inputPath, 'utf8');
  const parsed = JSON.parse(raw) as DatabaseBackupPayload;
  const sql = buildRestoreSqlFromBackup(parsed);
  fs.writeFileSync(outputPath, sql, { encoding: 'utf8', mode: 0o600 });

  console.log(
    `Generated ${outputPath} (${parsed.data.cars.length} cars, ${parsed.data.enquiries.length} enquiries, ${parsed.data.testDrives.length} test drives, ${parsed.data.tradeIns.length} trade-ins).`,
  );
  console.log('Apply to production Cloudflare D1 with:');
  console.log(`  npx wrangler d1 execute mutai-motors-db --remote --file="${outputPath}"`);
  console.log(`Then remove the temporary file: rm "${outputPath}"`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runCli();
}
