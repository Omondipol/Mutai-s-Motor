import { eq } from 'drizzle-orm';
import { adminUsers, type MutaiDb } from '../db/index.ts';
import { adminOtpRequestSchema, adminOtpVerifySchema } from '../lib/admin-schemas.ts';
import { extractFriendlyZodErrors } from '../lib/form-schemas.ts';
import {
  buildSessionSetCookieHeader,
  countAdminUsersByRole,
  createAdminAccount,
  createAdminSession,
  getSessionAdminUser,
  hashPasswordPbkdf2,
  LoginLockoutTracker,
  SESSION_DURATION_MS,
  signSessionCookieValue,
  verifyPasswordPbkdf2,
  type AuthenticatedAdminUser,
} from './admin-auth.ts';
import { consumeAdminEmailOtp, issueAdminEmailOtp } from './admin-otp.ts';
import {
  buildCloudflareAccessLogoutUrl,
  normalizeCloudflareTeamDomain,
  verifyCloudflareAccessJwt,
} from './cloudflare-access.ts';
import { SlidingWindowRateLimiter } from './rate-limit.ts';
import { sendAdminOtpEmail } from './resend.ts';

export type AdminAuthMethod = 'session' | 'cloudflare_access';

export interface AdminAuthConfigInput {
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

const syncedEnvOwnersByDb = new WeakMap<MutaiDb, string>();

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Ensures an owner account configured via server env vars (SEED_ADMIN_EMAIL +
 * SEED_ADMIN_PASSWORD) exists and matches the configured password across fresh
 * deploys or restarts. Never logs or stores plaintext passwords.
 */
export async function syncSeededOwnerFromEnv(
  db: MutaiDb,
  config: AdminAuthConfigInput,
): Promise<void> {
  const email = (config.seedAdminEmail ?? config.adminOwnerEmail ?? '').trim().toLowerCase();
  const password = config.seedAdminPassword ?? '';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
    return;
  }

  const fingerprint = await sha256Hex(`${email}\0${password}\0${config.seedAdminName ?? ''}`);
  if (syncedEnvOwnersByDb.get(db) === fingerprint) {
    return;
  }

  const existing = await db
    .select({
      id: adminUsers.id,
      passwordHash: adminUsers.passwordHash,
      role: adminUsers.role,
    })
    .from(adminUsers)
    .where(eq(adminUsers.email, email))
    .limit(1);

  if (existing[0]) {
    const alreadyMatches = await verifyPasswordPbkdf2(password, existing[0].passwordHash);
    if (!alreadyMatches) {
      const nextHash = await hashPasswordPbkdf2(password);
      await db
        .update(adminUsers)
        .set({ passwordHash: nextHash })
        .where(eq(adminUsers.id, existing[0].id));
    }
    syncedEnvOwnersByDb.set(db, fingerprint);
    return;
  }

  const counts = await countAdminUsersByRole(db);
  if (counts.owners === 0) {
    const displayName =
      (config.seedAdminName ?? '').trim() || deriveDisplayNameFromEmail(email, 'Dealership Owner');
    const created = await createAdminAccount(db, {
      name: displayName,
      email,
      password,
      role: 'owner',
    });
    if (created.ok) {
      syncedEnvOwnersByDb.set(db, fingerprint);
    }
  }
}

export interface ResolvedAdminAuth {
  user: AuthenticatedAdminUser | null;
  authMethod: AdminAuthMethod | null;
  cloudflareTeamSlug: string | null;
  cloudflareConfigured: boolean;
  cloudflareUnauthorizedEmail: string | null;
}

export function hasConfiguredResendKey(apiKey: string | undefined): boolean {
  const trimmed = (apiKey ?? '').trim();
  return Boolean(trimmed && trimmed !== 'MY_RESEND_API_KEY');
}

