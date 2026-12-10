export const IMAGE_SIZES = [400, 900, 1600] as const;
export type ImageSize = (typeof IMAGE_SIZES)[number];

const SAFE_KEY_PATTERN = /^[a-z0-9][a-z0-9/_-]*[a-z0-9]$/;
const PLACEHOLDER_PREFIX = 'placeholders/';

export function assertValidImageSize(size: number): asserts size is ImageSize {
  if (!IMAGE_SIZES.includes(size as ImageSize)) {
    throw new Error(`Invalid image size "${size}". Allowed sizes: ${IMAGE_SIZES.join(', ')}.`);
  }
}

export function normalizeR2Key(r2Key: string): string {
  const trimmed = r2Key.trim().replace(/\.webp$/i, '').replace(/-(400|900|1600)$/i, '');
  if (
    !trimmed ||
    trimmed.includes('..') ||
    trimmed.includes('//') ||
    trimmed.includes('\\') ||
    trimmed.includes(':') ||
    !SAFE_KEY_PATTERN.test(trimmed)
  ) {
    throw new Error(`Invalid R2 image key: "${r2Key}"`);
  }
  return trimmed;
}

/**
 * Generates an opaque, traversal-safe base R2 key for a car photo.
 * Only derived WebP size variants (<key>-400.webp, -900.webp, -1600.webp) are ever stored or served.
 */
export function generateCarImageKey(carSlug: string, id?: string): string {
  const safeSlug = carSlug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  if (!safeSlug) {
    throw new Error('Cannot generate image key without a valid car slug.');
  }

  const rawId = (id ?? crypto.randomUUID()).toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!rawId) {
    throw new Error('Cannot generate image key without a valid photo identifier.');
  }

  return normalizeR2Key(`cars/${safeSlug}/${rawId}`);
}

export function buildVariantObjectKey(r2Key: string, size: ImageSize): string {
  assertValidImageSize(size);
  const cleanKey = normalizeR2Key(r2Key);
  return `${cleanKey}-${size}.webp`;
}

function resolvePublicBaseUrl(explicitBaseUrl?: string): string {
  const raw =
    explicitBaseUrl ??
    (typeof process !== 'undefined' ? process.env?.R2_PUBLIC_URL ?? process.env?.VITE_R2_PUBLIC_URL : undefined) ??
    '';

  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return '/media';
  }

  // Block unsafe URL schemes if misconfigured
  if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) {
    throw new Error(`Unsafe R2 public base URL: "${trimmed}"`);
  }

  return trimmed;
}

/**
 * Returns the public WebP URL for a given stored base key and target width (400, 900, or 1600).
 * Never returns an original upload URL.
 */
export function getCarImageUrl(r2Key: string, size: ImageSize, baseUrl?: string): string {
  const variantKey = buildVariantObjectKey(r2Key, size);

  // Neutral grey placeholder keys resolve directly from /public/placeholders/ for local dev & seeds
  if (variantKey.startsWith(PLACEHOLDER_PREFIX)) {
    return `/${variantKey}`;
  }

  const base = resolvePublicBaseUrl(baseUrl);
  return `${base}/${variantKey}`;
}

export function getCarImageSrcSet(r2Key: string, baseUrl?: string): string {
  return IMAGE_SIZES.map((size) => `${getCarImageUrl(r2Key, size, baseUrl)} ${size}w`).join(', ');
}
