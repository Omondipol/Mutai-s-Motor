import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import worker, { type WorkerEnv } from '../worker.ts';
import {
  ADMIN_SESSION_COOKIE,
  createSignedSessionToken,
  hashAdminPassword,
  LOGIN_ERROR_MESSAGE,
  resetMemoryLoginAttemptsForTest,
  SESSION_TTL_SECONDS,
  timingSafeEqualStrings,
  verifyAdminPassword,
  verifySignedSessionToken,
} from './admin-password-auth.ts';
import { createLocalD1Handle, wrapSqliteAsD1 } from './local-d1.ts';

const TEST_SESSION_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';
const TEST_USERNAME = 'joseph.mutai';
const TEST_PASSWORD = 'Mutai!Nakuru#2026';

function assertAdminSecurityHeaders(headers: Headers): void {
  assert.equal(headers.get('cache-control'), 'no-store');
  assert.equal(headers.get('x-frame-options'), 'DENY');
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.equal(headers.get('referrer-policy'), 'same-origin');
  const csp = headers.get('content-security-policy') ?? '';
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self'/);
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
  assert.match(csp, /frame-ancestors 'none'/);
}

function extractCookiePair(setCookieHeader: string | null): string {
  assert.ok(setCookieHeader, 'Expected Set-Cookie header');
  const firstSegment = setCookieHeader.split(';')[0];
  assert.ok(firstSegment.startsWith(`${ADMIN_SESSION_COOKIE}=`));
  return firstSegment;
}

