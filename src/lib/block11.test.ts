import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildBackupObjectKey,
  exportDatabaseBackupPayload,
  getBackupStatusSummary,
  getOrCreateLatestBackupDownload,
  isValidBackupKey,
  MAX_BACKUPS_TO_KEEP,
  runWeeklyBackupToR2,
  type BackupObjectInfo,
  type BackupStorageAdapter,
} from '../server/backups';
import {
  createAdminAccount,
  signSessionCookieValue,
  verifySessionCookieValue,
} from '../server/admin-auth';
import { createLocalD1Handle } from '../server/local-d1';
import { enquiries, testDrives } from '../db/schema';
import { buildRestoreSqlFromBackup } from '../../scripts/restore-backup';

function createInMemoryBackupStorage(): {
  adapter: BackupStorageAdapter;
  store: Map<string, { body: Uint8Array; uploadedAt: string }>;
} {
  const store = new Map<string, { body: Uint8Array; uploadedAt: string }>();

  const adapter: BackupStorageAdapter = {
    async put(key, body) {
      store.set(key, { body: new Uint8Array(body), uploadedAt: new Date().toISOString() });
    },
    async get(key) {
      const entry = store.get(key);
      if (!entry) return null;
      return {
        body: entry.body,
        size: entry.body.byteLength,
        uploadedAt: entry.uploadedAt,
      };
    },
    async list(prefix) {
      const out: BackupObjectInfo[] = [];
      for (const [key, val] of store.entries()) {
        if (key.startsWith(prefix)) {
          out.push({
            key,
            size: val.body.byteLength,
            uploadedAt: val.uploadedAt,
          });
        }
      }
      return out;
    },
    async delete(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const key of list) {
        store.delete(key);
      }
    },
  };

  return { adapter, store };
}

test('wrangler.jsonc configures Worker, D1 binding, R2 binding, and weekly Sunday cron trigger', () => {
  const raw = fs.readFileSync(path.resolve(process.cwd(), 'wrangler.jsonc'), 'utf8');
  assert.match(raw, /"main"\s*:\s*"src\/worker\.ts"/);
  assert.match(raw, /"d1_databases"\s*:/);
  assert.match(raw, /"binding"\s*:\s*"DB"/);
  assert.match(raw, /"r2_buckets"\s*:/);
  assert.match(raw, /"binding"\s*:\s*"MEDIA"/);
  assert.match(raw, /"triggers"\s*:/);
  assert.match(raw, /"crons"\s*:\s*\[\s*"0 2 \* \* SUN"\s*\]/);
});

test('isValidBackupKey strictly allows backups/mutai-backup-*.json and blocks traversal', () => {
  const validKey = buildBackupObjectKey(new Date('2026-08-09T02:00:00Z'));
  assert.equal(validKey, 'backups/mutai-backup-2026-08-09-020000.json');
  assert.equal(isValidBackupKey(validKey), true);

  assert.equal(isValidBackupKey('../etc/passwd'), false);
  assert.equal(isValidBackupKey('backups/../cars/test.webp'), false);
  assert.equal(isValidBackupKey('cars/toyota/photo.webp'), false);
  assert.equal(isValidBackupKey('backups/arbitrary.json'), false);
});

