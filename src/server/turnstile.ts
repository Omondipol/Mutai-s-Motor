const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export interface VerifyTurnstileInput {
  token: string;
  remoteIp?: string;
  secretKey?: string;
  fetchImpl?: typeof fetch;
}

export interface VerifyTurnstileResult {
  ok: boolean;
  mode: 'verified' | 'preview-bypass' | 'failed';
  friendlyMessage?: string;
}

/**
 * Verifies a Cloudflare Turnstile token on the server.
 * When TURNSTILE_SECRET_KEY is configured, verification is strictly enforced.
 * When unset in local preview environments, gracefully allows testing while logging nothing sensitive.
 */
export async function verifyTurnstileToken({
  token,
  remoteIp,
  secretKey = process.env.TURNSTILE_SECRET_KEY,
  fetchImpl = fetch,
}: VerifyTurnstileInput): Promise<VerifyTurnstileResult> {
  const trimmedSecret = (secretKey ?? '').trim();

  if (!trimmedSecret) {
    return { ok: true, mode: 'preview-bypass' };
  }

  const trimmedToken = token.trim();
  if (!trimmedToken) {
    return {
      ok: false,
      mode: 'failed',
      friendlyMessage: 'Please complete the quick security check before sending the form.',
    };
  }

  try {
    const body = new URLSearchParams();
    body.set('secret', trimmedSecret);
    body.set('response', trimmedToken);
    if (remoteIp && remoteIp !== 'unknown') {
      body.set('remoteip', remoteIp);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetchImpl(TURNSTILE_VERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          ok: false,
          mode: 'failed',
          friendlyMessage:
            'We could not confirm the security check just now. Please try again or reach us on WhatsApp.',
        };
      }

      const payload = (await response.json()) as { success?: boolean };
      if (payload.success === true) {
        return { ok: true, mode: 'verified' };
      }

      return {
        ok: false,
        mode: 'failed',
        friendlyMessage:
          'The security check expired or did not pass. Please refresh the check and submit again.',
      };
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return {
      ok: false,
      mode: 'failed',
      friendlyMessage:
        'We had trouble reaching the security check. Please try again in a moment or message us on WhatsApp.',
    };
  }
}
