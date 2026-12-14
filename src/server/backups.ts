import { asc } from 'drizzle-orm';
import type { R2Bucket } from '@cloudflare/workers-types';
import {
  carImages,
  cars,
  enquiries,
  siteSettings,
  testDrives,
  tradeIns,
  type MutaiDb,
} from '../db/index.ts';

export const BACKUP_PREFIX = 'backups/';
export const MAX_BACKUPS_TO_KEEP = 8;

const BACKUP_KEY_REGEX = /^backups\/mutai-backup-\d{4}-\d{2}-\d{2}-\d{6}\.json$/;

export interface BackupObjectInfo {
  key: string;
  size: number;
  uploadedAt: string;
}

export interface BackupStorageAdapter {
  put(
    key: string,
    body: Uint8Array,
    options?: {
      httpMetadata?: { contentType?: string; cacheControl?: string };
      customMetadata?: Record<string, string>;
    },
  ): Promise<void>;
  get(key: string): Promise<{ body: Uint8Array; size: number; uploadedAt: string } | null>;
  list(prefix: string): Promise<BackupObjectInfo[]>;
  delete(keys: string | string[]): Promise<void>;
}

export interface DatabaseBackupPayload {
  schemaVersion: 1;
  dealership: 'Mutai Motors';
  exportedAt: string;
  counts: {
    cars: number;
    carImages: number;
    enquiries: number;
    testDrives: number;
    tradeIns: number;
    siteSettings?: number;
  };
  data: {
    cars: Array<typeof cars.$inferSelect>;
    carImages: Array<typeof carImages.$inferSelect>;
    enquiries: Array<typeof enquiries.$inferSelect>;
    testDrives: Array<typeof testDrives.$inferSelect>;
    tradeIns: Array<typeof tradeIns.$inferSelect>;
    siteSettings?: Array<typeof siteSettings.$inferSelect>;
  };
}

export interface BackupMetadataSummary {
  key: string;
  filename: string;
  size: number;
  uploadedAt: string;
}

export interface RunBackupResult {
  key: string;
  filename: string;
  exportedAt: string;
  size: number;
  counts: DatabaseBackupPayload['counts'];
  retainedCount: number;
  deletedKeys: string[];
}

export function isValidBackupKey(key: string): boolean {
  return BACKUP_KEY_REGEX.test(key);
}

export function extractBackupFilename(key: string): string {
  if (!isValidBackupKey(key)) {
    throw new Error('Invalid backup key.');
  }
  return key.slice(BACKUP_PREFIX.length);
}

/**
 * Formats a deterministic, chronologically sortable R2 backup key:
 * `backups/mutai-backup-YYYY-MM-DD-HHmmss.json` (UTC).
 */
export function buildBackupObjectKey(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getUTCFullYear();
  const mm = pad(date.getUTCMonth() + 1);
  const dd = pad(date.getUTCDate());
  const hh = pad(date.getUTCHours());
  const min = pad(date.getUTCMinutes());
  const sec = pad(date.getUTCSeconds());
  return `${BACKUP_PREFIX}mutai-backup-${yyyy}-${mm}-${dd}-${hh}${min}${sec}.json`;
}

/**
 * Exports all showroom inventory, website settings, customer enquiries, test drives, and trade-in leads.
 * Deliberately excludes `admin_users` password hashes and active `sessions` tokens.
 */
export async function exportDatabaseBackupPayload(
  db: MutaiDb,
  now: Date = new Date(),
): Promise<DatabaseBackupPayload> {
  const [carRows, imageRows, enquiryRows, testDriveRows, tradeInRows, settingRows] = await Promise.all([
    db.select().from(cars).orderBy(asc(cars.id)),
    db.select().from(carImages).orderBy(asc(carImages.id)),
    db.select().from(enquiries).orderBy(asc(enquiries.id)),
    db.select().from(testDrives).orderBy(asc(testDrives.id)),
    db.select().from(tradeIns).orderBy(asc(tradeIns.id)),
    db.select().from(siteSettings).orderBy(asc(siteSettings.key)).catch(() => []),
  ]);

  return {
    schemaVersion: 1,
    dealership: 'Mutai Motors',
    exportedAt: now.toISOString(),
    counts: {
      cars: carRows.length,
      carImages: imageRows.length,
      enquiries: enquiryRows.length,
      testDrives: testDriveRows.length,
      tradeIns: tradeInRows.length,
      siteSettings: settingRows.length,
    },
    data: {
      cars: carRows,
      carImages: imageRows,
      enquiries: enquiryRows,
      testDrives: testDriveRows,
      tradeIns: tradeInRows,
      siteSettings: settingRows,
    },
  };
}

function sortBackupsNewestFirst(items: BackupObjectInfo[]): BackupObjectInfo[] {
  return [...items]
    .filter((item) => isValidBackupKey(item.key))
    .sort((a, b) => {
      // Keys contain UTC YYYY-MM-DD-HHmmss so lexicographical desc matches newest-first reliably
      if (a.key !== b.key) return b.key.localeCompare(a.key);
      return b.uploadedAt.localeCompare(a.uploadedAt);
    });
}

