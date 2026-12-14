import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { D1Database } from '@cloudflare/workers-types';
import { createDb, type MutaiDb } from '../db/index.ts';
import { carImages, cars } from '../db/schema.ts';
import { SEED_CARS } from '../db/seed-data.ts';
import type { R2StorageBucket } from '../lib/r2-upload.ts';
import {
  BACKUP_PREFIX,
  isValidBackupKey,
  type BackupObjectInfo,
  type BackupStorageAdapter,
} from './backups.ts';

/**
 * Wraps Node 22's built-in SQLite engine in the Cloudflare D1 runtime interface
 * so Drizzle ORM queries execute identically in local dev and Cloudflare Workers.
 */
export function wrapSqliteAsD1(sqlite: DatabaseSync): D1Database {
  const createPrepared = (sqlText: string, boundParams: unknown[] = []) => {
    const stmt = {
      bind(...params: unknown[]) {
        return createPrepared(sqlText, params);
      },
      async all() {
        const prepared = sqlite.prepare(sqlText);
        const results = prepared.all(...(boundParams as SQLInputValue[]));
        return { results, success: true, meta: {} };
      },
      async raw() {
        const prepared = sqlite.prepare(sqlText);
        const rows = prepared.all(...(boundParams as SQLInputValue[])) as Record<string, unknown>[];
        return rows.map((row) => Object.values(row));
      },
      async first(colName?: string) {
        const prepared = sqlite.prepare(sqlText);
        const row = prepared.get(...(boundParams as SQLInputValue[])) as
          | Record<string, unknown>
          | undefined;
        if (!row) return null;
        return colName ? (row[colName] ?? null) : row;
      },
      async run() {
        const prepared = sqlite.prepare(sqlText);
        const info = prepared.run(...(boundParams as SQLInputValue[]));
        return {
          success: true,
          results: [],
          meta: {
            changes: Number(info.changes),
            last_row_id: Number(info.lastInsertRowid),
          },
        };
      },
    };
    return stmt;
  };

  return {
    prepare(sqlText: string) {
      return createPrepared(sqlText);
    },
    async exec(sqlText: string) {
      sqlite.exec(sqlText);
      return { count: 1, duration: 0 };
    },
    async batch(statements: Array<{ all: () => Promise<unknown> }>) {
      const results = [];
      for (const s of statements) {
        results.push(await s.all());
      }
      return results;
    },
  } as unknown as D1Database;
}

export interface LocalDatabaseHandle {
  sqlite: DatabaseSync;
  d1: D1Database;
  db: MutaiDb;
}

