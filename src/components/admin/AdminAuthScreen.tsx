import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import {
  requestAdminEmailOtp,
  verifyAdminEmailOtp,
  type AdminAuthStatus,
  type AdminUserInfo,
} from '../../lib/admin-api';
import { AppLink } from '../../lib/router';
import { Button, Card, Input } from '../ui';
import { useAdminNoIndexMeta } from './AdminLayout';

interface AdminAuthScreenProps {
  needsInitialOwnerSetup: boolean;
  emailOtpAvailable?: boolean;
  cloudflareAccess?: AdminAuthStatus['cloudflareAccess'];
  onAuthenticated: (user: AdminUserInfo) => void;
}

export function AdminAuthScreen({
  needsInitialOwnerSetup,
  emailOtpAvailable = false,
  cloudflareAccess,
  onAuthenticated,
}: AdminAuthScreenProps) {
  useAdminNoIndexMeta('Sign In | Mutai Motors Admin');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [otpStage, setOtpStage] = useState<'request' | 'verify'>('request');
  const [otpCode, setOtpCode] = useState('');
  const [otpNotice, setOtpNotice] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleRequestOtp = async (event?: React.FormEvent) => {
    if (event) event.preventDefault();
    setErrorMessage(null);
    setOtpNotice(null);
    setFieldErrors({});

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setFieldErrors({ email: 'Please enter your email address.' });
      return;
    }

    setSubmitting(true);
    const result = await requestAdminEmailOtp({ email: cleanEmail });
    setSubmitting(false);

    if (!result.ok) {
      setErrorMessage(result.error ?? 'Could not send a one-time passcode right now.');
      if (result.fieldErrors) setFieldErrors(result.fieldErrors);
      return;
    }

    setOtpStage('verify');
    setOtpCode('');
    setOtpNotice(
      result.data?.message ??
        'If that email is authorised for Mutai Motors admin, a 6-digit one-time passcode has been sent.',
    );
  };

  const handleVerifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    const cleanCode = otpCode.replace(/\s+/g, '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setFieldErrors({ code: 'Please enter the 6-digit passcode sent to your email.' });
      return;
    }

    setSubmitting(true);
    const result = await verifyAdminEmailOtp({
      email: email.trim(),
      code: cleanCode,
      name: needsInitialOwnerSetup && name.trim() ? name.trim() : undefined,
    });
    setSubmitting(false);

    if (!result.ok || !result.data?.user) {
      setErrorMessage(result.error ?? 'That passcode could not be verified.');
      if (result.fieldErrors) setFieldErrors(result.fieldErrors);
      return;
    }

    onAuthenticated(result.data.user);
  };

  return (
    <div className="min-h-screen bg-midnight text-bone flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex flex-col items-center">
            <span className="font-heading font-semibold text-2xl tracking-[-0.02em] text-white">
              Mutai Motors
            </span>
            <span className="mt-1.5 block h-[2px] w-14 bg-brass" aria-hidden="true" />
          </div>
          <p className="text-sm text-steel">Dealer sign in — Nakuru stock and enquiries</p>
        </div>

        <Card className="p-6 sm:p-7 bg-surface text-midnight border-line">
          {cloudflareAccess?.unauthorizedEmail ? (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 p-3.5 rounded-[8px] bg-signal/10 border border-signal/30 text-sm text-signal"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Cloudflare verified <strong>{cloudflareAccess.unauthorizedEmail}</strong>, which is
                not linked to an authorised Mutai Motors owner or staff account yet.
              </span>
            </div>
          ) : null}

          <div className="space-y-4">
            <div className="flex items-center gap-2.5 pb-1">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] bg-bone border border-line text-midnight">
                <Mail className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h1 className="font-heading font-semibold text-lg text-midnight leading-tight">
                  One-time passcode sign in
                </h1>
                <p className="text-xs text-ink-secondary">
                  Authorised Mutai Motors owner and staff only
                </p>
              </div>
            </div>

            {cloudflareAccess?.configured ? (
              <div className="flex items-start gap-2.5 p-3 rounded-[8px] bg-bone border border-line text-xs text-ink-secondary leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Cloudflare Zero Trust One-Time PIN is active on this workspace. Access opens
                  automatically when signing in behind Cloudflare, or request a 6-digit email code
                  below.
                </span>
              </div>
            ) : null}

            {otpStage === 'request' ? (
              <form
                onSubmit={(e) => void handleRequestOtp(e)}
                className="space-y-4"
                data-testid="admin-otp-request-form"
                noValidate
              >
                {errorMessage ? (
                  <div
                    role="alert"
                    data-testid="admin-auth-error"
                    className="flex items-start gap-2.5 p-3.5 rounded-[8px] bg-signal/10 border border-signal/30 text-sm text-signal"
                  >
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{errorMessage}</span>
                  </div>
                ) : null}

                {needsInitialOwnerSetup ? (
                  <Input
                    id="setup-otp-name"
                    label="Your full name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Polycarp Omondi"
                    className="min-h-[48px] text-base"
                  />
                ) : null}

                <Input
                  id="login-otp-email"
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={fieldErrors.email}
                  placeholder="you@example.com"
                  className="min-h-[48px] text-base"
                  required
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={submitting}
                  data-testid="admin-otp-request-submit"
                  className="w-full min-h-[52px] text-base"
                >
                  {submitting ? 'Sending passcode...' : 'Email me a 6-digit passcode'}
                </Button>

                {!emailOtpAvailable && !cloudflareAccess?.configured ? (
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    One-time code sign-in requires either Cloudflare Zero Trust One-Time PIN (
                    <strong>CF_ACCESS_TEAM_DOMAIN</strong> &amp; <strong>CF_ACCESS_AUD</strong>)
                    or email delivery (<strong>RESEND_API_KEY</strong>) in Settings → Secrets.
                  </p>
                ) : null}
              </form>
            ) : (
              <form
                onSubmit={(e) => void handleVerifyOtp(e)}
                className="space-y-4"
                data-testid="admin-otp-verify-form"
                noValidate
              >
                {otpNotice ? (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-[8px] bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
                    <span>{otpNotice}</span>
                  </div>
                ) : null}

                {errorMessage ? (
                  <div
                    role="alert"
                    data-testid="admin-auth-error"
                    className="flex items-start gap-2.5 p-3.5 rounded-[8px] bg-signal/10 border border-signal/30 text-sm text-signal"
                  >
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{errorMessage}</span>
                  </div>
                ) : null}

                <div className="rounded-[8px] bg-bone border border-line px-3.5 py-2.5 text-xs text-ink-secondary">
                  Sending to <span className="font-medium text-midnight">{email.trim()}</span>
                </div>

                <Input
                  id="login-otp-code"
                  label="6-digit passcode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  error={fieldErrors.code}
                  placeholder="000000"
                  className="min-h-[52px] text-center font-heading text-2xl tracking-[0.3em] tabular-nums"
                  required
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={submitting}
                  data-testid="admin-otp-verify-submit"
                  className="w-full min-h-[52px] text-base"
                >
                  {submitting ? 'Verifying passcode...' : 'Verify passcode & sign in'}
                </Button>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStage('request');
                      setErrorMessage(null);
                      setOtpNotice(null);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-sm text-ink-secondary hover:text-midnight cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Change email</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleRequestOtp()}
                    className="min-h-[44px] px-2 text-sm font-medium text-signal-hover hover:underline cursor-pointer"
                  >
                    Resend code
                  </button>
                </div>
              </form>
            )}
          </div>
        </Card>

        <div className="text-center">
          <AppLink
            href="/"
            className="inline-flex items-center justify-center min-h-[44px] px-3 text-sm text-steel hover:text-white underline underline-offset-4 transition-colors"
          >
            Back to Mutai Motors website
          </AppLink>
        </div>
      </div>
    </div>
  );
}
