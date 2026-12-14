import { asc, desc, eq, inArray } from 'drizzle-orm';
import {
  adminUsers,
  carImages,
  cars,
  enquiries,
  testDrives,
  tradeIns,
  type CarListingStatus,
  type MutaiDb,
} from '../db/index.ts';
import type { SeedCar } from '../db/seed-data.ts';
import {
  adminCarSaveSchema,
  adminInboxStatusUpdateSchema,
  adminQuickActionSchema,
  buildFullCarInspection,
  computePriceUpdate,
  fromUnifiedInboxStatus,
  generateCarSlug,
  toUnifiedInboxStatus,
  type InboxKind,
  type UnifiedInboxStatus,
} from '../lib/admin-schemas.ts';
import { extractFriendlyZodErrors, getNairobiTodayIso } from '../lib/form-schemas.ts';
import { getCarImageUrl, type ImageSize } from '../lib/images.ts';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_UPLOAD_BYTES,
  deleteCarPhotoFromR2,
  uploadCarPhotoToR2,
  type ImageResizer,
  type R2StorageBucket,
} from '../lib/r2-upload.ts';
import type { UploadedPhotoFile } from './form-handlers.ts';

function safeCarImageUrl(r2Key: string | null | undefined, size: ImageSize): string {
  try {
    return getCarImageUrl(r2Key || 'placeholders/car-front', size);
  } catch {
    return getCarImageUrl('placeholders/car-front', size);
  }
}

export interface LiveCarRecord extends SeedCar {
  id: number;
  updatedAt: string;
}

export interface AdminDashboardData {
  counts: {
    available: number;
    reserved: number;
    sold: number;
    arriving: number;
    newEnquiries: number;
    upcomingTestDrives: number;
    newTradeIns: number;
  };
  topViewedCars: Array<{
    id: number;
    slug: string;
    title: string;
    price: number;
    status: CarListingStatus;
    views: number;
    thumbnailUrl: string;
  }>;
}

export interface AdminInboxEnquiryItem {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  message: string;
  source: string;
  status: UnifiedInboxStatus;
  createdAt: string;
  carTitle: string | null;
  carSlug: string | null;
}

export interface AdminInboxTestDriveItem {
  id: number;
  name: string;
  phone: string;
  preferredDate: string;
  preferredTime: string;
  status: UnifiedInboxStatus;
  createdAt: string;
  carTitle: string;
  carSlug: string;
}

export interface AdminInboxTradeInItem {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  carSummary: string;
  mileageKm: number;
  askingPrice: number | null;
  notes: string | null;
  photoUrls: string[];
  status: UnifiedInboxStatus;
  createdAt: string;
}

export interface AdminInboxData {
  enquiries: AdminInboxEnquiryItem[];
  testDrives: AdminInboxTestDriveItem[];
  tradeIns: AdminInboxTradeInItem[];
}

export interface RevalidationResult {
  paths: string[];
  revalidatedAt: string;
}

/**
 * Returns affected public paths after a car mutation.
 * In Next.js on Cloudflare Workers this pairs directly with revalidatePath().
 */
export function buildRevalidatedPaths(slug?: string): RevalidationResult {
  const paths = ['/', '/cars'];
  if (slug) {
    paths.push(`/cars/${slug}`);
  }
  return {
    paths,
    revalidatedAt: new Date().toISOString(),
  };
}

/**
 * Fetches all cars with their ordered images from D1 in 2 lightweight queries.
 */
export async function getPublicCatalogCars(db: MutaiDb): Promise<LiveCarRecord[]> {
  const carRows = await db.select().from(cars).orderBy(desc(cars.createdAt), desc(cars.id));
  if (carRows.length === 0) return [];

  const imageRows = await db
    .select()
    .from(carImages)
    .orderBy(asc(carImages.carId), asc(carImages.position), asc(carImages.id));

  const imagesByCarId = new Map<number, Array<{ r2Key: string; position: number; altText: string }>>();
  for (const img of imageRows) {
    const list = imagesByCarId.get(img.carId) ?? [];
    list.push({
      r2Key: img.r2Key,
      position: img.position,
      altText: img.altText,
    });
    imagesByCarId.set(img.carId, list);
  }

  return carRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    make: row.make,
    model: row.model,
    year: row.year,
    price: row.price,
    previousPrice: row.previousPrice,
    mileageKm: row.mileageKm,
    fuel: row.fuel,
    transmission: row.transmission,
    bodyType: row.bodyType,
    engineCc: row.engineCc,
    drive: row.drive,
    colour: row.colour,
    condition: row.condition,
    registrationStatus: row.registrationStatus,
    description: row.description,
    features: Array.isArray(row.features) ? row.features : [],
    inspection: row.inspection,
    status: row.status,
    featured: Boolean(row.featured),
    arrivalDate: row.arrivalDate,
    views: row.views,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    soldAt: row.soldAt,
    images: imagesByCarId.get(row.id) ?? [
      { r2Key: 'placeholders/car-front', position: 0, altText: `${row.year} ${row.make} ${row.model}` },
    ],
  }));
}

