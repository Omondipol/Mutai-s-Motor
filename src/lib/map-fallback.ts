import { siteConfig } from '../config/site.config';
import { isSafeHttpUrl } from './site-settings-schema';

export const MAP_LOAD_ERROR_MESSAGE = 'The map could not load.';

/**
 * Resolves a safe external Google Maps directions URL for the map fallback banner,
 * defaulting to `siteConfig.directionsUrl` if an override URL is missing or unsafe.
 */
export function resolveMapDirectionsUrl(overrideUrl?: string | null): string {
  const candidate = (overrideUrl ?? '').trim();
  if (candidate && isSafeHttpUrl(candidate)) {
    return candidate;
  }
  return siteConfig.directionsUrl;
}
