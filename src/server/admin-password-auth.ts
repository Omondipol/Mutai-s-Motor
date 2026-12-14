import type { D1Database } from '@cloudflare/workers-types';
import { renderAdminLoginPageHtml } from './admin-login-page.ts';

export const ADMIN_SESSION_COOKIE = 'mutai_admin_session';
export const SESSION_TTL_SECONDS = 4 * 60 * 60; // 4 hours
export const MIN_PBKDF2_ITERATIONS = 100_000;
export const MAX_PBKDF2_ITERATIONS = 1_000_000;
export const MIN_SESSION_SECRET_BYTES = 32;
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const FAILED_LOGIN_DELAY_MS = 350;
export const LOGIN_ERROR_MESSAGE = 'Incorrect username or password';

export interface AdminPasswordAuthConfig {
  adminUsername?: string;
  adminPasswordHash?: string;
  sessionSecret?: string;
}

export interface AdminSessionPayload {
  user: string;
  iat: number;
  exp: number;
}

export interface AdminSecurityHeaderOptions {
  /**
   * Local Vite dev middleware injects an inline React Refresh preamble script;
   * production Worker and production Express always keep strict `script-src 'self'`.
   */
  allowDevInlineScripts?: boolean;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  retryAfterSeconds: number;
  failures: number;
}

// In-memory fallback used only when a D1 database binding is absent (e.g. misconfigured preview)
const memoryLoginAttempts = new Map<string, { failures: number; windowStartedAt: number }>();

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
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
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(encoded: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  try {
    return base64ToBytes(padded);
  } catch {
    return null;
  }
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Constant-time string comparison via double-HMAC with a fresh random key so
 * neither string characters nor length ever leak via timing.
 */
export async function timingSafeEqualStrings(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const keyBytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(keyBytes);

  const hmacKey = await globalThis.crypto.subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const [macA, macB] = await Promise.all([
    globalThis.crypto.subtle.sign('HMAC', hmacKey, toArrayBuffer(enc.encode(a))),
    globalThis.crypto.subtle.sign('HMAC', hmacKey, toArrayBuffer(enc.encode(b))),
  ]);

  return timingSafeEqualBytes(new Uint8Array(macA), new Uint8Array(macB));
}

/**
 * Hashes a password with PBKDF2-HMAC-SHA256 using Web Crypto and formats it as:
 *   "iterations:salt_b64:hash_b64"
 */
export async function hashAdminPassword(
  password: string,
  iterations = MIN_PBKDF2_ITERATIONS,
): Promise<string> {
  if (!Number.isInteger(iterations) || iterations < MIN_PBKDF2_ITERATIONS) {
    throw new Error(`PBKDF2 iterations must be at least ${MIN_PBKDF2_ITERATIONS}.`);
  }

  const salt = new Uint8Array(16);
  globalThis.crypto.getRandomValues(salt);

  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    toArrayBuffer(new TextEncoder().encode(password)),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );

  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );

  return `${iterations}:${bytesToBase64(salt)}:${bytesToBase64(new Uint8Array(derivedBits))}`;
}

export function isValidStoredPasswordHash(storedHash: string | undefined): boolean {
  const parts = (storedHash ?? '').trim().split(':');
  if (parts.length !== 3) return false;
  if (!/^\d+$/.test(parts[0])) return false;
  const iterations = Number(parts[0]);
  if (
    !Number.isInteger(iterations) ||
    iterations < MIN_PBKDF2_ITERATIONS ||
    iterations > MAX_PBKDF2_ITERATIONS
  ) {
    return false;
  }
  try {
    const salt = base64ToBytes(parts[1]);
    const hash = base64ToBytes(parts[2]);
    return salt.byteLength >= 8 && hash.byteLength === 32;
  } catch {
    return false;
  }
}

/**
 * Verifies a password against a stored "iterations:salt_b64:hash_b64" PBKDF2-SHA256 value
 * in constant time using Web Crypto.
 */
