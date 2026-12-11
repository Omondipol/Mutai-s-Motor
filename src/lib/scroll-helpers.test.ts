import test from 'node:test';
import assert from 'node:assert/strict';
import { computeScrollProgress } from './scroll-helpers';

test('computeScrollProgress computes clamped ratio cleanly across edge cases', () => {
  assert.equal(computeScrollProgress(0, 2000, 1000), 0);
  assert.equal(computeScrollProgress(500, 2000, 1000), 0.5);
  assert.equal(computeScrollProgress(1000, 2000, 1000), 1);

  // Overscroll / rubber-banding clamps to [0, 1]
  assert.equal(computeScrollProgress(-40, 2000, 1000), 0);
  assert.equal(computeScrollProgress(1400, 2000, 1000), 1);

  // Short page without scrollable overflow returns 0
  assert.equal(computeScrollProgress(0, 800, 900), 0);
  assert.equal(computeScrollProgress(0, 900, 900), 0);

  // Non-finite values degrade safely to 0
  assert.equal(computeScrollProgress(Number.NaN, 2000, 1000), 0);
});
