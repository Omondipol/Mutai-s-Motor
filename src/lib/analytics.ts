export const CF_BEACON_SCRIPT_ID = 'cf-web-analytics-beacon';
export const CF_BEACON_URL = 'https://static.cloudflareinsights.com/beacon.min.js';

export function isValidCfAnalyticsToken(token: string | undefined): token is string {
  if (!token) return false;
  const trimmed = token.trim();
  return /^[a-zA-Z0-9_-]{8,128}$/.test(trimmed);
}

export function buildCfBeaconConfig(token: string): string {
  return JSON.stringify({
    token: token.trim(),
    spa: true,
  });
}

export function shouldTrackPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized !== '/admin' && !normalized.startsWith('/admin/');
}

/**
 * Loads Cloudflare Web Analytics asynchronously when VITE_CF_WEB_ANALYTICS_TOKEN is configured.
 * Skips /admin pages so dealership management traffic does not skew buyer analytics.
 */
export function initCloudflareWebAnalytics(
  token: string | undefined = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
    ?.VITE_CF_WEB_ANALYTICS_TOKEN,
  pathname: string = typeof window !== 'undefined' ? window.location.pathname : '/',
): boolean {
  if (typeof document === 'undefined') return false;
  if (!shouldTrackPath(pathname)) return false;
  if (!isValidCfAnalyticsToken(token)) return false;
  if (document.getElementById(CF_BEACON_SCRIPT_ID)) return true;

  const script = document.createElement('script');
  script.id = CF_BEACON_SCRIPT_ID;
  script.defer = true;
  script.src = CF_BEACON_URL;
  script.setAttribute('data-cf-beacon', buildCfBeaconConfig(token));
  document.head.appendChild(script);
  return true;
}
