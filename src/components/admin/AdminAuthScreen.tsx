import React from 'react';
import { AlertCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import type { AdminAuthStatus } from '../../lib/admin-api';
import { AppLink } from '../../lib/router';
import { Button, Card } from '../ui';
import { useAdminNoIndexMeta } from './AdminLayout';

interface AdminAuthScreenProps {
  cloudflareAccess?: AdminAuthStatus['cloudflareAccess'];
  onRetryCheck: () => void;
}

export function AdminAuthScreen({
  cloudflareAccess,
  onRetryCheck,
}: AdminAuthScreenProps) {
  useAdminNoIndexMeta('Sign In | Mutai Motors Admin');

  const handleOpenCloudflareWindow = () => {
    const redirectTarget = `${window.location.pathname}${window.location.search}`;
    window.location.assign(
      `/cdn-cgi/access/login?redirect_url=${encodeURIComponent(redirectTarget)}`,
    );
  };

  React.useEffect(() => {
    if (!cloudflareAccess?.configured || cloudflareAccess.unauthorizedEmail) return;
    if (typeof window === 'undefined') return;
    const host = window.location.hostname.toLowerCase();
    const isNonCloudflarePreview =
      host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app');
    if (isNonCloudflarePreview) return;

    const guardKey = 'mm_cf_redirect_once';
    if (window.sessionStorage.getItem(guardKey)) return;
    window.sessionStorage.setItem(guardKey, '1');
    const redirectTarget = `${window.location.pathname}${window.location.search}`;
    window.location.assign(
      `/cdn-cgi/access/login?redirect_url=${encodeURIComponent(redirectTarget)}`,
    );
  }, [cloudflareAccess?.configured, cloudflareAccess?.unauthorizedEmail]);

  const validLogoutUrl =
    cloudflareAccess?.logoutUrl &&
    /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com\/cdn-cgi\/access\/logout$/.test(
      cloudflareAccess.logoutUrl,
    )
      ? cloudflareAccess.logoutUrl
      : null;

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
          <p className="text-sm text-steel">Dealer admin — Nakuru stock and enquiries</p>
        </div>

        <Card
          className="p-6 sm:p-7 bg-surface text-midnight border-line space-y-5"
          data-testid="admin-cloudflare-gate"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-[8px] bg-bone border border-line text-brass-dark shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-heading font-semibold text-lg text-midnight leading-tight">
                Cloudflare One-Time PIN
              </h1>
              <p className="text-xs text-ink-secondary">
                Sign in using Cloudflare Zero Trust
              </p>
            </div>
          </div>

          {cloudflareAccess?.unauthorizedEmail ? (
            <>
              <div
                role="alert"
                data-testid="admin-auth-error"
                className="flex items-start gap-2.5 p-3.5 rounded-[8px] bg-signal/10 border border-signal/30 text-sm text-signal"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Cloudflare verified <strong>{cloudflareAccess.unauthorizedEmail}</strong>, which is
                  not listed under Mutai Motors owner or staff yet.
                </span>
              </div>

              {validLogoutUrl ? (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onClick={() => window.location.assign(validLogoutUrl)}
                  className="w-full min-h-[48px] text-base"
                >
                  Switch Cloudflare email
                </Button>
              ) : null}
            </>
          ) : cloudflareAccess?.configured ? (
            <>
              <p className="text-sm text-ink-secondary leading-relaxed">
                This admin area uses Cloudflare Zero Trust One-Time PIN. Continue below to open the
                Cloudflare passcode window.
              </p>

              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={handleOpenCloudflareWindow}
                data-testid="admin-cloudflare-signin-btn"
                className="w-full min-h-[52px] text-base"
              >
                Continue with Cloudflare One-Time PIN
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm text-ink-secondary leading-relaxed">
                Mutai Motors admin opens automatically once Cloudflare Zero Trust pops its One-Time
                PIN window and passes your verified session.
              </p>

              <div className="rounded-[8px] bg-bone border border-line p-3.5 text-xs text-ink-secondary leading-relaxed space-y-1">
                <p className="font-medium text-midnight">Cloudflare Worker settings</p>
                <p>
                  Ensure <strong>CF_ACCESS_TEAM_DOMAIN</strong> and <strong>CF_ACCESS_AUD</strong>{' '}
                  from your Cloudflare Zero Trust dashboard are saved in your Worker environment
                  variables so Cloudflare&apos;s popup verifies automatically.
                </p>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="lg"
                fullWidth
                leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
                onClick={onRetryCheck}
                data-testid="admin-cloudflare-retry-btn"
                className="min-h-[48px] text-base"
              >
                Check Cloudflare session
              </Button>
            </>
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
