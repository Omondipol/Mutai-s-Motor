import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {
  computePriceUpdate,
  generateCarSlug,
  fromUnifiedInboxStatus,
  toUnifiedInboxStatus,
} from './admin-schemas';
import type { R2StorageBucket } from './r2-upload';
import {
  createAdminAccount,
  createAdminSession,
  deleteAdminSession,
  getSessionAdminUser,
  hashPasswordPbkdf2,
  LoginLockoutTracker,
  verifyPasswordPbkdf2,
} from '../server/admin-auth';
import {
  applyAdminCarQuickAction,
  createAdminCar,
  deleteAdminCar,
  getAdminCarById,
  getAdminDashboardStats,
  getAdminInbox,
  getPublicCatalogCars,
  updateAdminCar,
  updateAdminInboxStatus,
  uploadAdminCarPhotos,
} from '../server/admin-handlers';
import {
  handleEnquirySubmission,
  handleTestDriveSubmission,
  handleTradeInSubmission,
} from '../server/form-handlers';
import { createLocalD1Handle } from '../server/local-d1';
import { SlidingWindowRateLimiter } from '../server/rate-limit';
import { getNextAvailableTestDriveDate } from './form-schemas';

function createMemoryR2Bucket() {
  const objects = new Map<string, Uint8Array>();
  const bucket: R2StorageBucket = {
    async put(key, value) {
      objects.set(key, value instanceof Uint8Array ? value : new Uint8Array(value));
    },
    async delete(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) objects.delete(k);
    },
  };
  return { bucket, objects };
}

test('Web Crypto PBKDF2 hashes and verifies passwords with unique random salts', async () => {
  const hashA = await hashPasswordPbkdf2('MutaiNakuru2026!');
  const hashB = await hashPasswordPbkdf2('MutaiNakuru2026!');

  assert.ok(hashA.startsWith('pbkdf2$sha256$100000$'));
  assert.notEqual(hashA, hashB);
  assert.equal(await verifyPasswordPbkdf2('MutaiNakuru2026!', hashA), true);
  assert.equal(await verifyPasswordPbkdf2('WrongPassword123', hashA), false);
  assert.equal(await verifyPasswordPbkdf2('MutaiNakuru2026!', 'invalid-hash'), false);
});

test('LoginLockoutTracker locks account after 5 failed attempts and clears on success', () => {
  let now = 1_000_000;
  const tracker = new LoginLockoutTracker({
    maxFailures: 5,
    windowMs: 15 * 60 * 1000,
    now: () => now,
  });

  const key = '127.0.0.1:joseph@mutaimotors.co.ke';
  for (let i = 1; i <= 4; i++) {
    const res = tracker.recordFailure(key);
    assert.equal(res.locked, false);
    assert.equal(res.attemptsRemaining, 5 - i);
  }

  const fifth = tracker.recordFailure(key);
  assert.equal(fifth.locked, true);
  assert.equal(fifth.attemptsRemaining, 0);
  assert.equal(tracker.isLocked(key).locked, true);

  // Still locked 10 minutes later
  now += 10 * 60 * 1000;
  assert.equal(tracker.isLocked(key).locked, true);

  // Cleared after 16 minutes
  now += 6 * 60 * 1000;
  assert.equal(tracker.isLocked(key).locked, false);

  // Explicit clear resets immediately
  tracker.recordFailure(key);
  tracker.clear(key);
  assert.equal(tracker.isLocked(key).locked, false);
});