export async function getPublicCarBySlugFromDb(
  db: MutaiDb,
  slug: string,
): Promise<LiveCarRecord | null> {
  const carRows = await db.select().from(cars).where(eq(cars.slug, slug)).limit(1);
  const row = carRows[0];
  if (!row) return null;

  const imgs = await db
    .select()
    .from(carImages)
    .where(eq(carImages.carId, row.id))
    .orderBy(asc(carImages.position), asc(carImages.id));

  return {
    id: row.id,
    slug: row.slug,
    make: row.make,
    model: row.model,
    year: row.year,
    price: row.price,
    previousPrice: row.previousPrice,
    mileageKm: row.mileageKm,
    fuel: row.fuel,
    transmission: row.transmission,
    bodyType: row.bodyType,
    engineCc: row.engineCc,
    drive: row.drive,
    colour: row.colour,
    condition: row.condition,
    registrationStatus: row.registrationStatus,
    description: row.description,
    features: Array.isArray(row.features) ? row.features : [],
    inspection: row.inspection,
    status: row.status,
    featured: Boolean(row.featured),
    arrivalDate: row.arrivalDate,
    views: row.views,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    soldAt: row.soldAt,
    images:
      imgs.length > 0
        ? imgs.map((i) => ({ r2Key: i.r2Key, position: i.position, altText: i.altText }))
        : [{ r2Key: 'placeholders/car-front', position: 0, altText: `${row.year} ${row.make} ${row.model}` }],
  };
}

export async function getAdminCarById(db: MutaiDb, id: number): Promise<LiveCarRecord | null> {
  const carRows = await db.select().from(cars).where(eq(cars.id, id)).limit(1);
  const row = carRows[0];
  if (!row) return null;

  const imgs = await db
    .select()
    .from(carImages)
    .where(eq(carImages.carId, row.id))
    .orderBy(asc(carImages.position), asc(carImages.id));

  return {
    id: row.id,
    slug: row.slug,
    make: row.make,
    model: row.model,
    year: row.year,
    price: row.price,
    previousPrice: row.previousPrice,
    mileageKm: row.mileageKm,
    fuel: row.fuel,
    transmission: row.transmission,
    bodyType: row.bodyType,
    engineCc: row.engineCc,
    drive: row.drive,
    colour: row.colour,
    condition: row.condition,
    registrationStatus: row.registrationStatus,
    description: row.description,
    features: Array.isArray(row.features) ? row.features : [],
    inspection: row.inspection,
    status: row.status,
    featured: Boolean(row.featured),
    arrivalDate: row.arrivalDate,
    views: row.views,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    soldAt: row.soldAt,
    images: imgs.map((i) => ({ r2Key: i.r2Key, position: i.position, altText: i.altText })),
  };
}

