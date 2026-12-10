import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  IMAGE_SIZES,
  buildVariantObjectKey,
  generateCarImageKey,
  getCarImageSrcSet,
  getCarImageUrl,
} from './images';
import { deleteCarPhotoFromR2, uploadCarPhotoToR2 } from './r2-upload';

test('getCarImageUrl resolves 400, 900, and 1600 WebP variants and never serves originals', () => {
  const key = 'cars/2019-toyota-harrier-premium/a1b2c3d4';
  const baseUrl = 'https://media.mutaimotors.co.ke';

  assert.equal(
    getCarImageUrl(key, 400, baseUrl),
    'https://media.mutaimotors.co.ke/cars/2019-toyota-harrier-premium/a1b2c3d4-400.webp',
  );
  assert.equal(
    getCarImageUrl(key, 900, baseUrl),
    'https://media.mutaimotors.co.ke/cars/2019-toyota-harrier-premium/a1b2c3d4-900.webp',
  );
  assert.equal(
    getCarImageUrl(key, 1600, baseUrl),
    'https://media.mutaimotors.co.ke/cars/2019-toyota-harrier-premium/a1b2c3d4-1600.webp',
  );

  // Placeholders resolve locally without requiring R2 base URL
  assert.equal(getCarImageUrl('placeholders/car-front', 400), '/placeholders/car-front-400.webp');

  const srcSet = getCarImageSrcSet(key, baseUrl);
  assert.ok(srcSet.includes('-400.webp 400w'));
  assert.ok(srcSet.includes('-900.webp 900w'));
  assert.ok(srcSet.includes('-1600.webp 1600w'));

  // Reject path traversal and unsafe schemes
  assert.throws(() => getCarImageUrl('../etc/passwd', 400, baseUrl));
  assert.throws(() => getCarImageUrl('javascript:alert(1)', 400, baseUrl));
  assert.throws(() => getCarImageUrl(key, 1200 as 400, baseUrl));
});

test('uploadCarPhotoToR2 resizes uploaded image into 400, 900, and 1600 WebP variants in R2', async () => {
  const stored = new Map<string, { data: Uint8Array; contentType?: string }>();

  const mockBucket = {
    async put(
      key: string,
      value: Uint8Array | ArrayBuffer,
      options?: { httpMetadata?: { contentType?: string; cacheControl?: string } },
    ) {
      const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
      stored.set(key, {
        data: bytes,
        contentType: options?.httpMetadata?.contentType,
      });
    },
    async delete(keys: string | string[]) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) stored.delete(k);
    },
  };

  // Create a real 2000x1500 PNG source image to simulate a phone camera upload
  const sourcePng = await sharp({
    create: {
      width: 2000,
      height: 1500,
      channels: 3,
      background: { r: 180, g: 185, b: 192 },
    },
  })
    .png()
    .toBuffer();

  const result = await uploadCarPhotoToR2({
    bucket: mockBucket,
    carSlug: '2019-toyota-harrier-premium',
    fileBuffer: new Uint8Array(sourcePng),
    contentType: 'image/png',
    photoId: 'photo-01',
  });

  assert.equal(result.r2Key, 'cars/2019-toyota-harrier-premium/photo-01');
  assert.equal(stored.size, 3, 'Only the 3 resized WebP variants must be stored in R2');

  for (const width of IMAGE_SIZES) {
    const objectKey = buildVariantObjectKey(result.r2Key, width);
    const entry = stored.get(objectKey);
    assert.ok(entry, `Missing stored variant ${objectKey}`);
    assert.equal(entry.contentType, 'image/webp');

    const meta = await sharp(entry.data).metadata();
    assert.equal(meta.format, 'webp');
    assert.equal(meta.width, width);
  }

  // Reject disallowed MIME types
  await assert.rejects(() =>
    uploadCarPhotoToR2({
      bucket: mockBucket,
      carSlug: '2019-toyota-harrier-premium',
      fileBuffer: new Uint8Array([1, 2, 3]),
      contentType: 'application/pdf',
    }),
  );

  // Verify cleanup deletes all 3 variants
  await deleteCarPhotoFromR2(mockBucket, result.r2Key);
  assert.equal(stored.size, 0);

  // Verify opaque key generator strips unsafe characters
  const safeKey = generateCarImageKey('2019 Toyota Harrier!!', 'abc_123');
  assert.equal(safeKey, 'cars/2019-toyota-harrier/abc123');
});
