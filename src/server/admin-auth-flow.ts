import { eq } from 'drizzle-orm';
import { adminUsers, type MutaiDb } from '../db/index.ts';
import {
  countAdminUsersByRole,
  createAdminAccount,
  getSessionAdminUser,
  type AuthenticatedAdminUser,
} from './admin-auth.ts';
import {
  buildCloudflareAccessLogoutUrl,
  normalizeCloudflareTeamDomain,
  verifyCloudflareAccessJwt,
} from './cloudflare-access.ts';

export type AdminAuthMethod = 'session' | 'cloudflare_access';

export interface AdminAuthConfigInput {
  sessionSecret?: string;
  cfAccessTeamDomain?: string;
  cfAccessAud?: string;
  adminOwnerEmail?: string;
}

export interface ResolvedAdminAuth {
  user: AuthenticatedAdminUser | null;
  authMethod: AdminAuthMethod | null;
  cloudflareTeamSlug: string | null;
  cloudflareConfigured: boolean;
  cloudflareUnauthorizedEmail: string | null;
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

  // 1. Check signed Mutai session cookie if present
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

  // 2. Verify Cloudflare Zero Trust Access JWT assertion (header or CF_Authorization cookie)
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
      const displayName = identity.commonName?.trim() || deriveDisplayNameFromEmail(identity.email);

      if (counts.owners === 0 && (!configuredOwnerEmail || configuredOwnerEmail === identity.email)) {
        const created = await createAdminAccount(input.db, {
          name: displayName,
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
      } else if (configuredOwnerEmail && configuredOwnerEmail === identity.email) {
        const currentOwners = await input.db
          .select({ id: adminUsers.id })
          .from(adminUsers)
          .where(eq(adminUsers.role, 'owner'))
          .limit(1);
        if (currentOwners[0]) {
          const updated = await input.db
            .update(adminUsers)
            .set({ email: identity.email, name: displayName })
            .where(eq(adminUsers.id, currentOwners[0].id))
            .returning({
              id: adminUsers.id,
              name: adminUsers.name,
              email: adminUsers.email,
              role: adminUsers.role,
            });
          if (updated[0]) {
            return {
              user: updated[0],
              authMethod: 'cloudflare_access',
              cloudflareTeamSlug: teamSlug,
              cloudflareConfigured,
              cloudflareUnauthorizedEmail: null,
            };
          }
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