export async function getAdminDashboardStats(
  db: MutaiDb,
  now: Date = new Date(),
): Promise<AdminDashboardData> {
  const [allCars, allEnquiries, allTestDrives, allTradeIns] = await Promise.all([
    getPublicCatalogCars(db),
    db.select({ status: enquiries.status }).from(enquiries),
    db
      .select({ status: testDrives.status, preferredDate: testDrives.preferredDate })
      .from(testDrives),
    db.select({ status: tradeIns.status }).from(tradeIns),
  ]);

  let available = 0;
  let reserved = 0;
  let sold = 0;
  let arriving = 0;

  for (const car of allCars) {
    if (car.status === 'available') available++;
    else if (car.status === 'reserved') reserved++;
    else if (car.status === 'sold') sold++;
    else if (car.status === 'arriving') arriving++;
  }

  const todayIso = getNairobiTodayIso(now);
  const newEnquiries = allEnquiries.filter((e) => e.status === 'new').length;
  const upcomingTestDrives = allTestDrives.filter(
    (td) =>
      (td.status === 'pending' || td.status === 'confirmed') &&
      td.preferredDate >= todayIso,
  ).length;
  const newTradeIns = allTradeIns.filter((t) => t.status === 'new').length;

  const topViewedCars = [...allCars]
    .sort((a, b) => b.views - a.views)
    .slice(0, 5)
    .map((car) => ({
      id: car.id,
      slug: car.slug,
      title: `${car.year} ${car.make} ${car.model}`,
      price: car.price,
      status: car.status,
      views: car.views,
      thumbnailUrl: safeCarImageUrl(car.images[0]?.r2Key, 400),
    }));

  return {
    counts: {
      available,
      reserved,
      sold,
      arriving,
      newEnquiries,
      upcomingTestDrives,
      newTradeIns,
    },
    topViewedCars,
  };
}

async function ensureUniqueSlug(
  db: MutaiDb,
  desiredSlug: string,
  excludeId?: number,
): Promise<string> {
  const base = desiredSlug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);

  let candidate = base || `car-${Date.now()}`;
  let suffix = 2;

  for (let attempt = 0; attempt < 25; attempt++) {
    const existing = await db
      .select({ id: cars.id })
      .from(cars)
      .where(eq(cars.slug, candidate))
      .limit(1);

    if (existing.length === 0 || (excludeId !== undefined && existing[0].id === excludeId)) {
      return candidate;
    }
    candidate = `${base}-${suffix}`;
    suffix++;
  }

  return `${base}-${Date.now()}`;
}

export async function createAdminCar(
  db: MutaiDb,
  rawBody: unknown,
  now: Date = new Date(),
): Promise<
  | { status: 201; body: { ok: true; car: LiveCarRecord; revalidated: RevalidationResult } }
  | { status: 400 | 500; body: { ok: false; error: string; fieldErrors?: Record<string, string> } }
> {
  const parsed = adminCarSaveSchema.safeParse(rawBody);
  if (!parsed.success) {
    const friendly = extractFriendlyZodErrors(parsed.error);
    return {
      status: 400,
      body: { ok: false, error: friendly.summary, fieldErrors: friendly.fieldErrors },
    };
  }

  const data = parsed.data;
  const nowIso = now.toISOString();
  const baseSlug = data.slug.trim() || generateCarSlug(data.year, data.make, data.model);
  const slug = await ensureUniqueSlug(db, baseSlug);
  const inspection = buildFullCarInspection(data.inspection);

  const inserted = await db
    .insert(cars)
    .values({
      slug,
      make: data.make,
      model: data.model,
      year: data.year,
      price: data.price,
      previousPrice: null,
      mileageKm: data.mileageKm,
      fuel: data.fuel,
      transmission: data.transmission,
      bodyType: data.bodyType,
      engineCc: data.engineCc,
      drive: data.drive,
      colour: data.colour,
      condition: data.condition,
      registrationStatus: data.registrationStatus,
      description: data.description,
      features: data.features,
      inspection,
      status: data.status,
      featured: data.featured,
      arrivalDate: data.status === 'arriving' ? data.arrivalDate || null : null,
      views: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
      soldAt: data.status === 'sold' ? nowIso : null,
    })
    .returning({ id: cars.id });

  const carId = inserted[0].id;
  const imagesToSave =
    data.images.length > 0
      ? data.images
      : [{ r2Key: 'placeholders/car-front', altText: `${data.year} ${data.make} ${data.model}` }];

  await db.insert(carImages).values(
    imagesToSave.map((img, idx) => ({
      carId,
      r2Key: img.r2Key,
      position: idx,
      altText: img.altText || `${data.year} ${data.make} ${data.model} photo ${idx + 1}`,
    })),
  );

  const saved = await getAdminCarById(db, carId);
  if (!saved) {
    return { status: 500, body: { ok: false, error: 'The car could not be loaded after saving.' } };
  }

  return {
    status: 201,
    body: {
      ok: true,
      car: saved,
      revalidated: buildRevalidatedPaths(saved.slug),
    },
  };
}

