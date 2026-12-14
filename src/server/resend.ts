import { siteConfig } from '../config/site.config.ts';

const RESEND_API_URL = 'https://api.resend.com/emails';

export interface DealerEmailRow {
  label: string;
  value: string;
}

export interface SendDealerEmailInput {
  subject: string;
  heading: string;
  intro: string;
  rows: DealerEmailRow[];
  replyTo?: string | null;
  brandName?: string;
  dealerCity?: string;
  apiKey?: string;
  toEmail?: string;
  fromEmail?: string;
  fetchImpl?: typeof fetch;
}

export interface SendDealerEmailResult {
  sent: boolean;
  skipped?: boolean;
  id?: string;
}

export function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildDealerEmailHtml(
  heading: string,
  intro: string,
  rows: DealerEmailRow[],
  brandName: string = siteConfig.name,
  dealerCity: string = siteConfig.city,
): string {
  const safeHeading = escapeEmailHtml(heading);
  const safeIntro = escapeEmailHtml(intro);
  const rowsHtml = rows
    .map(
      (row) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e5e0d5;font-weight:600;color:#0E1116;width:34%;vertical-align:top;">${escapeEmailHtml(row.label)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e5e0d5;color:#2c3440;white-space:pre-wrap;">${escapeEmailHtml(row.value)}</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#F5F3EE;font-family:Inter,Arial,sans-serif;color:#0E1116;">
    <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E2DDD3;border-radius:8px;overflow:hidden;">
      <div style="background:#0E1116;color:#F5F3EE;padding:20px 24px;border-bottom:3px solid #B8935A;">
        <div style="font-size:18px;font-weight:700;letter-spacing:-0.01em;">${escapeEmailHtml(brandName)}</div>
        <div style="font-size:13px;color:#8A94A3;margin-top:4px;">${escapeEmailHtml(dealerCity)} Showroom Notification</div>
      </div>
      <div style="padding:24px;">
        <h1 style="margin:0 0 8px;font-size:20px;color:#0E1116;">${safeHeading}</h1>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#4B5563;">${safeIntro}</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  </body>
</html>`;
}

export function buildDealerEmailText(
  heading: string,
  intro: string,
  rows: DealerEmailRow[],
): string {
  const lines = [heading, '', intro, ''];
  for (const row of rows) {
    lines.push(`${row.label}: ${row.value}`);
  }
  return lines.join('\n');
}

/**
 * Sends a notification email to the showroom owner via Resend.
 * Reads RESEND_API_KEY strictly from server-side process.env.
 */
export async function sendDealerNotificationEmail({
  subject,
  heading,
  intro,
  rows,
  replyTo,
  brandName = siteConfig.name,
  dealerCity = siteConfig.city,
  apiKey = process.env.RESEND_API_KEY,
  toEmail = process.env.DEALER_NOTIFICATION_EMAIL ?? siteConfig.email,
  fromEmail = process.env.RESEND_FROM_EMAIL ?? 'Mutai Motors <notifications@mutaimotors.co.ke>',
  fetchImpl = fetch,
}: SendDealerEmailInput): Promise<SendDealerEmailResult> {
  const trimmedKey = (apiKey ?? '').trim();
  if (!trimmedKey || trimmedKey === 'MY_RESEND_API_KEY') {
    return { sent: false, skipped: true };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    try {
      const response = await fetchImpl(RESEND_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${trimmedKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          subject,
          html: buildDealerEmailHtml(heading, intro, rows, brandName, dealerCity),
          text: buildDealerEmailText(heading, intro, rows),
          ...(replyTo && replyTo.trim() ? { reply_to: replyTo.trim() } : {}),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return { sent: false };
      }

      const data = (await response.json()) as { id?: string };
      return { sent: true, id: data.id };
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return { sent: false };
  }
}

export interface SendAdminOtpEmailInput {
  toEmail: string;
  code: string;
  expiresMinutes?: number;
  apiKey?: string;
  fromEmail?: string;
  fetchImpl?: typeof fetch;
}

export function buildAdminOtpEmailHtml(code: string, expiresMinutes: number): string {
  const safeCode = escapeEmailHtml(code);
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#F5F3EE;font-family:Inter,Arial,sans-serif;color:#0E1116;">
    <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E2DDD3;border-radius:8px;overflow:hidden;">
      <div style="background:#0E1116;color:#F5F3EE;padding:20px 24px;border-bottom:3px solid #B8935A;">
        <div style="font-size:18px;font-weight:700;letter-spacing:-0.01em;">${escapeEmailHtml(siteConfig.name)}</div>
        <div style="font-size:13px;color:#8A94A3;margin-top:4px;">Admin Sign-In Verification</div>
      </div>
      <div style="padding:24px;">
        <h1 style="margin:0 0 8px;font-size:20px;color:#0E1116;">Your one-time passcode</h1>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.55;color:#4B5563;">
          Enter this 6-digit code on the Mutai Motors admin sign-in screen. It expires in ${expiresMinutes} minutes and can only be used once.
        </p>
        <div style="margin:0 0 18px;padding:16px 20px;border-radius:8px;background:#0E1116;border:1px solid #B8935A;text-align:center;">
          <span style="font-family:monospace,Arial,sans-serif;font-size:30px;font-weight:700;letter-spacing:0.28em;color:#F5F3EE;">${safeCode}</span>
        </div>
        <p style="margin:0;font-size:12px;line-height:1.5;color:#6B7280;">
          If you did not request this code, you can safely ignore this email.
        </p>
      </div>
    </div>
  </body>
</html>`;
}

/**
 * Sends a 6-digit one-time passcode for /admin login via Resend.
 */
export async function sendAdminOtpEmail({
  toEmail,
  code,
  expiresMinutes = 10,
  apiKey = process.env.RESEND_API_KEY,
  fromEmail = process.env.RESEND_FROM_EMAIL ?? 'Mutai Motors <notifications@mutaimotors.co.ke>',
  fetchImpl = fetch,
}: SendAdminOtpEmailInput): Promise<SendDealerEmailResult> {
  const trimmedKey = (apiKey ?? '').trim();
  if (!trimmedKey || trimmedKey === 'MY_RESEND_API_KEY') {
    return { sent: false, skipped: true };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    try {
      const response = await fetchImpl(RESEND_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${trimmedKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          subject: 'Your Mutai Motors one-time sign-in passcode',
          html: buildAdminOtpEmailHtml(code, expiresMinutes),
          text: `Your Mutai Motors one-time sign-in passcode is: ${code}\n\nThis code expires in ${expiresMinutes} minutes and can only be used once.`,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return { sent: false };
      }

      const data = (await response.json()) as { id?: string };
      return { sent: true, id: data.id };
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return { sent: false };
  }
}