test('generateCarSlug and computePriceUpdate handle auto slugs, price drops, and badge removal', () => {
  assert.equal(
    generateCarSlug(2019, 'Toyota', 'Harrier Premium 2.0'),
    '2019-toyota-harrier-premium-2-0',
  );

  // Lowering price automatically stores old price in previousPrice
  const lowered = computePriceUpdate(3_400_000, null, 3_150_000, false);
  assert.deepEqual(lowered, { price: 3_150_000, previousPrice: 3_400_000 });

  // Removing badge clears previousPrice
  const cleared = computePriceUpdate(3_150_000, 3_400_000, 3_150_000, true);
  assert.deepEqual(cleared, { price: 3_150_000, previousPrice: null });

  // Raising price above previousPrice removes stale Price drop badge
  const raised = computePriceUpdate(3_150_000, 3_400_000, 3_450_000, false);
  assert.deepEqual(raised, { price: 3_450_000, previousPrice: null });
});

test('account creation enforces max 1 owner + max 2 staff and sessions validate/expire cleanly', async () => {
  const handle = await createLocalD1Handle(':memory:');
  try {
    const owner = await createAdminAccount(handle.db, {
      name: 'Joseph Mutai',
      email: 'joseph@mutaimotors.co.ke',
      password: 'OwnerPassword2026!',
      role: 'owner',
    });
    assert.equal(owner.ok, true);

    // Second owner blocked
    const secondOwner = await createAdminAccount(handle.db, {
      name: 'Other Owner',
      email: 'other@mutaimotors.co.ke',
      password: 'OtherPassword2026!',
      role: 'owner',
    });
    assert.equal(secondOwner.ok, false);

    // Up to 2 staff allowed
    const staff1 = await createAdminAccount(handle.db, {
      name: 'Brian Kiptoo',
      email: 'brian@mutaimotors.co.ke',
      password: 'StaffPassword1!',
      role: 'staff',
    });
    const staff2 = await createAdminAccount(handle.db, {
      name: 'Mercy Wanjiku',
      email: 'mercy@mutaimotors.co.ke',
      password: 'StaffPassword2!',
      role: 'staff',
    });
    const staff3 = await createAdminAccount(handle.db, {
      name: 'Third Staff',
      email: 'third@mutaimotors.co.ke',
      password: 'StaffPassword3!',
      role: 'staff',
    });

    assert.equal(staff1.ok, true);
    assert.equal(staff2.ok, true);
    assert.equal(staff3.ok, false);

    if (owner.ok) {
      const now = new Date('2026-06-01T10:00:00.000Z');
      const session = await createAdminSession(handle.db, owner.user.id, now);
      const found = await getSessionAdminUser(handle.db, session.sessionId, now);
      assert.equal(found?.email, 'joseph@mutaimotors.co.ke');
      assert.equal(found?.role, 'owner');

      // Expired session rejected
      const future = new Date('2026-06-20T10:00:00.000Z');
      const expired = await getSessionAdminUser(handle.db, session.sessionId, future);
      assert.equal(expired, null);

      // Logout deletes session immediately
      await deleteAdminSession(handle.db, session.sessionId);
      const afterLogout = await getSessionAdminUser(handle.db, session.sessionId, now);
      assert.equal(afterLogout, null);
    }
  } finally {
    handle.sqlite.close();
  }
});

