import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHeaderScrollState,
  computeHorizontalScrollEdges,
  computeScrollProgress,
  computeSliderPercent,
  getPageSkeletonVariant,
  getRouteTransitionKey,
  LEGAL_PAGE_ROUTES,
  nextWhatsAppPulsePhase,
} from './scroll-helpers';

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

test('computeHeaderScrollState handles condense, hide on scroll down, return on scroll up, and menu lock', () => {
  // At top of page
  assert.deepEqual(
    computeHeaderScrollState({ scrollY: 0, previousScrollY: 0, currentlyHidden: false, menuOpen: false }),
    { condensed: false, hidden: false },
  );

  // Condenses past 24px without hiding before 80px
  assert.deepEqual(
    computeHeaderScrollState({ scrollY: 48, previousScrollY: 10, currentlyHidden: false, menuOpen: false }),
    { condensed: true, hidden: false },
  );

  // Hides when scrolling down past 80px with >6px delta
  assert.deepEqual(
    computeHeaderScrollState({ scrollY: 240, previousScrollY: 200, currentlyHidden: false, menuOpen: false }),
    { condensed: true, hidden: true },
  );

  // Ignores tiny jitter below threshold
  assert.deepEqual(
    computeHeaderScrollState({ scrollY: 242, previousScrollY: 240, currentlyHidden: true, menuOpen: false }),
    { condensed: true, hidden: true },
  );

  // Returns immediately on meaningful scroll up (< -4px delta)
  assert.deepEqual(
    computeHeaderScrollState({ scrollY: 220, previousScrollY: 242, currentlyHidden: true, menuOpen: false }),
    { condensed: true, hidden: false },
  );

  // Always shows when back near top or when mobile menu is open
  assert.deepEqual(
    computeHeaderScrollState({ scrollY: 60, previousScrollY: 120, currentlyHidden: true, menuOpen: false }),
    { condensed: true, hidden: false },
  );
  assert.deepEqual(
    computeHeaderScrollState({ scrollY: 300, previousScrollY: 200, currentlyHidden: true, menuOpen: true }),
    { condensed: true, hidden: false },
  );
});

test('getRouteTransitionKey normalizes trailing slashes and ignores search queries', () => {
  assert.equal(getRouteTransitionKey('/'), '/');
  assert.equal(getRouteTransitionKey(''), '/');
  assert.equal(getRouteTransitionKey('/cars/'), '/cars');
  assert.equal(getRouteTransitionKey('/cars?make=Toyota&sort=price_asc'), '/cars');
  assert.equal(getRouteTransitionKey('/cars/2018-toyota-harrier#specs'), '/cars/2018-toyota-harrier');
});

test('computeSliderPercent clamps safely across range boundaries and invalid inputs', () => {
  assert.equal(computeSliderPercent(10, 0, 100), 10);
  assert.equal(computeSliderPercent(36, 12, 60), 50);
  assert.equal(computeSliderPercent(-5, 0, 100), 0);
  assert.equal(computeSliderPercent(200, 0, 100), 100);
  assert.equal(computeSliderPercent(50, 50, 50), 0);
  assert.equal(computeSliderPercent(Number.NaN, 0, 100), 0);
});

test('nextWhatsAppPulsePhase transitions cleanly between intro, idle, and hover active states', () => {
  assert.equal(nextWhatsAppPulsePhase('intro', 'intro_end'), 'idle');
  assert.equal(nextWhatsAppPulsePhase('idle', 'intro_end'), 'idle');
  assert.equal(nextWhatsAppPulsePhase('idle', 'hover_enter'), 'active');
  assert.equal(nextWhatsAppPulsePhase('active', 'hover_leave'), 'idle');
  assert.equal(nextWhatsAppPulsePhase('intro', 'hover_enter'), 'active');
  assert.equal(nextWhatsAppPulsePhase('active', 'intro_end'), 'active');
});

test('getPageSkeletonVariant routes paths to layout-matched skeletons', () => {
  assert.equal(getPageSkeletonVariant('/cars'), 'cars');
  assert.equal(getPageSkeletonVariant('/cars/?make=Toyota'), 'cars');
  assert.equal(getPageSkeletonVariant('/cars/2018-toyota-land-cruiser-prado-tx'), 'car-detail');
  assert.equal(getPageSkeletonVariant('/cars/2019-mazda-cx-5/'), 'car-detail');
  assert.equal(getPageSkeletonVariant('/finance'), 'content');
  assert.equal(getPageSkeletonVariant('/sell'), 'content');
  assert.equal(getPageSkeletonVariant('/about'), 'content');
  assert.equal(getPageSkeletonVariant('/privacy'), 'content');
  assert.equal(getPageSkeletonVariant('/terms'), 'content');
  assert.equal(getPageSkeletonVariant('/unknown-page'), 'content');
  assert.deepEqual(LEGAL_PAGE_ROUTES, ['/privacy', '/terms']);
  assert.equal(getRouteTransitionKey('/privacy/'), '/privacy');
  assert.equal(getRouteTransitionKey('/terms/'), '/terms');
});

test('computeHorizontalScrollEdges reports left/right edge fade visibility accurately', () => {
  // No overflow
  assert.deepEqual(
    computeHorizontalScrollEdges({ scrollLeft: 0, clientWidth: 1000, scrollWidth: 1000 }),
    { canScrollLeft: false, canScrollRight: false },
  );

  // At start with overflow
  assert.deepEqual(
    computeHorizontalScrollEdges({ scrollLeft: 0, clientWidth: 360, scrollWidth: 1400 }),
    { canScrollLeft: false, canScrollRight: true },
  );

  // Mid-scroll
  assert.deepEqual(
    computeHorizontalScrollEdges({ scrollLeft: 240, clientWidth: 360, scrollWidth: 1400 }),
    { canScrollLeft: true, canScrollRight: true },
  );

  // Reached far right end (within 6px threshold)
  assert.deepEqual(
    computeHorizontalScrollEdges({ scrollLeft: 1038, clientWidth: 360, scrollWidth: 1400 }),
    { canScrollLeft: true, canScrollRight: false },
  );

  // Non-finite inputs degrade safely
  assert.deepEqual(
    computeHorizontalScrollEdges({ scrollLeft: Number.NaN, clientWidth: 360, scrollWidth: 1400 }),
    { canScrollLeft: false, canScrollRight: false },
  );
});

