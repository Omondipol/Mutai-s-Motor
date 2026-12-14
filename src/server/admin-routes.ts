import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { type MutaiDb } from '../db/index.ts';
import type { InboxKind } from '../lib/admin-schemas.ts';
import { MAX_IMAGE_UPLOAD_BYTES, type R2StorageBucket } from '../lib/r2-upload.ts';
import {
  applyAdminSecurityHeaders,
  buildAdminClearCookieHeader,
  requireAdminAuth,
  type AdminSessionPayload,
} from './admin-password-auth.ts';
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
  getAdminCarById,
  getAdminDashboardStats,
  getAdminInbox,
  getPublicCatalogCars,
  updateAdminCar,
  updateAdminInboxStatus,
  uploadAdminCarPhotos,
} from './admin-handlers.ts';
import type { UploadedPhotoFile } from './form-handlers.ts';

interface AdminRequest extends Request {
  adminSession?: AdminSessionPayload;
}

export interface CreateAdminRouterDeps {
  db: MutaiDb;
  bucket: R2StorageBucket;
  backupStorage?: BackupStorageAdapter;
  sessionSecret?: string;
}

export function buildWebRequestFromExpress(req: Request): { request: globalThis.Request; url: URL } {
  const host =
    (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() ||
    req.headers.host ||
    'localhost:3000';
  const proto =
    (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim() ||
    req.protocol ||
    'http';
  const url = new URL(req.originalUrl || req.url, `${proto}://${host}`);

  const headers = new Headers();
  for (const [key, val] of Object.entries(req.headers)) {
    if (typeof val === 'string') {
      headers.set(key, val);
    } else if (Array.isArray(val)) {
      headers.set(key, val.join(', '));
    }
  }

  const request = new globalThis.Request(url.toString(), {
    method: req.method,
    headers,
  });
  return { request, url };
}

export async function sendWebResponseToExpress(
  webRes: globalThis.Response,
  res: Response,
): Promise<void> {
  res.status(webRes.status);
  webRes.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  const buf = Buffer.from(await webRes.arrayBuffer());
  if (buf.length === 0) {
    res.end();
  } else {
    res.send(buf);
  }
}

export function applyExpressAdminSecurityHeaders(
  res: Response,
  options?: { allowDevInlineScripts?: boolean },
): void {
  const headers = new Headers();
  applyAdminSecurityHeaders(headers, options);
  headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
}

export function createAdminRouter({
  db,
  bucket,
  backupStorage,
  sessionSecret,
}: CreateAdminRouterDeps): express.Router {
  const router = express.Router();

  const photoUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
      files: 12,
      fileSize: MAX_IMAGE_UPLOAD_BYTES,
      fields: 10,
    },
  });

  // =========================================================================
  // ONE SHARED AUTH & CSRF GATE — Every /api/admin/* route requires valid session
  // =========================================================================
  router.use(async (req: AdminRequest, res: Response, next: NextFunction) => {
    applyExpressAdminSecurityHeaders(res);

    const { request, url } = buildWebRequestFromExpress(req);
    const auth = await requireAdminAuth({
      request,
      url,
      sessionSecret,
      kind: 'api',
    });

    if (!auth.ok) {
      await sendWebResponseToExpress(auth.response, res);
      return;
    }

    req.adminSession = auth.session;
    next();
  });

  // Authenticated session info
  router.get('/auth/status', (req: AdminRequest, res: Response) => {
    const username = req.adminSession?.user ?? 'Admin';
    res.json({
      ok: true,
      authenticated: true,
      user: {
        id: 1,
        name: username,
        email: username,
        role: 'owner',
      },
    });
  });

  // API logout fallback
  router.post('/auth/logout', (_req: AdminRequest, res: Response) => {
    res.setHeader('Set-Cookie', buildAdminClearCookieHeader());
    res.json({ ok: true });
  });

  // Dashboard summary
  router.get('/dashboard', async (_req: AdminRequest, res: Response) => {
    const data = await getAdminDashboardStats(db);
    res.json({ ok: true, data });
  });

  // Cars list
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

  // Add car
  router.post('/cars', async (req: AdminRequest, res: Response) => {
    const result = await createAdminCar(db, req.body);
    res.status(result.status).json(result.body);
  });

  // Edit car (with automatic Price drop saving & badge removal)
  router.put('/cars/:id', async (req: AdminRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ ok: false, error: 'Invalid car ID.' });
      return;
    }
    const result = await updateAdminCar(db, id, req.body);
    res.status(result.status).json(result.body);
  });

  // Quick actions
  router.patch('/cars/:id/quick-action', async (req: AdminRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ ok: false, error: 'Invalid car ID.' });
      return;
    }
    const result = await applyAdminCarQuickAction(db, id, req.body);
    res.status(result.status).json(result.body);
  });

  // Delete car
  router.delete('/cars/:id', async (req: AdminRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ ok: false, error: 'Invalid car ID.' });
      return;
    }
    const result = await deleteAdminCar(db, bucket, id);
    res.status(result.status).json(result.body);
  });

  // Multi-photo upload -> sharp resize (400/900/1600 WebP) -> R2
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

  // Enquiries inbox (Enquiries + Test drives + Trade-ins)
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
