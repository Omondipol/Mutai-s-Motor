import {
  IMAGE_SIZES,
  buildVariantObjectKey,
  generateCarImageKey,
  normalizeR2Key,
  type ImageSize,
} from './images.ts';

export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const WEBP_QUALITY_BY_SIZE: Record<ImageSize, number> = {
  400: 78,
  900: 82,
  1600: 84,
};

export type ResizedVariants = Record<ImageSize, Uint8Array>;
export type ImageResizer = (input: Uint8Array) => Promise<ResizedVariants>;

/**
 * Resizes an uploaded image into three WebP variants (400px, 900px, 1600px wide),
 * auto-orienting EXIF rotation and stripping camera metadata.
 * Sharp is loaded dynamically so Cloudflare Workers bundles never pull in native addons.
 */
export async function resizeImageToWebpVariants(input: Uint8Array): Promise<ResizedVariants> {
  if (!input || input.byteLength === 0) {
    throw new Error('Image upload is empty.');
  }

  const sharpPackage = 'sharp';
  const sharpModule = (await import(/* @vite-ignore */ sharpPackage)) as {
    default: (input: Uint8Array) => {
      rotate: () => {
        resize: (opts: { width: number; withoutEnlargement: boolean; fit: 'inside' }) => {
          webp: (opts: { quality: number; effort: number }) => {
            toBuffer: () => Promise<Uint8Array>;
          };
        };
      };
    };
  };
  const sharp = sharpModule.default;

  const entries = await Promise.all(
    IMAGE_SIZES.map(async (width) => {
      const outputBuffer = await sharp(input)
        .rotate()
        .resize({
          width,
          withoutEnlargement: true,
          fit: 'inside',
        })
        .webp({
          quality: WEBP_QUALITY_BY_SIZE[width],
          effort: 4,
        })
        .toBuffer();

      return [width, new Uint8Array(outputBuffer)] as const;
    }),
  );

  return Object.fromEntries(entries) as ResizedVariants;
}

/**
 * Cloudflare Workers-compatible resizer fallback (no native Node binaries required).
 */
export function createWorkerPassthroughResizer(): ImageResizer {
  return async (input: Uint8Array): Promise<ResizedVariants> => {
    if (!input || input.byteLength === 0) {
      throw new Error('Image upload is empty.');
    }
    return {
      400: input,
      900: input,
      1600: input,
    };
  };
}

export interface R2StorageBucket {
  put(
    key: string,
    value: Uint8Array | ArrayBuffer,
    options?: {
      httpMetadata?: { contentType?: string; cacheControl?: string };
      customMetadata?: Record<string, string>;
    },
  ): Promise<unknown>;
  delete(keys: string | string[]): Promise<void>;
}

export interface UploadCarPhotoInput {
  bucket: R2StorageBucket;
  carSlug: string;
  fileBuffer: Uint8Array;
  contentType: string;
  photoId?: string;
  resizer?: ImageResizer;
}

export interface UploadCarPhotoResult {
  r2Key: string;
  uploadedKeys: string[];
  byteSizes: Record<ImageSize, number>;
}

export async function uploadCarPhotoToR2({
  bucket,
  carSlug,
  fileBuffer,
  contentType,
  photoId,
  resizer = resizeImageToWebpVariants,
}: UploadCarPhotoInput): Promise<UploadCarPhotoResult> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(contentType.toLowerCase())) {
    throw new Error(
      `Unsupported image type "${contentType}". Upload JPEG, PNG, WebP, or AVIF files only.`,
    );
  }

  if (!fileBuffer || fileBuffer.byteLength === 0) {
    throw new Error('Cannot upload an empty image file.');
  }

  if (fileBuffer.byteLength > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error('Image exceeds the 10 MB maximum file size.');
  }

  const r2Key = generateCarImageKey(carSlug, photoId);
  const variants = await resizer(fileBuffer);

  const uploadedKeys: string[] = [];
  const byteSizes = {} as Record<ImageSize, number>;

  try {
    for (const size of IMAGE_SIZES) {
      const data = variants[size];
      if (!data || data.byteLength === 0) {
        throw new Error(`Missing resized WebP output for width ${size}.`);
      }

      const objectKey = buildVariantObjectKey(r2Key, size);
      await bucket.put(objectKey, data, {
        httpMetadata: {
          contentType: 'image/webp',
          cacheControl: 'public, max-age=31536000, immutable',
        },
        customMetadata: {
          width: String(size),
          baseKey: r2Key,
        },
      });

      uploadedKeys.push(objectKey);
      byteSizes[size] = data.byteLength;
    }
  } catch (error) {
    if (uploadedKeys.length > 0) {
      await bucket.delete(uploadedKeys).catch(() => {});
    }
    throw error;
  }

  return { r2Key, uploadedKeys, byteSizes };
}

export async function deleteCarPhotoFromR2(
  bucket: R2StorageBucket,
  r2Key: string,
): Promise<void> {
  const cleanKey = normalizeR2Key(r2Key);
  const keysToDelete = IMAGE_SIZES.map((size) => buildVariantObjectKey(cleanKey, size));
  await bucket.delete(keysToDelete);
}
