import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import {
  loginAdmin,
  setupInitialOwner,
  type AdminUserInfo,
} from '../../lib/admin-api';
import { AppLink } from '../../lib/router';
import { Button, Card, Input } from '../ui';
import { useAdminNoIndexMeta } from './AdminLayout';

interface AdminAuthScreenProps {
  needsInitialOwnerSetup: boolean;
  onAuthenticated: (user: AdminUserInfo) => void;
}

export function AdminAuthScreen({
  needsInitialOwnerSetup,
  onAuthenticated,
}: AdminAuthScreenProps) {
  useAdminNoIndexMeta(
    needsInitialOwnerSetup
      ? 'Create Owner Account | Mutai Motors Admin'
      : 'Sign In | Mutai Motors Admin',
  );

  const [name, setName] = useState('Joseph Mutai');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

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
          {needsInitialOwnerSetup ? (
            <form
              onSubmit={(e) => void handleSetupSubmit(e)}
              className="space-y-4"
              data-testid="admin-owner-setup-form"
              noValidate
            >
              <div className="flex items-start gap-3 p-3.5 rounded-[8px] bg-bone border border-line">
                <ShieldCheck className="w-5 h-5 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs sm:text-sm text-midnight leading-relaxed">
                  <p className="font-semibold">First-time setup</p>
                  <p className="text-ink-secondary mt-0.5">
                    Create the main owner login for Joseph Mutai. Once created, this setup form
                    locks automatically.
                  </p>
                </div>
              </div>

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
          ) : (
            <form
              onSubmit={(e) => void handleLoginSubmit(e)}
              className="space-y-4"
              data-testid="admin-login-form"
              noValidate
            >
              <div className="flex items-center gap-2.5 pb-1">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] bg-bone border border-line text-midnight">
                  <Lock className="w-4 h-4" aria-hidden="true" />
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
        </Card>

        <div className="text-center">
          <AppLink
            href="/"
            className="text-sm text-steel hover:text-white underline underline-offset-4 transition-colors"
          >
            Back to Mutai Motors website
          </AppLink>
        </div>
      </div>
    </div>
  );
}
