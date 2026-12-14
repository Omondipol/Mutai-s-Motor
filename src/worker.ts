import type {
  D1Database,
  ExecutionContext,
  R2Bucket,
  ScheduledController,
} from '@cloudflare/workers-types';
import { createDb, type MutaiDb } from './db';
import { ensureD1CoreSchema, isMissingTableError } from './db/ensure-schema';
import { incrementCarViews } from './db/queries';
import { SEED_CARS } from './db/seed-data';
import { MAX_TRADE_IN_PHOTOS } from './lib/form-schemas';
import {
  createWorkerPassthroughResizer,
  MAX_IMAGE_UPLOAD_BYTES,
  type R2StorageBucket,
} from './lib/r2-upload';
import { buildSitemapXml } from './lib/site-seo';
import {
  applyAdminSecurityHeaders,
  buildAdminClearCookieHeader,
  extractAdminClientIp,
  handleAdminLoginGet,
  handleAdminLoginPost,
  handleAdminLogoutPost,
  requireAdminAuth,
  withAdminSecurityHeaders,
  type AdminPasswordAuthConfig,
} from './server/admin-password-auth';
import {
  adaptCloudflareR2BackupStorage,
  getBackupStatusSummary,
  getOrCreateLatestBackupDownload,
  runWeeklyBackupToR2,
} from './server/backups';
import {
  applyAdminCarQuickAction,
  createAdminCar,
  deleteAdminCar,
  getAdminCarById,
  getAdminDashboardStats,
  getAdminInbox,
  getPublicCarBySlugFromDb,
  getPublicCatalogCars,
  updateAdminCar,
  updateAdminInboxStatus,
  uploadAdminCarPhotos,
} from './server/admin-handlers';
import {
  handleEnquirySubmission,
  handleTestDriveSubmission,
  handleTradeInSubmission,
  type UploadedPhotoFile,
} from './server/form-handlers';
import { SlidingWindowRateLimiter } from './server/rate-limit';
import { sendDealerNotificationEmail } from './server/resend';
import {
  getSafeSiteSettings,
  getSiteSettingsFromDb,
  resolveDealerNotificationEmail,
  updateSiteSettingsInDb,
} from './server/site-settings-handlers';
import { verifyTurnstileToken } from './server/turnstile';

export interface AssetsFetcher {
  fetch(input: Request | URL | string): Promise<Response>;
}

export interface WorkerEnv {
  ASSETS: AssetsFetcher;
  DB?: D1Database;
  MEDIA?: R2Bucket;
  R2_PUBLIC_URL?: string;
  TURNSTILE_SECRET_KEY?: string;
  RESEND_API_KEY?: string;
  DEALER_EMAIL?: string;
  RESEND_FROM_EMAIL?: string;
  // Self-contained admin authentication secrets (configured via `wrangler secret put`)
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD_HASH?: string;
  SESSION_SECRET?: string;
}

const formRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 8,
});

const workerImageResizer = createWorkerPassthroughResizer();

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  return new Response(JSON.stringify(body), { status, headers });
}

function adminJsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  applyAdminSecurityHeaders(headers);
  return new Response(JSON.stringify(body), { status, headers });
}

function adaptR2Bucket(r2: R2Bucket | undefined): R2StorageBucket | undefined {
  if (!r2) return undefined;
  return {
    async put(key, value, options) {
      await r2.put(key, value, {
        httpMetadata: options?.httpMetadata,
        customMetadata: options?.customMetadata,
      });
    },
    async delete(keys) {
      await r2.delete(keys);
    },
  };
}