export async function verifyAdminPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.trim().split(':');
  if (parts.length !== 3 || !/^\d+$/.test(parts[0])) {
    return false;
  }

  const iterations = Number(parts[0]);
  if (
    !Number.isInteger(iterations) ||
    iterations < MIN_PBKDF2_ITERATIONS ||
    iterations > MAX_PBKDF2_ITERATIONS
  ) {
    return false;
  }

  try {
    const salt = base64ToBytes(parts[1]);
    const expectedHash = base64ToBytes(parts[2]);
    if (salt.byteLength < 8 || expectedHash.byteLength !== 32) {
      return false;
    }

    const keyMaterial = await globalThis.crypto.subtle.importKey(
      'raw',
      toArrayBuffer(new TextEncoder().encode(password)),
      { name: 'PBKDF2' },
      false,
      ['deriveBits'],
    );

    const derivedBits = await globalThis.crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: toArrayBuffer(salt),
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      expectedHash.byteLength * 8,
    );

    return timingSafeEqualBytes(new Uint8Array(derivedBits), expectedHash);
  } catch {
    return false;
  }
}

export function isValidSessionSecret(secret: string | undefined): secret is string {
  if (!secret) return false;
  return new TextEncoder().encode(secret).byteLength >= MIN_SESSION_SECRET_BYTES;
}

export function isAuthSecretsConfigured(config: AdminPasswordAuthConfig): boolean {
  return (
    Boolean((config.adminUsername ?? '').trim()) &&
    isValidStoredPasswordHash(config.adminPasswordHash) &&
    isValidSessionSecret(config.sessionSecret)
  );
}

async function importHmacKey(secret: string, usage: KeyUsage): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    'raw',
    toArrayBuffer(new TextEncoder().encode(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage],
  );
}

/**
 * Creates a stateless HMAC-SHA256 signed session cookie token containing
 * `{ user, iat, exp }` (valid for 4 hours).
 */
export async function createSignedSessionToken(
  username: string,
  sessionSecret: string,
  nowMs: number = Date.now(),
): Promise<string> {
  if (!isValidSessionSecret(sessionSecret)) {
    throw new Error(`SESSION_SECRET must be at least ${MIN_SESSION_SECRET_BYTES} bytes.`);
  }

  const iat = Math.floor(nowMs / 1000);
  const exp = iat + SESSION_TTL_SECONDS;
  const payload: AdminSessionPayload = {
    user: username,
    iat,
    exp,
  };

  const payloadB64 = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await importHmacKey(sessionSecret, 'sign');
  const sig = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    toArrayBuffer(new TextEncoder().encode(payloadB64)),
  );
  const sigB64 = bytesToBase64Url(new Uint8Array(sig));

  return `${payloadB64}.${sigB64}`;
}

/**
 * Validates a signed session cookie value (`<payload_b64url>.<sig_b64url>`) in
 * constant time using HMAC-SHA256 and enforces issued-at & expiry timestamps.
 */
export async function verifySignedSessionToken(
  cookieValue: string | undefined,
  sessionSecret: string | undefined,
  nowMs: number = Date.now(),
): Promise<AdminSessionPayload | null> {
  if (!cookieValue || !isValidSessionSecret(sessionSecret)) {
    return null;
  }

  const parts = cookieValue.trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return null;
  }

  const [payloadB64, sigB64] = parts;
  const providedSig = base64UrlToBytes(sigB64);
  const payloadBytes = base64UrlToBytes(payloadB64);
  if (!providedSig || !payloadBytes) {
    return null;
  }

  try {
    const key = await importHmacKey(sessionSecret, 'sign');
    const expectedSigBuf = await globalThis.crypto.subtle.sign(
      'HMAC',
      key,
      toArrayBuffer(new TextEncoder().encode(payloadB64)),
    );
    const expectedSig = new Uint8Array(expectedSigBuf);
    if (!timingSafeEqualBytes(providedSig, expectedSig)) {
      return null;
    }

    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as Partial<AdminSessionPayload>;
    if (
      !parsed ||
      typeof parsed.user !== 'string' ||
      parsed.user.length === 0 ||
      typeof parsed.iat !== 'number' ||
      !Number.isFinite(parsed.iat) ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.exp)
    ) {
      return null;
    }

    const nowSec = Math.floor(nowMs / 1000);
    if (parsed.exp <= nowSec || parsed.exp <= parsed.iat || parsed.iat > nowSec + 60) {
      return null;
    }

    return {
      user: parsed.user,
      iat: parsed.iat,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | null | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      map[key] = decodeURIComponent(rawVal);
    } catch {
      map[key] = rawVal;
    }
  }
  return map;
}