function createWorkerEnv(d1: WorkerEnv['DB'], passwordHash: string): WorkerEnv {
  return {
    DB: d1,
    ADMIN_USERNAME: TEST_USERNAME,
    ADMIN_PASSWORD_HASH: passwordHash,
    SESSION_SECRET: TEST_SESSION_SECRET,
    ASSETS: {
      async fetch(input) {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        return new Response(`<html><body>SPA:${new URL(url).pathname}</body></html>`, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      },
    },
  };
}

test('PBKDF2-SHA256 colon format hashes with >= 100,000 iterations, random salts, and verifies in constant time', async () => {
  const hashA = await hashAdminPassword(TEST_PASSWORD);
  const hashB = await hashAdminPassword(TEST_PASSWORD);

  assert.notEqual(hashA, hashB);
  const parts = hashA.split(':');
  assert.equal(parts.length, 3);
  assert.equal(parts[0], '100000');

  assert.equal(await verifyAdminPassword(TEST_PASSWORD, hashA), true);
  assert.equal(await verifyAdminPassword('wrong-password', hashA), false);

  // Reject iteration counts below 100,000
  const weakHash = `50000:${parts[1]}:${parts[2]}`;
  assert.equal(await verifyAdminPassword(TEST_PASSWORD, weakHash), false);
  assert.equal(await verifyAdminPassword(TEST_PASSWORD, 'malformed'), false);

  await assert.rejects(() => hashAdminPassword(TEST_PASSWORD, 50_000));
});

test('timingSafeEqualStrings compares equal and unequal strings of varying lengths accurately', async () => {
  assert.equal(await timingSafeEqualStrings('mutai', 'mutai'), true);
  assert.equal(await timingSafeEqualStrings('mutai', 'mutaj'), false);
  assert.equal(await timingSafeEqualStrings('mutai', 'mutai-extra'), false);
  assert.equal(await timingSafeEqualStrings('', 'mutai'), false);
});

test('HMAC-SHA256 signed session tokens embed user, iat, exp (4h) and reject tampering or expiry', async () => {
  const nowMs = Date.UTC(2026, 11, 13, 12, 0, 0);
  const token = await createSignedSessionToken(TEST_USERNAME, TEST_SESSION_SECRET, nowMs);

  const verified = await verifySignedSessionToken(token, TEST_SESSION_SECRET, nowMs + 60_000);
  assert.ok(verified);
  assert.equal(verified.user, TEST_USERNAME);
  assert.equal(verified.exp - verified.iat, SESSION_TTL_SECONDS);
  assert.equal(verified.exp - verified.iat, 4 * 60 * 60);

  // Tampered payload rejected
  const [payloadB64, sigB64] = token.split('.');
  const spoofedPayload = Buffer.from(
    JSON.stringify({ user: 'attacker', iat: verified.iat, exp: verified.exp }),
  ).toString('base64url');
  assert.equal(
    await verifySignedSessionToken(`${spoofedPayload}.${sigB64}`, TEST_SESSION_SECRET, nowMs),
    null,
  );

  // Tampered signature rejected
  const flippedSig = `${sigB64.slice(0, -1)}${sigB64.endsWith('A') ? 'B' : 'A'}`;
  assert.equal(
    await verifySignedSessionToken(`${payloadB64}.${flippedSig}`, TEST_SESSION_SECRET, nowMs),
    null,
  );

  // Wrong secret or short secret rejected
  assert.equal(await verifySignedSessionToken(token, 'x'.repeat(32), nowMs), null);
  assert.equal(await verifySignedSessionToken(token, 'too-short', nowMs), null);

  // Expired after 4 hours rejected
  assert.equal(
    await verifySignedSessionToken(token, TEST_SESSION_SECRET, nowMs + (4 * 60 * 60 + 5) * 1000),
    null,
  );
});

test('Worker end-to-end: /admin redirect, vague login error, 6th attempt 429 + Retry-After, cookie flags, CSRF, logout, and public routes', async () => {
  resetMemoryLoginAttemptsForTest();
  const { d1, sqlite } = await createLocalD1Handle(':memory:');

  try {
    const passwordHash = await hashAdminPassword(TEST_PASSWORD);
    const env = createWorkerEnv(d1, passwordHash);

    // 1. Unauthenticated /admin and /admin/cars redirect to /admin/login with security headers
    for (const adminPath of ['/admin', '/admin/', '/admin/cars', '/admin/cars/new', '/admin/enquiries']) {
      const res = await worker.fetch(new Request(`https://mutai-s-motor.example${adminPath}`), env);
      assert.equal(res.status, 302, `Expected 302 redirect on ${adminPath}`);
      assert.equal(res.headers.get('location'), '/admin/login');
      assertAdminSecurityHeaders(res.headers);
    }

    // 2. Unauthenticated admin API routes ALL return 401 JSON with security headers
    const protectedApiCalls: Array<{ method: string; path: string }> = [
      { method: 'GET', path: '/api/admin/auth/status' },
      { method: 'GET', path: '/api/admin/dashboard' },
      { method: 'GET', path: '/api/admin/cars' },
      { method: 'POST', path: '/api/admin/cars' },
      { method: 'GET', path: '/api/admin/cars/1' },
      { method: 'PUT', path: '/api/admin/cars/1' },
      { method: 'PATCH', path: '/api/admin/cars/1/quick-action' },
      { method: 'DELETE', path: '/api/admin/cars/1' },
      { method: 'POST', path: '/api/admin/photos/upload' },
      { method: 'GET', path: '/api/admin/inbox' },
      { method: 'PATCH', path: '/api/admin/inbox/enquiries/1' },
      { method: 'GET', path: '/api/admin/backups' },
      { method: 'POST', path: '/api/admin/backups/run' },
      { method: 'GET', path: '/api/admin/backups/latest' },
      { method: 'POST', path: '/api/admin/auth/logout' },
    ];
    for (const call of protectedApiCalls) {
      const res = await worker.fetch(
        new Request(`https://mutai-s-motor.example${call.path}`, { method: call.method }),
        env,
      );
      assert.equal(res.status, 401, `Expected 401 for ${call.method} ${call.path}`);
      const json = (await res.json()) as { ok: boolean; error: string };
      assert.equal(json.ok, false);
      assertAdminSecurityHeaders(res.headers);
    }

    // 3. GET /admin/login renders dark form with security headers
    const loginGet = await worker.fetch(new Request('https://mutai-s-motor.example/admin/login'), env);
    assert.equal(loginGet.status, 200);
    assertAdminSecurityHeaders(loginGet.headers);
    const loginHtml = await loginGet.text();
    assert.match(loginHtml, /<form[^>]*method="POST"[^>]*action="\/admin\/login"/);
    assert.match(loginHtml, /name="username"/);
    assert.match(loginHtml, /name="password"/);
    assert.doesNotMatch(loginHtml, /Cloudflare/i);

    // 4. Wrong username and wrong password return the same vague error, and 6th failure gets 429 + Retry-After
    const attackerIp = '203.0.113.44';
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const wrongUser = attempt === 1 ? 'wrong-user' : TEST_USERNAME;
      const failRes = await worker.fetch(
        new Request('https://mutai-s-motor.example/admin/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'CF-Connecting-IP': attackerIp,
            Origin: 'https://mutai-s-motor.example',
            Host: 'mutai-s-motor.example',
          },
          body: new URLSearchParams({
            username: wrongUser,
            password: 'wrong-password',
          }).toString(),
        }),
        env,
      );
      assert.equal(failRes.status, 401, `Attempt ${attempt} should return 401`);
      const failHtml = await failRes.text();
      assert.ok(failHtml.includes(LOGIN_ERROR_MESSAGE));
      assertAdminSecurityHeaders(failRes.headers);
    }

    // 6th attempt from same CF-Connecting-IP -> 429 with Retry-After
    const lockedRes = await worker.fetch(
      new Request('https://mutai-s-motor.example/admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'CF-Connecting-IP': attackerIp,
          Origin: 'https://mutai-s-motor.example',
          Host: 'mutai-s-motor.example',
        },
        body: new URLSearchParams({
          username: TEST_USERNAME,
          password: TEST_PASSWORD,
        }).toString(),
      }),
      env,
    );
    assert.equal(lockedRes.status, 429);
    const retryAfter = Number(lockedRes.headers.get('retry-after'));
    assert.ok(Number.isFinite(retryAfter) && retryAfter > 0 && retryAfter <= 900);
    assertAdminSecurityHeaders(lockedRes.headers);

    // 5. Different IP with 2 failures then valid login succeeds, sets exact cookie flags, and resets its failure counter
    const ownerIp = '198.51.100.12';
    for (let i = 0; i < 2; i += 1) {
      const badTry = await worker.fetch(
        new Request('https://mutai-s-motor.example/admin/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'CF-Connecting-IP': ownerIp,
            Origin: 'https://mutai-s-motor.example',
            Host: 'mutai-s-motor.example',
          },
          body: new URLSearchParams({
            username: TEST_USERNAME,
            password: 'bad',
          }).toString(),
        }),
        env,
      );
      assert.equal(badTry.status, 401);
    }

    const successLogin = await worker.fetch(
      new Request('https://mutai-s-motor.example/admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'CF-Connecting-IP': ownerIp,
          Origin: 'https://mutai-s-motor.example',
          Host: 'mutai-s-motor.example',
        },
        body: new URLSearchParams({
          username: TEST_USERNAME,
          password: TEST_PASSWORD,
        }).toString(),
      }),
      env,
    );
    assert.equal(successLogin.status, 303);
    assert.equal(successLogin.headers.get('location'), '/admin');
    assertAdminSecurityHeaders(successLogin.headers);

    const setCookie = successLogin.headers.get('set-cookie') ?? '';
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /Secure/i);
    assert.match(setCookie, /SameSite=Strict/i);
    assert.match(setCookie, /Path=\//i);
    assert.match(setCookie, /Max-Age=14400/);

    const cookiePair = extractCookiePair(setCookie);

    // Counter for ownerIp must have been deleted in D1
    const attemptRow = await d1
      .prepare('SELECT failures FROM admin_login_attempts WHERE ip = ?1')
      .bind(ownerIp)
      .first<{ failures: number }>();
    assert.equal(attemptRow, null);

    // 6. Authenticated /admin page & /api/admin/* endpoints succeed
    const adminPageRes = await worker.fetch(
      new Request('https://mutai-s-motor.example/admin', {
        headers: { Cookie: cookiePair },
      }),
      env,
    );
    assert.equal(adminPageRes.status, 200);
    assertAdminSecurityHeaders(adminPageRes.headers);
    assert.match(await adminPageRes.text(), /SPA:\/admin/);

    const dashRes = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/dashboard', {
        headers: { Cookie: cookiePair },
      }),
      env,
    );
    assert.equal(dashRes.status, 200);
    assertAdminSecurityHeaders(dashRes.headers);
    const dashJson = (await dashRes.json()) as { ok: boolean; data: { counts: { available: number } } };
    assert.equal(dashJson.ok, true);
    assert.ok(dashJson.data.counts.available > 0);

    // 7. Cross-origin CSRF attack on state-changing admin endpoint is blocked with 403
    const csrfBlocked = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/cars/1/quick-action', {
        method: 'PATCH',
        headers: {
          Cookie: cookiePair,
          Origin: 'https://evil-attacker.example',
          Host: 'mutai-s-motor.example',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'mark_sold' }),
      }),
      env,
    );
    assert.equal(csrfBlocked.status, 403);
    assertAdminSecurityHeaders(csrfBlocked.headers);

    // 8. Logout clears cookie and redirects to /admin/login; cross-origin logout blocked
    const crossOriginLogout = await worker.fetch(
      new Request('https://mutai-s-motor.example/admin/logout', {
        method: 'POST',
        headers: {
          Cookie: cookiePair,
          Origin: 'https://evil.example',
          Host: 'mutai-s-motor.example',
        },
      }),
      env,
    );
    assert.equal(crossOriginLogout.status, 403);

    const logoutRes = await worker.fetch(
      new Request('https://mutai-s-motor.example/admin/logout', {
        method: 'POST',
        headers: {
          Cookie: cookiePair,
          Origin: 'https://mutai-s-motor.example',
          Host: 'mutai-s-motor.example',
        },
      }),
      env,
    );
    assert.equal(logoutRes.status, 303);
    assert.equal(logoutRes.headers.get('location'), '/admin/login');
    const clearCookie = logoutRes.headers.get('set-cookie') ?? '';
    assert.match(clearCookie, /Max-Age=0/);
    assert.match(clearCookie, /HttpOnly/i);
    assert.match(clearCookie, /SameSite=Strict/i);
    assertAdminSecurityHeaders(logoutRes.headers);

    // 9. Public pages & public API routes stay open without any cookie
    const publicHome = await worker.fetch(new Request('https://mutai-s-motor.example/'), env);
    assert.equal(publicHome.status, 200);
    const publicCars = await worker.fetch(new Request('https://mutai-s-motor.example/api/cars'), env);
    assert.equal(publicCars.status, 200);
    const publicCarsJson = (await publicCars.json()) as { ok: boolean; cars: unknown[] };
    assert.equal(publicCarsJson.ok, true);
    assert.ok(publicCarsJson.cars.length > 0);
  } finally {
    sqlite.close();
  }
});

