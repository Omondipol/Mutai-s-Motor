import { useCallback, useEffect, useState } from 'react';

export const FAVOURITES_STORAGE_KEY = 'mutai_motors_favourites';
export const COMPARE_STORAGE_KEY = 'mutai_motors_compare';
export const MAX_COMPARE_CARS = 3;

const COLLECTIONS_EVENT = 'mutai-collections-change';

function safeParseSlugArray(raw: string | null, maxItems?: number): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const clean: string[] = [];
    for (const entry of parsed) {
      if (typeof entry === 'string' && entry.trim() && !seen.has(entry)) {
        seen.add(entry);
        clean.push(entry);
        if (maxItems !== undefined && clean.length >= maxItems) break;
      }
    }
    return clean;
  } catch {
    return [];
  }
}

export function readStoredSlugs(key: string, maxItems?: number): string[] {
  if (typeof window === 'undefined') return [];
  try {
    return safeParseSlugArray(window.localStorage.getItem(key), maxItems);
  } catch {
    return [];
  }
}

export function writeStoredSlugs(key: string, slugs: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(slugs));
    window.dispatchEvent(new CustomEvent(COLLECTIONS_EVENT));
  } catch {
    // Ignore storage quota or private-mode errors gracefully.
  }
}

export function toggleFavouriteSlug(current: string[], slug: string): string[] {
  if (current.includes(slug)) {
    return current.filter((item) => item !== slug);
  }
  return [...current, slug];
}

export function toggleCompareSlug(
  current: string[],
  slug: string,
  maxItems: number = MAX_COMPARE_CARS,
): { slugs: string[]; limitReached: boolean } {
  if (current.includes(slug)) {
    return { slugs: current.filter((item) => item !== slug), limitReached: false };
  }
  if (current.length >= maxItems) {
    return { slugs: current, limitReached: true };
  }
  return { slugs: [...current, slug], limitReached: false };
}

export function useCarCollections() {
  const [favourites, setFavourites] = useState<string[]>(() =>
    readStoredSlugs(FAVOURITES_STORAGE_KEY),
  );
  const [compareSlugs, setCompareSlugs] = useState<string[]>(() =>
    readStoredSlugs(COMPARE_STORAGE_KEY, MAX_COMPARE_CARS),
  );
  const [compareNotice, setCompareNotice] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setFavourites(readStoredSlugs(FAVOURITES_STORAGE_KEY));
      setCompareSlugs(readStoredSlugs(COMPARE_STORAGE_KEY, MAX_COMPARE_CARS));
    };
    window.addEventListener(COLLECTIONS_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(COLLECTIONS_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (!compareNotice) return;
    const timer = window.setTimeout(() => setCompareNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [compareNotice]);

  const toggleFavourite = useCallback((slug: string) => {
    const current = readStoredSlugs(FAVOURITES_STORAGE_KEY);
    const next = toggleFavouriteSlug(current, slug);
    setFavourites(next);
    writeStoredSlugs(FAVOURITES_STORAGE_KEY, next);
  }, []);

  const toggleCompare = useCallback((slug: string) => {
    const current = readStoredSlugs(COMPARE_STORAGE_KEY, MAX_COMPARE_CARS);
    const { slugs, limitReached } = toggleCompareSlug(current, slug, MAX_COMPARE_CARS);
    if (limitReached) {
      setCompareNotice('You can compare up to 3 cars at once. Untick one to add another.');
      return;
    }
    setCompareNotice(null);
    setCompareSlugs(slugs);
    writeStoredSlugs(COMPARE_STORAGE_KEY, slugs);
  }, []);

  const removeCompare = useCallback((slug: string) => {
    const current = readStoredSlugs(COMPARE_STORAGE_KEY, MAX_COMPARE_CARS);
    const next = current.filter((item) => item !== slug);
    setCompareSlugs(next);
    writeStoredSlugs(COMPARE_STORAGE_KEY, next);
  }, []);

  const clearCompare = useCallback(() => {
    setCompareSlugs([]);
    setCompareNotice(null);
    writeStoredSlugs(COMPARE_STORAGE_KEY, []);
  }, []);

  return {
    favourites,
    compareSlugs,
    compareNotice,
    isFavourite: (slug: string) => favourites.includes(slug),
    isComparing: (slug: string) => compareSlugs.includes(slug),
    toggleFavourite,
    toggleCompare,
    removeCompare,
    clearCompare,
  };
}
