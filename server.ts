import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import multer from 'multer';
import { ensureD1CoreSchema, isMissingTableError } from './src/db/ensure-schema.ts';
import { incrementCarViews } from './src/db/queries.ts';
import { MAX_TRADE_IN_PHOTOS } from './src/lib/form-schemas.ts';
import { MAX_IMAGE_UPLOAD_BYTES } from './src/lib/r2-upload.ts';
import { buildSitemapXml, SITE_DEFAULT_ORIGIN } from './src/lib/site-seo.ts';
import { getPublicCarBySlugFromDb, getPublicCatalogCars } from './src/server/admin-handlers.ts';
import {
  handleAdminLoginGet,
  handleAdminLoginPost,
  handleAdminLogoutPost,
  requireAdminAuth,
  withAdminSecurityHeaders,
  type AdminPasswordAuthConfig,
} from './src/server/admin-password-auth.ts';
import {
  applyExpressAdminSecurityHeaders,
  buildWebRequestFromExpress,
  createAdminRouter,
  sendWebResponseToExpress,
} from './src/server/admin-routes.ts';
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
import { sendDealerNotificationEmail } from './src/server/resend.ts';
import {
  getSafeSiteSettings,
  resolveDealerNotificationEmail,
} from './src/server/site-settings-handlers.ts';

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

  const { db, d1 } = await createLocalD1Handle(dbPath);
  const bucket = createLocalR2Bucket(r2Dir);
  const backupStorage = createLocalBackupStorage(r2Dir);

  const authConfig: AdminPasswordAuthConfig = {
    adminUsername: process.env.ADMIN_USERNAME,
    adminPasswordHash: process.env.ADMIN_PASSWORD_HASH,
    sessionSecret: process.env.SESSION_SECRET,
  };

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
  app.use(express.urlencoded({ extended: false, limit: '64kb' }));

  // Admin login & logout routes (self-contained HTML form + D1 IP brute-force protection)
  app.all('/admin/login', async (req: Request, res: Response) => {
    try {
      const method = req.method.toUpperCase();
      const { request: headerReq, url } = buildWebRequestFromExpress(req);

      if (method === 'GET' || method === 'HEAD') {
        const webRes = await handleAdminLoginGet({ request: headerReq, config: authConfig });
        if (method === 'HEAD') {
          await sendWebResponseToExpress(
            new globalThis.Response(null, { status: webRes.status, headers: webRes.headers }),
            res,
          );
        } else {
          await sendWebResponseToExpress(webRes, res);
        }
        return;
      }

      if (method === 'POST') {
        const contentType = (req.headers['content-type'] ?? '').toLowerCase();
        const bodyStr = contentType.includes('application/json')
          ? JSON.stringify(req.body ?? {})
          : new URLSearchParams(
              Object.entries((req.body ?? {}) as Record<string, string>).map(([k, v]) => [k, String(v ?? '')]),
            ).toString();

        const postReq = new globalThis.Request(url.toString(), {
          method: 'POST',
          headers: headerReq.headers,
          body: bodyStr,
        });
        const webRes = await handleAdminLoginPost({
          request: postReq,
          url,
          d1,
          config: authConfig,
        });
        await sendWebResponseToExpress(webRes, res);
        return;
      }

      const notAllowed = withAdminSecurityHeaders(
        new globalThis.Response('Method Not Allowed', { status: 405 }),
      );
      await sendWebResponseToExpress(notAllowed, res);
    } catch (err) {
      console.error('[server] /admin/login error:', err);
      if (!res.headersSent) {
        res.status(500).send('Unable to load sign-in page.');
      }
    }
  });

  app.all('/admin/logout', async (req: Request, res: Response) => {
    try {
      const method = req.method.toUpperCase();
      if (method !== 'POST') {
        const notAllowed = withAdminSecurityHeaders(
          new globalThis.Response('Method Not Allowed', { status: 405 }),
        );
        await sendWebResponseToExpress(notAllowed, res);
        return;
      }

      const { request, url } = buildWebRequestFromExpress(req);
      const webRes = handleAdminLogoutPost({ request, url });
      await sendWebResponseToExpress(webRes, res);
    } catch (err) {
      console.error('[server] /admin/logout error:', err);
      if (!res.headersSent) {
        res.redirect(303, '/admin/login');
      }
    }
  });

  // Shared auth gate for ALL /admin page routes — unauthenticated requests redirect to /admin/login
  app.use(async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (req.path === '/admin' || req.path.startsWith('/admin/')) {
        const { request, url } = buildWebRequestFromExpress(req);
        const auth = await requireAdminAuth({
          request,
          url,
          sessionSecret: authConfig.sessionSecret,
          kind: 'page',
          securityHeaderOptions: { allowDevInlineScripts: !IS_PROD },
        });
        if (!auth.ok) {
          await sendWebResponseToExpress(auth.response, res);
          return;
        }
        applyExpressAdminSecurityHeaders(res, { allowDevInlineScripts: !IS_PROD });
      }
      next();
    } catch (err) {
      next(err);
    }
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

  const withLocalDbRetry = async <T,>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (err) {
      if (isMissingTableError(err)) {
        await ensureD1CoreSchema(d1);
        return await fn();
      }
      throw err;
    }
  };

  // Live public dealership & website settings (refreshed immediately after admin edits)
  app.get('/api/site-settings', async (_req: Request, res: Response) => {
    try {
      const settings = await getSafeSiteSettings(db, d1);
      res.setHeader('Cache-Control', 'no-cache');
      res.json({ ok: true, settings });
    } catch {
      res.status(500).json({ ok: false, error: 'Could not load website settings.' });
    }
  });

  // Live public cars feed (refreshed immediately after any admin change)
  app.get('/api/cars', async (_req: Request, res: Response) => {
    try {
      const list = await withLocalDbRetry(() => getPublicCatalogCars(db));
      res.setHeader('Cache-Control', 'no-cache');
      res.json({ ok: true, cars: list });
    } catch {
      res.status(500).json({ ok: false, error: 'Could not load vehicles right now.' });
    }
  });

  app.get('/api/cars/:slug', async (req: Request, res: Response) => {
    try {
      const rawSlug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
      const slug = (rawSlug ?? '').trim().slice(0, 120);
      if (!slug) {
        res.status(400).json({ ok: false, error: 'Missing car slug.' });
        return;
      }
      const car = await withLocalDbRetry(() => getPublicCarBySlugFromDb(db, slug));
      if (!car) {
        res.status(404).json({ ok: false, error: 'Vehicle not found.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.json({ ok: true, car });
    } catch {
      res.status(500).json({ ok: false, error: 'Could not load that vehicle right now.' });
    }
  });

  // Protected Admin API routes
  app.use(
    '/api/admin',
    createAdminRouter({
      db,
      d1,
      bucket,
      backupStorage,
      sessionSecret: authConfig.sessionSecret,
    }),
  );

  const getIp = (req: Request): string =>
    extractClientIpFromHeaders(req.headers, req.ip ?? req.socket.remoteAddress ?? undefined);

  const sendEmail = (input: Parameters<typeof sendDealerNotificationEmail>[0]) =>
    sendDealerNotificationEmail({
      ...input,
      apiKey: process.env.RESEND_API_KEY ?? input.apiKey,
      toEmail: resolveDealerNotificationEmail(
        input.toEmail,
        process.env.DEALER_EMAIL ?? process.env.DEALER_NOTIFICATION_EMAIL,
      ),
      fromEmail: process.env.RESEND_FROM_EMAIL ?? input.fromEmail,
    });

  // 1. Enquiry & contact form endpoint
  app.post('/api/enquiries', async (req: Request, res: Response) => {
    try {
      const result = await withLocalDbRetry(() =>
        handleEnquirySubmission(req.body, {
          db,
          rateLimiter,
          clientIp: getIp(req),
          sendEmail,
        }),
      );
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({ ok: false, error: 'Could not save your enquiry right now.' });
    }
  });

  // 2. Test drive booking endpoint
  app.post('/api/test-drives', async (req: Request, res: Response) => {
    try {
      const result = await withLocalDbRetry(() =>
        handleTestDriveSubmission(req.body, {
          db,
          rateLimiter,
          clientIp: getIp(req),
          sendEmail,
        }),
      );
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({ ok: false, error: 'Could not save your test drive request right now.' });
    }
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

      try {
        const rawFiles = (req.files as Express.Multer.File[] | undefined) ?? [];
        const photos: UploadedPhotoFile[] = rawFiles.map((file) => ({
          buffer: new Uint8Array(file.buffer),
          mimeType: file.mimetype,
          originalName: file.originalname,
        }));

        const result = await withLocalDbRetry(() =>
          handleTradeInSubmission(req.body, photos, {
            db,
            bucket,
            rateLimiter,
            clientIp: getIp(req),
            sendEmail,
          }),
        );
        res.status(result.status).json(result.body);
      } catch {
        if (!res.headersSent) {
          res.status(500).json({ ok: false, error: 'Could not submit your car details right now.' });
        }
      }
    });
  });

  // Lightweight non-blocking car view counter endpoint
  app.post('/api/cars/:slug/view', async (req: Request, res: Response) => {
    try {
      const rawSlug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
      const slug = (rawSlug ?? '').trim().slice(0, 120);
      if (slug && /^[a-z0-9-]+$/i.test(slug)) {
        await incrementCarViews(db, slug).catch(() => {});
      }
    } catch {
      // Ignore view counter failures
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
