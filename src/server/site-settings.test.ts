import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import worker, { type WorkerEnv } from '../worker.ts';
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from '../lib/site-settings-schema.ts';
import { getNextAvailableTestDriveDate } from '../lib/form-schemas.ts';
import {
  ADMIN_SESSION_COOKIE,
  createSignedSessionToken,
  hashAdminPassword,
} from './admin-password-auth.ts';
import { createLocalD1Handle, wrapSqliteAsD1 } from './local-d1.ts';
import { resolveDealerNotificationEmail } from './site-settings-handlers.ts';

const TEST_SESSION_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';
const TEST_USERNAME = 'joseph.mutai';
const TEST_PASSWORD = 'Mutai!Nakuru#2026';

function createMemoryR2Bucket() {
  const objects = new Map<string, { body: Uint8Array; httpMetadata?: Record<string, string> }>();
  const bucket = {
    async put(key: string, value: Uint8Array | ArrayBuffer | string, opts?: { httpMetadata?: Record<string, string> }) {
      const bytes =
        typeof value === 'string'
          ? new TextEncoder().encode(value)
          : value instanceof Uint8Array
            ? value
            : new Uint8Array(value);
      objects.set(key, { body: bytes, httpMetadata: opts?.httpMetadata });
      return { key };
    },
    async get(key: string) {
      const found = objects.get(key);
      if (!found) return null;
      return {
        key,
        size: found.body.byteLength,
        uploaded: new Date(),
        async text() {
          return new TextDecoder().decode(found.body);
        },
        async arrayBuffer() {
          return found.body.slice().buffer;
        },
      };
    },
    async list(opts?: { prefix?: string }) {
      const prefix = opts?.prefix ?? '';
      const matched = Array.from(objects.entries())
        .filter(([k]) => k.startsWith(prefix))
        .map(([key, val]) => ({
          key,
          size: val.body.byteLength,
          uploaded: new Date(),
        }));
      return { objects: matched, truncated: false };
    },
    async delete(keys: string | string[]) {
      const arr = Array.isArray(keys) ? keys : [keys];
      for (const k of arr) objects.delete(k);
    },
  };
  return bucket as unknown as WorkerEnv['MEDIA'];
}

