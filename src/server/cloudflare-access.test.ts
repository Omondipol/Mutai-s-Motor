import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearCloudflareJwksCache,
  extractCloudflareAccessAssertion,
  normalizeCloudflareTeamDomain,
  verifyCloudflareAccessJwt,
  type CloudflareAccessJwk,
} from './cloudflare-access.ts';
import {
  buildAdminAuthStatusResponse,
  resolveAuthenticatedAdminForRequest,
} from './admin-auth-flow.ts';
import { createAdminAccount } from './admin-auth.ts';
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

test('extractCloudflareAccessAssertion reads Cf-Access-Jwt-Assertion header or CF_Authorization cookie', () => {
  assert.equal(
    extractCloudflareAccessAssertion('header.jwt.token', { CF_Authorization: 'cookie.jwt.token' }),
    'header.jwt.token',
  );
  assert.equal(
    extractCloudflareAccessAssertion(undefined, { CF_Authorization: 'cookie.jwt.token' }),
    'cookie.jwt.token',
  );
  assert.equal(extractCloudflareAccessAssertion('  ', {}), undefined);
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

  const verifiedCached = await verifyCloudflareAccessJwt({
    token: validToken,
    teamDomain,
    audienceTag,
    fetchImpl: mockFetch,
  });
  assert.equal(verifiedCached?.email, 'paulpoly07@gmail.com');
  assert.equal(fetchCalls, 1);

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
    const staffStatus = await buildAdminAuthStatusResponse({
      db,
      sessionCookieValue: undefined,
      cfAccessJwtAssertion: staffJwt,
      config: {
        cfAccessTeamDomain: teamDomain,
        cfAccessAud: aud,
      },
      fetchImpl: mockFetch,
    });
    assert.equal(staffStatus.authenticated, true);
    assert.equal(staffStatus.user?.email, 'grace@mutaimotors.co.ke');
    assert.equal(staffStatus.user?.role, 'staff');
    assert.equal(staffStatus.authMethod, 'cloudflare_access');
    assert.equal(staffStatus.cloudflareAccess.active, true);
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

    // Configured ADMIN_OWNER_EMAIL updates existing owner cleanly when verified by Cloudflare Access
    const newOwnerJwt = await signJwtRs256(
      { alg: 'RS256', kid: 'cf-auto-1' },
      {
        iss: 'https://mutaimotors.cloudflareaccess.com',
        aud: [aud],
        exp: nowSec + 3600,
        email: 'polycarpomondi07@gmail.com',
        common_name: 'Polycarp Omondi',
      },
      privateKey,
    );
    const updatedOwnerAuth = await resolveAuthenticatedAdminForRequest({
      db,
      sessionCookieValue: undefined,
      cfAccessJwtAssertion: newOwnerJwt,
      config: {
        cfAccessTeamDomain: teamDomain,
        cfAccessAud: aud,
        adminOwnerEmail: 'polycarpomondi07@gmail.com',
      },
      fetchImpl: mockFetch,
    });
    assert.equal(updatedOwnerAuth.user?.email, 'polycarpomondi07@gmail.com');
    assert.equal(updatedOwnerAuth.user?.role, 'owner');
    assert.equal(updatedOwnerAuth.authMethod, 'cloudflare_access');
  } finally {
    sqlite.close();
  }
});

