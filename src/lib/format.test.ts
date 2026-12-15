import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDealerLocation,
  formatPrice,
  formatMileage,
  buildWhatsAppUrl,
  isCarDetailPath,
  shouldShowFloatingWhatsApp,
} from './format';

test('formatPrice formats Kenyan Shillings with commas', () => {
  assert.equal(formatPrice(3200000), 'KSh 3,200,000');
  assert.equal(formatPrice(950000), 'KSh 950,000');
  assert.equal(formatPrice(6450000.4), 'KSh 6,450,000');
});

test('formatMileage formats kilometres with commas and unit', () => {
  assert.equal(formatMileage(84000), '84,000 km');
  assert.equal(formatMileage(12500), '12,500 km');
});

test('buildWhatsAppUrl builds valid wa.me links with encoded text', () => {
  assert.equal(
    buildWhatsAppUrl('Hello Joseph', '254700000000'),
    'https://wa.me/254700000000?text=Hello%20Joseph',
  );
  assert.equal(buildWhatsAppUrl('', '+254 700 000 000'), 'https://wa.me/254700000000');
});

test('floating WhatsApp button hides only on car detail pages', () => {
  assert.equal(isCarDetailPath('/cars/2019-toyota-harrier-premium'), true);
  assert.equal(isCarDetailPath('/cars/2019-toyota-harrier-premium/'), true);
  assert.equal(isCarDetailPath('/cars'), false);
  assert.equal(isCarDetailPath('/cars/'), false);
  assert.equal(isCarDetailPath('/'), false);

  assert.equal(shouldShowFloatingWhatsApp('/'), true);
  assert.equal(shouldShowFloatingWhatsApp('/cars'), true);
  assert.equal(shouldShowFloatingWhatsApp('/styleguide'), true);
  assert.equal(shouldShowFloatingWhatsApp('/missing-page'), true);
  assert.equal(shouldShowFloatingWhatsApp('/cars/2019-toyota-harrier-premium'), false);
});

test('formatDealerLocation avoids duplicating city or country when already present in address', () => {
  assert.equal(formatDealerLocation('[Street], Nakuru', 'Nakuru', 'Kenya'), '[Street], Nakuru, Kenya');
  assert.equal(formatDealerLocation('Kenyatta Avenue', 'Nakuru', 'Kenya'), 'Kenyatta Avenue, Nakuru, Kenya');
  assert.equal(formatDealerLocation('Plot 4, Nakuru, Kenya', 'Nakuru', 'Kenya'), 'Plot 4, Nakuru, Kenya');
});