test('exportDatabaseBackupPayload exports cars, enquiries, test drives and excludes admin passwords', async () => {
  const { db, sqlite } = await createLocalD1Handle(':memory:');
  try {
    await createAdminAccount(db, {
      name: 'Joseph Mutai',
      email: 'joseph@mutaimotors.co.ke',
      password: 'SuperSecretPassword123',
      role: 'owner',
    });

    await db.insert(enquiries).values({
      carId: 1,
      name: 'Grace Wanjiku',
      phone: '+254712345678',
      email: 'grace@example.com',
      message: 'Is the Prado still available?',
      source: 'enquiry',
      status: 'new',
    });

    await db.insert(testDrives).values({
      carId: 1,
      name: 'Peter Kamau',
      phone: '+254722111222',
      preferredDate: '2026-08-12',
      preferredTime: '10:00 AM',
      status: 'pending',
    });

    const payload = await exportDatabaseBackupPayload(db, new Date('2026-08-09T02:00:00Z'));
    assert.equal(payload.schemaVersion, 1);
    assert.equal(payload.dealership, 'Mutai Motors');
    assert.ok(payload.counts.cars >= 10);
    assert.equal(payload.counts.enquiries, 1);
    assert.equal(payload.counts.testDrives, 1);

    const serialized = JSON.stringify(payload);
    assert.equal(serialized.includes('pbkdf2$sha256'), false);
    assert.equal(serialized.includes('SuperSecretPassword123'), false);

    // Restore SQL helper generates valid SQL preserving admin_users
    const restoreSql = buildRestoreSqlFromBackup(payload);
    assert.match(restoreSql, /INSERT INTO cars/);
    assert.match(restoreSql, /INSERT INTO enquiries/);
    assert.match(restoreSql, /INSERT INTO test_drives/);
    assert.equal(restoreSql.includes('DELETE FROM admin_users'), false);
  } finally {
    sqlite.close();
  }
});

test('runWeeklyBackupToR2 keeps strictly the latest 8 backups in R2 backups/ folder', async () => {
  const { db, sqlite } = await createLocalD1Handle(':memory:');
  const { adapter, store } = createInMemoryBackupStorage();

  try {
    // Run 10 weekly backups sequentially
    for (let week = 0; week < 10; week++) {
      const date = new Date(Date.UTC(2026, 0, 4 + week * 7, 2, 0, 0));
      await runWeeklyBackupToR2(db, adapter, date);
    }

    assert.equal(store.size, MAX_BACKUPS_TO_KEEP);

    const summary = await getBackupStatusSummary(adapter);
    assert.equal(summary.totalStored, 8);
    assert.equal(summary.maxRetained, 8);
    assert.ok(summary.latest);
    // Week 9 (10th Sunday: Jan 4 + 63 days = Mar 8, 2026) should be newest
    assert.equal(summary.latest.filename, 'mutai-backup-2026-03-08-020000.json');
    // Weeks 0 and 1 (Jan 4 & Jan 11) must have been pruned
    assert.equal(store.has('backups/mutai-backup-2026-01-04-020000.json'), false);
    assert.equal(store.has('backups/mutai-backup-2026-01-11-020000.json'), false);

    const downloaded = await getOrCreateLatestBackupDownload(db, adapter);
    assert.equal(downloaded.filename, 'mutai-backup-2026-03-08-020000.json');
    const parsed = JSON.parse(new TextDecoder().decode(downloaded.body));
    assert.equal(parsed.schemaVersion, 1);
    assert.ok(Array.isArray(parsed.data.cars));
  } finally {
    sqlite.close();
  }
});

test('SESSION_SECRET HMAC-SHA256 signing verifies valid tokens and rejects tampered tokens', async () => {
  const secret = 'test-production-session-secret-0123456789abcdef';
  const sessionId = 'a'.repeat(64);

  const signed = await signSessionCookieValue(sessionId, secret);
  assert.ok(signed.startsWith(`${sessionId}.`));

  const verified = await verifySessionCookieValue(signed, secret);
  assert.equal(verified, sessionId);

  // Tampering with signature or session ID must fail
  const tamperedSig = `${signed.slice(0, -1)}0`;
  assert.equal(await verifySessionCookieValue(tamperedSig, secret), null);

  // Wrong secret must fail
  assert.equal(await verifySessionCookieValue(signed, 'different-secret'), null);

  // Unsigned token must fail when secret is configured
  assert.equal(await verifySessionCookieValue(sessionId, secret), null);

  // Dev mode without secret still validates raw 64-hex token
  assert.equal(await verifySessionCookieValue(sessionId, undefined), sessionId);
});
