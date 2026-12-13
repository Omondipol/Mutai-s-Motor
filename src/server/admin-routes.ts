import express, { type NextFunction, type Request, type Response } from 'express';
import { eq } from 'drizzle-orm';
import multer from 'multer';
import { adminUsers, type MutaiDb } from '../db/index.ts';
import {
  adminAccountCreateSchema,
  adminLoginSchema,
  type InboxKind,
} from '../lib/admin-schemas.ts';
import { extractFriendlyZodErrors } from '../lib/form-schemas.ts';
import { MAX_IMAGE_UPLOAD_BYTES, type R2StorageBucket } from '../lib/r2-upload.ts';
import {
  ADMIN_SESSION_COOKIE,
  LoginLockoutTracker,
  SESSION_DURATION_MS,
  buildClearSessionCookieHeader,
  buildSessionSetCookieHeader,
  countAdminUsersByRole,
  createAdminAccount,
  createAdminSession,
  createLoginRateLimiter,
  deleteAdminSession,
  extractBearerToken,
  parseCookieHeader,
  signSessionCookieValue,
  verifyPasswordPbkdf2,
  type AuthenticatedAdminUser,
} from './admin-auth.ts';
import {
  buildAdminAuthStatusResponse,
  createOtpRequestRateLimiter,
  handleAdminOtpRequest,
  handleAdminOtpVerify,
  resolveAuthenticatedAdminForRequest,
  syncSeededOwnerFromEnv,
  type AdminAuthConfigInput,
} from './admin-auth-flow.ts';
import {
  getBackupStatusSummary,
  getOrCreateLatestBackupDownload,
  runWeeklyBackupToR2,
  type BackupStorageAdapter,
} from './backups.ts';
import {
  applyAdminCarQuickAction,
  createAdminCar,
  deleteAdminCar,
  deleteAdminStaffAccount,
  getAdminCarById,
  getAdminDashboardStats,
  getAdminInbox,
  getPublicCatalogCars,
  listAdminAccounts,
  updateAdminCar,
  updateAdminInboxStatus,
  uploadAdminCarPhotos,
} from './admin-handlers.ts';
import type { UploadedPhotoFile } from './form-handlers.ts';
import { extractClientIpFromHeaders } from './rate-limit.ts';

interface AdminRequest extends Request {
  adminUser?: AuthenticatedAdminUser;
  adminSessionId?: string;
}

export interface CreateAdminRouterDeps {
  db: MutaiDb;
  bucket: R2StorageBucket;
  backupStorage?: BackupStorageAdapter;
  sessionSecret?: string;
  cfAccessTeamDomain?: string;
  cfAccessAud?: string;
  adminOwnerEmail?: string;
  seedAdminEmail?: string;
  seedAdminPassword?: string;
  seedAdminName?: string;
  resendApiKey?: string;
  resendFromEmail?: string;
}

