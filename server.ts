import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import multer from 'multer';
import { incrementCarViews } from './src/db/queries.ts';
import { MAX_TRADE_IN_PHOTOS } from './src/lib/form-schemas.ts';
import { MAX_IMAGE_UPLOAD_BYTES } from './src/lib/r2-upload.ts';
import { buildSitemapXml, SITE_DEFAULT_ORIGIN } from './src/lib/site-seo.ts';
import { getPublicCarBySlugFromDb, getPublicCatalogCars } from './src/server/admin-handlers.ts';
import { syncSeededOwnerFromEnv } from './src/server/admin-auth-flow.ts';
import { createAdminRouter } from './src/server/admin-routes.ts';
import {
  handleEnquirySubmission,
  handleTestDriveSubmission,
  handleTradeInSubmission,
  type UploadedPhotoFile,
} from './src/server/form-handlers.ts';
import {
  createLocalBackupStorage,
  createLocalD1Handle,
  createLocalR2Bucket,
} from './src/server/local-d1.ts';
import { SlidingWindowRateLimiter, extractClientIpFromHeaders } from './src/server/rate-limit.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function resolveWritableDataDir(): string {
  const preferred = path.resolve(process.cwd(), '.local-data');
  try {
    fs.mkdirSync(preferred, { recursive: true });
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), 'mutai-motors-data');
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  const dataDir = resolveWritableDataDir();
  const dbPath = path.join(dataDir, 'mutai-motors.sqlite');
  const r2Dir = path.join(dataDir, 'r2');

  const { db } = await createLocalD1Handle(dbPath);
  await syncSeededOwnerFromEnv(db, {
    adminOwnerEmail: process.env.ADMIN_OWNER_EMAIL,
    seedAdminEmail: process.env.SEED_ADMIN_EMAIL,
    seedAdminPassword: process.env.SEED_ADMIN_PASSWORD,
    seedAdminName: process.env.SEED_ADMIN_NAME,
  });
  const bucket = createLocalR2Bucket(r2Dir);
  const backupStorage = createLocalBackupStorage(r2Dir);

  // Limit repeat submissions per IP (8 per 10 minutes per form bucket)
  const rateLimiter = new SlidingWindowRateLimiter({
    windowMs: 10 * 60 * 1000,
    maxRequests: 8,
  });

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      files: MAX_TRADE_IN_PHOTOS,
      fileSize: MAX_IMAGE_UPLOAD_BYTES,
      fields: 20,
    },
  });

  app.use(express.json({ limit: '512kb' }));

  // Keep /admin pages out of search engine results at the HTTP header level too
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/admin' || req.path.startsWith('/admin/')) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    }
    next();
  });

  // Serve resized WebP photos uploaded to local R2 (strictly path-confined inside r2Dir)
  app.get('/media/*', (req: Request, res: Response) => {
    const rawKey = decodeURIComponent(req.path.replace(/^\/media\//, ''));
    if (
      !rawKey ||
      rawKey.startsWith('backups/') ||
      !rawKey.endsWith('.webp') ||
      rawKey.includes('..') ||
      rawKey.includes('\\')
    ) {
      res.status(404).end();
      return;
    }

    const resolvedBase = path.resolve(r2Dir);
    const resolvedFile = path.resolve(resolvedBase, rawKey);
    if (!resolvedFile.startsWith(resolvedBase + path.sep) || !fs.existsSync(resolvedFile)) {
      res.status(404).end();
      return;
    }

    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolvedFile);
  });

  // Dynamic XML sitemap containing all static public pages and available cars
  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    try {
      const cars = await getPublicCatalogCars(db);
      const configuredUrl = process.env.SITE_URL ?? process.env.APP_URL;
      const requestOrigin =
        configuredUrl && /^https?:\/\//i.test(configuredUrl)
          ? configuredUrl
          : `${req.protocol}://${req.get('host') ?? SITE_DEFAULT_ORIGIN.replace(/^https?:\/\//, '')}`;
      const xml = buildSitemapXml(requestOrigin, cars);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.status(200).send(xml);
    } catch {
      res.status(500).setHeader('Content-Type', 'text/plain; charset=utf-8').send('Could not generate sitemap.');
    }
  });

  // Live public cars feed (refreshed immediately after any admin change)
  app.get('/api/cars', async (_req: Request, res: Response) => {
    try {
      const list = await getPublicCatalogCars(db);
      res.setHeader('Cache-Control', 'no-cache');
      res.json({ ok: true, cars: list });
    } catch {
      res.status(500).json({ ok: false, error: 'Could not load vehicles right now.' });
    }
  });

  app.get('/api/cars/:slug', async (req: Request, res: Response) => {
    const rawSlug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
    const slug = (rawSlug ?? '').trim().slice(0, 120);
    if (!slug) {
      res.status(400).json({ ok: false, error: 'Missing car slug.' });
      return;
    }
    const car = await getPublicCarBySlugFromDb(db, slug);
    if (!car) {
      res.status(404).json({ ok: false, error: 'Vehicle not found.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.json({ ok: true, car });
  });

  // Protected Admin API routes
  app.use(
    '/api/admin',
    createAdminRouter({
      db,
      bucket,
      backupStorage,
      sessionSecret: process.env.SESSION_SECRET,
      cfAccessTeamDomain: process.env.CF_ACCESS_TEAM_DOMAIN,
      cfAccessAud: process.env.CF_ACCESS_AUD,
      adminOwnerEmail: process.env.ADMIN_OWNER_EMAIL,
      seedAdminEmail: process.env.SEED_ADMIN_EMAIL,
      seedAdminPassword: process.env.SEED_ADMIN_PASSWORD,
      seedAdminName: process.env.SEED_ADMIN_NAME,
      resendApiKey: process.env.RESEND_API_KEY,
      resendFromEmail: process.env.RESEND_FROM_EMAIL,
    }),
  );

  const getIp = (req: Request): string =>
    extractClientIpFromHeaders(req.headers, req.ip ?? req.socket.remoteAddress ?? undefined);

  // 1. Enquiry & contact form endpoint
  app.post('/api/enquiries', async (req: Request, res: Response) => {
    const result = await handleEnquirySubmission(req.body, {
      db,
      rateLimiter,
      clientIp: getIp(req),
    });
    res.status(result.status).json(result.body);
  });

  // 2. Test drive booking endpoint
  app.post('/api/test-drives', async (req: Request, res: Response) => {
    const result = await handleTestDriveSubmission(req.body, {
      db,
      rateLimiter,
      clientIp: getIp(req),
    });
    res.status(result.status).json(result.body);
  });

  // 3. Sell or trade-in valuation endpoint (up to 6 resized WebP photos -> R2)
  app.post('/api/trade-ins', (req: Request, res: Response) => {
    upload.array('photos', MAX_TRADE_IN_PHOTOS)(req, res, async (uploadError) => {
      if (uploadError) {
        let friendly = 'We could not process those photos. Please try uploading smaller JPG or PNG images.';
        if (uploadError instanceof multer.MulterError) {
          if (uploadError.code === 'LIMIT_FILE_SIZE') {
            friendly = 'Each photo must be under 10 MB. Please choose smaller photos and try again.';
          } else if (uploadError.code === 'LIMIT_FILE_COUNT' || uploadError.code === 'LIMIT_UNEXPECTED_FILE') {
            friendly = `You can upload up to ${MAX_TRADE_IN_PHOTOS} photos of your car.`;
          }
        }
        res.status(400).json({ ok: false, error: friendly, fieldErrors: { photos: friendly } });
        return;
      }

      const rawFiles = (req.files as Express.Multer.File[] | undefined) ?? [];
      const photos: UploadedPhotoFile[] = rawFiles.map((file) => ({
        buffer: new Uint8Array(file.buffer),
        mimeType: file.mimetype,
        originalName: file.originalname,
      }));

      const result = await handleTradeInSubmission(req.body, photos, {
        db,
        bucket,
        rateLimiter,
        clientIp: getIp(req),
      });
      res.status(result.status).json(result.body);
    });
  });

  // Lightweight non-blocking car view counter endpoint
  app.post('/api/cars/:slug/view', async (req: Request, res: Response) => {
    const rawSlug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
    const slug = (rawSlug ?? '').trim().slice(0, 120);
    if (slug && /^[a-z0-9-]+$/i.test(slug)) {
      await incrementCarViews(db, slug).catch(() => {});
    }
    res.status(204).end();
  });

  // Unknown API routes return friendly JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, error: 'That service endpoint was not found.' });
  });

  // Malformed JSON body error handler (never leak raw stack traces)
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err) {
      res.status(400).json({
        ok: false,
        error: 'We could not read the form details. Please refresh the page and try again.',
      });
      return;
    }
    next(err);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const cwdDist = path.resolve(process.cwd(), 'dist');
    const localDist = path.resolve(import.meta.dirname, 'dist');
    const distDir = fs.existsSync(path.join(cwdDist, 'index.html')) ? cwdDist : localDist;
    const indexHtmlPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(indexHtmlPath)) {
        res.sendFile(indexHtmlPath);
      } else {
        res.status(503).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mutai Motors server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