async function readJsonBody(request: Request): Promise<{ ok: true; data: unknown } | { ok: false }> {
  try {
    const text = await request.text();
    if (!text) return { ok: true, data: {} };
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

async function extractUploadedPhotos(
  formData: FormData,
  fieldName: string,
  maxFiles: number,
): Promise<{ ok: true; photos: UploadedPhotoFile[] } | { ok: false; error: string }> {
  const entries = formData.getAll(fieldName);
  const files: File[] = [];
  for (const entry of entries) {
    if (entry instanceof File && entry.size > 0) {
      files.push(entry);
    }
  }

  if (files.length > maxFiles) {
    return { ok: false, error: `You can upload up to ${maxFiles} photos at a time.` };
  }

  const photos: UploadedPhotoFile[] = [];
  for (const file of files) {
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      return { ok: false, error: 'Each photo must be under 10 MB.' };
    }
    const buffer = new Uint8Array(await file.arrayBuffer());
    photos.push({
      buffer,
      mimeType: file.type || 'image/jpeg',
      originalName: file.name || 'photo.jpg',
    });
  }

  return { ok: true, photos };
}

/**
 * Handles every /api/admin/* route behind ONE shared auth + CSRF check (`requireAdminAuth`).
 * Any unauthenticated request receives 401 JSON; any cross-origin mutation receives 403 JSON.
 */
async function handleAdminApi(
  request: Request,
  url: URL,
  db: MutaiDb | null,
  env: WorkerEnv,
): Promise<Response> {
  // 1. Shared authentication & CSRF gate BEFORE any route or database logic
  const auth = await requireAdminAuth({
    request,
    url,
    sessionSecret: env.SESSION_SECRET,
    kind: 'api',
  });
  if (!auth.ok) {
    return auth.response;
  }

  const subpath = url.pathname.replace(/^\/api\/admin/, '') || '/';
  const method = request.method.toUpperCase();
  const bucket = adaptR2Bucket(env.MEDIA);

  // Authenticated session info for the React admin shell
  if (method === 'GET' && subpath === '/auth/status') {
    return adminJsonResponse({
      ok: true,
      authenticated: true,
      user: {
        id: 1,
        name: auth.session.user,
        email: auth.session.user,
        role: 'owner',
      },
    });
  }

  // API logout fallback (primary browser logout is POST /admin/logout)
  if (method === 'POST' && subpath === '/auth/logout') {
    return adminJsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': buildAdminClearCookieHeader() },
    );
  }

  if (!db) {
    return adminJsonResponse(
      {
        ok: false,
        error:
          'Database not connected yet. Bind your Cloudflare D1 database as "DB" in Worker settings or wrangler.jsonc.',
      },
      503,
    );
  }

  const runDbRoute = async (handler: () => Promise<Response>): Promise<Response> => {
    try {
      return await handler();
    } catch (err) {
      if (isMissingTableError(err) && env.DB) {
        try {
          await ensureD1CoreSchema(env.DB);
          return await handler();
        } catch (retryErr) {
          console.error('[admin-api] D1 retry failed after schema init:', retryErr);
        }
      } else {
        console.error('[admin-api] Unexpected error:', err);
      }
      return adminJsonResponse(
        {
          ok: false,
          error:
            'Could not load showroom data from the database right now. Please check your D1 database binding and try again.',
        },
        500,
      );
    }
  };

  // Dashboard
  if (method === 'GET' && subpath === '/dashboard') {
    return runDbRoute(async () => {
      const data = await getAdminDashboardStats(db);
      return adminJsonResponse({ ok: true, data });
    });
  }

  // Cars list & create
  if (subpath === '/cars') {
    if (method === 'GET') {
      return runDbRoute(async () => {
        const all = await getPublicCatalogCars(db);
        const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
        const status = (url.searchParams.get('status') ?? '').trim();
        const filtered = all.filter((car) => {
          if (status && status !== 'all' && car.status !== status) return false;
          if (q) {
            const haystack = `${car.year} ${car.make} ${car.model} ${car.colour} ${car.slug}`.toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });
        return adminJsonResponse({ ok: true, cars: filtered });
      });
    }
    if (method === 'POST') {
      const body = await readJsonBody(request);
      if (!body.ok) return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
      return runDbRoute(async () => {
        const res = await createAdminCar(db, body.data);
        return adminJsonResponse(res.body, res.status);
      });
    }
  }

  // Photo uploads
  if (method === 'POST' && subpath === '/photos/upload') {
    if (!bucket) {
      return adminJsonResponse(
        { ok: false, error: 'Photo storage (Cloudflare R2 MEDIA bucket) is not connected yet.' },
        503,
      );
    }
    return runDbRoute(async () => {
      const formData = await request.formData();
      const carSlug = String(formData.get('carSlug') ?? 'vehicle');
      const extracted = await extractUploadedPhotos(formData, 'photos', 12);
      if (!extracted.ok) {
        return adminJsonResponse({ ok: false, error: extracted.error }, 400);
      }
      const res = await uploadAdminCarPhotos(bucket, carSlug, extracted.photos, workerImageResizer);
      return adminJsonResponse(res.body, res.status);
    });
  }

  // Car quick-action
  const quickMatch = /^\/cars\/(\d+)\/quick-action$/.exec(subpath);
  if (method === 'PATCH' && quickMatch) {
    const body = await readJsonBody(request);
    if (!body.ok) return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
    return runDbRoute(async () => {
      const res = await applyAdminCarQuickAction(db, Number(quickMatch[1]), body.data);
      return adminJsonResponse(res.body, res.status);
    });
  }

  // Single car get / update / delete
  const carIdMatch = /^\/cars\/(\d+)$/.exec(subpath);
  if (carIdMatch) {
    const carId = Number(carIdMatch[1]);
    if (method === 'GET') {
      return runDbRoute(async () => {
        const car = await getAdminCarById(db, carId);
        if (!car) return adminJsonResponse({ ok: false, error: 'Car not found.' }, 404);
        return adminJsonResponse({ ok: true, car });
      });
    }
    if (method === 'PUT') {
      const body = await readJsonBody(request);
      if (!body.ok) return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
      return runDbRoute(async () => {
        const res = await updateAdminCar(db, carId, body.data);
        return adminJsonResponse(res.body, res.status);
      });
    }
    if (method === 'DELETE') {
      return runDbRoute(async () => {
        const res = await deleteAdminCar(db, bucket, carId);
        return adminJsonResponse(res.body, res.status);
      });
    }
  }

  // Inbox list
  if (method === 'GET' && subpath === '/inbox') {
    return runDbRoute(async () => {
      const data = await getAdminInbox(db);
      return adminJsonResponse({ ok: true, data });
    });
  }

  // Inbox status update
  const inboxMatch = /^\/inbox\/(enquiries|test-drives|trade-ins)\/(\d+)$/.exec(subpath);
  if (method === 'PATCH' && inboxMatch) {
    const body = await readJsonBody(request);
    if (!body.ok) return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
    return runDbRoute(async () => {
      const res = await updateAdminInboxStatus(
        db,
        inboxMatch[1] as 'enquiries' | 'test-drives' | 'trade-ins',
        Number(inboxMatch[2]),
        body.data,
      );
      return adminJsonResponse(res.body, res.status);
    });
  }

  // Weekly backup status, manual snapshot trigger, and protected latest backup download
  if (subpath === '/backups' && method === 'GET') {
    if (!env.MEDIA) {
      return adminJsonResponse(
        { ok: false, error: 'Backup storage (Cloudflare R2 MEDIA bucket) is not connected yet.' },
        503,
      );
    }
    return runDbRoute(async () => {
      const summary = await getBackupStatusSummary(adaptCloudflareR2BackupStorage(env.MEDIA!));
      return adminJsonResponse({ ok: true, ...summary });
    });
  }

  if (subpath === '/backups/run' && method === 'POST') {
    if (!env.MEDIA) {
      return adminJsonResponse(
        { ok: false, error: 'Backup storage (Cloudflare R2 MEDIA bucket) is not connected yet.' },
        503,
      );
    }
    return runDbRoute(async () => {
      const backup = await runWeeklyBackupToR2(db, adaptCloudflareR2BackupStorage(env.MEDIA!));
      return adminJsonResponse({ ok: true, backup }, 201);
    });
  }

  if (subpath === '/backups/latest' && method === 'GET') {
    if (!env.MEDIA) {
      return adminJsonResponse(
        { ok: false, error: 'Backup storage (Cloudflare R2 MEDIA bucket) is not connected yet.' },
        503,
      );
    }
    return runDbRoute(async () => {
      const file = await getOrCreateLatestBackupDownload(
        db,
        adaptCloudflareR2BackupStorage(env.MEDIA!),
      );
      const headers = new Headers({
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${file.filename}"`,
        'X-Backup-Filename': file.filename,
      });
      applyAdminSecurityHeaders(headers);
      return new Response(file.body as unknown as BodyInit, { status: 200, headers });
    });
  }

  // Dealership & website settings (showroom info, hero, handovers, reviews, social links)
  if (subpath === '/settings') {
    if (method === 'GET') {
      return runDbRoute(async () => {
        const settings = await getSiteSettingsFromDb(db);
        return adminJsonResponse({ ok: true, settings });
      });
    }
    if (method === 'PUT') {
      const body = await readJsonBody(request);
      if (!body.ok) return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
      return runDbRoute(async () => {
        const res = await updateSiteSettingsInDb(db, body.data);
        return adminJsonResponse(res.body, res.status);
      });
    }
  }

  return adminJsonResponse({ ok: false, error: 'Admin endpoint not found.' }, 404);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method.toUpperCase();
    const authConfig: AdminPasswordAuthConfig = {
      adminUsername: env.ADMIN_USERNAME,
      adminPasswordHash: env.ADMIN_PASSWORD_HASH,
      sessionSecret: env.SESSION_SECRET,
    };

    // 1. Self-contained admin login page (GET shows dark form; POST verifies secrets + D1 rate limit)
    if (pathname === '/admin/login') {
      if (method === 'GET' || method === 'HEAD') {
        const res = await handleAdminLoginGet({ request, config: authConfig });
        return method === 'HEAD'
          ? new Response(null, { status: res.status, headers: res.headers })
          : res;
      }
      if (method === 'POST') {
        return handleAdminLoginPost({
          request,
          url,
          d1: env.DB,
          config: authConfig,
        });
      }
      return withAdminSecurityHeaders(new Response('Method Not Allowed', { status: 405 }));
    }

    // 2. Admin logout (POST clears HttpOnly session cookie and redirects to /admin/login)
    if (pathname === '/admin/logout') {
      if (method === 'POST') {
        return handleAdminLogoutPost({ request, url });
      }
      return withAdminSecurityHeaders(new Response('Method Not Allowed', { status: 405 }));
    }

    // 3. Protected admin pages (/admin and all /admin/* subpaths) — shared auth check redirects to /admin/login
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      const auth = await requireAdminAuth({
        request,
        url,
        sessionSecret: env.SESSION_SECRET,
        kind: 'page',
      });
      if (!auth.ok) {
        return auth.response;
      }

      const assetResponse = await env.ASSETS.fetch(request);
      return withAdminSecurityHeaders(assetResponse);
    }

    // 4. Dynamic XML sitemap for search engines (always includes live available cars)
    if (method === 'GET' && pathname === '/sitemap.xml') {
      const db = env.DB ? createDb(env.DB) : null;
      let cars = SEED_CARS;
      if (db) {
        try {
          cars = await getPublicCatalogCars(db);
        } catch (err) {
          if (isMissingTableError(err) && env.DB) {
            try {
              await ensureD1CoreSchema(env.DB);
              cars = await getPublicCatalogCars(db);
            } catch {
              cars = SEED_CARS;
            }
          } else {
            cars = SEED_CARS;
          }
        }
      }
      const xml = buildSitemapXml(url.origin, cars);
      return new Response(xml, {
        status: 200,
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    // 5. Serve uploaded WebP media directly from Cloudflare R2 when bound (never exposes backups/)
    if (method === 'GET' && pathname.startsWith('/media/')) {
      const rawKey = decodeURIComponent(pathname.replace(/^\/media\//, ''));
      if (
        !env.MEDIA ||
        !rawKey ||
        rawKey.startsWith('backups/') ||
        !rawKey.endsWith('.webp') ||
        rawKey.includes('..') ||
        rawKey.includes('\\')
      ) {
        return new Response('Not found', { status: 404 });
      }
      const object = await env.MEDIA.get(rawKey);
      if (!object) {
        return new Response('Not found', { status: 404 });
      }
      const headers = new Headers();
      headers.set('Content-Type', object.httpMetadata?.contentType ?? 'image/webp');
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return new Response(object.body as ReadableStream, { status: 200, headers });
    }

    // 6. API routes
    if (pathname.startsWith('/api/')) {
      const db = env.DB ? createDb(env.DB) : null;

      // Protected Admin API routes MUST run shared auth BEFORE any DB availability check
      if (pathname === '/api/admin' || pathname.startsWith('/api/admin/')) {
        return handleAdminApi(request, url, db, env);
      }

      // Public website & dealership settings (never leaks admin credentials or private fields)
      if (method === 'GET' && pathname === '/api/site-settings') {
        const settings = await getSafeSiteSettings(db, env.DB);
        return jsonResponse({ ok: true, settings }, 200, { 'Cache-Control': 'no-cache' });
      }

      // Public cars feed (uses D1 when bound, auto-heals missing tables, falls back cleanly to SEED_CARS)
      if (method === 'GET' && pathname === '/api/cars') {
        if (!db) {
          return jsonResponse({ ok: true, cars: SEED_CARS }, 200, { 'Cache-Control': 'no-cache' });
        }
        try {
          const list = await getPublicCatalogCars(db);
          return jsonResponse({ ok: true, cars: list }, 200, { 'Cache-Control': 'no-cache' });
        } catch (err) {
          if (isMissingTableError(err) && env.DB) {
            try {
              await ensureD1CoreSchema(env.DB);
              const list = await getPublicCatalogCars(db);
              return jsonResponse({ ok: true, cars: list }, 200, { 'Cache-Control': 'no-cache' });
            } catch {
              return jsonResponse({ ok: true, cars: SEED_CARS }, 200, { 'Cache-Control': 'no-cache' });
            }
          }
          return jsonResponse({ ok: true, cars: SEED_CARS }, 200, { 'Cache-Control': 'no-cache' });
        }
      }

      const carSlugMatch = /^\/api\/cars\/([^/]+)$/.exec(pathname);
      if (method === 'GET' && carSlugMatch) {
        const slug = decodeURIComponent(carSlugMatch[1]).trim().slice(0, 120);
        if (!db) {
          const fallback = SEED_CARS.find((c) => c.slug === slug);
          if (!fallback) return jsonResponse({ ok: false, error: 'Vehicle not found.' }, 404);
          return jsonResponse({ ok: true, car: fallback }, 200, { 'Cache-Control': 'no-cache' });
        }
        try {
          const car = await getPublicCarBySlugFromDb(db, slug);
          if (!car) return jsonResponse({ ok: false, error: 'Vehicle not found.' }, 404);
          return jsonResponse({ ok: true, car }, 200, { 'Cache-Control': 'no-cache' });
        } catch (err) {
          if (isMissingTableError(err) && env.DB) {
            try {
              await ensureD1CoreSchema(env.DB);
              const car = await getPublicCarBySlugFromDb(db, slug);
              if (!car) return jsonResponse({ ok: false, error: 'Vehicle not found.' }, 404);
              return jsonResponse({ ok: true, car }, 200, { 'Cache-Control': 'no-cache' });
            } catch {
              // fall through to SEED_CARS
            }
          }
          const fallback = SEED_CARS.find((c) => c.slug === slug);
          if (!fallback) return jsonResponse({ ok: false, error: 'Vehicle not found.' }, 404);
          return jsonResponse({ ok: true, car: fallback }, 200, { 'Cache-Control': 'no-cache' });
        }
      }

      const carViewMatch = /^\/api\/cars\/([^/]+)\/view$/.exec(pathname);
      if (method === 'POST' && carViewMatch) {
        if (db) {
          const slug = decodeURIComponent(carViewMatch[1]).trim().slice(0, 120);
          if (slug && /^[a-z0-9-]+$/i.test(slug)) {
            await incrementCarViews(db, slug).catch(() => {});
          }
        }
        return new Response(null, { status: 204 });
      }

      // Public form routes below require Cloudflare D1 binding
      if (!db) {
        return jsonResponse(
          {
            ok: false,
            error:
              'Database not connected yet. Bind your Cloudflare D1 database as "DB" in Worker settings or wrangler.jsonc.',
          },
          503,
        );
      }

      const sharedFormDeps = {
        db,
        rateLimiter: formRateLimiter,
        clientIp: extractAdminClientIp(request),
        verifyTurnstile: (input: Parameters<typeof verifyTurnstileToken>[0]) =>
          verifyTurnstileToken({
            ...input,
            secretKey: env.TURNSTILE_SECRET_KEY ?? input.secretKey,
          }),
        sendEmail: (input: Parameters<typeof sendDealerNotificationEmail>[0]) =>
          sendDealerNotificationEmail({
            ...input,
            apiKey: env.RESEND_API_KEY ?? input.apiKey,
            toEmail: resolveDealerNotificationEmail(input.toEmail, env.DEALER_EMAIL),
            fromEmail: env.RESEND_FROM_EMAIL ?? input.fromEmail,
          }),
      };

      const runFormSubmit = async (
        handler: () => Promise<{ status: number; body: unknown }>,
      ): Promise<Response> => {
        if (env.DB) {
          await ensureD1CoreSchema(env.DB).catch(() => {});
        }
        const res = await handler();
        return jsonResponse(res.body, res.status);
      };

      if (method === 'POST' && pathname === '/api/enquiries') {
        const body = await readJsonBody(request);
        if (!body.ok) return jsonResponse({ ok: false, error: 'Invalid form details.' }, 400);
        return runFormSubmit(() => handleEnquirySubmission(body.data, sharedFormDeps));
      }

      if (method === 'POST' && pathname === '/api/test-drives') {
        const body = await readJsonBody(request);
        if (!body.ok) return jsonResponse({ ok: false, error: 'Invalid form details.' }, 400);
        return runFormSubmit(() => handleTestDriveSubmission(body.data, sharedFormDeps));
      }

      if (method === 'POST' && pathname === '/api/trade-ins') {
        const formData = await request.formData();
        const extracted = await extractUploadedPhotos(formData, 'photos', MAX_TRADE_IN_PHOTOS);
        if (!extracted.ok) {
          return jsonResponse(
            { ok: false, error: extracted.error, fieldErrors: { photos: extracted.error } },
            400,
          );
        }
        const fields: Record<string, string> = {};
        formData.forEach((value, key) => {
          if (typeof value === 'string') {
            fields[key] = value;
          }
        });
        return runFormSubmit(() =>
          handleTradeInSubmission(fields, extracted.photos, {
            ...sharedFormDeps,
            bucket: adaptR2Bucket(env.MEDIA),
            resizer: workerImageResizer,
          }),
        );
      }

      return jsonResponse({ ok: false, error: 'That service endpoint was not found.' }, 404);
    }

    // 7. Serve static assets & public SPA routes via Workers Assets binding
    return env.ASSETS.fetch(request);
  },

  /**
   * Weekly Cloudflare Cron Trigger (`0 2 * * SUN` — Sunday 02:00 UTC / 05:00 EAT):
   * Exports cars, car images, enquiries, test drives, and trade-ins from D1 as JSON
   * into the R2 `backups/` folder and keeps the latest 8 backup snapshots.
   */
  async scheduled(
    _controller: ScheduledController,
    env: WorkerEnv,
    ctx: ExecutionContext,
  ): Promise<void> {
    if (!env.DB || !env.MEDIA) {
      return;
    }
    const db = createDb(env.DB);
    const backupStorage = adaptCloudflareR2BackupStorage(env.MEDIA);
    ctx.waitUntil(runWeeklyBackupToR2(db, backupStorage));
  },
};
