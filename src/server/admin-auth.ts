import { and, count, eq, gt, lt } from 'drizzle-orm';
import { adminUsers, sessions, type AdminRole, type MutaiDb } from '../db/index.ts';
import { SlidingWindowRateLimiter } from './rate-limit.ts';

export const ADMIN_SESSION_COOKIE = 'mutai_admin_session';
export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const MAX_OWNER_ACCOUNTS = 1;
export const MAX_STAFF_ACCOUNTS = 2;

const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTE_LENGTH = 16;
const DERIVED_KEY_BITS = 256;

export interface AuthenticatedAdminUser {
  id: number;
  name: string;
  email: string;
  role: AdminRole;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(encoded: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(encoded, 'base64'));
  }
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/**
 * Hashes a password with the Web Crypto API (PBKDF2-HMAC-SHA256) so it runs
 * identically on Cloudflare Workers and Node.js without native addons.
 */
export async function hashPasswordPbkdf2(password: string): Promise<string> {
  const subtle = globalThis.crypto.subtle;
  const salt = new Uint8Array(SALT_BYTE_LENGTH);
  globalThis.crypto.getRandomValues(salt);

  const keyMaterial = await subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );

  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    DERIVED_KEY_BITS,
  );

  const derivedBytes = new Uint8Array(derivedBits);
  return `pbkdf2$sha256$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(derivedBytes)}`;
}

/**
 * Verifies a plaintext password against a stored PBKDF2 hash in constant time.
 */
export async function verifyPasswordPbkdf2(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 5 || parts[0] !== 'pbkdf2' || parts[1] !== 'sha256') {
    return false;
  }

  const iterations = Number(parts[2]);
  if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 500_000) {
    return false;
  }

  try {
    const salt = base64ToBytes(parts[3]);
    const expected = base64ToBytes(parts[4]);
    const subtle = globalThis.crypto.subtle;

    const keyMaterial = await subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits'],
    );

    const derivedBits = await subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: toArrayBuffer(salt),
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      expected.byteLength * 8,
    );

    return timingSafeEqualBytes(new Uint8Array(derivedBits), expected);
  } catch {
    return false;
  }
}

export function generateSessionToken(): string {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function computeHmacSha256Hex(message: string, secret: string): Promise<string> {
  const subtle = globalThis.crypto.subtle;
  const key = await subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return bytesToHex(new Uint8Array(sig));
}

/**
 * Signs a session ID with HMAC-SHA256 when `SESSION_SECRET` is configured.
 * Falls back to the raw high-entropy session ID in local dev when unset.
 */
export async function signSessionCookieValue(
  sessionId: string,
  sessionSecret?: string,
): Promise<string> {
  const secret = (sessionSecret ?? '').trim();
  if (!secret) return sessionId;
  const sig = await computeHmacSha256Hex(sessionId, secret);
  return `${sessionId}.${sig}`;
}

/**
 * Verifies a signed `<sessionId>.<hmac>` cookie value in constant time when
 * `SESSION_SECRET` is configured and returns the raw session ID for D1 lookup.
 */
export async function verifySessionCookieValue(
  rawCookieValue: string | undefined,
  sessionSecret?: string,
): Promise<string | null> {
  const value = (rawCookieValue ?? '').trim();
  if (!value) return null;

  const secret = (sessionSecret ?? '').trim();
  if (!secret) {
    // Allow raw opaque tokens in local dev; strip trailing signature only if invalid format isn't present
    return /^[a-f0-9]{64}$/i.test(value) ? value : null;
  }

  const dotIdx = value.indexOf('.');
  if (dotIdx <= 0) return null;

  const sessionId = value.slice(0, dotIdx);
  const providedSig = value.slice(dotIdx + 1);
  if (!/^[a-f0-9]{64}$/i.test(sessionId) || !/^[a-f0-9]{64}$/i.test(providedSig)) {
    return null;
  }

  const expectedSig = await computeHmacSha256Hex(sessionId, secret);
  const a = new TextEncoder().encode(providedSig.toLowerCase());
  const b = new TextEncoder().encode(expectedSig.toLowerCase());
  return timingSafeEqualBytes(a, b) ? sessionId : null;
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      map[key] = decodeURIComponent(val);
    }
  }
  return map;
}

export function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader) return null;
  const match = /^Bearer\s+([^\s]+)$/i.exec(authorizationHeader.trim());
  return match?.[1]?.trim() || null;
}

export function buildSessionSetCookieHeader(sessionValue: string, maxAgeSeconds: number): string {
  const encoded = encodeURIComponent(sessionValue);
  return `${ADMIN_SESSION_COOKIE}=${encoded}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSeconds}`;
}

export function buildClearSessionCookieHeader(): string {
  return `${ADMIN_SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`;
}

export async function createAdminSession(
  db: MutaiDb,
  userId: number,
  now: Date = new Date(),
): Promise<{ sessionId: string; expiresAt: string }> {
  const sessionId = generateSessionToken();
  const expiresAt = new Date(now.getTime() + SESSION_DURATION_MS).toISOString();

  // Prune expired sessions opportunistically
  await db.delete(sessions).where(lt(sessions.expiresAt, now.toISOString()));

  await db.insert(sessions).values({
    id: sessionId,
    userId,
    expiresAt,
  });

  return { sessionId, expiresAt };
}

