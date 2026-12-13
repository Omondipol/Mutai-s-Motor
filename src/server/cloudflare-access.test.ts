import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearCloudflareJwksCache,
  normalizeCloudflareTeamDomain,
  verifyCloudflareAccessJwt,
  type CloudflareAccessJwk,
} from './cloudflare-access.ts';
import {
  consumeAdminEmailOtp,
  generateNumericOtpCode,
  issueAdminEmailOtp,
  OTP_MAX_ATTEMPTS,
} from './admin-otp.ts';
import {
  buildAdminAuthStatusResponse,
  createOtpRequestRateLimiter,
  handleAdminOtpRequest,
  handleAdminOtpVerify,
  resolveAuthenticatedAdminForRequest,
} from './admin-auth-flow.ts';
import {
  createAdminAccount,
  extractBearerToken,
  LoginLockoutTracker,
} from './admin-auth.ts';
import { createLocalD1Handle } from './local-d1.ts';

function toBase64Url(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function generateRsaTestKeyPair(kid = 'cf-test-key-1') {
  const pair = await globalThis.crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );

  const exported = (await globalThis.crypto.subtle.exportKey('jwk', pair.publicKey)) as JsonWebKey;
  const jwk: CloudflareAccessJwk = {
    kty: exported.kty ?? 'RSA',
    kid,
    use: 'sig',
    alg: 'RS256',
    n: exported.n,
    e: exported.e,
  };

  return { privateKey: pair.privateKey, jwk };
}

async function signJwtRs256(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  privateKey: CryptoKey,
): Promise<string> {
  const h = toBase64Url(JSON.stringify(header));
  const p = toBase64Url(JSON.stringify(payload));
  const signingInput = `${h}.${p}`;
  const sig = await globalThis.crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    privateKey,
    new TextEncoder().encode(signingInput),
  );
  return `${signingInput}.${toBase64Url(new Uint8Array(sig))}`;
}

test('normalizeCloudflareTeamDomain validates slugs and blocks untrusted hosts', () => {
  assert.equal(normalizeCloudflareTeamDomain('mutaimotors'), 'mutaimotors');
  assert.equal(
    normalizeCloudflareTeamDomain('https://Mutai-Motors.cloudflareaccess.com/'),
    'mutai-motors',
  );
  assert.equal(normalizeCloudflareTeamDomain(''), null);
  assert.equal(normalizeCloudflareTeamDomain('evil.com/cdn-cgi/access'), null);
  assert.equal(normalizeCloudflareTeamDomain('attacker.cloudflareaccess.com.evil.io'), null);
  assert.equal(normalizeCloudflareTeamDomain('-leadinghyphen'), null);
});

