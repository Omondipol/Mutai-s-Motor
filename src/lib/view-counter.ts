const SESSION_VIEWED_KEY = 'mutai_motors_viewed_session';
const LOCAL_VIEW_DELTAS_KEY = 'mutai_motors_view_deltas';

function readJsonMap<T>(storage: Storage, key: string, fallback: T): T {
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getLocalViewDelta(slug: string): number {
  if (typeof window === 'undefined') return 0;
  const map = readJsonMap<Record<string, number>>(window.localStorage, LOCAL_VIEW_DELTAS_KEY, {});
  return Number(map[slug] ?? 0);
}

/**
 * Records a vehicle view off the critical rendering path:
 * - Deduplicates per browser session via sessionStorage
 * - Schedules via requestIdleCallback (or setTimeout fallback) so page load is never slowed
 * - Uses navigator.sendBeacon when a server view-ping endpoint is configured
 */
export function scheduleCarViewCount(
  slug: string,
  onIncremented?: (newDelta: number) => void,
): () => void {
  if (typeof window === 'undefined' || !slug) {
    return () => {};
  }

  let cancelled = false;

  const run = () => {
    if (cancelled) return;
    try {
      const seen = readJsonMap<Record<string, boolean>>(
        window.sessionStorage,
        SESSION_VIEWED_KEY,
        {},
      );
      if (seen[slug]) return;

      seen[slug] = true;
      window.sessionStorage.setItem(SESSION_VIEWED_KEY, JSON.stringify(seen));

      // Increment lightweight local delta for SPA preview continuity
      const deltas = readJsonMap<Record<string, number>>(
        window.localStorage,
        LOCAL_VIEW_DELTAS_KEY,
        {},
      );
      const nextDelta = (deltas[slug] ?? 0) + 1;
      deltas[slug] = nextDelta;
      window.localStorage.setItem(LOCAL_VIEW_DELTAS_KEY, JSON.stringify(deltas));
      onIncremented?.(nextDelta);

      // Fire-and-forget beacon to D1 view endpoint when deployed with backend API
      const endpoint = import.meta.env?.VITE_VIEW_ENDPOINT as string | undefined;
      if (endpoint && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const url = `${endpoint.replace(/\/+$/, '')}/${encodeURIComponent(slug)}/view`;
        navigator.sendBeacon(url);
      }
    } catch {
      // Never throw or disrupt UX on private-mode storage errors.
    }
  };

  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 2000 });
    return () => {
      cancelled = true;
      window.cancelIdleCallback(id);
    };
  }

  const timer = window.setTimeout(run, 150);
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
  };
}
