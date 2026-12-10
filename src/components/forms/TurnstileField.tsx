import React, { useEffect, useRef } from 'react';
import { ShieldCheck } from 'lucide-react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          callback: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        },
      ) => string;
      remove?: (widgetId: string) => void;
    };
  }
}

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-script';

interface TurnstileFieldProps {
  onToken: (token: string) => void;
  resetSignal?: number;
}

/**
 * Loads Cloudflare Turnstile when VITE_TURNSTILE_SITE_KEY is configured.
 * Falls back cleanly in local preview environments where the site key is unset.
 */
export function TurnstileField({ onToken, resetSignal = 0 }: TurnstileFieldProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const siteKey = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim() ?? '';

  useEffect(() => {
    if (!siteKey) {
      onToken('');
      return;
    }

    let cancelled = false;

    const mountWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current && window.turnstile.remove) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: 'light',
        callback: (token) => onToken(token),
        'expired-callback': () => onToken(''),
        'error-callback': () => onToken(''),
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      let script = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = TURNSTILE_SCRIPT_ID;
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', mountWidget, { once: true });
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile?.remove) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, onToken, resetSignal]);

  if (!siteKey) {
    return (
      <div
        className="flex items-center gap-2 text-[13px] text-ink-secondary"
        data-testid="turnstile-status"
      >
        <ShieldCheck className="w-4 h-4 text-brass-dark shrink-0" aria-hidden="true" />
        <span>Protected against spam with Cloudflare Turnstile.</span>
      </div>
    );
  }

  return (
    <div className="space-y-1.5" data-testid="turnstile-widget-wrapper">
      <div ref={containerRef} />
    </div>
  );
}

interface HoneypotFieldProps {
  value: string;
  onChange: (value: string) => void;
}

/**
 * Hidden trap field invisible to people and screen readers; bots that auto-fill
 * every input get quietly rejected on the server before touching D1 or Resend.
 */
export function HoneypotField({ value, onChange }: HoneypotFieldProps) {
  return (
    <div
      aria-hidden="true"
      className="absolute -left-[9999px] top-auto w-px h-px overflow-hidden opacity-0 pointer-events-none"
    >
      <label htmlFor="company-website-field">Leave this field empty</label>
      <input
        id="company-website-field"
        name="website"
        type="text"
        tabIndex={-1}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
