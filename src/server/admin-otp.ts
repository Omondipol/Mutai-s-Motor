import { and, desc, eq, isNull, lt } from 'drizzle-orm';
import { adminLoginCodes, type MutaiDb } from '../db/index.ts';

export const OTP_CODE_LENGTH = 6;
export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_MAX_ATTEMPTS = 5;

export type AdminOtpPurpose = 'login' | 'owner_setup';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/**
 * Generates an unbiased 6-digit numeric one-time passcode using CSPRNG rejection sampling.
 */
export function generateNumericOtpCode(): string {
  const modulo = 1_000_000;
  const maxValid = Math.floor(0x1_0000_0000 / modulo) * modulo;
  const buf = new Uint32Array(1);
  while (true) {
    globalThis.crypto.getRandomValues(buf);
    const val = buf[0];
    if (val < maxValid) {
      return String(val % modulo).padStart(OTP_CODE_LENGTH, '0');
    }
  }
}

export async function hashOtpCode(code: string, providedSaltHex?: string): Promise<string> {
  const saltBytes = new Uint8Array(16);
  if (!providedSaltHex) {
    globalThis.crypto.getRandomValues(saltBytes);
  }
  const saltHex = providedSaltHex ?? bytesToHex(saltBytes);
  const input = new TextEncoder().encode(`${saltHex}:${code.trim()}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', toArrayBuffer(input));
  return `otp$sha256$${saltHex}$${bytesToHex(new Uint8Array(digest))}`;
}

export async function verifyOtpCodeHash(code: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'otp' || parts[1] !== 'sha256') {
    return false;
  }
  const saltHex = parts[2];
  const expected = await hashOtpCode(code, saltHex);
  return timingSafeEqualStrings(expected, storedHash);
}

export async function issueAdminEmailOtp(
  db: MutaiDb,
  input: {
    email: string;
    purpose: AdminOtpPurpose;
    now?: Date;
  },
): Promise<{ id: string; code: string; expiresAt: string }> {
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const normalizedEmail = input.email.trim().toLowerCase();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS).toISOString();

  // Prune stale codes & invalidate previous unused codes for this email
  await db.delete(adminLoginCodes).where(lt(adminLoginCodes.expiresAt, nowIso));
  await db
    .update(adminLoginCodes)
    .set({ usedAt: nowIso })
    .where(and(eq(adminLoginCodes.email, normalizedEmail), isNull(adminLoginCodes.usedAt)));

  const code = generateNumericOtpCode();
  const codeHash = await hashOtpCode(code);
  const idBytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(idBytes);
  const id = bytesToHex(idBytes);

  await db.insert(adminLoginCodes).values({
    id,
    email: normalizedEmail,
    codeHash,
    purpose: input.purpose,
    attempts: 0,
    expiresAt,
  });

  return { id, code, expiresAt };
}

export type ConsumeOtpResult =
  | { ok: true; purpose: AdminOtpPurpose }
  | { ok: false; reason: 'missing_or_expired' | 'invalid_code' | 'too_many_attempts'; attemptsRemaining: number };

export async function consumeAdminEmailOtp(
  db: MutaiDb,
  input: {
    email: string;
    code: string;
    now?: Date;
  },
): Promise<ConsumeOtpResult> {
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const normalizedEmail = input.email.trim().toLowerCase();
  const cleanCode = input.code.replace(/\s+/g, '').trim();

  const rows = await db
    .select()
    .from(adminLoginCodes)
    .where(and(eq(adminLoginCodes.email, normalizedEmail), isNull(adminLoginCodes.usedAt)))
    .orderBy(desc(adminLoginCodes.createdAt))
    .limit(1);

  const row = rows[0];
  if (!row || row.expiresAt <= nowIso) {
    return { ok: false, reason: 'missing_or_expired', attemptsRemaining: 0 };
  }

  if (row.attempts >= OTP_MAX_ATTEMPTS) {
    await db
      .update(adminLoginCodes)
      .set({ usedAt: nowIso })
      .where(eq(adminLoginCodes.id, row.id));
    return { ok: false, reason: 'too_many_attempts', attemptsRemaining: 0 };
  }

  const matches = await verifyOtpCodeHash(cleanCode, row.codeHash);
  if (!matches) {
    const nextAttempts = row.attempts + 1;
    const exhausted = nextAttempts >= OTP_MAX_ATTEMPTS;
    await db
      .update(adminLoginCodes)
      .set({
        attempts: nextAttempts,
        ...(exhausted ? { usedAt: nowIso } : {}),
      })
      .where(eq(adminLoginCodes.id, row.id));

    return {
      ok: false,
      reason: exhausted ? 'too_many_attempts' : 'invalid_code',
      attemptsRemaining: Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts),
    };
  }

  await db
    .update(adminLoginCodes)
    .set({ usedAt: nowIso })
    .where(eq(adminLoginCodes.id, row.id));

  return { ok: true, purpose: row.purpose };
}