export async function getSessionAdminUser(
  db: MutaiDb,
  sessionCookieValue: string | undefined,
  now: Date = new Date(),
  sessionSecret?: string,
): Promise<AuthenticatedAdminUser | null> {
  const token = await verifySessionCookieValue(sessionCookieValue, sessionSecret);
  if (!token || token.length < 32) return null;

  const rows = await db
    .select({
      id: adminUsers.id,
      name: adminUsers.name,
      email: adminUsers.email,
      role: adminUsers.role,
    })
    .from(sessions)
    .innerJoin(adminUsers, eq(sessions.userId, adminUsers.id))
    .where(and(eq(sessions.id, token), gt(sessions.expiresAt, now.toISOString())))
    .limit(1);

  return rows[0] ?? null;
}

export async function deleteAdminSession(
  db: MutaiDb,
  sessionCookieValue: string | undefined,
  sessionSecret?: string,
): Promise<void> {
  const token = await verifySessionCookieValue(sessionCookieValue, sessionSecret);
  if (!token) return;
  await db.delete(sessions).where(eq(sessions.id, token));
}

export async function countAdminUsersByRole(
  db: MutaiDb,
): Promise<{ owners: number; staff: number; total: number }> {
  const rows = await db
    .select({
      role: adminUsers.role,
      total: count(),
    })
    .from(adminUsers)
    .groupBy(adminUsers.role);

  let owners = 0;
  let staff = 0;
  for (const row of rows) {
    if (row.role === 'owner') owners = Number(row.total);
    if (row.role === 'staff') staff = Number(row.total);
  }
  return { owners, staff, total: owners + staff };
}

export interface CreateAdminAccountInput {
  name: string;
  email: string;
  password: string;
  role: AdminRole;
}

export async function createAdminAccount(
  db: MutaiDb,
  input: CreateAdminAccountInput,
): Promise<{ ok: true; user: AuthenticatedAdminUser } | { ok: false; error: string }> {
  const cleanName = input.name.trim();
  const cleanEmail = input.email.trim().toLowerCase();

  if (cleanName.length < 2) {
    return { ok: false, error: 'Please enter a full name (at least 2 letters).' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (input.password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }

  const counts = await countAdminUsersByRole(db);
  if (input.role === 'owner' && counts.owners >= MAX_OWNER_ACCOUNTS) {
    return { ok: false, error: 'An owner account already exists for Mutai Motors.' };
  }
  if (input.role === 'staff' && counts.staff >= MAX_STAFF_ACCOUNTS) {
    return {
      ok: false,
      error: `You can have up to ${MAX_STAFF_ACCOUNTS} staff accounts. Remove one before adding another.`,
    };
  }

  const existing = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(eq(adminUsers.email, cleanEmail))
    .limit(1);

  if (existing.length > 0) {
    return { ok: false, error: 'An account with that email address already exists.' };
  }

  const passwordHash = await hashPasswordPbkdf2(input.password);
  const inserted = await db
    .insert(adminUsers)
    .values({
      name: cleanName,
      email: cleanEmail,
      passwordHash,
      role: input.role,
    })
    .returning({
      id: adminUsers.id,
      name: adminUsers.name,
      email: adminUsers.email,
      role: adminUsers.role,
    });

  return { ok: true, user: inserted[0] };
}

/**
 * Tracks repeated failed login attempts per IP+email and locks out for 15 minutes
 * after 5 consecutive failures.
 */
export class LoginLockoutTracker {
  private readonly failures = new Map<string, number[]>();
  private readonly windowMs: number;
  private readonly maxFailures: number;
  private readonly now: () => number;

  constructor(options?: { windowMs?: number; maxFailures?: number; now?: () => number }) {
    this.windowMs = options?.windowMs ?? 15 * 60 * 1000;
    this.maxFailures = options?.maxFailures ?? 5;
    this.now = options?.now ?? (() => Date.now());
  }

  private getActiveFailures(key: string): number[] {
    const cutoff = this.now() - this.windowMs;
    const recent = (this.failures.get(key) ?? []).filter((ts) => ts > cutoff);
    if (recent.length === 0) {
      this.failures.delete(key);
    } else {
      this.failures.set(key, recent);
    }
    return recent;
  }

  isLocked(key: string): { locked: boolean; retryAfterMinutes: number } {
    const recent = this.getActiveFailures(key);
    if (recent.length >= this.maxFailures) {
      const oldest = recent[0] ?? this.now();
      const remainingMs = Math.max(60_000, oldest + this.windowMs - this.now());
      return { locked: true, retryAfterMinutes: Math.ceil(remainingMs / 60_000) };
    }
    return { locked: false, retryAfterMinutes: 0 };
  }

  recordFailure(key: string): { locked: boolean; attemptsRemaining: number; retryAfterMinutes: number } {
    const recent = this.getActiveFailures(key);
    recent.push(this.now());
    this.failures.set(key, recent);
    if (recent.length >= this.maxFailures) {
      const oldest = recent[0] ?? this.now();
      const remainingMs = Math.max(60_000, oldest + this.windowMs - this.now());
      return {
        locked: true,
        attemptsRemaining: 0,
        retryAfterMinutes: Math.ceil(remainingMs / 60_000),
      };
    }
    return {
      locked: false,
      attemptsRemaining: Math.max(0, this.maxFailures - recent.length),
      retryAfterMinutes: 0,
    };
  }

  clear(key: string): void {
    this.failures.delete(key);
  }
}

export function createLoginRateLimiter(): SlidingWindowRateLimiter {
  return new SlidingWindowRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 25,
  });
}
