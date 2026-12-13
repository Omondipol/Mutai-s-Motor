export interface CloudflareAccessJwk {
  kty: string;
  kid?: string;
  use?: string;
  alg?: string;
  n?: string;
  e?: string;
}

export interface CloudflareAccessCertsResponse {
  keys?: CloudflareAccessJwk[];
}

export interface VerifiedCloudflareAccessIdentity {
  email: string;
  sub?: string;
  commonName?: string;
}

export interface VerifyCloudflareAccessJwtInput {
  token: string;
  teamDomain: string;
  audienceTag: string;
  fetchImpl?: typeof fetch;
  nowMs?: number;
  jwksOverride?: CloudflareAccessJwk[];
}

interface CachedJwksEntry {
  keys: CloudflareAccessJwk[];
  fetchedAtMs: number;
}

const JWKS_CACHE_TTL_MS = 5 * 60 * 1000;
const CLOCK_SKEW_SEC = 60;
const jwksCache = new Map<string, CachedJwksEntry>();

/**
 * Normalizes and strictly validates a Cloudflare Zero Trust team domain slug
 * (e.g. "mutaimotors" or "https://mutaimotors.cloudflareaccess.com") to prevent
 * outbound certificate fetches from ever hitting untrusted hosts.
 */
export function normalizeCloudflareTeamDomain(raw: string | undefined): string | null {
  const trimmed = (raw ?? '').trim().toLowerCase();
  if (!trimmed) return null;

  let candidate = trimmed
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .replace(/\.cloudflareaccess\.com$/, '');

  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(candidate)) {
    return null;
  }
  return candidate;
}

export function buildCloudflareAccessIssuer(teamSlug: string): string {
  return `https://${teamSlug}.cloudflareaccess.com`;
}

export function buildCloudflareCertsUrl(teamSlug: string): string {
  return `${buildCloudflareAccessIssuer(teamSlug)}/cdn-cgi/access/certs`;
}

export function buildCloudflareAccessLogoutUrl(teamSlug: string): string {
  return `${buildCloudflareAccessIssuer(teamSlug)}/cdn-cgi/access/logout`;
}

function decodeBase64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(padded, 'base64'));
  }
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const bytes = decodeBase64UrlToBytes(segment);
    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function fetchCloudflareAccessJwks(
  teamSlug: string,
  fetchImpl: typeof fetch,
  nowMs: number,
  forceRefresh = false,
): Promise<CloudflareAccessJwk[]> {
  const cached = jwksCache.get(teamSlug);
  if (!forceRefresh && cached && nowMs - cached.fetchedAtMs < JWKS_CACHE_TTL_MS) {
    return cached.keys;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetchImpl(buildCloudflareCertsUrl(teamSlug), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      return cached?.keys ?? [];
    }
    const data = (await response.json()) as CloudflareAccessCertsResponse;
    const keys = Array.isArray(data.keys) ? data.keys : [];
    jwksCache.set(teamSlug, { keys, fetchedAtMs: nowMs });
    return keys;
  } catch {
    return cached?.keys ?? [];
  } finally {
    clearTimeout(timeout);
  }
}

function audienceMatches(claimAud: unknown, expectedAud: string): boolean {
  if (typeof claimAud === 'string') {
    return claimAud === expectedAud;
  }
  if (Array.isArray(claimAud)) {
    return claimAud.some((item) => item === expectedAud);
  }
  return false;
}

/**
 * Cryptographically verifies a `Cf-Access-Jwt-Assertion` JWT using Cloudflare Access's
 * public RS256 JWKS keys and strict issuer, audience, and expiry checks.
 */
export async function verifyCloudflareAccessJwt({
  token,
  teamDomain,
  audienceTag,
  fetchImpl = fetch,
  nowMs = Date.now(),
  jwksOverride,
}: VerifyCloudflareAccessJwtInput): Promise<VerifiedCloudflareAccessIdentity | null> {
  const teamSlug = normalizeCloudflareTeamDomain(teamDomain);
  const expectedAud = audienceTag.trim();
  const trimmedToken = token.trim();
  if (!teamSlug || !expectedAud || !trimmedToken) {
    return null;
  }

  const segments = trimmedToken.split('.');
  if (segments.length !== 3) {
    return null;
  }

  const [headerSeg, payloadSeg, signatureSeg] = segments;
  const header = decodeBase64UrlJson<{ alg?: unknown; kid?: unknown }>(headerSeg);
  const payload = decodeBase64UrlJson<{
    iss?: unknown;
    aud?: unknown;
    exp?: unknown;
    nbf?: unknown;
    iat?: unknown;
    email?: unknown;
    sub?: unknown;
    common_name?: unknown;
  }>(payloadSeg);

  if (!header || !payload) return null;
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }

  const expectedIssuer = buildCloudflareAccessIssuer(teamSlug);
  if (payload.iss !== expectedIssuer || !audienceMatches(payload.aud, expectedAud)) {
    return null;
  }

  const nowSec = Math.floor(nowMs / 1000);
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= nowSec - CLOCK_SKEW_SEC) {
    return null;
  }
  if (typeof payload.nbf === 'number' && payload.nbf > nowSec + CLOCK_SKEW_SEC) {
    return null;
  }

  if (typeof payload.email !== 'string') {
    return null;
  }
  const normalizedEmail = payload.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return null;
  }

  let keys = jwksOverride ?? (await fetchCloudflareAccessJwks(teamSlug, fetchImpl, nowMs, false));
  let matchingJwk = keys.find((k) => k.kid === header.kid && k.kty === 'RSA' && k.n && k.e);

  if (!matchingJwk && !jwksOverride) {
    keys = await fetchCloudflareAccessJwks(teamSlug, fetchImpl, nowMs, true);
    matchingJwk = keys.find((k) => k.kid === header.kid && k.kty === 'RSA' && k.n && k.e);
  }

  if (!matchingJwk) {
    return null;
  }

  try {
    const publicKey = await globalThis.crypto.subtle.importKey(
      'jwk',
      {
        kty: 'RSA',
        n: matchingJwk.n,
        e: matchingJwk.e,
        alg: 'RS256',
        ext: true,
      },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );

    const signatureBytes = decodeBase64UrlToBytes(signatureSeg);
    const signingInput = new TextEncoder().encode(`${headerSeg}.${payloadSeg}`);
    const verified = await globalThis.crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publicKey,
      toArrayBuffer(signatureBytes),
      toArrayBuffer(signingInput),
    );

    if (!verified) {
      return null;
    }

    return {
      email: normalizedEmail,
      sub: typeof payload.sub === 'string' ? payload.sub : undefined,
      commonName: typeof payload.common_name === 'string' ? payload.common_name : undefined,
    };
  } catch {
    return null;
  }
}

export function clearCloudflareJwksCache(): void {
  jwksCache.clear();
}

export function extractCloudflareAccessAssertion(
  headerValue: string | undefined | null,
  cookies: Record<string, string | undefined>,
): string | undefined {
  const fromHeader = (headerValue ?? '').trim();
  if (fromHeader) return fromHeader;
  const fromCookie = (cookies['CF_Authorization'] ?? '').trim();
  return fromCookie || undefined;
}

