import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {
  buildFinanceWhatsAppMessage,
  calculateFinanceEstimate,
  getDefaultDeposit,
} from './finance-calculator';
import {
  getNextAvailableTestDriveDate,
  isValidKenyanPhone,
  normalizeKenyanPhone,
  validateTestDriveDate,
} from './form-schemas';
import {
  handleEnquirySubmission,
  handleTestDriveSubmission,
  handleTradeInSubmission,
} from '../server/form-handlers';
import { createLocalD1Handle } from '../server/local-d1';
import { SlidingWindowRateLimiter } from '../server/rate-limit';
import { buildDealerEmailHtml } from '../server/resend';
import type { R2StorageBucket } from './r2-upload';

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

test('finance calculator computes accurate reducing-balance monthly payment, total repayment, and interest', () => {
  const price = 3_200_000;
  const deposit = getDefaultDeposit(price);
  assert.equal(deposit, 960_000); // 30%

  const estimate = calculateFinanceEstimate({
    price,
    deposit,
    annualRatePercent: 14,
    months: 48,
  });

  assert.equal(estimate.depositPercent, 30);
  assert.equal(estimate.loanAmount, 2_240_000);
  // Standard formula: 2,240,000 * (r*(1+r)^48)/((1+r)^48 - 1) where r = 0.14/12 ≈ 61,211
  assert.ok(estimate.monthlyPayment >= 61_200 && estimate.monthlyPayment <= 61_230);
  assert.equal(estimate.totalInterest, estimate.totalRepayment - estimate.loanAmount);
  assert.ok(estimate.totalInterest > 600_000);

  const waMessage = buildFinanceWhatsAppMessage(estimate, '2019 Toyota Harrier Premium');
  assert.match(waMessage, /2019 Toyota Harrier Premium/);
  assert.match(waMessage, /KSh 3,200,000/);
  assert.match(waMessage, /14% p\.a\. over 48 months/);
});

test('Kenyan phone validator accepts local & +254 mobile/landline numbers and rejects invalid ones', () => {
  assert.equal(normalizeKenyanPhone('0712 345 678'), '+254712345678');
  assert.equal(normalizeKenyanPhone('0110-223-344'), '+254110223344');
  assert.equal(normalizeKenyanPhone('+254 722 987 654'), '+254722987654');
  assert.equal(normalizeKenyanPhone('254700000000'), '+254700000000');
  assert.equal(normalizeKenyanPhone('051 221 0000'), '+254512210000');

  assert.equal(isValidKenyanPhone('12345'), false);
  assert.equal(isValidKenyanPhone('+1 555 123 4567'), false);
  assert.equal(isValidKenyanPhone('0812 345 678'), false);
});

test('test drive date validator rejects past dates and Sundays, and next available skips Sunday', () => {
  // Saturday 12 December 2026 at 10:00 EAT (07:00 UTC)
  const saturday = new Date('2026-12-12T07:00:00Z');
  assert.equal(getNextAvailableTestDriveDate(saturday), '2026-12-14'); // Monday, skipping Sunday 13th

  const pastCheck = validateTestDriveDate('2026-12-11', saturday);
  assert.equal(pastCheck.valid, false);
  assert.equal(pastCheck.reason, 'past');

  const sundayCheck = validateTestDriveDate('2026-12-13', saturday);
  assert.equal(sundayCheck.valid, false);
  assert.equal(sundayCheck.reason, 'sunday');

  const mondayCheck = validateTestDriveDate('2026-12-14', saturday);
  assert.equal(mondayCheck.valid, true);
});

