import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SITE_SETTINGS,
  buildGoogleDirectionsUrl,
  isSafeHttpUrl,
  mergeSiteSettings,
  normalizeTelPhone,
  normalizeWhatsAppNumber,
  siteSettingsSaveSchema,
} from './site-settings-schema.ts';
import { buildNotifyWhatsAppMessage } from './home-helpers.ts';
import { buildFinanceWhatsAppMessage, calculateFinanceEstimate } from './finance-calculator.ts';
import { DEFAULT_CARS_FILTER_STATE, buildSourcingWhatsAppMessage } from './cars-catalogue.ts';

test('normalizeWhatsAppNumber and normalizeTelPhone handle Kenyan 07/01 and +254 formats cleanly', () => {
  assert.equal(normalizeWhatsAppNumber('0712 345 678'), '254712345678');
  assert.equal(normalizeWhatsAppNumber('+254 720 111 222'), '254720111222');
  assert.equal(normalizeWhatsAppNumber('254720111222'), '254720111222');
  assert.equal(normalizeWhatsAppNumber(''), '');

  assert.equal(normalizeTelPhone('0712 345 678'), '+254712345678');
  assert.equal(normalizeTelPhone('+254 712 345 678'), '+254712345678');
  assert.equal(normalizeTelPhone('254712345678'), '+254712345678');
  assert.equal(normalizeTelPhone(''), '');
});

test('isSafeHttpUrl allows http/https and rejects javascript/data/relative strings', () => {
  assert.equal(isSafeHttpUrl('https://www.google.com/maps'), true);
  assert.equal(isSafeHttpUrl('http://localhost:3000'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>'), false);
  assert.equal(isSafeHttpUrl('/relative/path'), false);
  assert.equal(isSafeHttpUrl(''), false);
});

test('mergeSiteSettings fills missing/invalid fields with defaults and sanitizes unsafe directionsUrl', () => {
  const merged = mergeSiteSettings(
    {
      name: '  Rift Valley Autos  ',
      city: 'Eldoret',
      whatsapp: '0722 111 333',
      coordinates: { lat: 0.5143, lng: 35.2698 },
      directionsUrl: 'javascript:alert(1)',
      home: {
        heroHeadline: 'Trusted Cars in Eldoret',
        heroImageKey: '../../etc/passwd',
        trustFacts: ['Verified logbooks', '', 'AA inspection ok'],
      },
    },
    '2026-12-13T10:00:00.000Z',
  );

  assert.equal(merged.name, 'Rift Valley Autos');
  assert.equal(merged.city, 'Eldoret');
  assert.equal(merged.whatsapp, '254722111333');
  assert.equal(merged.email, DEFAULT_SITE_SETTINGS.email);
  assert.equal(merged.directionsUrl, buildGoogleDirectionsUrl(0.5143, 35.2698));
  assert.equal(merged.home.heroHeadline, 'Trusted Cars in Eldoret');
  assert.equal(merged.home.heroImageKey, DEFAULT_SITE_SETTINGS.home.heroImageKey);
  assert.deepEqual(merged.home.trustFacts, ['Verified logbooks', 'AA inspection ok']);
  assert.equal(merged.updatedAt, '2026-12-13T10:00:00.000Z');

  // Non-object fallback returns defaults
  const fallback = mergeSiteSettings(null);
  assert.equal(fallback.name, DEFAULT_SITE_SETTINGS.name);
});

test('siteSettingsSaveSchema validates complete settings, normalizes phone/whatsapp, and blocks bad inputs', () => {
  const validPayload = {
    ...DEFAULT_SITE_SETTINGS,
    phone: '0711 222 333',
    whatsapp: '0711 222 333',
    email: 'sales@mutaimotors-test.co.ke',
  };

  const valid = siteSettingsSaveSchema.safeParse(validPayload);
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.phone, '+254711222333');
    assert.equal(valid.data.whatsapp, '254711222333');
    assert.equal(valid.data.email, 'sales@mutaimotors-test.co.ke');
  }

  const badEmail = siteSettingsSaveSchema.safeParse({
    ...validPayload,
    email: 'not-an-email',
  });
  assert.equal(badEmail.success, false);

  const badSocial = siteSettingsSaveSchema.safeParse({
    ...validPayload,
    socialLinks: [{ name: 'Facebook', href: 'javascript:alert(1)', handle: '@mutai' }],
  });
  assert.equal(badSocial.success, false);

  const badCoords = siteSettingsSaveSchema.safeParse({
    ...validPayload,
    coordinates: { lat: 199, lng: 36.08 },
  });
  assert.equal(badCoords.success, false);
});

test('WhatsApp message helpers reflect live dealer name, owner, and city overrides', () => {
  const customSettings = {
    ...DEFAULT_SITE_SETTINGS,
    name: 'Rift Valley Motors',
    owner: 'Samuel Kiptoo',
    city: 'Eldoret',
  };

  const notifyMsg = buildNotifyWhatsAppMessage(
    {
      year: 2019,
      make: 'Subaru',
      model: 'Forester',
      price: 2_600_000,
      arrivalDate: '2026-12-20',
    },
    customSettings,
  );
  assert.match(notifyMsg, /^Hello Samuel,/);
  assert.match(notifyMsg, /Rift Valley Motors in Eldoret/);

  const estimate = calculateFinanceEstimate({
    price: 2_000_000,
    deposit: 600_000,
    annualRatePercent: 14,
    months: 48,
  });
  const financeMsg = buildFinanceWhatsAppMessage(estimate, '2019 Subaru Forester', customSettings);
  assert.match(financeMsg, /Hello Samuel/);
  assert.match(financeMsg, /Rift Valley Motors/);
  assert.match(financeMsg, /in Eldoret/);

  const sourcingMsg = buildSourcingWhatsAppMessage(
    { ...DEFAULT_CARS_FILTER_STATE, make: 'Toyota', model: 'Prado' },
    customSettings,
  );
  assert.match(sourcingMsg, /Hello Samuel/);
  assert.match(sourcingMsg, /Rift Valley Motors/);
  assert.match(sourcingMsg, /in Eldoret/);
});
