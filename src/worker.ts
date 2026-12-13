import type {
  D1Database,
  ExecutionContext,
  R2Bucket,
  ScheduledController,
} from '@cloudflare/workers-types';
import { eq } from 'drizzle-orm';
import { adminUsers, createDb, type MutaiDb } from './db';
import { incrementCarViews } from './db/queries';
import { SEED_CARS } from './db/seed-data';
import { adminAccountCreateSchema, adminLoginSchema } from './lib/admin-schemas';
import { extractFriendlyZodErrors, MAX_TRADE_IN_PHOTOS } from './lib/form-schemas';
import {
  createWorkerPassthroughResizer,
  MAX_IMAGE_UPLOAD_BYTES,
  type R2StorageBucket,
} from './lib/r2-upload';
import { buildSitemapXml } from './lib/site-seo';
import {
  ADMIN_SESSION_COOKIE,
  buildClearSessionCookieHeader,
  buildSessionSetCookieHeader,
  countAdminUsersByRole,
  createAdminAccount,
  createAdminSession,
  deleteAdminSession,
  extractBearerToken,
  LoginLockoutTracker,
  parseCookieHeader,
  SESSION_DURATION_MS,
  signSessionCookieValue,
  verifyPasswordPbkdf2,
} from './server/admin-auth';
import {
  buildAdminAuthStatusResponse,
  createOtpRequestRateLimiter,
  handleAdminOtpRequest,
  handleAdminOtpVerify,
  resolveAuthenticatedAdminForRequest,
  syncSeededOwnerFromEnv,
  type AdminAuthConfigInput,
} from './server/admin-auth-flow';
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
  deleteAdminStaffAccount,
  getAdminCarById,
  getAdminDashboardStats,
  getAdminInbox,
  getPublicCarBySlugFromDb,
  getPublicCatalogCars,
  listAdminAccounts,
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
  SESSION_SECRET?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  ADMIN_OWNER_EMAIL?: string;
  SEED_ADMIN_EMAIL?: string;
  SEED_ADMIN_PASSWORD?: string;
  SEED_ADMIN_NAME?: string;
}

const formRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 8,
});

const loginLockout = new LoginLockoutTracker({
  windowMs: 15 * 60 * 1000,
  maxFailures: 5,
});

const otpRateLimiter = createOtpRequestRateLimiter();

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
  return jsonResponse(body, status, {
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
}

function getClientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    '127.0.0.1'
  );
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