export function buildAdminSessionSetCookieHeader(token: string): string {
  return `${ADMIN_SESSION_COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function buildAdminClearCookieHeader(): string {
  return `${ADMIN_SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
}

export function extractAdminClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp && cfIp.trim()) {
    return cfIp.trim().slice(0, 64);
  }
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  const realIp = request.headers.get('x-real-ip');
  if (realIp && realIp.trim()) {
    return realIp.trim().slice(0, 64);
  }
  return '127.0.0.1';
}

export function buildAdminCspHeader(options?: AdminSecurityHeaderOptions): string {
  const scriptSrc = options?.allowDevInlineScripts ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'";
  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "connect-src 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
  ].join('; ');
}

export function applyAdminSecurityHeaders(
  headers: Headers,
  options?: AdminSecurityHeaderOptions,
): Headers {
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'same-origin');
  headers.set('Content-Security-Policy', buildAdminCspHeader(options));
  headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return headers;
}

export function withAdminSecurityHeaders(
  response: Response,
  options?: AdminSecurityHeaderOptions,
): Response {
  const headers = new Headers(response.headers);
  applyAdminSecurityHeaders(headers, options);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function getExpectedHost(request: Request, url: URL): string {
  const rawHost =
    request.headers.get('x-forwarded-host') ??
    request.headers.get('host') ??
    url.host;
  return rawHost.split(',')[0].trim().toLowerCase();
}

/**
 * Rejects cross-origin state-changing requests (POST/PUT/PATCH/DELETE) by comparing
 * `Origin` (or `Referer` if `Origin` is absent) against the request's `Host` header.
 */
export function passesAdminOriginHostCheck(
  request: Request,
  url: URL,
  options: { allowMissingOriginHeaders?: boolean } = {},
): boolean {
  const expectedHost = getExpectedHost(request, url);
  if (!expectedHost) return false;

  const secFetchSite = request.headers.get('sec-fetch-site')?.trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const origin = request.headers.get('origin');
  if (origin !== null) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') {
        return false;
      }
      return originUrl.host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get('referer');
  if (referer !== null) {
    try {
      const refUrl = new URL(referer);
      if (refUrl.protocol !== 'http:' && refUrl.protocol !== 'https:') {
        return false;
      }
      return refUrl.host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  return Boolean(options.allowMissingOriginHeaders);
}

/**
 * Shared authentication + CSRF enforcement middleware used across ALL /admin pages
 * AND ALL /api/admin/* API routes.
 */
export async function requireAdminAuth(input: {
  request: Request;
  url: URL;
  sessionSecret?: string;
  kind: 'page' | 'api';
  securityHeaderOptions?: AdminSecurityHeaderOptions;
}): Promise<{ ok: true; session: AdminSessionPayload } | { ok: false; response: Response }> {
  const method = input.request.method.toUpperCase();
  const cookies = parseCookieHeader(input.request.headers.get('cookie'));
  const session = await verifySignedSessionToken(
    cookies[ADMIN_SESSION_COOKIE],
    input.sessionSecret,
  );

  if (!session) {
    if (input.kind === 'api') {
      const headers = applyAdminSecurityHeaders(
        new Headers({ 'Content-Type': 'application/json; charset=utf-8' }),
        input.securityHeaderOptions,
      );
      return {
        ok: false,
        response: new Response(
          JSON.stringify({ ok: false, error: 'Authentication required.' }),
          { status: 401, headers },
        ),
      };
    }

    const headers = applyAdminSecurityHeaders(
      new Headers({ Location: '/admin/login' }),
      input.securityHeaderOptions,
    );
    return {
      ok: false,
      response: new Response(null, { status: 302, headers }),
    };
  }

  // Enforce CSRF Origin/Host check on every state-changing authenticated request
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    if (!passesAdminOriginHostCheck(input.request, input.url, { allowMissingOriginHeaders: false })) {
      const headers = applyAdminSecurityHeaders(
        new Headers({
          'Content-Type':
            input.kind === 'api'
              ? 'application/json; charset=utf-8'
              : 'text/plain; charset=utf-8',
        }),
        input.securityHeaderOptions,
      );
      const body =
        input.kind === 'api'
          ? JSON.stringify({ ok: false, error: 'Cross-origin request blocked.' })
          : 'Cross-origin request blocked.';
      return {
        ok: false,
        response: new Response(body, { status: 403, headers }),
      };
    }
  }

  return { ok: true, session };
}

async function ensureD1AttemptsTable(d1: D1Database): Promise<void> {
  await d1
    .prepare(
      'CREATE TABLE IF NOT EXISTS admin_login_attempts (ip TEXT PRIMARY KEY NOT NULL, failures INTEGER NOT NULL DEFAULT 0, window_started_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)',
    )
    .run();
}

/**
 * Checks whether an IP (from CF-Connecting-IP) is currently locked out
 * after 5 failed login attempts within 15 minutes.
 */
export async function checkIpLoginRateLimit(
  d1: D1Database | undefined,
  ip: string,
  nowMs: number = Date.now(),
): Promise<RateLimitCheckResult> {
  if (!d1) {
    const entry = memoryLoginAttempts.get(ip);
    if (!entry || nowMs - entry.windowStartedAt >= LOGIN_WINDOW_MS) {
      return { allowed: true, retryAfterSeconds: 0, failures: 0 };
    }
    if (entry.failures >= LOGIN_MAX_FAILURES) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((entry.windowStartedAt + LOGIN_WINDOW_MS - nowMs) / 1000),
      );
      return { allowed: false, retryAfterSeconds, failures: entry.failures };
    }
    return { allowed: true, retryAfterSeconds: 0, failures: entry.failures };
  }

  const runSelect = () =>
    d1
      .prepare('SELECT failures, window_started_at FROM admin_login_attempts WHERE ip = ?1 LIMIT 1')
      .bind(ip)
      .first<{ failures: number; window_started_at: number }>();

  let row: { failures: number; window_started_at: number } | null = null;
  try {
    row = await runSelect();
  } catch {
    await ensureD1AttemptsTable(d1);
    row = await runSelect();
  }

  if (!row || nowMs - Number(row.window_started_at) >= LOGIN_WINDOW_MS) {
    return { allowed: true, retryAfterSeconds: 0, failures: 0 };
  }

  const failures = Number(row.failures);
  if (failures >= LOGIN_MAX_FAILURES) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((Number(row.window_started_at) + LOGIN_WINDOW_MS - nowMs) / 1000),
    );
    return { allowed: false, retryAfterSeconds, failures };
  }

  return { allowed: true, retryAfterSeconds: 0, failures };
}