test('verifyCloudflareAccessJwt validates RS256 JWTs, issuer, audience, expiry, and signatures', async () => {
  clearCloudflareJwksCache();
  const { privateKey, jwk } = await generateRsaTestKeyPair('key-a');
  const nowSec = Math.floor(Date.now() / 1000);
  const teamDomain = 'mutaimotors';
  const audienceTag = 'cf-aud-tag-123';

  const validToken = await signJwtRs256(
    { alg: 'RS256', typ: 'JWT', kid: 'key-a' },
    {
      iss: 'https://mutaimotors.cloudflareaccess.com',
      aud: [audienceTag],
      exp: nowSec + 3600,
      iat: nowSec - 10,
      email: 'PaulPoly07@gmail.com',
      sub: 'user-123',
      common_name: 'Paul',
    },
    privateKey,
  );

  let fetchCalls = 0;
  const mockFetch = (async () => {
    fetchCalls += 1;
    return new Response(JSON.stringify({ keys: [jwk] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as unknown as typeof fetch;

  const verified = await verifyCloudflareAccessJwt({
    token: validToken,
    teamDomain,
    audienceTag,
    fetchImpl: mockFetch,
  });
  assert.deepEqual(verified, {
    email: 'paulpoly07@gmail.com',
    sub: 'user-123',
    commonName: 'Paul',
  });
  assert.equal(fetchCalls, 1);

  // Cached JWKS should be reused without another outbound fetch
  const verifiedCached = await verifyCloudflareAccessJwt({
    token: validToken,
    teamDomain,
    audienceTag,
    fetchImpl: mockFetch,
  });
  assert.equal(verifiedCached?.email, 'paulpoly07@gmail.com');
  assert.equal(fetchCalls, 1);

  // Tampered payload fails signature check
  const parts = validToken.split('.');
  const tamperedPayload = toBase64Url(
    JSON.stringify({
      iss: 'https://mutaimotors.cloudflareaccess.com',
      aud: [audienceTag],
      exp: nowSec + 3600,
      email: 'attacker@evil.com',
    }),
  );
  assert.equal(
    await verifyCloudflareAccessJwt({
      token: `${parts[0]}.${tamperedPayload}.${parts[2]}`,
      teamDomain,
      audienceTag,
      jwksOverride: [jwk],
    }),
    null,
  );

  // Wrong audience, wrong issuer, expired token, and alg=none are all rejected
  const wrongAud = await signJwtRs256(
    { alg: 'RS256', kid: 'key-a' },
    {
      iss: 'https://mutaimotors.cloudflareaccess.com',
      aud: ['wrong-aud'],
      exp: nowSec + 3600,
      email: 'paulpoly07@gmail.com',
    },
    privateKey,
  );
  assert.equal(
    await verifyCloudflareAccessJwt({ token: wrongAud, teamDomain, audienceTag, jwksOverride: [jwk] }),
    null,
  );

  const wrongIss = await signJwtRs256(
    { alg: 'RS256', kid: 'key-a' },
    {
      iss: 'https://otherteam.cloudflareaccess.com',
      aud: [audienceTag],
      exp: nowSec + 3600,
      email: 'paulpoly07@gmail.com',
    },
    privateKey,
  );
  assert.equal(
    await verifyCloudflareAccessJwt({ token: wrongIss, teamDomain, audienceTag, jwksOverride: [jwk] }),
    null,
  );

  const expired = await signJwtRs256(
    { alg: 'RS256', kid: 'key-a' },
    {
      iss: 'https://mutaimotors.cloudflareaccess.com',
      aud: [audienceTag],
      exp: nowSec - 600,
      email: 'paulpoly07@gmail.com',
    },
    privateKey,
  );
  assert.equal(
    await verifyCloudflareAccessJwt({ token: expired, teamDomain, audienceTag, jwksOverride: [jwk] }),
    null,
  );

  const algNoneToken = `${toBase64Url(JSON.stringify({ alg: 'none', kid: 'key-a' }))}.${parts[1]}.`;
  assert.equal(
    await verifyCloudflareAccessJwt({ token: algNoneToken, teamDomain, audienceTag, jwksOverride: [jwk] }),
    null,
  );
});

test('email OTP codes are 6-digit single-use, expire properly, and lock out after 5 failed attempts', async () => {
  const { db, sqlite } = await createLocalD1Handle(':memory:');
  try {
    for (let i = 0; i < 20; i++) {
      const sample = generateNumericOtpCode();
      assert.match(sample, /^\d{6}$/);
    }

    const t0 = new Date('2026-01-15T10:00:00.000Z');
    const first = await issueAdminEmailOtp(db, {
      email: 'PaulPoly07@gmail.com',
      purpose: 'login',
      now: t0,
    });
    assert.match(first.code, /^\d{6}$/);

    // Issuing a newer OTP invalidates the previous unused code
    const second = await issueAdminEmailOtp(db, {
      email: 'paulpoly07@gmail.com',
      purpose: 'login',
      now: new Date(t0.getTime() + 5000),
    });
    const oldRejected = await consumeAdminEmailOtp(db, {
      email: 'paulpoly07@gmail.com',
      code: first.code,
      now: new Date(t0.getTime() + 10_000),
    });
    if (first.code !== second.code) {
      assert.equal(oldRejected.ok, false);
    }

    // Re-issue a fresh code cleanly and verify single-use consumption
    const fresh = await issueAdminEmailOtp(db, {
      email: 'paulpoly07@gmail.com',
      purpose: 'login',
      now: new Date(t0.getTime() + 20_000),
    });
    const okResult = await consumeAdminEmailOtp(db, {
      email: 'paulpoly07@gmail.com',
      code: fresh.code,
      now: new Date(t0.getTime() + 30_000),
    });
    assert.deepEqual(okResult, { ok: true, purpose: 'login' });

    const replay = await consumeAdminEmailOtp(db, {
      email: 'paulpoly07@gmail.com',
      code: fresh.code,
      now: new Date(t0.getTime() + 31_000),
    });
    assert.equal(replay.ok, false);
    if (!replay.ok) {
      assert.equal(replay.reason, 'missing_or_expired');
    }

    // 5 wrong attempts exhaust the active OTP
    const target = await issueAdminEmailOtp(db, {
      email: 'paulpoly07@gmail.com',
      purpose: 'login',
      now: new Date(t0.getTime() + 40_000),
    });
    const wrongCode = target.code === '000000' ? '111111' : '000000';
    for (let attempt = 1; attempt <= OTP_MAX_ATTEMPTS; attempt++) {
      const res = await consumeAdminEmailOtp(db, {
        email: 'paulpoly07@gmail.com',
        code: wrongCode,
        now: new Date(t0.getTime() + 40_000 + attempt * 1000),
      });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.equal(
          res.reason,
          attempt === OTP_MAX_ATTEMPTS ? 'too_many_attempts' : 'invalid_code',
        );
      }
    }
    const blockedCorrect = await consumeAdminEmailOtp(db, {
      email: 'paulpoly07@gmail.com',
      code: target.code,
      now: new Date(t0.getTime() + 60_000),
    });
    assert.equal(blockedCorrect.ok, false);

    // Expired OTP cannot be consumed after 10 minutes
    const expOtp = await issueAdminEmailOtp(db, {
      email: 'paulpoly07@gmail.com',
      purpose: 'login',
      now: t0,
    });
    const afterExpiry = await consumeAdminEmailOtp(db, {
      email: 'paulpoly07@gmail.com',
      code: expOtp.code,
      now: new Date(t0.getTime() + 11 * 60 * 1000),
    });
    assert.equal(afterExpiry.ok, false);
  } finally {
    sqlite.close();
  }
});

test('email OTP request/verify flow prevents enumeration, protects unconfigured setup, and issues signed sessions', async () => {
  const { db, sqlite } = await createLocalD1Handle(':memory:');
  try {
    const rateLimiter = createOtpRequestRateLimiter();
    const lockout = new LoginLockoutTracker();

    // Missing RESEND_API_KEY returns clean 503
    const unconfigured = await handleAdminOtpRequest({
      db,
      body: { email: 'paulpoly07@gmail.com' },
      clientIp: '127.0.0.1',
      otpRateLimiter: rateLimiter,
      config: {},
    });
    assert.equal(unconfigured.status, 503);

    // Invalid email returns 400 with string error and fieldErrors
    const badInput = await handleAdminOtpRequest({
      db,
      body: { email: 'not-an-email' },
      clientIp: '127.0.0.1',
      otpRateLimiter: rateLimiter,
      config: { resendApiKey: 're_test_123' },
    });
    assert.equal(badInput.status, 400);
    assert.equal(typeof badInput.body.error, 'string');

    // Unknown email returns neutral 200 without sending email
    const sentEmails: Array<{ toEmail: string; code: string }> = [];
    const unknownReq = await handleAdminOtpRequest({
      db,
      body: { email: 'stranger@example.com' },
      clientIp: '127.0.0.1',
      otpRateLimiter: rateLimiter,
      config: {
        resendApiKey: 're_test_123',
        adminOwnerEmail: 'paulpoly07@gmail.com',
      },
      sendOtpEmailImpl: async (payload) => {
        sentEmails.push({ toEmail: payload.toEmail, code: payload.code });
        return { sent: true };
      },
    });
    assert.equal(unknownReq.status, 200);
    assert.equal(sentEmails.length, 0);

    // Pre-authorised ADMIN_OWNER_EMAIL receives OTP and can claim owner + get session cookie
    const ownerReq = await handleAdminOtpRequest({
      db,
      body: { email: 'PaulPoly07@gmail.com' },
      clientIp: '127.0.0.2',
      otpRateLimiter: rateLimiter,
      config: {
        resendApiKey: 're_test_123',
        adminOwnerEmail: 'paulpoly07@gmail.com',
        sessionSecret: 'super-secret-for-tests',
      },
      sendOtpEmailImpl: async (payload) => {
        sentEmails.push({ toEmail: payload.toEmail, code: payload.code });
        return { sent: true };
      },
    });
    assert.equal(ownerReq.status, 200);
    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0].toEmail, 'paulpoly07@gmail.com');

    const verifyRes = await handleAdminOtpVerify({
      db,
      body: {
        email: 'paulpoly07@gmail.com',
        code: sentEmails[0].code,
        name: 'Paul',
      },
      clientIp: '127.0.0.2',
      lockoutTracker: lockout,
      config: {
        resendApiKey: 're_test_123',
        adminOwnerEmail: 'paulpoly07@gmail.com',
        sessionSecret: 'super-secret-for-tests',
      },
    });
    assert.equal(verifyRes.status, 200);
    assert.ok(verifyRes.setCookieHeader?.includes('mutai_admin_session='));
    assert.equal((verifyRes.body.user as { email: string; role: string }).email, 'paulpoly07@gmail.com');
    assert.equal((verifyRes.body.user as { email: string; role: string }).role, 'owner');

    // Resulting cookie authenticates subsequent requests
    const cookieVal = decodeURIComponent(
      verifyRes.setCookieHeader!.split(';')[0].split('=')[1],
    );
    const statusRes = await buildAdminAuthStatusResponse({
      db,
      sessionCookieValue: cookieVal,
      cfAccessJwtAssertion: undefined,
      config: {
        sessionSecret: 'super-secret-for-tests',
        resendApiKey: 're_test_123',
      },
    });
    assert.equal(statusRes.authenticated, true);
    assert.equal(statusRes.authMethod, 'session');
    assert.equal(statusRes.needsInitialOwnerSetup, false);
  } finally {
    sqlite.close();
  }
});

test('Cloudflare Access JWT resolves authorised admin or auto-claims initial owner when ADMIN_OWNER_EMAIL matches', async () => {
  clearCloudflareJwksCache();
  const { db, sqlite } = await createLocalD1Handle(':memory:');
  try {
    const { privateKey, jwk } = await generateRsaTestKeyPair('cf-edge-1');
    const nowSec = Math.floor(Date.now() / 1000);
    const teamDomain = 'mutaimotors';
    const aud = 'aud-mutai-admin';

    const mockFetch = (async () =>
      new Response(JSON.stringify({ keys: [jwk] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as unknown as typeof fetch;

    // 1. Stranger Cloudflare Access identity is rejected with cloudflareUnauthorizedEmail
    const strangerJwt = await signJwtRs256(
      { alg: 'RS256', kid: 'cf-edge-1' },
      {
        iss: 'https://mutaimotors.cloudflareaccess.com',
        aud: [aud],
        exp: nowSec + 3600,
        email: 'random@example.com',
      },
      privateKey,
    );
    const strangerAuth = await resolveAuthenticatedAdminForRequest({
      db,
      sessionCookieValue: undefined,
      cfAccessJwtAssertion: strangerJwt,
      config: {
        cfAccessTeamDomain: teamDomain,
        cfAccessAud: aud,
        adminOwnerEmail: 'paulpoly07@gmail.com',
      },
      fetchImpl: mockFetch,
    });
    assert.equal(strangerAuth.user, null);
    assert.equal(strangerAuth.cloudflareUnauthorizedEmail, 'random@example.com');

    // 2. Owner Cloudflare Access identity auto-claims owner on first run when ADMIN_OWNER_EMAIL matches
    const ownerJwt = await signJwtRs256(
      { alg: 'RS256', kid: 'cf-edge-1' },
      {
        iss: 'https://mutaimotors.cloudflareaccess.com',
        aud: [aud],
        exp: nowSec + 3600,
        email: 'paulpoly07@gmail.com',
      },
      privateKey,
    );
    const ownerAuth = await resolveAuthenticatedAdminForRequest({
      db,
      sessionCookieValue: undefined,
      cfAccessJwtAssertion: ownerJwt,
      config: {
        cfAccessTeamDomain: teamDomain,
        cfAccessAud: aud,
        adminOwnerEmail: 'paulpoly07@gmail.com',
      },
      fetchImpl: mockFetch,
    });
    assert.equal(ownerAuth.user?.email, 'paulpoly07@gmail.com');
    assert.equal(ownerAuth.user?.role, 'owner');
    assert.equal(ownerAuth.authMethod, 'cloudflare_access');

    // 3. Existing staff account also logs in via Cloudflare Access JWT
    await createAdminAccount(db, {
      name: 'Grace Wanjiku',
      email: 'grace@mutaimotors.co.ke',
      password: 'StaffPassword123!',
      role: 'staff',
    });
    const staffJwt = await signJwtRs256(
      { alg: 'RS256', kid: 'cf-edge-1' },
      {
        iss: 'https://mutaimotors.cloudflareaccess.com',
        aud: [aud],
        exp: nowSec + 3600,
        email: 'grace@mutaimotors.co.ke',
      },
      privateKey,
    );
    const staffAuth = await resolveAuthenticatedAdminForRequest({
      db,
      sessionCookieValue: undefined,
      cfAccessJwtAssertion: staffJwt,
      config: {
        cfAccessTeamDomain: teamDomain,
        cfAccessAud: aud,
      },
      fetchImpl: mockFetch,
    });
    assert.equal(staffAuth.user?.email, 'grace@mutaimotors.co.ke');
    assert.equal(staffAuth.user?.role, 'staff');
    assert.equal(staffAuth.authMethod, 'cloudflare_access');
  } finally {
    sqlite.close();
  }
});

test('Cloudflare Access JWT auto-provisions first owner when ADMIN_OWNER_EMAIL is unset and blocks unlinked strangers afterwards', async () => {
  clearCloudflareJwksCache();
  const { db, sqlite } = await createLocalD1Handle(':memory:');
  try {
    const { privateKey, jwk } = await generateRsaTestKeyPair('cf-auto-1');
    const nowSec = Math.floor(Date.now() / 1000);
    const teamDomain = 'mutaimotors';
    const aud = 'aud-mutai-auto';

    const mockFetch = (async () =>
      new Response(JSON.stringify({ keys: [jwk] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as unknown as typeof fetch;

    const ownerJwt = await signJwtRs256(
      { alg: 'RS256', kid: 'cf-auto-1' },
      {
        iss: 'https://mutaimotors.cloudflareaccess.com',
        aud: [aud],
        exp: nowSec + 3600,
        email: 'paulpoly07@gmail.com',
      },
      privateKey,
    );
    const ownerAuth = await resolveAuthenticatedAdminForRequest({
      db,
      sessionCookieValue: undefined,
      cfAccessJwtAssertion: ownerJwt,
      config: {
        cfAccessTeamDomain: teamDomain,
        cfAccessAud: aud,
      },
      fetchImpl: mockFetch,
    });
    assert.equal(ownerAuth.user?.email, 'paulpoly07@gmail.com');
    assert.equal(ownerAuth.user?.role, 'owner');
    assert.equal(ownerAuth.authMethod, 'cloudflare_access');

    // Once an owner exists, an unlinked email is rejected with cloudflareUnauthorizedEmail
    const otherJwt = await signJwtRs256(
      { alg: 'RS256', kid: 'cf-auto-1' },
      {
        iss: 'https://mutaimotors.cloudflareaccess.com',
        aud: [aud],
        exp: nowSec + 3600,
        email: 'stranger@example.com',
      },
      privateKey,
    );
    const otherAuth = await resolveAuthenticatedAdminForRequest({
      db,
      sessionCookieValue: undefined,
      cfAccessJwtAssertion: otherJwt,
      config: {
        cfAccessTeamDomain: teamDomain,
        cfAccessAud: aud,
      },
      fetchImpl: mockFetch,
    });
    assert.equal(otherAuth.user, null);
    assert.equal(otherAuth.cloudflareUnauthorizedEmail, 'stranger@example.com');
  } finally {
    sqlite.close();
  }
});

test('extractBearerToken extracts Bearer token cleanly for cookie-blocked iframe sessions', () => {
  assert.equal(extractBearerToken('Bearer abc123.sig456'), 'abc123.sig456');
  assert.equal(extractBearerToken('bearer   token-xyz  '), 'token-xyz');
  assert.equal(extractBearerToken('Basic dXNlcjpwYXNz'), null);
  assert.equal(extractBearerToken(undefined), null);
});