function passesAdminCsrfCheck(request: Request, url: URL): boolean {
  if (request.headers.get('x-requested-with') === 'MutaiAdmin') {
    return true;
  }
  const origin = request.headers.get('origin');
  if (origin && origin === url.origin) {
    return true;
  }
  return false;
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

async function handleAdminApi(
  request: Request,
  url: URL,
  db: MutaiDb,
  env: WorkerEnv,
): Promise<Response> {
  const subpath = url.pathname.replace(/^\/api\/admin/, '') || '/';
  const method = request.method.toUpperCase();
  const cookies = parseCookieHeader(request.headers.get('cookie') ?? undefined);
  const sessionToken =
    extractBearerToken(request.headers.get('authorization') ?? undefined) ??
    cookies[ADMIN_SESSION_COOKIE];
  const cfAccessJwt = request.headers.get('cf-access-jwt-assertion') ?? undefined;
  const bucket = adaptR2Bucket(env.MEDIA);
  const authConfig: AdminAuthConfigInput = {
    sessionSecret: env.SESSION_SECRET,
    cfAccessTeamDomain: env.CF_ACCESS_TEAM_DOMAIN,
    cfAccessAud: env.CF_ACCESS_AUD,
    adminOwnerEmail: env.ADMIN_OWNER_EMAIL,
    seedAdminEmail: env.SEED_ADMIN_EMAIL,
    seedAdminPassword: env.SEED_ADMIN_PASSWORD,
    seedAdminName: env.SEED_ADMIN_NAME,
    resendApiKey: env.RESEND_API_KEY,
    resendFromEmail: env.RESEND_FROM_EMAIL,
  };

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && !passesAdminCsrfCheck(request, url)) {
    return adminJsonResponse(
      { ok: false, error: 'Security check failed. Please refresh the page and try again.' },
      403,
    );
  }

  // Auth status (checks Mutai session cookie or Cloudflare Access signed JWT)
  if (method === 'GET' && subpath === '/auth/status') {
    const statusPayload = await buildAdminAuthStatusResponse({
      db,
      sessionCookieValue: sessionToken,
      cfAccessJwtAssertion: cfAccessJwt,
      config: authConfig,
    });
    return adminJsonResponse(statusPayload);
  }

  // Request a 6-digit one-time passcode via Resend email
  if (method === 'POST' && subpath === '/auth/otp/request') {
    const body = await readJsonBody(request);
    if (!body.ok) {
      return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
    }
    const result = await handleAdminOtpRequest({
      db,
      body: body.data,
      clientIp: getClientIp(request),
      otpRateLimiter,
      config: authConfig,
    });
    return adminJsonResponse(result.body, result.status);
  }

  // Verify 6-digit email OTP and establish an admin session cookie
  if (method === 'POST' && subpath === '/auth/otp/verify') {
    const body = await readJsonBody(request);
    if (!body.ok) {
      return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
    }
    const result = await handleAdminOtpVerify({
      db,
      body: body.data,
      clientIp: getClientIp(request),
      lockoutTracker: loginLockout,
      config: authConfig,
    });
    return adminJsonResponse(
      result.body,
      result.status,
      result.setCookieHeader ? { 'Set-Cookie': result.setCookieHeader } : undefined,
    );
  }

  // First-time owner setup (locks permanently once 1 owner exists)
  if (method === 'POST' && subpath === '/auth/setup') {
    const counts = await countAdminUsersByRole(db);
    if (counts.owners > 0) {
      return adminJsonResponse(
        { ok: false, error: 'An owner account already exists. Please sign in instead.' },
        403,
      );
    }

    const body = await readJsonBody(request);
    if (!body.ok) {
      return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
    }

    const parsed = adminAccountCreateSchema.safeParse(body.data);
    if (!parsed.success) {
      const friendly = extractFriendlyZodErrors(parsed.error);
      return adminJsonResponse(
        { ok: false, error: friendly.summary || 'Please check the details.', fieldErrors: friendly.fieldErrors },
        400,
      );
    }

    const created = await createAdminAccount(db, { ...parsed.data, role: 'owner' });
    if (!created.ok) {
      return adminJsonResponse({ ok: false, error: created.error }, 400);
    }

    const session = await createAdminSession(db, created.user.id);
    const signedCookie = await signSessionCookieValue(session.sessionId, env.SESSION_SECRET);
    return adminJsonResponse(
      { ok: true, user: created.user, sessionToken: signedCookie },
      201,
      {
        'Set-Cookie': buildSessionSetCookieHeader(
          signedCookie,
          Math.floor(SESSION_DURATION_MS / 1000),
        ),
      },
    );
  }

  // Login
  if (method === 'POST' && subpath === '/auth/login') {
    const body = await readJsonBody(request);
    if (!body.ok) {
      return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
    }

    const parsed = adminLoginSchema.safeParse(body.data);
    if (!parsed.success) {
      const friendly = extractFriendlyZodErrors(parsed.error);
      return adminJsonResponse(
        { ok: false, error: friendly.summary || 'Enter your email and password.', fieldErrors: friendly.fieldErrors },
        400,
      );
    }

    const email = parsed.data.email.toLowerCase();
    const lockKey = `${getClientIp(request)}:${email}`;
    const lockCheck = loginLockout.isLocked(lockKey);
    if (lockCheck.locked) {
      return adminJsonResponse(
        {
          ok: false,
          error: `Too many wrong passwords. Sign-in is paused for about ${lockCheck.retryAfterMinutes} minute${lockCheck.retryAfterMinutes === 1 ? '' : 's'}.`,
        },
        429,
      );
    }

    await syncSeededOwnerFromEnv(db, authConfig);

    const rows = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.email, email))
      .limit(1);
    const account = rows[0];
    const valid = account
      ? await verifyPasswordPbkdf2(parsed.data.password, account.passwordHash)
      : false;

    if (!account || !valid) {
      const fail = loginLockout.recordFailure(lockKey);
      const message = fail.locked
        ? `Too many wrong passwords. Please wait about ${fail.retryAfterMinutes} minutes before trying again.`
        : `Wrong email or password. ${fail.attemptsRemaining} ${fail.attemptsRemaining === 1 ? 'try' : 'tries'} left before a short pause.`;
      return adminJsonResponse({ ok: false, error: message }, fail.locked ? 429 : 401);
    }

    loginLockout.clear(lockKey);
    const session = await createAdminSession(db, account.id);
    const signedCookie = await signSessionCookieValue(session.sessionId, env.SESSION_SECRET);
    return adminJsonResponse(
      {
        ok: true,
        user: {
          id: account.id,
          name: account.name,
          email: account.email,
          role: account.role,
        },
        sessionToken: signedCookie,
      },
      200,
      {
        'Set-Cookie': buildSessionSetCookieHeader(
          signedCookie,
          Math.floor(SESSION_DURATION_MS / 1000),
        ),
      },
    );
  }

  // Logout
  if (method === 'POST' && subpath === '/auth/logout') {
    await deleteAdminSession(db, sessionToken, env.SESSION_SECRET);
    return adminJsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': buildClearSessionCookieHeader() },
    );
  }

  // Strict session / Cloudflare Access gate for every remaining admin route
  const resolvedAuth = await resolveAuthenticatedAdminForRequest({
    db,
    sessionCookieValue: sessionToken,
    cfAccessJwtAssertion: cfAccessJwt,
    config: authConfig,
  });
  const currentUser = resolvedAuth.user;
  if (!currentUser) {
    return adminJsonResponse(
      { ok: false, error: 'Please sign in to open Mutai Motors admin.' },
      401,
    );
  }

  // Dashboard
  if (method === 'GET' && subpath === '/dashboard') {
    const data = await getAdminDashboardStats(db);
    return adminJsonResponse({ ok: true, data });
  }

  // Cars list & create
  if (subpath === '/cars') {
    if (method === 'GET') {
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
    }
    if (method === 'POST') {
      const body = await readJsonBody(request);
      if (!body.ok) return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
      const res = await createAdminCar(db, body.data);
      return adminJsonResponse(res.body, res.status);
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
    const formData = await request.formData();
    const carSlug = String(formData.get('carSlug') ?? 'vehicle');
    const extracted = await extractUploadedPhotos(formData, 'photos', 12);
    if (!extracted.ok) {
      return adminJsonResponse({ ok: false, error: extracted.error }, 400);
    }
    const res = await uploadAdminCarPhotos(bucket, carSlug, extracted.photos, workerImageResizer);
    return adminJsonResponse(res.body, res.status);
  }

  // Car quick-action
  const quickMatch = /^\/cars\/(\d+)\/quick-action$/.exec(subpath);
  if (method === 'PATCH' && quickMatch) {
    const body = await readJsonBody(request);
    if (!body.ok) return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
    const res = await applyAdminCarQuickAction(db, Number(quickMatch[1]), body.data);
    return adminJsonResponse(res.body, res.status);
  }

  // Single car get / update / delete
  const carIdMatch = /^\/cars\/(\d+)$/.exec(subpath);
  if (carIdMatch) {
    const carId = Number(carIdMatch[1]);
    if (method === 'GET') {
      const car = await getAdminCarById(db, carId);
      if (!car) return adminJsonResponse({ ok: false, error: 'Car not found.' }, 404);
      return adminJsonResponse({ ok: true, car });
    }
    if (method === 'PUT') {
      const body = await readJsonBody(request);
      if (!body.ok) return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
      const res = await updateAdminCar(db, carId, body.data);
      return adminJsonResponse(res.body, res.status);
    }
    if (method === 'DELETE') {
      const res = await deleteAdminCar(db, bucket, carId);
      return adminJsonResponse(res.body, res.status);
    }
  }

  // Inbox list
  if (method === 'GET' && subpath === '/inbox') {
    const data = await getAdminInbox(db);
    return adminJsonResponse({ ok: true, data });
  }

  // Inbox status update
  const inboxMatch = /^\/inbox\/(enquiries|test-drives|trade-ins)\/(\d+)$/.exec(subpath);
  if (method === 'PATCH' && inboxMatch) {
    const body = await readJsonBody(request);
    if (!body.ok) return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
    const res = await updateAdminInboxStatus(
      db,
      inboxMatch[1] as 'enquiries' | 'test-drives' | 'trade-ins',
      Number(inboxMatch[2]),
      body.data,
    );
    return adminJsonResponse(res.body, res.status);
  }

  // Owner-only team management
  if (subpath === '/staff' || /^\/staff\/\d+$/.test(subpath)) {
    if (currentUser.role !== 'owner') {
      return adminJsonResponse(
        { ok: false, error: 'Only the dealership owner can manage staff accounts.' },
        403,
      );
    }
    if (method === 'GET' && subpath === '/staff') {
      const accounts = await listAdminAccounts(db);
      return adminJsonResponse({ ok: true, accounts });
    }
    if (method === 'POST' && subpath === '/staff') {
      const body = await readJsonBody(request);
      if (!body.ok) return adminJsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
      const parsed = adminAccountCreateSchema.safeParse(body.data);
      if (!parsed.success) {
        const friendly = extractFriendlyZodErrors(parsed.error);
        return adminJsonResponse(
          { ok: false, error: friendly.summary || 'Check the staff details.', fieldErrors: friendly.fieldErrors },
          400,
        );
      }
      const created = await createAdminAccount(db, { ...parsed.data, role: 'staff' });
      if (!created.ok) return adminJsonResponse({ ok: false, error: created.error }, 400);
      return adminJsonResponse({ ok: true, account: created.user }, 201);
    }
    const staffDelMatch = /^\/staff\/(\d+)$/.exec(subpath);
    if (method === 'DELETE' && staffDelMatch) {
      const res = await deleteAdminStaffAccount(db, currentUser.id, Number(staffDelMatch[1]));
      return adminJsonResponse(res, res.ok ? 200 : 400);
    }
  }

  // Weekly backup status, manual snapshot trigger, and protected latest backup download
  if (subpath === '/backups' && method === 'GET') {
    if (!env.MEDIA) {
      return adminJsonResponse(
        { ok: false, error: 'Backup storage (Cloudflare R2 MEDIA bucket) is not connected yet.' },
        503,
      );
    }
    const summary = await getBackupStatusSummary(adaptCloudflareR2BackupStorage(env.MEDIA));
    return adminJsonResponse({ ok: true, ...summary });
  }

  if (subpath === '/backups/run' && method === 'POST') {
    if (!env.MEDIA) {
      return adminJsonResponse(
        { ok: false, error: 'Backup storage (Cloudflare R2 MEDIA bucket) is not connected yet.' },
        503,
      );
    }
    try {
      const backup = await runWeeklyBackupToR2(db, adaptCloudflareR2BackupStorage(env.MEDIA));
      return adminJsonResponse({ ok: true, backup }, 201);
    } catch {
      return adminJsonResponse(
        { ok: false, error: 'Could not create backup right now. Please try again.' },
        500,
      );
    }
  }

  if (subpath === '/backups/latest' && method === 'GET') {
    if (!env.MEDIA) {
      return adminJsonResponse(
        { ok: false, error: 'Backup storage (Cloudflare R2 MEDIA bucket) is not connected yet.' },
        503,
      );
    }
    try {
      const file = await getOrCreateLatestBackupDownload(
        db,
        adaptCloudflareR2BackupStorage(env.MEDIA),
      );
      return new Response(file.body as unknown as BodyInit, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="${file.filename}"`,
          'X-Backup-Filename': file.filename,
          'X-Robots-Tag': 'noindex, nofollow, noarchive',
          'Cache-Control': 'no-store',
        },
      });
    } catch {
      return adminJsonResponse(
        { ok: false, error: 'Could not download the latest backup right now.' },
        500,
      );
    }
  }

  return adminJsonResponse({ ok: false, error: 'Admin endpoint not found.' }, 404);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method.toUpperCase();

    // Dynamic XML sitemap for search engines (always includes live available cars)
    if (method === 'GET' && pathname === '/sitemap.xml') {
      const db = env.DB ? createDb(env.DB) : null;
      let cars = SEED_CARS;
      if (db) {
        try {
          cars = await getPublicCatalogCars(db);
        } catch {
          cars = SEED_CARS;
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

    // Serve uploaded WebP media directly from Cloudflare R2 when bound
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

    // API routes
    if (pathname.startsWith('/api/')) {
      const db = env.DB ? createDb(env.DB) : null;

      // Public cars feed (uses D1 when bound, falls back cleanly to SEED_CARS before DB provisioning)
      if (method === 'GET' && pathname === '/api/cars') {
        if (!db) {
          return jsonResponse({ ok: true, cars: SEED_CARS }, 200, { 'Cache-Control': 'no-cache' });
        }
        try {
          const list = await getPublicCatalogCars(db);
          return jsonResponse({ ok: true, cars: list }, 200, { 'Cache-Control': 'no-cache' });
        } catch {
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
        const car = await getPublicCarBySlugFromDb(db, slug);
        if (!car) return jsonResponse({ ok: false, error: 'Vehicle not found.' }, 404);
        return jsonResponse({ ok: true, car }, 200, { 'Cache-Control': 'no-cache' });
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

      // Routes below require Cloudflare D1 binding
      if (!db) {
        const isAdmin = pathname.startsWith('/api/admin');
        return (isAdmin ? adminJsonResponse : jsonResponse)(
          {
            ok: false,
            error:
              'Database not connected yet. Bind your Cloudflare D1 database as "DB" in Worker settings or wrangler.jsonc.',
          },
          503,
        );
      }

      if (pathname === '/api/admin' || pathname.startsWith('/api/admin/')) {
        return handleAdminApi(request, url, db, env);
      }

      const sharedFormDeps = {
        db,
        rateLimiter: formRateLimiter,
        clientIp: getClientIp(request),
        verifyTurnstile: (input: Parameters<typeof verifyTurnstileToken>[0]) =>
          verifyTurnstileToken({
            ...input,
            secretKey: env.TURNSTILE_SECRET_KEY ?? input.secretKey,
          }),
        sendEmail: (input: Parameters<typeof sendDealerNotificationEmail>[0]) =>
          sendDealerNotificationEmail({
            ...input,
            apiKey: env.RESEND_API_KEY ?? input.apiKey,
            toEmail: env.DEALER_EMAIL ?? input.toEmail,
            fromEmail: env.RESEND_FROM_EMAIL ?? input.fromEmail,
          }),
      };

      if (method === 'POST' && pathname === '/api/enquiries') {
        const body = await readJsonBody(request);
        if (!body.ok) return jsonResponse({ ok: false, error: 'Invalid form details.' }, 400);
        const res = await handleEnquirySubmission(body.data, sharedFormDeps);
        return jsonResponse(res.body, res.status);
      }

      if (method === 'POST' && pathname === '/api/test-drives') {
        const body = await readJsonBody(request);
        if (!body.ok) return jsonResponse({ ok: false, error: 'Invalid form details.' }, 400);
        const res = await handleTestDriveSubmission(body.data, sharedFormDeps);
        return jsonResponse(res.body, res.status);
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
        const res = await handleTradeInSubmission(fields, extracted.photos, {
          ...sharedFormDeps,
          bucket: adaptR2Bucket(env.MEDIA),
          resizer: workerImageResizer,
        });
        return jsonResponse(res.body, res.status);
      }

      return jsonResponse({ ok: false, error: 'That service endpoint was not found.' }, 404);
    }

    // Serve static assets & SPA routes via Workers Assets binding
    const assetResponse = await env.ASSETS.fetch(request);
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      const headers = new Headers(assetResponse.headers);
      headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
      return new Response(assetResponse.body, {
        status: assetResponse.status,
        statusText: assetResponse.statusText,
        headers,
      });
    }

    return assetResponse;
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