/**
 * Exports D1 tables as formatted JSON into R2 `backups/` and prunes older snapshots
 * so only the last 8 backups are kept.
 */
export async function runWeeklyBackupToR2(
  db: MutaiDb,
  storage: BackupStorageAdapter,
  now: Date = new Date(),
): Promise<RunBackupResult> {
  const payload = await exportDatabaseBackupPayload(db, now);
  const key = buildBackupObjectKey(now);
  const jsonText = JSON.stringify(payload, null, 2);
  const bytes = new TextEncoder().encode(jsonText);

  await storage.put(key, bytes, {
    httpMetadata: {
      contentType: 'application/json; charset=utf-8',
      cacheControl: 'no-store',
    },
    customMetadata: {
      exportedAt: payload.exportedAt,
      cars: String(payload.counts.cars),
      enquiries: String(payload.counts.enquiries),
      testDrives: String(payload.counts.testDrives),
      tradeIns: String(payload.counts.tradeIns),
    },
  });

  const existing = sortBackupsNewestFirst(await storage.list(BACKUP_PREFIX));
  const stale = existing.slice(MAX_BACKUPS_TO_KEEP);
  const deletedKeys = stale.map((item) => item.key);

  if (deletedKeys.length > 0) {
    await storage.delete(deletedKeys);
  }

  return {
    key,
    filename: extractBackupFilename(key),
    exportedAt: payload.exportedAt,
    size: bytes.byteLength,
    counts: payload.counts,
    retainedCount: Math.min(existing.length, MAX_BACKUPS_TO_KEEP),
    deletedKeys,
  };
}

export async function getBackupStatusSummary(storage: BackupStorageAdapter): Promise<{
  latest: BackupMetadataSummary | null;
  totalStored: number;
  maxRetained: number;
}> {
  const sorted = sortBackupsNewestFirst(await storage.list(BACKUP_PREFIX));
  const latestItem = sorted[0];

  return {
    latest: latestItem
      ? {
          key: latestItem.key,
          filename: extractBackupFilename(latestItem.key),
          size: latestItem.size,
          uploadedAt: latestItem.uploadedAt,
        }
      : null,
    totalStored: sorted.length,
    maxRetained: MAX_BACKUPS_TO_KEEP,
  };
}

/**
 * Returns the latest stored backup file from R2.
 * If no weekly backup exists yet (e.g. brand-new deployment), generates and saves one
 * immediately so the dealer can always download a backup without hitting an error.
 */
export async function getOrCreateLatestBackupDownload(
  db: MutaiDb,
  storage: BackupStorageAdapter,
  now: Date = new Date(),
): Promise<{
  key: string;
  filename: string;
  body: Uint8Array;
  uploadedAt: string;
}> {
  let sorted = sortBackupsNewestFirst(await storage.list(BACKUP_PREFIX));

  if (sorted.length === 0) {
    await runWeeklyBackupToR2(db, storage, now);
    sorted = sortBackupsNewestFirst(await storage.list(BACKUP_PREFIX));
  }

  const newest = sorted[0];
  if (!newest || !isValidBackupKey(newest.key)) {
    throw new Error('Could not locate a saved backup file.');
  }

  const file = await storage.get(newest.key);
  if (!file) {
    throw new Error('Latest backup file could not be read from storage.');
  }

  return {
    key: newest.key,
    filename: extractBackupFilename(newest.key),
    body: file.body,
    uploadedAt: file.uploadedAt,
  };
}

/**
 * Adapts a Cloudflare Workers `R2Bucket` binding to `BackupStorageAdapter`.
 */
export function adaptCloudflareR2BackupStorage(r2: R2Bucket): BackupStorageAdapter {
  return {
    async put(key, body, options) {
      if (!isValidBackupKey(key)) {
        throw new Error('Invalid backup storage key.');
      }
      await r2.put(key, body, {
        httpMetadata: options?.httpMetadata,
        customMetadata: options?.customMetadata,
      });
    },
    async get(key) {
      if (!isValidBackupKey(key)) return null;
      const obj = await r2.get(key);
      if (!obj) return null;
      const buf = await obj.arrayBuffer();
      return {
        body: new Uint8Array(buf),
        size: obj.size,
        uploadedAt: obj.uploaded.toISOString(),
      };
    },
    async list(prefix) {
      const results: BackupObjectInfo[] = [];
      let cursor: string | undefined;

      do {
        const listed = await r2.list({
          prefix,
          cursor,
          limit: 100,
        });
        for (const obj of listed.objects) {
          results.push({
            key: obj.key,
            size: obj.size,
            uploadedAt: obj.uploaded.toISOString(),
          });
        }
        cursor = listed.truncated ? listed.cursor : undefined;
      } while (cursor);

      return results;
    },
    async delete(keys) {
      const list = (Array.isArray(keys) ? keys : [keys]).filter((k) => isValidBackupKey(k));
      if (list.length > 0) {
        await r2.delete(list);
      }
    },
  };
}