export async function updateAdminCar(
  db: MutaiDb,
  carId: number,
  rawBody: unknown,
  now: Date = new Date(),
): Promise<
  | { status: 200; body: { ok: true; car: LiveCarRecord; revalidated: RevalidationResult } }
  | { status: 400 | 404 | 500; body: { ok: false; error: string; fieldErrors?: Record<string, string> } }
> {
  const existing = await getAdminCarById(db, carId);
  if (!existing) {
    return { status: 404, body: { ok: false, error: 'We could not find that car.' } };
  }

  const parsed = adminCarSaveSchema.safeParse(rawBody);
  if (!parsed.success) {
    const friendly = extractFriendlyZodErrors(parsed.error);
    return {
      status: 400,
      body: { ok: false, error: friendly.summary, fieldErrors: friendly.fieldErrors },
    };
  }

  const data = parsed.data;
  const nowIso = now.toISOString();
  const desiredSlug = data.slug.trim() || generateCarSlug(data.year, data.make, data.model);
  const slug = await ensureUniqueSlug(db, desiredSlug, carId);

  // Automatic Price Drop badge logic
  const pricing = computePriceUpdate(
    existing.price,
    existing.previousPrice,
    data.price,
    data.clearPriceDrop,
  );

  const nextSoldAt =
    data.status === 'sold' ? (existing.soldAt ?? nowIso) : null;

  const inspection = buildFullCarInspection(data.inspection);

  await db
    .update(cars)
    .set({
      slug,
      make: data.make,
      model: data.model,
      year: data.year,
      price: pricing.price,
      previousPrice: pricing.previousPrice,
      mileageKm: data.mileageKm,
      fuel: data.fuel,
      transmission: data.transmission,
      bodyType: data.bodyType,
      engineCc: data.engineCc,
      drive: data.drive,
      colour: data.colour,
      condition: data.condition,
      registrationStatus: data.registrationStatus,
      description: data.description,
      features: data.features,
      inspection,
      status: data.status,
      featured: data.featured,
      arrivalDate: data.status === 'arriving' ? data.arrivalDate || null : null,
      updatedAt: nowIso,
      soldAt: nextSoldAt,
    })
    .where(eq(cars.id, carId));

  // Replace ordered car photos (position 0 = cover photo)
  await db.delete(carImages).where(eq(carImages.carId, carId));
  const imagesToSave =
    data.images.length > 0
      ? data.images
      : [{ r2Key: 'placeholders/car-front', altText: `${data.year} ${data.make} ${data.model}` }];

  await db.insert(carImages).values(
    imagesToSave.map((img, idx) => ({
      carId,
      r2Key: img.r2Key,
      position: idx,
      altText: img.altText || `${data.year} ${data.make} ${data.model} photo ${idx + 1}`,
    })),
  );

  const updated = await getAdminCarById(db, carId);
  if (!updated) {
    return { status: 500, body: { ok: false, error: 'Could not reload the updated car.' } };
  }

  return {
    status: 200,
    body: {
      ok: true,
      car: updated,
      revalidated: buildRevalidatedPaths(updated.slug),
    },
  };
}

export async function applyAdminCarQuickAction(
  db: MutaiDb,
  carId: number,
  rawBody: unknown,
  now: Date = new Date(),
): Promise<
  | { status: 200; body: { ok: true; car: LiveCarRecord; revalidated: RevalidationResult } }
  | { status: 400 | 404; body: { ok: false; error: string } }
> {
  const existing = await getAdminCarById(db, carId);
  if (!existing) {
    return { status: 404, body: { ok: false, error: 'We could not find that car.' } };
  }

  const parsed = adminQuickActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return { status: 400, body: { ok: false, error: 'Invalid quick action.' } };
  }

  const nowIso = now.toISOString();
  const updates: Partial<typeof cars.$inferInsert> = { updatedAt: nowIso };

  switch (parsed.data.action) {
    case 'mark_sold':
      updates.status = 'sold';
      updates.soldAt = existing.soldAt ?? nowIso;
      updates.featured = false;
      break;
    case 'mark_reserved':
      updates.status = 'reserved';
      updates.soldAt = null;
      break;
    case 'mark_available':
      updates.status = 'available';
      updates.soldAt = null;
      break;
    case 'toggle_featured':
      updates.featured = !existing.featured;
      break;
    case 'clear_price_drop':
      updates.previousPrice = null;
      break;
  }

  await db.update(cars).set(updates).where(eq(cars.id, carId));
  const updated = await getAdminCarById(db, carId);
  if (!updated) {
    return { status: 404, body: { ok: false, error: 'We could not find that car.' } };
  }

  return {
    status: 200,
    body: {
      ok: true,
      car: updated,
      revalidated: buildRevalidatedPaths(updated.slug),
    },
  };
}