test('Worker admin APIs auto-initialize missing tables on a brand-new empty D1 database instead of crashing', async () => {
  const emptySqlite = new DatabaseSync(':memory:');
  try {
    const emptyD1 = wrapSqliteAsD1(emptySqlite);
    const passwordHash = await hashAdminPassword(TEST_PASSWORD);
    const env = createWorkerEnv(emptyD1, passwordHash);

    const token = await createSignedSessionToken(TEST_USERNAME, TEST_SESSION_SECRET);
    const cookieHeader = `${ADMIN_SESSION_COOKIE}=${token}`;

    const dashboardRes = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/dashboard', {
        headers: { Cookie: cookieHeader },
      }),
      env,
    );
    assert.equal(dashboardRes.status, 200);
    assertAdminSecurityHeaders(dashboardRes.headers);
    const dashboardJson = (await dashboardRes.json()) as {
      ok: boolean;
      data: { counts: { available: number }; topViewedCars: unknown[] };
    };
    assert.equal(dashboardJson.ok, true);
    assert.equal(dashboardJson.data.counts.available, 0);
    assert.deepEqual(dashboardJson.data.topViewedCars, []);

    const carsRes = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/cars', {
        headers: { Cookie: cookieHeader },
      }),
      env,
    );
    assert.equal(carsRes.status, 200);
    const carsJson = (await carsRes.json()) as { ok: boolean; cars: unknown[] };
    assert.equal(carsJson.ok, true);
    assert.deepEqual(carsJson.cars, []);

    const inboxRes = await worker.fetch(
      new Request('https://mutai-s-motor.example/api/admin/inbox', {
        headers: { Cookie: cookieHeader },
      }),
      env,
    );
    assert.equal(inboxRes.status, 200);
  } finally {
    emptySqlite.close();
  }
});

test('Worker admin APIs return structured 500 JSON with security headers when D1 throws an unexpected error', async () => {
  const brokenD1 = {
    prepare() {
      return {
        bind() {
          return this;
        },
        async all() {
          throw new Error('Simulated D1 outage');
        },
        async raw() {
          throw new Error('Simulated D1 outage');
        },
        async first() {
          throw new Error('Simulated D1 outage');
        },
        async run() {
          throw new Error('Simulated D1 outage');
        },
      };
    },
  } as unknown as WorkerEnv['DB'];

  const passwordHash = await hashAdminPassword(TEST_PASSWORD);
  const env = createWorkerEnv(brokenD1, passwordHash);
  const token = await createSignedSessionToken(TEST_USERNAME, TEST_SESSION_SECRET);

  const dashboardRes = await worker.fetch(
    new Request('https://mutai-s-motor.example/api/admin/dashboard', {
      headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
    }),
    env,
  );
  assert.equal(dashboardRes.status, 500);
  assertAdminSecurityHeaders(dashboardRes.headers);
  const body = (await dashboardRes.json()) as { ok: boolean; error: string };
  assert.equal(body.ok, false);
  assert.match(body.error, /database/i);
});