export async function recordIpLoginFailure(
  d1: D1Database | undefined,
  ip: string,
  nowMs: number = Date.now(),
): Promise<{ failures: number; locked: boolean; retryAfterSeconds: number }> {
  if (!d1) {
    const existing = memoryLoginAttempts.get(ip);
    const active = existing && nowMs - existing.windowStartedAt < LOGIN_WINDOW_MS;
    const windowStartedAt = active ? existing.windowStartedAt : nowMs;
    const failures = active ? existing.failures + 1 : 1;
    memoryLoginAttempts.set(ip, { failures, windowStartedAt });
    const retryAfterSeconds =
      failures >= LOGIN_MAX_FAILURES
        ? Math.max(1, Math.ceil((windowStartedAt + LOGIN_WINDOW_MS - nowMs) / 1000))
        : 0;
    return { failures, locked: failures >= LOGIN_MAX_FAILURES, retryAfterSeconds };
  }

  const runUpdate = async () => {
    const row = await d1
      .prepare('SELECT failures, window_started_at FROM admin_login_attempts WHERE ip = ?1 LIMIT 1')
      .bind(ip)
      .first<{ failures: number; window_started_at: number }>();

    const active = Boolean(row && nowMs - Number(row.window_started_at) < LOGIN_WINDOW_MS);
    const windowStartedAt = active && row ? Number(row.window_started_at) : nowMs;
    const failures = active && row ? Number(row.failures) + 1 : 1;

    await d1
      .prepare(
        `INSERT INTO admin_login_attempts (ip, failures, window_started_at, updated_at)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(ip) DO UPDATE SET
           failures = excluded.failures,
           window_started_at = excluded.window_started_at,
           updated_at = excluded.updated_at`,
      )
      .bind(ip, failures, windowStartedAt, nowMs)
      .run();

    const retryAfterSeconds =
      failures >= LOGIN_MAX_FAILURES
        ? Math.max(1, Math.ceil((windowStartedAt + LOGIN_WINDOW_MS - nowMs) / 1000))
        : 0;

    return { failures, locked: failures >= LOGIN_MAX_FAILURES, retryAfterSeconds };
  };

  try {
    return await runUpdate();
  } catch {
    await ensureD1AttemptsTable(d1);
    return await runUpdate();
  }
}