test('admin car lifecycle: photo upload to 3 WebP sizes, create, price drop, mark sold, dashboard, inbox, and delete', async () => {
  const handle = await createLocalD1Handle(':memory:');
  const { bucket, objects } = createMemoryR2Bucket();

  try {
    // 1. Upload a real PNG image -> resized to 400, 900, 1600 WebP in R2
    const samplePng = await sharp({
      create: {
        width: 1200,
        height: 900,
        channels: 3,
        background: { r: 24, g: 32, b: 44 },
      },
    })
      .png()
      .toBuffer();

    const uploadRes = await uploadAdminCarPhotos(
      bucket,
      '2020-toyota-rav4-hybrid',
      [{ originalName: 'rav4-front.png', mimeType: 'image/png', buffer: samplePng }],
    );
    assert.equal(uploadRes.status, 201);
    assert.equal(uploadRes.body.ok, true);
    if (!uploadRes.body.ok) return;
    assert.equal(uploadRes.body.images.length, 1);

    const r2Key = uploadRes.body.images[0].r2Key;
    assert.equal(objects.has(`${r2Key}-400.webp`), true);
    assert.equal(objects.has(`${r2Key}-900.webp`), true);
    assert.equal(objects.has(`${r2Key}-1600.webp`), true);

    // 2. Create car
    const createRes = await createAdminCar(handle.db, {
      make: 'Toyota',
      model: 'RAV4 Hybrid Limited',
      year: 2020,
      slug: '',
      price: 4_500_000,
      clearPriceDrop: false,
      mileageKm: 52_000,
      fuel: 'Hybrid',
      transmission: 'Automatic',
      bodyType: 'SUV',
      engineCc: 2500,
      drive: 'AWD',
      colour: 'Midnight Blue',
      condition: 'Foreign used',
      registrationStatus: 'Unregistered — duty paid',
      description: 'Clean 2020 RAV4 Hybrid inspected at our Nakuru workshop with verified auction sheet.',
      features: ['Reverse camera', 'Push to start', 'Sunroof'],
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
        inspectedAt: '2026-05-20',
      },
      status: 'available',
      featured: true,
      arrivalDate: null,
      images: [{ r2Key, altText: '2020 Toyota RAV4 Hybrid front view' }],
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.ok, true);
    if (!createRes.body.ok) return;

    const carId = createRes.body.car.id;
    const carSlug = createRes.body.car.slug;
    assert.equal(carSlug, '2020-toyota-rav4-hybrid-limited');
    assert.equal(createRes.body.car.previousPrice, null);

    // Immediately visible in live public catalog
    const catalog = await getPublicCatalogCars(handle.db);
    assert.ok(catalog.some((c) => c.slug === carSlug));

    // 3. Lower price -> previousPrice automatically saved
    const loweredRes = await updateAdminCar(handle.db, carId, {
      make: 'Toyota',
      model: 'RAV4 Hybrid Limited',
      year: 2020,
      slug: carSlug,
      price: 4_250_000,
      clearPriceDrop: false,
      mileageKm: 52_000,
      fuel: 'Hybrid',
      transmission: 'Automatic',
      bodyType: 'SUV',
      engineCc: 2500,
      drive: 'AWD',
      colour: 'Midnight Blue',
      condition: 'Foreign used',
      registrationStatus: 'Unregistered — duty paid',
      description: 'Clean 2020 RAV4 Hybrid inspected at our Nakuru workshop with verified auction sheet.',
      features: ['Reverse camera', 'Push to start', 'Sunroof'],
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
        inspectedAt: '2026-05-20',
      },
      status: 'available',
      featured: true,
      arrivalDate: null,
      images: [{ r2Key, altText: '2020 Toyota RAV4 Hybrid front view' }],
    });
    assert.equal(loweredRes.status, 200);
    assert.equal(loweredRes.body.ok, true);
    if (!loweredRes.body.ok) return;
    assert.equal(loweredRes.body.car.price, 4_250_000);
    assert.equal(loweredRes.body.car.previousPrice, 4_500_000);

    // 4. Clear Price drop badge via quick action
    const clearedRes = await applyAdminCarQuickAction(handle.db, carId, {
      action: 'clear_price_drop',
    });
    assert.equal(clearedRes.status, 200);
    assert.equal(clearedRes.body.ok, true);
    if (clearedRes.body.ok) {
      assert.equal(clearedRes.body.car.previousPrice, null);
    }

    // 5. Mark sold records soldAt timestamp
    const soldRes = await applyAdminCarQuickAction(handle.db, carId, { action: 'mark_sold' });
    assert.equal(soldRes.status, 200);
    assert.equal(soldRes.body.ok, true);
    if (soldRes.body.ok) {
      assert.equal(soldRes.body.car.status, 'sold');
      assert.ok(soldRes.body.car.soldAt);
    }

    // 6. Create an enquiry, test drive, and trade-in -> check dashboard & inbox status updates
    const rateLimiter = new SlidingWindowRateLimiter({ windowMs: 60_000, maxRequests: 20 });
    const mockSendEmail = async () => ({ sent: true as const, mode: 'logged' as const });

    const enquirySubmit = await handleEnquirySubmission(
      {
        name: 'Grace Njeri',
        phone: '0722111222',
        email: 'grace@example.com',
        message: 'Is the RAV4 Hybrid still available to view in Nakuru?',
        carSlug,
        source: 'enquiry',
      },
      {
        db: handle.db,
        rateLimiter,
        clientIp: '41.90.10.1',
        verifyTurnstile: async () => ({ ok: true, mode: 'verified' }),
        sendEmail: mockSendEmail,
      },
    );
    assert.equal(enquirySubmit.status, 201);

    const availableCarForDrive = catalog.find(
      (c) => c.status === 'available' && c.slug !== carSlug,
    );
    assert.ok(availableCarForDrive);

    const tdSubmit = await handleTestDriveSubmission(
      {
        carSlug: availableCarForDrive.slug,
        preferredDate: getNextAvailableTestDriveDate(),
        preferredTime: '10:30 – 12:00',
        name: 'Peter Kamau',
        phone: '0711333444',
      },
      {
        db: handle.db,
        rateLimiter,
        clientIp: '41.90.10.2',
        verifyTurnstile: async () => ({ ok: true, mode: 'verified' }),
        sendEmail: mockSendEmail,
      },
    );
    assert.equal(tdSubmit.status, 201);

    const tiSubmit = await handleTradeInSubmission(
      {
        name: 'David Kiprop',
        phone: '0700555666',
        email: '',
        make: 'Mazda',
        model: 'Demio',
        year: 2016,
        mileageKm: 92_000,
        askingPrice: 950_000,
        notes: 'Clean Nakuru commuter looking to upgrade.',
      },
      [],
      {
        db: handle.db,
        rateLimiter,
        bucket,
        clientIp: '41.90.10.3',
        verifyTurnstile: async () => ({ ok: true, mode: 'verified' }),
        sendEmail: mockSendEmail,
      },
    );
    assert.equal(tiSubmit.status, 201);

    const stats = await getAdminDashboardStats(handle.db);
    assert.ok(stats.counts.available > 0);
    assert.ok(stats.counts.sold >= 1);
    assert.equal(stats.counts.newEnquiries, 1);
    assert.equal(stats.counts.upcomingTestDrives, 1);
    assert.equal(stats.topViewedCars.length, 5);

    const inbox = await getAdminInbox(handle.db);
    assert.equal(inbox.enquiries.length, 1);
    assert.equal(inbox.testDrives.length, 1);
    assert.equal(inbox.tradeIns.length, 1);

    // Update inbox statuses across all 3 tabs
    assert.equal(
      toUnifiedInboxStatus('test-drives', fromUnifiedInboxStatus('test-drives', 'contacted')),
      'contacted',
    );
    const enqUpdate = await updateAdminInboxStatus(
      handle.db,
      'enquiries',
      inbox.enquiries[0].id,
      { status: 'contacted' },
    );
    const tdUpdate = await updateAdminInboxStatus(
      handle.db,
      'test-drives',
      inbox.testDrives[0].id,
      { status: 'closed' },
    );
    const tiUpdate = await updateAdminInboxStatus(
      handle.db,
      'trade-ins',
      inbox.tradeIns[0].id,
      { status: 'contacted' },
    );
    assert.equal(enqUpdate.status, 200);
    assert.equal(tdUpdate.status, 200);
    assert.equal(tiUpdate.status, 200);

    // 7. Delete car removes DB record and R2 variants
    const delRes = await deleteAdminCar(handle.db, bucket, carId);
    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.ok, true);
    assert.equal(await getAdminCarById(handle.db, carId), null);
  } finally {
    handle.sqlite.close();
  }
});