function isTrustedMutationRequest(req: Request): boolean {
  // Custom header check (blocks simple cross-site form POSTs)
  if (req.headers['x-requested-with'] === 'MutaiAdmin') {
    return true;
  }

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) ?? req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function createAdminRouter({
  db,
  bucket,
  backupStorage,
  sessionSecret,
  cfAccessTeamDomain,
  cfAccessAud,
  adminOwnerEmail,
  seedAdminEmail,
  seedAdminPassword,
  seedAdminName,
  resendApiKey,
  resendFromEmail,
}: CreateAdminRouterDeps): express.Router {
  const router = express.Router();
  const lockoutTracker = new LoginLockoutTracker();
  const loginRateLimiter = createLoginRateLimiter();
  const otpRateLimiter = createOtpRequestRateLimiter();
  const authConfig: AdminAuthConfigInput = {
    sessionSecret,
    cfAccessTeamDomain,
    cfAccessAud,
    adminOwnerEmail,
    seedAdminEmail,
    seedAdminPassword,
    seedAdminName,
    resendApiKey,
    resendFromEmail,
  };

  const photoUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
      files: 12,
      fileSize: MAX_IMAGE_UPLOAD_BYTES,
      fields: 10,
    },
  });

  // Never index or cache any admin API response
  router.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  });

  // CSRF check for every state-changing admin request
  router.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
      if (!isTrustedMutationRequest(req)) {
        res.status(403).json({
          ok: false,
          error: 'Request was blocked for security. Please refresh the page and try again.',
        });
        return;
      }
    }
    next();
  });

  const getIp = (req: Request): string =>
    extractClientIpFromHeaders(req.headers, req.ip ?? req.socket.remoteAddress ?? undefined);

  const getSessionToken = (req: Request): string | undefined => {
    const bearer = extractBearerToken(req.headers.authorization);
    if (bearer) return bearer;
    const cookies = parseCookieHeader(req.headers.cookie);
    return cookies[ADMIN_SESSION_COOKIE];
  };

  // Check current session, Cloudflare Access assertion & whether initial owner setup is needed
  router.get('/auth/status', async (req: Request, res: Response) => {
    const statusPayload = await buildAdminAuthStatusResponse({
      db,
      sessionCookieValue: getSessionToken(req),
      cfAccessJwtAssertion: req.header('cf-access-jwt-assertion') ?? undefined,
      config: authConfig,
    });
    res.json(statusPayload);
  });

  // Request a 6-digit one-time passcode via email (Resend)
  router.post('/auth/otp/request', async (req: Request, res: Response) => {
    const result = await handleAdminOtpRequest({
      db,
      body: req.body,
      clientIp: getIp(req),
      otpRateLimiter,
      config: authConfig,
    });
    res.status(result.status).json(result.body);
  });

  // Verify 6-digit email OTP and establish an admin session
  router.post('/auth/otp/verify', async (req: Request, res: Response) => {
    const result = await handleAdminOtpVerify({
      db,
      body: req.body,
      clientIp: getIp(req),
      lockoutTracker,
      config: authConfig,
    });
    if (result.setCookieHeader) {
      res.setHeader('Set-Cookie', result.setCookieHeader);
    }
    res.status(result.status).json(result.body);
  });

  // One-time owner account creation — locks permanently once an owner exists
  router.post('/auth/setup', async (req: Request, res: Response) => {
    const counts = await countAdminUsersByRole(db);
    if (counts.owners > 0) {
      res.status(403).json({
        ok: false,
        error: 'An owner account is already set up. Please sign in with your email and password.',
      });
      return;
    }

    const parsed = adminAccountCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      const friendly = extractFriendlyZodErrors(parsed.error);
      res.status(400).json({ ok: false, error: friendly.summary, fieldErrors: friendly.fieldErrors });
      return;
    }

    const created = await createAdminAccount(db, {
      name: parsed.data.name,
      email: parsed.data.email,
      password: parsed.data.password,
      role: 'owner',
    });

    if (!created.ok) {
      res.status(400).json({ ok: false, error: created.error });
      return;
    }

    const session = await createAdminSession(db, created.user.id);
    const cookieVal = await signSessionCookieValue(session.sessionId, sessionSecret);
    res.setHeader(
      'Set-Cookie',
      buildSessionSetCookieHeader(cookieVal, Math.floor(SESSION_DURATION_MS / 1000)),
    );
    res.status(201).json({ ok: true, user: created.user, sessionToken: cookieVal });
  });

  // Email + password login with PBKDF2 verification and repeated-failure lockout
  router.post('/auth/login', async (req: Request, res: Response) => {
    const ip = getIp(req);
    const ipLimit = loginRateLimiter.check(`admin-login:${ip}`);
    if (!ipLimit.allowed) {
      res.status(429).json({
        ok: false,
        error: 'Too many sign-in attempts from this connection. Please wait 15 minutes and try again.',
      });
      return;
    }

    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      const friendly = extractFriendlyZodErrors(parsed.error);
      res.status(400).json({ ok: false, error: friendly.summary, fieldErrors: friendly.fieldErrors });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const lockKey = `${ip}:${email}`;
    const lockStatus = lockoutTracker.isLocked(lockKey);
    if (lockStatus.locked) {
      res.status(429).json({
        ok: false,
        error: `Too many wrong passwords. Please wait ${lockStatus.retryAfterMinutes} minute(s) before trying again.`,
      });
      return;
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
      const failure = lockoutTracker.recordFailure(lockKey);
      if (failure.locked) {
        res.status(429).json({
          ok: false,
          error: `Too many wrong passwords. Sign-in is locked for ${failure.retryAfterMinutes} minutes for safety.`,
        });
        return;
      }

      res.status(401).json({
        ok: false,
        error: `Wrong email or password. You have ${failure.attemptsRemaining} attempt(s) left before a short lockout.`,
      });
      return;
    }

    lockoutTracker.clear(lockKey);
    const session = await createAdminSession(db, account.id);
    const cookieVal = await signSessionCookieValue(session.sessionId, sessionSecret);
    res.setHeader(
      'Set-Cookie',
      buildSessionSetCookieHeader(cookieVal, Math.floor(SESSION_DURATION_MS / 1000)),
    );

    res.json({
      ok: true,
      user: {
        id: account.id,
        name: account.name,
        email: account.email,
        role: account.role,
      },
      sessionToken: cookieVal,
    });
  });

  // Logout
  router.post('/auth/logout', async (req: Request, res: Response) => {
    await deleteAdminSession(db, getSessionToken(req), sessionSecret);
    res.setHeader('Set-Cookie', buildClearSessionCookieHeader());
    res.json({ ok: true });
  });

  // =========================================================================
  // STRICT SESSION / CLOUDFLARE ACCESS GATE — No route below works without auth
  // =========================================================================
  router.use(async (req: AdminRequest, res: Response, next: NextFunction) => {
    const sessionId = getSessionToken(req);
    const resolved = await resolveAuthenticatedAdminForRequest({
      db,
      sessionCookieValue: sessionId,
      cfAccessJwtAssertion: req.header('cf-access-jwt-assertion') ?? undefined,
      config: authConfig,
    });

    if (!resolved.user) {
      res.status(401).json({
        ok: false,
        error: 'Please sign in to access the Mutai Motors admin area.',
      });
      return;
    }

    req.adminUser = resolved.user;
    req.adminSessionId = sessionId;
    next();
  });

  // 2. Dashboard summary
  router.get('/dashboard', async (_req: AdminRequest, res: Response) => {
    const data = await getAdminDashboardStats(db);
    res.json({ ok: true, data });
  });

  // 3. Cars list
  router.get('/cars', async (req: AdminRequest, res: Response) => {
    const all = await getPublicCatalogCars(db);
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    const filtered = all.filter((car) => {
      if (status && status !== 'all' && car.status !== status) {
        return false;
      }
      if (q) {
        const haystack = `${car.year} ${car.make} ${car.model} ${car.colour} ${car.slug}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    res.json({ ok: true, cars: filtered });
  });

  // Single car for editing
  router.get('/cars/:id', async (req: AdminRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ ok: false, error: 'Invalid car ID.' });
      return;
    }
    const car = await getAdminCarById(db, id);
    if (!car) {
      res.status(404).json({ ok: false, error: 'Car not found.' });
      return;
    }
    res.json({ ok: true, car });
  });

  // 4. Add car
  router.post('/cars', async (req: AdminRequest, res: Response) => {
    const result = await createAdminCar(db, req.body);
    res.status(result.status).json(result.body);
  });

  // 4 & 5. Edit car (with automatic Price drop saving & badge removal)
  router.put('/cars/:id', async (req: AdminRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ ok: false, error: 'Invalid car ID.' });
      return;
    }
    const result = await updateAdminCar(db, id, req.body);
    res.status(result.status).json(result.body);
  });

  // 3, 5, 6. Quick actions (Mark sold, Mark reserved, Mark available, Feature toggle, Clear price drop)
  router.patch('/cars/:id/quick-action', async (req: AdminRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ ok: false, error: 'Invalid car ID.' });
      return;
    }
    const result = await applyAdminCarQuickAction(db, id, req.body);
    res.status(result.status).json(result.body);
  });

  // 6. Delete car
  router.delete('/cars/:id', async (req: AdminRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ ok: false, error: 'Invalid car ID.' });
      return;
    }
    const result = await deleteAdminCar(db, bucket, id);
    res.status(result.status).json(result.body);
  });

  // 4. Multi-photo upload -> sharp resize (400/900/1600 WebP) -> R2
  router.post('/photos/upload', (req: AdminRequest, res: Response) => {
    photoUpload.array('photos', 12)(req, res, async (err) => {
      if (err) {
        res.status(400).json({
          ok: false,
          error: 'Could not upload those photos. Please keep each photo under 10 MB (up to 12 at once).',
        });
        return;
      }

      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      const photos: UploadedPhotoFile[] = files.map((file) => ({
        buffer: new Uint8Array(file.buffer),
        mimeType: file.mimetype,
        originalName: file.originalname,
      }));
      const slug = typeof req.body?.carSlug === 'string' ? req.body.carSlug : 'vehicle';

      const result = await uploadAdminCarPhotos(bucket, slug, photos);
      res.status(result.status).json(result.body);
    });
  });

  // 7. Enquiries inbox (Enquiries + Test drives + Trade-ins)
  router.get('/inbox', async (_req: AdminRequest, res: Response) => {
    const data = await getAdminInbox(db);
    res.json({ ok: true, data });
  });

  router.patch('/inbox/:kind/:id', async (req: AdminRequest, res: Response) => {
    const rawKind = Array.isArray(req.params.kind) ? req.params.kind[0] : req.params.kind;
    const id = Number(req.params.id);
    if (
      (rawKind !== 'enquiries' && rawKind !== 'test-drives' && rawKind !== 'trade-ins') ||
      !Number.isInteger(id) ||
      id <= 0
    ) {
      res.status(400).json({ ok: false, error: 'Invalid inbox item.' });
      return;
    }

    const result = await updateAdminInboxStatus(db, rawKind as InboxKind, id, req.body);
    res.status(result.status).json(result.body);
  });

  // 1. Staff accounts (Owner only: 1 owner + up to 2 staff)
  const requireOwner = (req: AdminRequest, res: Response, next: NextFunction) => {
    if (req.adminUser?.role !== 'owner') {
      res.status(403).json({ ok: false, error: 'Only the owner account can manage staff.' });
      return;
    }
    next();
  };

  router.get('/staff', requireOwner, async (_req: AdminRequest, res: Response) => {
    const accounts = await listAdminAccounts(db);
    res.json({ ok: true, accounts });
  });

  router.post('/staff', requireOwner, async (req: AdminRequest, res: Response) => {
    const parsed = adminAccountCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      const friendly = extractFriendlyZodErrors(parsed.error);
      res.status(400).json({ ok: false, error: friendly.summary, fieldErrors: friendly.fieldErrors });
      return;
    }

    const created = await createAdminAccount(db, {
      name: parsed.data.name,
      email: parsed.data.email,
      password: parsed.data.password,
      role: 'staff',
    });

    if (!created.ok) {
      res.status(400).json({ ok: false, error: created.error });
      return;
    }

    res.status(201).json({ ok: true, account: created.user });
  });

  router.delete('/staff/:id', requireOwner, async (req: AdminRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0 || !req.adminUser) {
      res.status(400).json({ ok: false, error: 'Invalid staff account ID.' });
      return;
    }

    const result = await deleteAdminStaffAccount(db, req.adminUser.id, id);
    if (!result.ok) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }

    res.json({ ok: true });
  });

  // Weekly backups status, manual snapshot trigger, and protected latest backup download
  router.get('/backups', async (_req: AdminRequest, res: Response) => {
    if (!backupStorage) {
      res.status(503).json({ ok: false, error: 'Backup storage is not configured.' });
      return;
    }
    const summary = await getBackupStatusSummary(backupStorage);
    res.json({ ok: true, ...summary });
  });

  router.post('/backups/run', async (_req: AdminRequest, res: Response) => {
    if (!backupStorage) {
      res.status(503).json({ ok: false, error: 'Backup storage is not configured.' });
      return;
    }
    try {
      const result = await runWeeklyBackupToR2(db, backupStorage);
      res.status(201).json({ ok: true, backup: result });
    } catch {
      res.status(500).json({ ok: false, error: 'Could not create backup right now. Please try again.' });
    }
  });

  router.get('/backups/latest', async (_req: AdminRequest, res: Response) => {
    if (!backupStorage) {
      res.status(503).json({ ok: false, error: 'Backup storage is not configured.' });
      return;
    }
    try {
      const file = await getOrCreateLatestBackupDownload(db, backupStorage);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
      res.setHeader('X-Backup-Filename', file.filename);
      res.status(200).send(Buffer.from(file.body));
    } catch {
      res.status(500).json({ ok: false, error: 'Could not download the latest backup right now.' });
    }
  });

  return router;
}