export async function resetIpLoginFailures(
  d1: D1Database | undefined,
  ip: string,
): Promise<void> {
  if (!d1) {
    memoryLoginAttempts.delete(ip);
    return;
  }
  try {
    await d1.prepare('DELETE FROM admin_login_attempts WHERE ip = ?1').bind(ip).run();
  } catch {
    await ensureD1AttemptsTable(d1);
  }
}

export function resetMemoryLoginAttemptsForTest(): void {
  memoryLoginAttempts.clear();
}

function wantsJsonResponse(request: Request): boolean {
  const accept = request.headers.get('accept') ?? '';
  const contentType = request.headers.get('content-type') ?? '';
  return (
    contentType.includes('application/json') &&
    !accept.includes('text/html')
  );
}

async function parseLoginCredentials(
  request: Request,
): Promise<{ username: string; password: string }> {
  const contentType = (request.headers.get('content-type') ?? '').toLowerCase();
  const bodyText = await request.text();

  if (contentType.includes('application/json')) {
    try {
      const json = JSON.parse(bodyText) as { username?: unknown; password?: unknown };
      return {
        username: typeof json.username === 'string' ? json.username.trim() : '',
        password: typeof json.password === 'string' ? json.password : '',
      };
    } catch {
      return { username: '', password: '' };
    }
  }

  const params = new URLSearchParams(bodyText);
  return {
    username: (params.get('username') ?? '').trim(),
    password: params.get('password') ?? '',
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function htmlResponse(
  html: string,
  status = 200,
  options?: AdminSecurityHeaderOptions,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    ...extraHeaders,
  });
  applyAdminSecurityHeaders(headers, options);
  return new Response(html, { status, headers });
}

export async function handleAdminLoginGet(input: {
  request: Request;
  config: AdminPasswordAuthConfig;
  securityHeaderOptions?: AdminSecurityHeaderOptions;
}): Promise<Response> {
  const cookies = parseCookieHeader(input.request.headers.get('cookie'));
  const session = await verifySignedSessionToken(
    cookies[ADMIN_SESSION_COOKIE],
    input.config.sessionSecret,
  );

  if (session) {
    const headers = applyAdminSecurityHeaders(
      new Headers({ Location: '/admin' }),
      input.securityHeaderOptions,
    );
    return new Response(null, { status: 302, headers });
  }

  return htmlResponse(renderAdminLoginPageHtml(), 200, input.securityHeaderOptions);
}