export async function createLocalD1Handle(dbFilePath: string): Promise<LocalDatabaseHandle> {
  if (dbFilePath !== ':memory:') {
    const dir = path.dirname(dbFilePath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const sqlite = new DatabaseSync(dbFilePath);
  sqlite.exec('PRAGMA foreign_keys = ON;');

  const cwdDrizzleDir = path.resolve(process.cwd(), 'drizzle');
  const drizzleDir = fs.existsSync(cwdDrizzleDir)
    ? cwdDrizzleDir
    : path.resolve(import.meta.dirname, '../../drizzle');
  const migrationFiles = fs
    .readdirSync(drizzleDir)
    .filter((name) => /^\d+_.*\.sql$/i.test(name))
    .sort();

  for (const fileName of migrationFiles) {
    const migrationSql = fs.readFileSync(path.join(drizzleDir, fileName), 'utf8');
    const statements = migrationSql
      .split('--> statement-breakpoint')
      .map((chunk) => chunk.trim())
      .filter(Boolean);

    for (const statement of statements) {
      // Make table/index creation idempotent for persistent local SQLite files
      const idempotent = statement
        .replace(/^CREATE TABLE\s+/i, 'CREATE TABLE IF NOT EXISTS ')
        .replace(/^CREATE UNIQUE INDEX\s+/i, 'CREATE UNIQUE INDEX IF NOT EXISTS ')
        .replace(/^CREATE INDEX\s+/i, 'CREATE INDEX IF NOT EXISTS ');
      sqlite.exec(idempotent);
    }
  }

  const d1 = wrapSqliteAsD1(sqlite);
  const db = createDb(d1);

  // Seed realistic cars idempotently if empty so car_id foreign keys resolve
  const countRow = sqlite.prepare('SELECT COUNT(*) AS cnt FROM cars').get() as
    | { cnt: number }
    | undefined;
  if (!countRow || countRow.cnt === 0) {
    for (const seedCar of SEED_CARS) {
      const inserted = await db
        .insert(cars)
        .values({
          slug: seedCar.slug,
          make: seedCar.make,
          model: seedCar.model,
          year: seedCar.year,
          price: seedCar.price,
          previousPrice: seedCar.previousPrice,
          mileageKm: seedCar.mileageKm,
          fuel: seedCar.fuel,
          transmission: seedCar.transmission,
          bodyType: seedCar.bodyType,
          engineCc: seedCar.engineCc,
          drive: seedCar.drive,
          colour: seedCar.colour,
          condition: seedCar.condition,
          registrationStatus: seedCar.registrationStatus,
          description: seedCar.description,
          features: seedCar.features,
          inspection: seedCar.inspection,
          status: seedCar.status,
          featured: seedCar.featured,
          arrivalDate: seedCar.arrivalDate,
          views: seedCar.views,
          createdAt: seedCar.createdAt,
          updatedAt: seedCar.createdAt,
          soldAt: seedCar.soldAt,
        })
        .returning({ id: cars.id });

      const carId = inserted[0]?.id;
      if (carId && seedCar.images.length > 0) {
        await db.insert(carImages).values(
          seedCar.images.map((img) => ({
            carId,
            r2Key: img.r2Key,
            position: img.position,
            altText: img.altText,
          })),
        );
      }
    }
  }

  return { sqlite, d1, db };
}

/**
 * Local filesystem-backed R2 bucket for previewing resized WebP uploads.
 * Strictly confines all writes inside `baseDir` with path traversal protection.
 */
export function createLocalR2Bucket(baseDir: string): R2StorageBucket {
  const resolvedBase = path.resolve(baseDir);
  fs.mkdirSync(resolvedBase, { recursive: true });

  const resolveConfinedPath = (objectKey: string): string => {
    const cleanKey = objectKey.replace(/^\/+/, '');
    const resolvedPath = path.resolve(resolvedBase, cleanKey);
    if (!resolvedPath.startsWith(resolvedBase + path.sep)) {
      throw new Error('Invalid storage key path.');
    }
    return resolvedPath;
  };

  return {
    async put(key, value) {
      const targetPath = resolveConfinedPath(key);
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      const buffer = value instanceof Uint8Array ? value : new Uint8Array(value);
      fs.writeFileSync(targetPath, buffer);
    },
    async delete(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const key of list) {
        const targetPath = resolveConfinedPath(key);
        if (fs.existsSync(targetPath)) {
          fs.unlinkSync(targetPath);
        }
      }
    },
  };
}

/**
 * Local filesystem-backed R2 adapter for JSON backups, strictly confined to `<baseDir>/backups`.
 */
export function createLocalBackupStorage(baseDir: string): BackupStorageAdapter {
  const resolvedBase = path.resolve(baseDir);
  const backupsDir = path.resolve(resolvedBase, 'backups');
  fs.mkdirSync(backupsDir, { recursive: true });

  const resolveConfinedBackupPath = (key: string): string => {
    if (!isValidBackupKey(key)) {
      throw new Error('Invalid backup key.');
    }
    const resolvedPath = path.resolve(resolvedBase, key);
    if (!resolvedPath.startsWith(backupsDir + path.sep)) {
      throw new Error('Invalid backup path.');
    }
    return resolvedPath;
  };

  return {
    async put(key, body) {
      const targetPath = resolveConfinedBackupPath(key);
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, body);
    },
    async get(key) {
      if (!isValidBackupKey(key)) return null;
      const targetPath = resolveConfinedBackupPath(key);
      if (!fs.existsSync(targetPath)) return null;
      const stat = fs.statSync(targetPath);
      const data = fs.readFileSync(targetPath);
      return {
        body: new Uint8Array(data),
        size: stat.size,
        uploadedAt: stat.mtime.toISOString(),
      };
    },
    async list(prefix) {
      if (prefix !== BACKUP_PREFIX || !fs.existsSync(backupsDir)) {
        return [];
      }
      const entries = fs.readdirSync(backupsDir, { withFileTypes: true });
      const results: BackupObjectInfo[] = [];
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        const key = `${BACKUP_PREFIX}${entry.name}`;
        if (!isValidBackupKey(key)) continue;
        const fullPath = path.join(backupsDir, entry.name);
        const stat = fs.statSync(fullPath);
        results.push({
          key,
          size: stat.size,
          uploadedAt: stat.mtime.toISOString(),
        });
      }
      return results;
    },
    async delete(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const key of list) {
        if (!isValidBackupKey(key)) continue;
        const targetPath = resolveConfinedBackupPath(key);
        if (fs.existsSync(targetPath)) {
          fs.unlinkSync(targetPath);
        }
      }
    },
  };
}

