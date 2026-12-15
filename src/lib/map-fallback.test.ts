import test from 'node:test';
import assert from 'node:assert/strict';
import { siteConfig } from '../config/site.config';
import { MAP_LOAD_ERROR_MESSAGE, resolveMapDirectionsUrl } from './map-fallback';

test('MAP_LOAD_ERROR_MESSAGE uses neutral copy without AI Studio references', () => {
  assert.equal(MAP_LOAD_ERROR_MESSAGE, 'The map could not load.');
});

test('resolveMapDirectionsUrl returns siteConfig.directionsUrl by default and validates overrides', () => {
  assert.equal(resolveMapDirectionsUrl(), siteConfig.directionsUrl);
  assert.equal(resolveMapDirectionsUrl(''), siteConfig.directionsUrl);
  assert.equal(resolveMapDirectionsUrl('javascript:alert(1)'), siteConfig.directionsUrl);
  assert.equal(
    resolveMapDirectionsUrl('https://www.google.com/maps/dir/?api=1&destination=-0.28,36.07'),
    'https://www.google.com/maps/dir/?api=1&destination=-0.28,36.07',
  );
});
