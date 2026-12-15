/**
 * Computes clamped vertical scroll progress in [0, 1].
 */
export function computeScrollProgress(
  scrollY: number,
  scrollHeight: number,
  clientHeight: number,
): number {
  if (!Number.isFinite(scrollY) || !Number.isFinite(scrollHeight) || !Number.isFinite(clientHeight)) {
    return 0;
  }

  const maxScroll = scrollHeight - clientHeight;
  if (maxScroll <= 0) {
    return 0;
  }

  const ratio = scrollY / maxScroll;
  if (ratio <= 0) return 0;
  if (ratio >= 1) return 1;
  return ratio;
}

export interface HeaderScrollInput {
  scrollY: number;
  previousScrollY: number;
  currentlyHidden: boolean;
  menuOpen: boolean;
}

export interface HeaderScrollState {
  condensed: boolean;
  hidden: boolean;
}

/**
 * Pure scroll state machine for the sticky site header:
 * - Condenses once scrolled past 24px
 * - Never hides while mobile drawer is open or near top (<= 80px)
 * - Uses small hysteresis thresholds (6px down, 4px up) to avoid trackpad/bounce jitter
 */
export function computeHeaderScrollState({
  scrollY,
  previousScrollY,
  currentlyHidden,
  menuOpen,
}: HeaderScrollInput): HeaderScrollState {
  const safeY = Number.isFinite(scrollY) ? Math.max(0, scrollY) : 0;
  const safePrevY = Number.isFinite(previousScrollY) ? Math.max(0, previousScrollY) : safeY;
  const condensed = safeY > 24;

  if (menuOpen || safeY <= 80) {
    return { condensed, hidden: false };
  }

  const delta = safeY - safePrevY;
  if (delta > 6) {
    return { condensed, hidden: true };
  }
  if (delta < -4) {
    return { condensed, hidden: false };
  }

  return { condensed, hidden: currentlyHidden };
}

/**
 * Produces a stable route transition key based strictly on normalized pathname
 * so filter/search query updates on the same route never re-trigger page transitions.
 */
export function getRouteTransitionKey(pathname: string): string {
  const pathOnly = (pathname || '/').split(/[?#]/)[0] || '/';
  return pathOnly.replace(/\/+$/, '') || '/';
}

/**
 * Safely computes a clamped percentage [0, 100] for custom slider tracks and thumb halos.
 */
export function computeSliderPercent(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return 0;
  }
  const pct = ((value - min) / (max - min)) * 100;
  if (pct <= 0) return 0;
  if (pct >= 100) return 100;
  return pct;
}

export type WhatsAppPulsePhase = 'intro' | 'idle' | 'active';
export type WhatsAppPulseEvent = 'intro_end' | 'hover_enter' | 'hover_leave';

/**
 * State machine for the floating WhatsApp pulse ring:
 * plays 3 breathing loops during 'intro', settles to 'idle', and wakes cleanly on hover.
 */
export function nextWhatsAppPulsePhase(
  current: WhatsAppPulsePhase,
  event: WhatsAppPulseEvent,
): WhatsAppPulsePhase {
  switch (event) {
    case 'intro_end':
      return current === 'intro' ? 'idle' : current;
    case 'hover_enter':
      return 'active';
    case 'hover_leave':
      return current === 'active' ? 'idle' : current;
  }
}

export type PageSkeletonVariant = 'cars' | 'car-detail' | 'content';

export const LEGAL_PAGE_ROUTES = ['/privacy', '/terms'] as const;

/**
 * Maps a route pathname to the matching Suspense skeleton layout so lazy route
 * transitions preserve exact page geometry with zero layout shift.
 */
export function getPageSkeletonVariant(pathname: string): PageSkeletonVariant {
  const normalized = getRouteTransitionKey(pathname);
  if (normalized === '/cars') return 'cars';
  if (/^\/cars\/[^/]+$/.test(normalized)) return 'car-detail';
  if (normalized === '/privacy' || normalized === '/terms') return 'content';
  return 'content';
}

export interface HorizontalScrollBounds {
  scrollLeft: number;
  clientWidth: number;
  scrollWidth: number;
  threshold?: number;
}

export interface HorizontalScrollEdges {
  canScrollLeft: boolean;
  canScrollRight: boolean;
}

/**
 * Computes whether horizontal scroll arrows and subtle edge fades should be
 * active given container scroll metrics.
 */
export function computeHorizontalScrollEdges({
  scrollLeft,
  clientWidth,
  scrollWidth,
  threshold = 6,
}: HorizontalScrollBounds): HorizontalScrollEdges {
  if (
    !Number.isFinite(scrollLeft) ||
    !Number.isFinite(clientWidth) ||
    !Number.isFinite(scrollWidth) ||
    clientWidth <= 0 ||
    scrollWidth <= clientWidth + threshold
  ) {
    return { canScrollLeft: false, canScrollRight: false };
  }

  const safeLeft = Math.max(0, scrollLeft);
  const canScrollLeft = safeLeft > threshold;
  const canScrollRight = safeLeft + clientWidth < scrollWidth - threshold;
  return { canScrollLeft, canScrollRight };
}