function generateUnreachableRandomPassword(): string {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function deriveDisplayNameFromEmail(email: string, fallback = 'Mutai Motors Owner'): string {
  const localPart = email.split('@')[0] ?? '';
  const cleaned = localPart
    .replace(/[._-]+/g, ' ')
    .replace(/\d+/g, '')
    .trim();
  if (cleaned.length < 2) return fallback;
  return cleaned
    .split(/\s+/)
    .slice(0, 3)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

export function createOtpRequestRateLimiter(): SlidingWindowRateLimiter {
  return new SlidingWindowRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 5,
  });
}

export async function resolveAuthenticatedAdminForRequest(input: {
  db: MutaiDb;
  sessionCookieValue: string | undefined;
  cfAccessJwtAssertion: string | undefined;
  config: AdminAuthConfigInput;
  now?: Date;
  fetchImpl?: typeof fetch;
}): Promise<ResolvedAdminAuth> {
  const now = input.now ?? new Date();
  const teamSlug = normalizeCloudflareTeamDomain(input.config.cfAccessTeamDomain);
  const audienceTag = (input.config.cfAccessAud ?? '').trim();
  const cloudflareConfigured = Boolean(teamSlug && audienceTag);

  // 1. Check signed Mutai session cookie first
  const sessionUser = await getSessionAdminUser(
    input.db,
    input.sessionCookieValue,
    now,
    input.config.sessionSecret,
  );
  if (sessionUser) {
    return {
      user: sessionUser,
      authMethod: 'session',
      cloudflareTeamSlug: teamSlug,
      cloudflareConfigured,
      cloudflareUnauthorizedEmail: null,
    };
  }

  // 2. Check cryptographically signed Cloudflare Zero Trust Access JWT assertion
  if (cloudflareConfigured && teamSlug && input.cfAccessJwtAssertion) {
    const identity = await verifyCloudflareAccessJwt({
      token: input.cfAccessJwtAssertion,
      teamDomain: teamSlug,
      audienceTag,
      fetchImpl: input.fetchImpl,
      nowMs: now.getTime(),
    });

    if (identity) {
      const existingRows = await input.db
        .select({
          id: adminUsers.id,
          name: adminUsers.name,
          email: adminUsers.email,
          role: adminUsers.role,
        })
        .from(adminUsers)
        .where(eq(adminUsers.email, identity.email))
        .limit(1);

      if (existingRows[0]) {
        return {
          user: existingRows[0],
          authMethod: 'cloudflare_access',
          cloudflareTeamSlug: teamSlug,
          cloudflareConfigured,
          cloudflareUnauthorizedEmail: null,
        };
      }

      const configuredOwnerEmail = (input.config.adminOwnerEmail ?? '').trim().toLowerCase();
      const counts = await countAdminUsersByRole(input.db);
      if (counts.owners === 0 && configuredOwnerEmail && configuredOwnerEmail === identity.email) {
        const created = await createAdminAccount(input.db, {
          name: identity.commonName?.trim() || deriveDisplayNameFromEmail(identity.email),
          email: identity.email,
          password: generateUnreachableRandomPassword(),
          role: 'owner',
        });
        if (created.ok) {
          return {
            user: created.user,
            authMethod: 'cloudflare_access',
            cloudflareTeamSlug: teamSlug,
            cloudflareConfigured,
            cloudflareUnauthorizedEmail: null,
          };
        }
      }

      return {
        user: null,
        authMethod: null,
        cloudflareTeamSlug: teamSlug,
        cloudflareConfigured,
        cloudflareUnauthorizedEmail: identity.email,
      };
    }
  }

  return {
    user: null,
    authMethod: null,
    cloudflareTeamSlug: teamSlug,
    cloudflareConfigured,
    cloudflareUnauthorizedEmail: null,
  };
}