test('server form handlers validate with Zod, enforce honeypot/Turnstile/rate-limit, save to D1, resize R2 photos, and email via Resend', async () => {
  const { db, sqlite } = await createLocalD1Handle(':memory:');
  const { bucket, objects } = createMemoryR2Bucket();
  const rateLimiter = new SlidingWindowRateLimiter({ windowMs: 60_000, maxRequests: 2 });
  const sentEmails: Array<{ subject: string; heading: string }> = [];

  const mockSendEmail = async (input: { subject: string; heading: string; intro: string; rows: Array<{ label: string; value: string }> }) => {
    // Ensure HTML email builder escapes unsafe tags
    const html = buildDealerEmailHtml(input.heading, input.intro, input.rows);
    assert.ok(!html.includes('<script>'));
    sentEmails.push({ subject: input.subject, heading: input.heading });
    return { sent: true, id: `email_${sentEmails.length}` };
  };

  // 1. Valid enquiry persists to D1 and triggers Resend
  const enquiryRes = await handleEnquirySubmission(
    {
      carSlug: '2019-toyota-harrier-premium',
      carTitle: '2019 Toyota Harrier Premium',
      name: 'David Kiprono',
      phone: '0712 345 678',
      email: 'david@example.com',
      message: 'Please confirm if this Harrier is ready for viewing tomorrow <script>alert(1)</script>.',
      source: 'enquiry',
      turnstileToken: 'valid-token',
      website: '',
    },
    {
      db,
      rateLimiter,
      clientIp: '41.90.10.1',
      verifyTurnstile: async () => ({ ok: true, mode: 'verified' }),
      sendEmail: mockSendEmail,
    },
  );

  assert.equal(enquiryRes.status, 201);
  assert.equal(enquiryRes.body.ok, true);
  assert.equal(sentEmails.length, 1);

  const enquiryCount = sqlite.prepare('SELECT COUNT(*) AS cnt FROM enquiries').get() as { cnt: number };
  assert.equal(enquiryCount.cnt, 1);

  // 2. Honeypot trap rejects spam without touching D1 or Resend
  const spamRes = await handleEnquirySubmission(
    {
      name: 'Spam Bot',
      phone: '0712 345 678',
      message: 'Click here for cheap loans right now',
      website: 'https://spam.example',
    },
    {
      db,
      rateLimiter,
      clientIp: '41.90.10.2',
      verifyTurnstile: async () => ({ ok: true, mode: 'verified' }),
      sendEmail: mockSendEmail,
    },
  );
  assert.equal(spamRes.status, 400);
  assert.equal(spamRes.body.ok, false);
  const enquiryCountAfterSpam = sqlite.prepare('SELECT COUNT(*) AS cnt FROM enquiries').get() as { cnt: number };
  assert.equal(enquiryCountAfterSpam.cnt, 1);
  assert.equal(sentEmails.length, 1);

  // 3. Turnstile rejection blocks submission before D1
  const turnstileFailRes = await handleEnquirySubmission(
    {
      name: 'Mary Wanjiru',
      phone: '0722 111 222',
      message: 'Hello, can I inspect the Mazda CX-5 this Friday?',
    },
    {
      db,
      rateLimiter,
      clientIp: '41.90.10.3',
      verifyTurnstile: async () => ({ ok: false, mode: 'failed', friendlyMessage: 'Check failed' }),
      sendEmail: mockSendEmail,
    },
  );
  assert.equal(turnstileFailRes.status, 400);
  assert.equal(turnstileFailRes.body.error, 'Check failed');

  // 4. Rate limiter blocks 3rd submission from same IP with 429
  await handleEnquirySubmission(
    {
      name: 'Second Enquiry',
      phone: '0712 345 678',
      message: 'Following up on finance options for Nakuru.',
    },
    {
      db,
      rateLimiter,
      clientIp: '41.90.10.1',
      verifyTurnstile: async () => ({ ok: true, mode: 'verified' }),
      sendEmail: mockSendEmail,
    },
  );
  const rateLimitedRes = await handleEnquirySubmission(
    {
      name: 'Third Enquiry',
      phone: '0712 345 678',
      message: 'Sending a third message right away.',
    },
    {
      db,
      rateLimiter,
      clientIp: '41.90.10.1',
      verifyTurnstile: async () => ({ ok: true, mode: 'verified' }),
      sendEmail: mockSendEmail,
    },
  );
  assert.equal(rateLimitedRes.status, 429);
  assert.equal(rateLimitedRes.body.ok, false);

  // 5. Test drive rejects sold car & Sunday, accepts valid weekday
  const fixedNow = () => new Date('2026-12-10T07:00:00Z'); // Thursday
  const soldTd = await handleTestDriveSubmission(
    {
      carSlug: '2019-ford-ranger-wildtrak-3-2', // sold car in seed
      preferredDate: '2026-12-12',
      preferredTime: '10:30 – 12:00',
      name: 'Peter Otieno',
      phone: '0712 000 111',
    },
    {
      db,
      rateLimiter,
      clientIp: '41.90.10.4',
      now: fixedNow,
      verifyTurnstile: async () => ({ ok: true, mode: 'verified' }),
      sendEmail: mockSendEmail,
    },
  );
  assert.equal(soldTd.status, 400);

  const validTd = await handleTestDriveSubmission(
    {
      carSlug: '2019-toyota-harrier-premium',
      preferredDate: '2026-12-12',
      preferredTime: '10:30 – 12:00',
      name: 'Peter Otieno',
      phone: '0712 000 111',
    },
    {
      db,
      rateLimiter,
      clientIp: '41.90.10.5',
      now: fixedNow,
      verifyTurnstile: async () => ({ ok: true, mode: 'verified' }),
      sendEmail: mockSendEmail,
    },
  );
  assert.equal(validTd.status, 201);
  assert.equal(validTd.body.ok, true);
  const tdCount = sqlite.prepare('SELECT COUNT(*) AS cnt FROM test_drives').get() as { cnt: number };
  assert.equal(tdCount.cnt, 1);

  // 6. Trade-in with real PNG photo resizes into 3 WebP sizes in R2 and stores keys in D1
  const samplePng = await sharp({
    create: {
      width: 640,
      height: 480,
      channels: 3,
      background: { r: 180, g: 184, b: 190 },
    },
  })
    .png()
    .toBuffer();

  const tradeInRes = await handleTradeInSubmission(
    {
      name: 'Samuel Njoroge',
      phone: '0722 334 455',
      email: 'samuel@example.com',
      make: 'Toyota',
      model: 'Fielder',
      year: 2016,
      mileageKm: 118000,
      askingPrice: 1450000,
      notes: 'Clean Nakuru family car with full logbook.',
    },
    [{ buffer: new Uint8Array(samplePng), mimeType: 'image/png', originalName: 'front.png' }],
    {
      db,
      bucket,
      rateLimiter,
      clientIp: '41.90.10.6',
      verifyTurnstile: async () => ({ ok: true, mode: 'verified' }),
      sendEmail: mockSendEmail,
    },
  );

  assert.equal(tradeInRes.status, 201);
  assert.equal(tradeInRes.body.ok, true);
  assert.equal(tradeInRes.body.photoKeys?.length, 1);
  // 3 WebP variants stored in R2 (400, 900, 1600)
  assert.equal(objects.size, 3);
  for (const key of objects.keys()) {
    assert.match(key, /-(400|900|1600)\.webp$/);
  }

  const tradeInRow = sqlite.prepare('SELECT photo_keys FROM trade_ins').get() as { photo_keys: string };
  const parsedKeys = JSON.parse(tradeInRow.photo_keys) as string[];
  assert.equal(parsedKeys.length, 1);

  // Reject more than 6 photos cleanly
  const sevenPhotos = Array.from({ length: 7 }, () => ({
    buffer: new Uint8Array(samplePng),
    mimeType: 'image/png',
  }));
  const tooManyRes = await handleTradeInSubmission(
    {
      name: 'Samuel Njoroge',
      phone: '0722 334 455',
      make: 'Toyota',
      model: 'Fielder',
      year: 2016,
      mileageKm: 118000,
    },
    sevenPhotos,
    {
      db,
      bucket,
      rateLimiter,
      clientIp: '41.90.10.7',
      verifyTurnstile: async () => ({ ok: true, mode: 'verified' }),
      sendEmail: mockSendEmail,
    },
  );
  assert.equal(tooManyRes.status, 400);
});