export async function deleteAdminCar(
  db: MutaiDb,
  bucket: R2StorageBucket | undefined,
  carId: number,
): Promise<
  | { status: 200; body: { ok: true; deletedId: number; revalidated: RevalidationResult } }
  | { status: 404; body: { ok: false; error: string } }
> {
  const existing = await getAdminCarById(db, carId);
  if (!existing) {
    return { status: 404, body: { ok: false, error: 'That car was already removed.' } };
  }

  await db.delete(cars).where(eq(cars.id, carId));

  // Clean up non-placeholder R2 image variants cleanly
  if (bucket) {
    for (const img of existing.images) {
      if (!img.r2Key.startsWith('placeholders/')) {
        await deleteCarPhotoFromR2(bucket, img.r2Key).catch(() => {});
      }
    }
  }

  return {
    status: 200,
    body: {
      ok: true,
      deletedId: carId,
      revalidated: buildRevalidatedPaths(existing.slug),
    },
  };
}

export async function uploadAdminCarPhotos(
  bucket: R2StorageBucket,
  carSlug: string,
  photos: UploadedPhotoFile[],
  resizer?: ImageResizer,
): Promise<
  | { status: 201; body: { ok: true; images: Array<{ r2Key: string; previewUrl: string; altText: string }> } }
  | { status: 400; body: { ok: false; error: string } }
> {
  if (photos.length === 0) {
    return { status: 400, body: { ok: false, error: 'Please pick at least one photo to upload.' } };
  }
  if (photos.length > 12) {
    return { status: 400, body: { ok: false, error: 'Please upload up to 12 photos at a time.' } };
  }

  const safeSlug = carSlug.trim() || 'vehicle';
  const uploaded: Array<{ r2Key: string; previewUrl: string; altText: string }> = [];

  for (const photo of photos) {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(photo.mimeType.toLowerCase())) {
      return {
        status: 400,
        body: { ok: false, error: 'Please upload JPG, PNG, WebP, or AVIF photos only.' },
      };
    }
    if (photo.buffer.byteLength === 0 || photo.buffer.byteLength > MAX_IMAGE_UPLOAD_BYTES) {
      return {
        status: 400,
        body: { ok: false, error: 'Each photo must be under 10 MB.' },
      };
    }

    try {
      const res = await uploadCarPhotoToR2({
        bucket,
        carSlug: safeSlug,
        fileBuffer: photo.buffer,
        contentType: photo.mimeType,
        resizer,
      });
      uploaded.push({
        r2Key: res.r2Key,
        previewUrl: getCarImageUrl(res.r2Key, 400),
        altText: photo.originalName
          ? photo.originalName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80)
          : 'Vehicle photo',
      });
    } catch {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'One of those files could not be processed as an image. Please choose clear photos.',
        },
      };
    }
  }

  return { status: 201, body: { ok: true, images: uploaded } };
}