export async function buildAdminAuthStatusResponse(input: {
  db: MutaiDb;
  sessionCookieValue: string | undefined;
  cfAccessJwtAssertion: string | undefined;
  config: AdminAuthConfigInput;
  now?: Date;
  fetchImpl?: typeof fetch;
}) {
  await syncSeededOwnerFromEnv(input.db, input.config);
  const [resolved, counts] = await Promise.all([
    resolveAuthenticatedAdminForRequest(input),
    countAdminUsersByRole(input.db),
  ]);

  return {
    ok: true as const,
    authenticated: Boolean(resolved.user),
    user: resolved.user,
    authMethod: resolved.authMethod,
    needsInitialOwnerSetup: counts.owners === 0,
    emailOtpAvailable: hasConfiguredResendKey(input.config.resendApiKey),
    cloudflareAccess: {
      configured: resolved.cloudflareConfigured,
      teamDomain: resolved.cloudflareTeamSlug,
      active: resolved.authMethod === 'cloudflare_access',
      logoutUrl: resolved.cloudflareTeamSlug
        ? buildCloudflareAccessLogoutUrl(resolved.cloudflareTeamSlug)
        : null,
      unauthorizedEmail: resolved.cloudflareUnauthorizedEmail,
    },
  };
}

export async function handleAdminOtpRequest(input: {
  db: MutaiDb;
  body: unknown;
  clientIp: string;
  otpRateLimiter: SlidingWindowRateLimiter;
  config: AdminAuthConfigInput;
  now?: Date;
  sendOtpEmailImpl?: typeof sendAdminOtpEmail;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const ipLimit = input.otpRateLimiter.check(`admin-otp-req:${input.clientIp}`);
  if (!ipLimit.allowed) {
    return {
      status: 429,
      body: {
        ok: false,
        error: 'Too many passcode requests from this connection. Please wait 15 minutes and try again.',
      },
    };
  }

  if (!hasConfiguredResendKey(input.config.resendApiKey)) {
    return {
      status: 503,
      body: {
        ok: false,
        error:
          'Email passcode delivery is not connected yet. Set RESEND_API_KEY in server secrets, or enable Cloudflare Zero Trust One-Time PIN.',
      },
    };
  }

  const parsed = adminOtpRequestSchema.safeParse(input.body);
  if (!parsed.success) {
    const friendly = extractFriendlyZodErrors(parsed.error);
    return {
      status: 400,
      body: {
        ok: false,
        error: friendly.summary || 'Please enter a valid email address.',
        fieldErrors: friendly.fieldErrors,
      },
    };
  }

  const email = parsed.data.email.toLowerCase();
  const [existingRows, counts] = await Promise.all([
    input.db
      .select({ id: adminUsers.id })
      .from(adminUsers)
      .where(eq(adminUsers.email, email))
      .limit(1),
    countAdminUsersByRole(input.db),
  ]);

  const configuredOwnerEmail = (input.config.adminOwnerEmail ?? '').trim().toLowerCase();
  const canClaimOwner = counts.owners === 0 && Boolean(configuredOwnerEmail) && configuredOwnerEmail === email;

  if (existingRows[0] || canClaimOwner) {
    const issued = await issueAdminEmailOtp(input.db, {
      email,
      purpose: existingRows[0] ? 'login' : 'owner_setup',
      now: input.now,
    });

    const sendEmail = input.sendOtpEmailImpl ?? sendAdminOtpEmail;
    const delivery = await sendEmail({
      toEmail: email,
      code: issued.code,
      expiresMinutes: 10,
      apiKey: input.config.resendApiKey,
      fromEmail: input.config.resendFromEmail,
    });

    if (!delivery.sent) {
      return {
        status: 502,
        body: {
          ok: false,
          error: 'Could not send the passcode email right now. Please check your mail configuration or try again.',
        },
      };
    }
  }

  // Neutral response prevents unauthorized users from discovering which emails have admin access
  return {
    status: 200,
    body: {
      ok: true,
      message:
        'If that email is authorised for Mutai Motors admin, a 6-digit one-time passcode has been sent.',
    },
  };
}

export async function handleAdminOtpVerify(input: {
  db: MutaiDb;
  body: unknown;
  clientIp: string;
  lockoutTracker: LoginLockoutTracker;
  config: AdminAuthConfigInput;
  now?: Date;
}): Promise<{
  status: number;
  body: Record<string, unknown>;
  setCookieHeader?: string;
}> {
  const parsed = adminOtpVerifySchema.safeParse(input.body);
  if (!parsed.success) {
    const friendly = extractFriendlyZodErrors(parsed.error);
    return {
      status: 400,
      body: {
        ok: false,
        error: friendly.summary || 'Enter your email and 6-digit passcode.',
        fieldErrors: friendly.fieldErrors,
      },
    };
  }

  const email = parsed.data.email.toLowerCase();
  const lockKey = `${input.clientIp}:otp:${email}`;
  const lockCheck = input.lockoutTracker.isLocked(lockKey);
  if (lockCheck.locked) {
    return {
      status: 429,
      body: {
        ok: false,
        error: `Too many wrong passcodes. Please wait about ${lockCheck.retryAfterMinutes} minute${lockCheck.retryAfterMinutes === 1 ? '' : 's'} before trying again.`,
      },
    };
  }

  const consumed = await consumeAdminEmailOtp(input.db, {
    email,
    code: parsed.data.code,
    now: input.now,
  });

  if (!consumed.ok) {
    const fail = input.lockoutTracker.recordFailure(lockKey);
    if (fail.locked || consumed.reason === 'too_many_attempts') {
      return {
        status: 429,
        body: {
          ok: false,
          error:
            consumed.reason === 'too_many_attempts'
              ? 'That passcode was entered incorrectly too many times. Please request a fresh code.'
              : `Too many wrong passcodes. Please wait about ${fail.retryAfterMinutes} minutes before trying again.`,
        },
      };
    }

    return {
      status: 401,
      body: {
        ok: false,
        error:
          consumed.reason === 'missing_or_expired'
            ? 'That passcode has expired or was not found. Request a new 6-digit code and try again.'
            : `Incorrect passcode. ${consumed.attemptsRemaining} ${consumed.attemptsRemaining === 1 ? 'try' : 'tries'} left for this code.`,
      },
    };
  }

  input.lockoutTracker.clear(lockKey);

  let userRows = await input.db
    .select({
      id: adminUsers.id,
      name: adminUsers.name,
      email: adminUsers.email,
      role: adminUsers.role,
    })
    .from(adminUsers)
    .where(eq(adminUsers.email, email))
    .limit(1);

  let user: AuthenticatedAdminUser | undefined = userRows[0];

  if (!user && consumed.purpose === 'owner_setup') {
    const configuredOwnerEmail = (input.config.adminOwnerEmail ?? '').trim().toLowerCase();
    const counts = await countAdminUsersByRole(input.db);
    if (counts.owners === 0 && configuredOwnerEmail && configuredOwnerEmail === email) {
      const created = await createAdminAccount(input.db, {
        name: parsed.data.name?.trim() || deriveDisplayNameFromEmail(email),
        email,
        password: generateUnreachableRandomPassword(),
        role: 'owner',
      });
      if (created.ok) {
        user = created.user;
      }
    }
  }

  if (!user) {
    return {
      status: 403,
      body: {
        ok: false,
        error: 'That email address is not linked to a Mutai Motors admin account.',
      },
    };
  }

  const session = await createAdminSession(input.db, user.id, input.now);
  const signedCookie = await signSessionCookieValue(session.sessionId, input.config.sessionSecret);

  return {
    status: 200,
    setCookieHeader: buildSessionSetCookieHeader(signedCookie, Math.floor(SESSION_DURATION_MS / 1000)),
    body: {
      ok: true,
      user,
      sessionToken: signedCookie,
    },
  };
}
