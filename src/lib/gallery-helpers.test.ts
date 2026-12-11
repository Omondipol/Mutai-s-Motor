import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampGalleryPan,
  clampGalleryZoom,
  computeDoubleTapZoomState,
  computeSwipeMomentumTarget,
  computeThumbIndicatorRect,
} from './gallery-helpers';

test('clampGalleryZoom constrains zoom within 1x to 3.5x and handles invalid inputs', () => {
  assert.equal(clampGalleryZoom(0.4), 1);
  assert.equal(clampGalleryZoom(2.126), 2.13);
  assert.equal(clampGalleryZoom(5), 3.5);
  assert.equal(clampGalleryZoom(Number.NaN), 1);
});

test('clampGalleryPan zeroes pan at 1x and constrains proportionally when zoomed', () => {
  const bounds = { width: 800, height: 600 };
  assert.deepEqual(clampGalleryPan({ x: 150, y: -90 }, 1, bounds), { x: 0, y: 0 });

  const zoomed = clampGalleryPan({ x: 999, y: -999 }, 2, bounds);
  assert.equal(zoomed.x, 200);
  assert.equal(zoomed.y, -150);
});

test('computeDoubleTapZoomState toggles zoom cleanly toward tapped focal offset', () => {
  const bounds = { width: 800, height: 600 };
  const zoomedIn = computeDoubleTapZoomState({
    currentZoom: 1,
    tapOffsetX: 120,
    tapOffsetY: -80,
    bounds,
  });
  assert.equal(zoomedIn.zoom, 2.25);
  assert.ok(zoomedIn.pan.x < 0);
  assert.ok(zoomedIn.pan.y > 0);

  const zoomedOut = computeDoubleTapZoomState({
    currentZoom: 2.25,
    tapOffsetX: 120,
    tapOffsetY: -80,
    bounds,
  });
  assert.deepEqual(zoomedOut, { zoom: 1, pan: { x: 0, y: 0 } });
});

test('computeSwipeMomentumTarget respects flick velocity and distance threshold safely', () => {
  // Moderate drag left (< 24% width) without velocity stays on current slide
  assert.equal(
    computeSwipeMomentumTarget({
      currentIndex: 1,
      totalCount: 5,
      deltaX: -40,
      velocityPxPerMs: -0.1,
      containerWidth: 360,
    }),
    1,
  );

  // Fast flick left advances with momentum (2 slides on fast flick)
  assert.equal(
    computeSwipeMomentumTarget({
      currentIndex: 1,
      totalCount: 5,
      deltaX: -65,
      velocityPxPerMs: -1.4,
      containerWidth: 360,
    }),
    3,
  );

  // Flick right backs up 1 slide and clamps at 0
  assert.equal(
    computeSwipeMomentumTarget({
      currentIndex: 0,
      totalCount: 5,
      deltaX: 90,
      velocityPxPerMs: 0.6,
      containerWidth: 360,
    }),
    0,
  );

  // Slow substantial drag advances 1 slide
  assert.equal(
    computeSwipeMomentumTarget({
      currentIndex: 2,
      totalCount: 5,
      deltaX: -120,
      velocityPxPerMs: -0.1,
      containerWidth: 360,
    }),
    3,
  );
});

test('computeThumbIndicatorRect computes relative translation offset cleanly', () => {
  assert.deepEqual(
    computeThumbIndicatorRect(
      { left: 260, top: 520, width: 120, height: 90 },
      { left: 100, top: 500 },
      40,
    ),
    { left: 200, top: 20, width: 120, height: 90 },
  );
});