export async function getAdminInbox(db: MutaiDb): Promise<AdminInboxData> {
  const [enquiryRows, testDriveRows, tradeInRows] = await Promise.all([
    db.select().from(enquiries).orderBy(desc(enquiries.createdAt), desc(enquiries.id)),
    db.select().from(testDrives).orderBy(desc(testDrives.createdAt), desc(testDrives.id)),
    db.select().from(tradeIns).orderBy(desc(tradeIns.createdAt), desc(tradeIns.id)),
  ]);

  const carIds = new Set<number>();
  for (const e of enquiryRows) {
    if (e.carId) carIds.add(e.carId);
  }
  for (const td of testDriveRows) {
    carIds.add(td.carId);
  }

  const carMap = new Map<number, { title: string; slug: string }>();
  if (carIds.size > 0) {
    const matchedCars = await db
      .select({ id: cars.id, year: cars.year, make: cars.make, model: cars.model, slug: cars.slug })
      .from(cars)
      .where(inArray(cars.id, Array.from(carIds)));

    for (const c of matchedCars) {
      carMap.set(c.id, { title: `${c.year} ${c.make} ${c.model}`, slug: c.slug });
    }
  }

  return {
    enquiries: enquiryRows.map((row) => {
      const car = row.carId ? carMap.get(row.carId) : undefined;
      return {
        id: row.id,
        name: row.name,
        phone: row.phone,
        email: row.email,
        message: row.message,
        source: row.source,
        status: toUnifiedInboxStatus('enquiries', row.status),
        createdAt: row.createdAt,
        carTitle: car?.title ?? null,
        carSlug: car?.slug ?? null,
      };
    }),
    testDrives: testDriveRows.map((row) => {
      const car = carMap.get(row.carId);
      return {
        id: row.id,
        name: row.name,
        phone: row.phone,
        preferredDate: row.preferredDate,
        preferredTime: row.preferredTime,
        status: toUnifiedInboxStatus('test-drives', row.status),
        createdAt: row.createdAt,
        carTitle: car?.title ?? 'Vehicle on stock list',
        carSlug: car?.slug ?? '',
      };
    }),
    tradeIns: tradeInRows.map((row) => {
      const keys = Array.isArray(row.photoKeys) ? row.photoKeys : [];
      return {
        id: row.id,
        name: row.name,
        phone: row.phone,
        email: row.email,
        carSummary: `${row.year} ${row.make} ${row.model}`,
        mileageKm: row.mileageKm,
        askingPrice: row.askingPrice,
        notes: row.notes,
        photoUrls: keys.map((key) => safeCarImageUrl(key, 400)),
        status: toUnifiedInboxStatus('trade-ins', row.status),
        createdAt: row.createdAt,
      };
    }),
  };
}

export async function updateAdminInboxStatus(
  db: MutaiDb,
  kind: InboxKind,
  id: number,
  rawBody: unknown,
): Promise<{ status: 200; body: { ok: true; status: UnifiedInboxStatus } } | { status: 400; body: { ok: false; error: string } }> {
  const parsed = adminInboxStatusUpdateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return { status: 400, body: { ok: false, error: 'Please choose New, Contacted, or Closed.' } };
  }

  const mappedStatus = fromUnifiedInboxStatus(kind, parsed.data.status);

  if (kind === 'enquiries') {
    await db
      .update(enquiries)
      .set({ status: mappedStatus as 'new' | 'contacted' | 'closed' })
      .where(eq(enquiries.id, id));
  } else if (kind === 'test-drives') {
    await db
      .update(testDrives)
      .set({ status: mappedStatus as 'pending' | 'confirmed' | 'completed' | 'cancelled' })
      .where(eq(testDrives.id, id));
  } else {
    await db
      .update(tradeIns)
      .set({ status: mappedStatus as 'new' | 'reviewed' | 'quoted' | 'closed' })
      .where(eq(tradeIns.id, id));
  }

  return { status: 200, body: { ok: true, status: parsed.data.status } };
}

export async function listAdminAccounts(db: MutaiDb) {
  return db
    .select({
      id: adminUsers.id,
      name: adminUsers.name,
      email: adminUsers.email,
      role: adminUsers.role,
      createdAt: adminUsers.createdAt,
    })
    .from(adminUsers)
    .orderBy(asc(adminUsers.id));
}

export async function deleteAdminStaffAccount(
  db: MutaiDb,
  requesterId: number,
  targetId: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (requesterId === targetId) {
    return { ok: false, error: 'You cannot delete your own owner account.' };
  }

  const found = await db
    .select({ id: adminUsers.id, role: adminUsers.role })
    .from(adminUsers)
    .where(eq(adminUsers.id, targetId))
    .limit(1);

  if (!found[0]) {
    return { ok: false, error: 'That staff account was not found.' };
  }
  if (found[0].role === 'owner') {
    return { ok: false, error: 'The owner account cannot be deleted.' };
  }

  await db.delete(adminUsers).where(eq(adminUsers.id, targetId));
  return { ok: true };
}