export async function handleAdminLoginPost(input: {
  request: Request;
  url: URL;
  d1?: D1Database;
  config: AdminPasswordAuthConfig;
  nowMs?: number;
  failureDelayMs?: number;
  securityHeaderOptions?: AdminSecurityHeaderOptions;
}): Promise<Response> {
  const nowMs = input.nowMs ?? Date.now();
  const delayMs = input.failureDelayMs ?? FAILED_LOGIN_DELAY_MS;
  const jsonMode = wantsJsonResponse(input.request);

  // Reject cross-origin login CSRF attempts while allowing direct form/CLI POSTs without Origin
  if (!passesAdminOriginHostCheck(input.request, input.url, { allowMissingOriginHeaders: true })) {
    const headers = applyAdminSecurityHeaders(
      new Headers({
        'Content-Type': jsonMode ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
      }),
      input.securityHeaderOptions,
    );
    return new Response(
      jsonMode
        ? JSON.stringify({ ok: false, error: 'Cross-origin request blocked.' })
        : 'Cross-origin request blocked.',
      { status: 403, headers },
    );
  }

  const clientIp = extractAdminClientIp(input.request);
  const limitCheck = await checkIpLoginRateLimit(input.d1, clientIp, nowMs);
  if (!limitCheck.allowed) {
    const retryAfter = String(limitCheck.retryAfterSeconds);
    const rateLimitMessage =
      'Too many failed sign-in attempts. Please wait 15 minutes and try again.';

    if (jsonMode) {
      const headers = applyAdminSecurityHeaders(
        new Headers({
          'Content-Type': 'application/json; charset=utf-8',
          'Retry-After': retryAfter,
        }),
        input.securityHeaderOptions,
      );
      return new Response(
        JSON.stringify({ ok: false, error: rateLimitMessage }),
        { status: 429, headers },
      );
    }

    return htmlResponse(
      renderAdminLoginPageHtml({ errorMessage: rateLimitMessage }),
      429,
      input.securityHeaderOptions,
      { 'Retry-After': retryAfter },
    );
  }

  const { username, password } = await parseLoginCredentials(input.request);

  if (!isAuthSecretsConfigured(input.config)) {
    const configMessage = 'Admin sign-in is not configured on this server yet.';
    if (jsonMode) {
      const headers = applyAdminSecurityHeaders(
        new Headers({ 'Content-Type': 'application/json; charset=utf-8' }),
        input.securityHeaderOptions,
      );
      return new Response(
        JSON.stringify({ ok: false, error: configMessage }),
        { status: 503, headers },
      );
    }
    return htmlResponse(
      renderAdminLoginPageHtml({ errorMessage: configMessage, usernameValue: username }),
      503,
      input.securityHeaderOptions,
    );
  }

  const expectedUsername = input.config.adminUsername!.trim();
  const expectedPasswordHash = input.config.adminPasswordHash!.trim();
  const sessionSecret = input.config.sessionSecret!;

  // Always execute both constant-time username check AND PBKDF2 password verification
  // so timing never reveals whether the username or password failed.
  const [usernameMatches, passwordMatches] = await Promise.all([
    timingSafeEqualStrings(username, expectedUsername),
    verifyAdminPassword(password, expectedPasswordHash),
  ]);

  if (!usernameMatches || !passwordMatches) {
    await recordIpLoginFailure(input.d1, clientIp, nowMs);
    if (delayMs > 0) {
      await sleep(delayMs);
    }

    if (jsonMode) {
      const headers = applyAdminSecurityHeaders(
        new Headers({ 'Content-Type': 'application/json; charset=utf-8' }),
        input.securityHeaderOptions,
      );
      return new Response(
        JSON.stringify({ ok: false, error: LOGIN_ERROR_MESSAGE }),
        { status: 401, headers },
      );
    }

    return htmlResponse(
      renderAdminLoginPageHtml({ errorMessage: LOGIN_ERROR_MESSAGE, usernameValue: username }),
      401,
      input.securityHeaderOptions,
    );
  }

  await resetIpLoginFailures(input.d1, clientIp);
  const sessionToken = await createSignedSessionToken(expectedUsername, sessionSecret, nowMs);
  const setCookie = buildAdminSessionSetCookieHeader(sessionToken);

  if (jsonMode) {
    const headers = applyAdminSecurityHeaders(
      new Headers({
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': setCookie,
      }),
      input.securityHeaderOptions,
    );
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  }

  const headers = applyAdminSecurityHeaders(
    new Headers({
      Location: '/admin',
      'Set-Cookie': setCookie,
    }),
    input.securityHeaderOptions,
  );
  return new Response(null, { status: 303, headers });
}

export function handleAdminLogoutPost(input: {
  request: Request;
  url: URL;
  securityHeaderOptions?: AdminSecurityHeaderOptions;
}): Response {
  if (!passesAdminOriginHostCheck(input.request, input.url, { allowMissingOriginHeaders: false })) {
    const headers = applyAdminSecurityHeaders(
      new Headers({ 'Content-Type': 'text/plain; charset=utf-8' }),
      input.securityHeaderOptions,
    );
    return new Response('Cross-origin request blocked.', { status: 403, headers });
  }

  const headers = applyAdminSecurityHeaders(
    new Headers({
      Location: '/admin/login',
      'Set-Cookie': buildAdminClearCookieHeader(),
    }),
    input.securityHeaderOptions,
  );
  return new Response(null, { status: 303, headers });
}
