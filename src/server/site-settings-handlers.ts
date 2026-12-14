import type { D1Database } from '@cloudflare/workers-types';
import { eq } from 'drizzle-orm';
import { ensureD1CoreSchema, isMissingTableError } from '../db/ensure-schema.ts';
import { siteSettings, type MutaiDb } from '../db/index.ts';
import { extractFriendlyZodErrors } from '../lib/form-schemas.ts';
import {
  DEFAULT_SITE_SETTINGS,
  buildGoogleDirectionsUrl,
  mergeSiteSettings,
  siteSettingsSaveSchema,
  type SiteSettings,
} from '../lib/site-settings-schema.ts';
import { buildRevalidatedPaths, type RevalidationResult } from './admin-handlers.ts';

export const SITE_SETTINGS_ROW_KEY = 'default';

export async function getSiteSettingsFromDb(db: MutaiDb): Promise<SiteSettings> {
  const rows = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, SITE_SETTINGS_ROW_KEY))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return DEFAULT_SITE_SETTINGS;
  }

  return mergeSiteSettings(row.value, row.updatedAt);
}

export async function getSafeSiteSettings(
  db: MutaiDb | null,
  d1?: D1Database,
): Promise<SiteSettings> {
  if (!db) {
    return DEFAULT_SITE_SETTINGS;
  }

  try {
    return await getSiteSettingsFromDb(db);
  } catch (err) {
    if (isMissingTableError(err) && d1) {
      try {
        await ensureD1CoreSchema(d1);
        return await getSiteSettingsFromDb(db);
      } catch {
        return DEFAULT_SITE_SETTINGS;
      }
    }
    return DEFAULT_SITE_SETTINGS;
  }
}

export function resolveDealerNotificationEmail(
  dbEmail: string | undefined,
  envEmail: string | undefined,
): string {
  const cleanDb = (dbEmail ?? '').trim();
  const cleanEnv = (envEmail ?? '').trim();

  if (cleanDb && cleanDb.toLowerCase() !== DEFAULT_SITE_SETTINGS.email.toLowerCase()) {
    return cleanDb;
  }
  if (cleanEnv) {
    return cleanEnv;
  }
  return cleanDb || DEFAULT_SITE_SETTINGS.email;
}

export async function updateSiteSettingsInDb(
  db: MutaiDb,
  rawBody: unknown,
  now: Date = new Date(),
): Promise<
  | { status: 200; body: { ok: true; settings: SiteSettings; revalidated: RevalidationResult } }
  | { status: 400 | 500; body: { ok: false; error: string; fieldErrors?: Record<string, string> } }
> {
  const parsed = siteSettingsSaveSchema.safeParse(rawBody);
  if (!parsed.success) {
    const friendly = extractFriendlyZodErrors(parsed.error);
    return {
      status: 400,
      body: {
        ok: false,
        error: friendly.summary,
        fieldErrors: friendly.fieldErrors,
      },
    };
  }

  const normalizedDirections =
    parsed.data.directionsUrl.trim() ||
    buildGoogleDirectionsUrl(parsed.data.coordinates.lat, parsed.data.coordinates.lng);

  const payloadToStore: SiteSettings = {
    ...parsed.data,
    directionsUrl: normalizedDirections,
  };

  const nowIso = now.toISOString();

  await db
    .insert(siteSettings)
    .values({
      key: SITE_SETTINGS_ROW_KEY,
      value: payloadToStore as unknown as Record<string, unknown>,
      updatedAt: nowIso,
    })
    .onConflictDoUpdate({
      target: siteSettings.key,
      set: {
        value: payloadToStore as unknown as Record<string, unknown>,
        updatedAt: nowIso,
      },
    });

  const saved = mergeSiteSettings(payloadToStore, nowIso);
  return {
    status: 200,
    body: {
      ok: true,
      settings: saved,
      revalidated: buildRevalidatedPaths(),
    },
  };
}
