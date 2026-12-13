import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import {
  loginAdmin,
  requestAdminEmailOtp,
  setupInitialOwner,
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

type SignInMode = 'otp' | 'password';

export function AdminAuthScreen({
  needsInitialOwnerSetup,
  emailOtpAvailable = false,
  cloudflareAccess,
  onAuthenticated,
}: AdminAuthScreenProps) {
  useAdminNoIndexMeta(
    needsInitialOwnerSetup
      ? 'Create Owner Account | Mutai Motors Admin'
      : 'Sign In | Mutai Motors Admin',
  );

  const [signInMode, setSignInMode] = useState<SignInMode>(() =>
    emailOtpAvailable || cloudflareAccess?.configured ? 'otp' : 'password',
  );
  const [name, setName] = useState('Joseph Mutai');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Email one-time passcode flow state
  const [otpStage, setOtpStage] = useState<'request' | 'verify'>('request');
  const [otpCode, setOtpCode] = useState('');
  const [otpNotice, setOtpNotice] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const switchSignInMode = (mode: SignInMode) => {
    setSignInMode(mode);
    setErrorMessage(null);
    setFieldErrors({});
  };

  const handleSetupSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    if (password.length < 8) {
      setFieldErrors({ password: 'Password must be at least 8 characters long.' });
      return;
    }
    if (password !== confirmPassword) {
      setFieldErrors({ confirmPassword: 'The two passwords do not match.' });
      return;
    }

    setSubmitting(true);
    const result = await setupInitialOwner({
      name: name.trim(),
      email: email.trim(),
      password,
    });
    setSubmitting(false);

    if (!result.ok || !result.data?.user) {
      setErrorMessage(result.error ?? 'Could not create the owner account.');
      if (result.fieldErrors) setFieldErrors(result.fieldErrors);
      return;
    }

    onAuthenticated(result.data.user);
  };

  const handleLoginSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    setSubmitting(true);
    const result = await loginAdmin({
      email: email.trim(),
      password,
    });
    setSubmitting(false);

    if (!result.ok || !result.data?.user) {
      setErrorMessage(result.error ?? 'Sign in failed. Please check your email and password.');
      if (result.fieldErrors) setFieldErrors(result.fieldErrors);
      return;
    }

    onAuthenticated(result.data.user);
  };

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
      name: needsInitialOwnerSetup ? name.trim() : undefined,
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
          <p className="text-sm text-steel">
            {needsInitialOwnerSetup
              ? 'Set up the dealer owner account'
              : 'Dealer sign in — Nakuru stock and enquiries'}
          </p>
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

          {needsInitialOwnerSetup ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-3.5 rounded-[8px] bg-bone border border-line">
                <ShieldCheck className="w-5 h-5 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs sm:text-sm text-midnight leading-relaxed">
                  <p className="font-semibold">First-time setup</p>
                  <p className="text-ink-secondary mt-0.5">
                    Create the main owner login for Mutai Motors. Once created, you can sign in
                    with an email one-time passcode or your password.
                  </p>
                </div>
              </div>

              {emailOtpAvailable ? (
                <div
                  role="tablist"
                  aria-label="Choose setup method"
                  className="grid grid-cols-2 gap-2 p-1 rounded-[8px] bg-bone border border-line"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={signInMode === 'password'}
                    onClick={() => switchSignInMode('password')}
                    className={`min-h-[44px] rounded-[6px] px-3 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                      signInMode === 'password'
                        ? 'bg-midnight text-white shadow-rest'
                        : 'text-ink-secondary hover:text-midnight'
                    }`}
                  >
                    Password setup
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={signInMode === 'otp'}
                    onClick={() => switchSignInMode('otp')}
                    className={`min-h-[44px] rounded-[6px] px-3 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                      signInMode === 'otp'
                        ? 'bg-midnight text-white shadow-rest'
                        : 'text-ink-secondary hover:text-midnight'
                    }`}
                  >
                    Email passcode
                  </button>
                </div>
              ) : null}

              {signInMode === 'otp' && emailOtpAvailable ? (
                otpStage === 'request' ? (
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

                    <Input
                      id="setup-otp-name"
                      label="Your full name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Joseph Mutai"
                      className="min-h-[48px] text-base"
                    />

                    <Input
                      id="setup-otp-email"
                      label="Pre-authorised owner email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      error={fieldErrors.email}
                      placeholder="owner@mutaimotors.co.ke"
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
                      {submitting ? 'Sending passcode...' : 'Send 6-digit email passcode'}
                    </Button>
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

                    <Input
                      id="setup-otp-code"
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
                      {submitting ? 'Verifying...' : 'Verify passcode & sign in'}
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
                )
              ) : (
                <form
                  onSubmit={(e) => void handleSetupSubmit(e)}
                  className="space-y-4"
                  data-testid="admin-owner-setup-form"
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

                  <Input
                    id="setup-name"
                    label="Your full name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    error={fieldErrors.name}
                    placeholder="Joseph Mutai"
                    className="min-h-[48px] text-base"
                    required
                  />

                  <Input
                    id="setup-email"
                    label="Email address"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    error={fieldErrors.email}
                    placeholder="joseph@mutaimotors.co.ke"
                    className="min-h-[48px] text-base"
                    required
                  />

                  <div className="space-y-1.5">
                    <label
                      htmlFor="setup-password"
                      className="block text-sm font-medium text-midnight"
                    >
                      Choose a password
                    </label>
                    <div className="relative">
                      <input
                        id="setup-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        className="w-full min-h-[48px] px-3.5 pr-12 rounded-[8px] bg-surface border border-line text-base text-midnight placeholder:text-[#5B6472] focus:outline-none focus:border-midnight"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center text-ink-secondary hover:text-midnight cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <Eye className="w-5 h-5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.password ? (
                      <p className="text-xs text-signal">{fieldErrors.password}</p>
                    ) : (
                      <p className="text-xs text-ink-secondary">
                        Use at least 8 characters — a mix of words and numbers works well.
                      </p>
                    )}
                  </div>

                  <Input
                    id="setup-confirm-password"
                    label="Type the password again"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    error={fieldErrors.confirmPassword}
                    placeholder="Repeat your password"
                    className="min-h-[48px] text-base"
                    required
                  />

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    disabled={submitting}
                    data-testid="admin-setup-submit"
                    className="w-full min-h-[52px] text-base"
                  >
                    {submitting ? 'Creating owner account...' : 'Create owner account'}
                  </Button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 pb-1">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] bg-bone border border-line text-midnight">
                  {signInMode === 'otp' ? (
                    <Mail className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Lock className="w-4 h-4" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <h1 className="font-heading font-semibold text-lg text-midnight leading-tight">
                    Sign in
                  </h1>
                  <p className="text-xs text-ink-secondary">
                    Authorised Mutai Motors owner and staff only
                  </p>
                </div>
              </div>

              {/* Method switcher: Email one-time passcode or Password */}
              <div
                role="tablist"
                aria-label="Sign-in method"
                className="grid grid-cols-2 gap-2 p-1 rounded-[8px] bg-bone border border-line"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={signInMode === 'otp'}
                  data-testid="admin-tab-otp"
                  onClick={() => switchSignInMode('otp')}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-[6px] px-2.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    signInMode === 'otp'
                      ? 'bg-midnight text-white shadow-rest'
                      : 'text-ink-secondary hover:text-midnight'
                  }`}
                >
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>One-time code</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={signInMode === 'password'}
                  data-testid="admin-tab-password"
                  onClick={() => switchSignInMode('password')}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-[6px] px-2.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    signInMode === 'password'
                      ? 'bg-midnight text-white shadow-rest'
                      : 'text-ink-secondary hover:text-midnight'
                  }`}
                >
                  <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Password</span>
                </button>
              </div>

              {signInMode === 'otp' ? (
                otpStage === 'request' ? (
                  <form
                    onSubmit={(e) => void handleRequestOtp(e)}
                    className="space-y-4"
                    data-testid="admin-otp-request-form"
                    noValidate
                  >
                    {cloudflareAccess?.configured ? (
                      <div className="flex items-start gap-2.5 p-3 rounded-[8px] bg-bone border border-line text-xs text-ink-secondary leading-relaxed">
                        <ShieldCheck className="w-4 h-4 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          Cloudflare Zero Trust One-Time PIN is enabled for this workspace, or you
                          can request an email passcode below.
                        </span>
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
                        Note: To send email passcodes, connect <strong>RESEND_API_KEY</strong> or
                        enable Cloudflare Zero Trust One-Time PIN (
                        <strong>CF_ACCESS_TEAM_DOMAIN</strong> &amp; <strong>CF_ACCESS_AUD</strong>
                        ). Password sign-in works immediately.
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
                )
              ) : (
                <form
                  onSubmit={(e) => void handleLoginSubmit(e)}
                  className="space-y-4"
                  data-testid="admin-login-form"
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

                  <Input
                    id="login-email"
                    label="Email address"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    error={fieldErrors.email}
                    placeholder="joseph@mutaimotors.co.ke"
                    className="min-h-[48px] text-base"
                    required
                  />

                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-midnight"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full min-h-[48px] px-3.5 pr-12 rounded-[8px] bg-surface border border-line text-base text-midnight placeholder:text-[#5B6472] focus:outline-none focus:border-midnight"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center text-ink-secondary hover:text-midnight cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <Eye className="w-5 h-5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.password ? (
                      <p className="text-xs text-signal">{fieldErrors.password}</p>
                    ) : null}
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    disabled={submitting}
                    data-testid="admin-login-submit"
                    className="w-full min-h-[52px] text-base"
                  >
                    {submitting ? 'Signing in...' : 'Sign in'}
                  </Button>
                </form>
              )}
            </div>
          )}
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