function createWorkerEnv(
  d1: WorkerEnv['DB'],
  passwordHash: string,
  extra?: Partial<WorkerEnv>,
): WorkerEnv {
  return {
    DB: d1,
    MEDIA: createMemoryR2Bucket(),
    ADMIN_USERNAME: TEST_USERNAME,
    ADMIN_PASSWORD_HASH: passwordHash,
    SESSION_SECRET: TEST_SESSION_SECRET,
    DEALER_EMAIL: 'env-dealer@mutaimotors.co.ke',
    ASSETS: {
      async fetch(input) {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url;
        return new Response(`<html><body>SPA:${new URL(url).pathname}</body></html>`, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      },
    },
    ...extra,
  };
}

test('resolveDealerNotificationEmail lets custom DB email override DEALER_EMAIL env var', () => {
  assert.equal(
    resolveDealerNotificationEmail(DEFAULT_SITE_SETTINGS.email, 'owner-override@example.com'),
    'owner-override@example.com',
  );
  assert.equal(
    resolveDealerNotificationEmail('newyard@mutaimotors.co.ke', 'owner-override@example.com'),
    'newyard@mutaimotors.co.ke',
  );
  assert.equal(resolveDealerNotificationEmail(undefined, undefined), DEFAULT_SITE_SETTINGS.email);
});

test('Worker site-settings lifecycle: public defaults, auth/CSRF gates, D1 save, backups, cars CRUD, and Resend email routing', async () => {
  const { d1, sqlite } = await createLocalD1Handle(':memory:');

  try {
    const passwordHash = await hashAdminPassword(TEST_PASSWORD);
    const capturedEmails: Array<{ to: string[]; subject: string; html: string }> = [];
    const originalFetch = globalThis.fetch;

    const env = createWorkerEnv(d1, passwordHash, {
      RESEND_API_KEY: 're_test_123456789',
    });

    const token = await createSignedSessionToken(TEST_USERNAME, TEST_SESSION_SECRET);
    const cookieHeader = `${ADMIN_SESSION_COOKIE}=${token}`;

    // 1. Public GET /api/site-settings stays open and returns defaults
    const publicGet = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/site-settings'),
      env,
    );
    assert.equal(publicGet.status, 200);
    const publicGetJson = (await publicGet.json()) as { ok: boolean; settings: SiteSettings };
    assert.equal(publicGetJson.ok, true);
    assert.equal(publicGetJson.settings.name, DEFAULT_SITE_SETTINGS.name);
    assert.equal(publicGetJson.settings.email, DEFAULT_SITE_SETTINGS.email);

    // 2. Unauthenticated /api/admin/settings returns 401 JSON
    const unauthGet = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/settings'),
      env,
    );
    assert.equal(unauthGet.status, 401);

    const unauthPut = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(DEFAULT_SITE_SETTINGS),
      }),
      env,
    );
    assert.equal(unauthPut.status, 401);

    // 3. Cross-origin CSRF PUT /api/admin/settings returns 403
    const csrfPut = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/settings', {
        method: 'PUT',
        headers: {
          Cookie: cookieHeader,
          Origin: 'https://evil-attacker.example',
          Host: 'mutai-s-motor.example',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(DEFAULT_SITE_SETTINGS),
      }),
      env,
    );
    assert.equal(csrfPut.status, 403);

    // 4. Invalid settings payload returns 400 with fieldErrors
    const badPut = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/settings', {
        method: 'PUT',
        headers: {
          Cookie: cookieHeader,
          Origin: 'https://mutai-s-motor.example',
          Host: 'mutai-s-motor.example',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ...DEFAULT_SITE_SETTINGS, email: 'invalid-email' }),
      }),
      env,
    );
    assert.equal(badPut.status, 400);
    const badJson = (await badPut.json()) as { ok: boolean; fieldErrors?: Record<string, string> };
    assert.equal(badJson.ok, false);
    assert.ok(badJson.fieldErrors?.email);

    // 5. Valid PUT /api/admin/settings persists to D1 and updates public /api/site-settings
    const updatedPayload: SiteSettings = {
      ...DEFAULT_SITE_SETTINGS,
      name: 'Mutai Rift Motors',
      owner: 'Joseph Mutai',
      city: 'Eldoret',
      address: 'Uganda Road, Yard 4',
      phone: '0799 888 777',
      phoneDisplay: '+254 799 888 777',
      whatsapp: '0799 888 777',
      email: 'updated-desk@mutairift.co.ke',
      home: {
        ...DEFAULT_SITE_SETTINGS.home,
        heroHeadline: 'Reliable Inspected Vehicles in Eldoret',
        reviews: [
          ...DEFAULT_SITE_SETTINGS.home.reviews,
          {
            id: 'rev-test-1',
            name: 'Beatrice Chebet',
            town: 'Eldoret',
            carBought: '2018 Mazda CX-5',
            quote: 'Smooth handover, clear NTSA transfer, and zero surprises on the highway.',
          },
        ],
      },
    };

    const validPut = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/settings', {
        method: 'PUT',
        headers: {
          Cookie: cookieHeader,
          Origin: 'https://mutai-s-motor.example',
          Host: 'mutai-s-motor.example',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedPayload),
      }),
      env,
    );
    assert.equal(validPut.status, 200);
    const validPutJson = (await validPut.json()) as {
      ok: boolean;
      settings: SiteSettings;
      revalidated: { paths: string[] };
    };
    assert.equal(validPutJson.ok, true);
    assert.equal(validPutJson.settings.name, 'Mutai Rift Motors');
    assert.equal(validPutJson.settings.phone, '+254799888777');
    assert.equal(validPutJson.settings.whatsapp, '254799888777');
    assert.ok(validPutJson.revalidated.paths.includes('/'));

    const publicAfter = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/site-settings'),
      env,
    );
    const publicAfterJson = (await publicAfter.json()) as { ok: boolean; settings: SiteSettings };
    assert.equal(publicAfterJson.ok, true);
    assert.equal(publicAfterJson.settings.name, 'Mutai Rift Motors');
    assert.equal(publicAfterJson.settings.email, 'updated-desk@mutairift.co.ke');
    assert.equal(publicAfterJson.settings.home.heroHeadline, 'Reliable Inspected Vehicles in Eldoret');
    assert.equal(
      publicAfterJson.settings.home.reviews.some((r) => r.id === 'rev-test-1'),
      true,
    );

    // 6. Backup export includes live siteSettings
    const backupRunRes = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/backups/run', {
        method: 'POST',
        headers: {
          Cookie: cookieHeader,
          Origin: 'https://mutai-s-motor.example',
          Host: 'mutai-s-motor.example',
        },
      }),
      env,
    );
    assert.equal(backupRunRes.status, 201);

    const backupDownloadRes = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/backups/latest', {
        headers: { Cookie: cookieHeader },
      }),
      env,
    );
    assert.equal(backupDownloadRes.status, 200);
    const backupJson = JSON.parse(await backupDownloadRes.text()) as {
      counts: { siteSettings?: number; cars: number };
      data: {
        siteSettings?: Array<{ key: string; value: SiteSettings }>;
        cars: unknown[];
      };
    };
    const backedUpSettings = backupJson.data.siteSettings?.find((row) => row.key === 'default')?.value;
    assert.equal(backedUpSettings?.name, 'Mutai Rift Motors');
    assert.equal(backedUpSettings?.email, 'updated-desk@mutairift.co.ke');
    assert.ok(backupJson.data.cars.length > 0);

    // 7. Admin car CRUD syncs immediately to public /api/cars and /api/cars/:slug
    const createCarRes = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/cars', {
        method: 'POST',
        headers: {
          Cookie: cookieHeader,
          Origin: 'https://mutai-s-motor.example',
          Host: 'mutai-s-motor.example',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          make: 'Toyota',
          model: 'Land Cruiser Prado TX',
          year: 2019,
          price: 6850000,
          mileageKm: 58000,
          fuel: 'Diesel',
          transmission: 'Automatic',
          bodyType: 'SUV',
          engineCc: 2800,
          drive: '4WD',
          colour: 'Pearl White',
          condition: 'Foreign used',
          registrationStatus: 'Clean logbook, newly registered',
          description:
            'One-owner Japanese import with full auction sheet verification and clean chassis.',
          features: ['Sunroof', '7 seats', 'Reverse camera'],
          status: 'available',
          featured: true,
          images: [{ r2Key: 'cars/seed/harrier-front', altText: 'Prado front' }],
          inspection: {
            engine: true,
            gearbox: true,
            brakes: true,
            suspension: true,
            tyres: true,
            electrics: true,
            airConditioning: true,
            accidentHistory: true,
            ownershipDocuments: true,
            inspectedBy: 'Mutai Motors Nakuru Workshop',
            inspectedAt: '2026-12-13',
          },
        }),
      }),
      env,
    );
    assert.equal(createCarRes.status, 201);
    const createdCarJson = (await createCarRes.json()) as {
      ok: boolean;
      car: { id: number; slug: string; price: number };
    };
    assert.equal(createdCarJson.ok, true);

    const singleCarRes = await worker.fetch(
      new Request(`https://mutai-s-motor.example/api/cars/${createdCarJson.car.slug}`),
      env,
    );
    assert.equal(singleCarRes.status, 200);
    const singleCarJson = (await singleCarRes.json()) as { ok: boolean; car: { slug: string; price: number } };
    assert.equal(singleCarJson.car.slug, createdCarJson.car.slug);
    assert.equal(singleCarJson.car.price, 6850000);

    // 8. Public enquiry + test-drive forms route notification email to updated DB email and appear in Admin Inbox
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const targetUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (targetUrl === 'https://api.resend.com/emails') {
        const parsed = JSON.parse(String(init?.body ?? '{}')) as {
          to: string[];
          subject: string;
          html: string;
        };
        capturedEmails.push(parsed);
        return new Response(JSON.stringify({ id: `email_${capturedEmails.length}` }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    try {
      const enquiryRes = await worker.fetch(
        new Request('https://mutai-s-motor.example/api/enquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            carSlug: createdCarJson.car.slug,
            carTitle: '2019 Toyota Land Cruiser Prado TX',
            name: 'Kelvin Kipchoge',
            phone: '0712 444 555',
            email: 'kelvin@example.com',
            message: 'Is this Prado available for viewing tomorrow morning?',
            source: 'enquiry',
            website: '',
          }),
        }),
        env,
      );
      assert.equal(enquiryRes.status, 201);

      const testDriveRes = await worker.fetch(
        new Request('https://mutai-s-motor.example/api/test-drives', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            carSlug: createdCarJson.car.slug,
            preferredDate: getNextAvailableTestDriveDate(),
            preferredTime: '09:00 – 10:30',
            name: 'Faith Mutheu',
            phone: '0722 999 111',
            website: '',
          }),
        }),
        env,
      );
      assert.equal(testDriveRes.status, 201);
    } finally {
      globalThis.fetch = originalFetch;
    }

    assert.equal(capturedEmails.length, 2);
    assert.deepEqual(capturedEmails[0].to, ['updated-desk@mutairift.co.ke']);
    assert.match(capturedEmails[0].html, /Mutai Rift Motors/);
    assert.match(capturedEmails[0].html, /Eldoret/);
    assert.deepEqual(capturedEmails[1].to, ['updated-desk@mutairift.co.ke']);

    // Verify both leads appear in Admin Inbox & Dashboard
    const inboxRes = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/inbox', {
        headers: { Cookie: cookieHeader },
      }),
      env,
    );
    assert.equal(inboxRes.status, 200);
    const inboxJson = (await inboxRes.json()) as {
      ok: boolean;
      data: {
        enquiries: Array<{ name: string; carSlug: string }>;
        testDrives: Array<{ name: string; carSlug: string }>;
      };
    };
    assert.equal(
      inboxJson.data.enquiries.some((e) => e.name === 'Kelvin Kipchoge' && e.carSlug === createdCarJson.car.slug),
      true,
    );
    assert.equal(
      inboxJson.data.testDrives.some((td) => td.name === 'Faith Mutheu' && td.carSlug === createdCarJson.car.slug),
      true,
    );

    // Clean up created test car via Admin DELETE
    const deleteRes = await worker.fetch(
      new Request(`https://mutai-s-motor.example/api/admin/cars/${createdCarJson.car.id}`, {
        method: 'DELETE',
        headers: {
          Cookie: cookieHeader,
          Origin: 'https://mutai-s-motor.example',
          Host: 'mutai-s-motor.example',
        },
      }),
      env,
    );
    assert.equal(deleteRes.status, 200);

    const afterDeleteRes = await worker.fetch(
      new Request(`https://mutai-s-motor.example/api/cars/${createdCarJson.car.slug}`),
      env,
    );
    assert.equal(afterDeleteRes.status, 404);
  } finally {
    sqlite.close();
  }
});

test('Worker public /api/site-settings and /api/admin/settings auto-initialize missing D1 schema on fresh database', async () => {
  const emptySqlite = new DatabaseSync(':memory:');
  try {
    const emptyD1 = wrapSqliteAsD1(emptySqlite);
    const passwordHash = await hashAdminPassword(TEST_PASSWORD);
    const env = createWorkerEnv(emptyD1, passwordHash);

    const publicSettingsRes = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/site-settings'),
      env,
    );
    assert.equal(publicSettingsRes.status, 200);
    const publicJson = (await publicSettingsRes.json()) as { ok: boolean; settings: SiteSettings };
    assert.equal(publicJson.ok, true);
    assert.equal(publicJson.settings.name, DEFAULT_SITE_SETTINGS.name);

    const sitemapRes = await worker.fetch(
      new Request('https://mutai-motors.example/sitemap.xml'),
      env,
    );
    assert.equal(sitemapRes.status, 200);
    const sitemapXml = await sitemapRes.text();
    assert.ok(sitemapXml.includes('<loc>https://mutai-motors.example/privacy</loc>'));
    assert.ok(sitemapXml.includes('<loc>https://mutai-motors.example/terms</loc>'));
  } finally {
    emptySqlite.close();
  }
});
