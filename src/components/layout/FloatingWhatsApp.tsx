import React, { useState } from 'react';
import { useCarCollections } from '../../lib/car-collections';
import { buildWhatsAppUrl, cn, shouldShowFloatingWhatsApp } from '../../lib/format';
import { useSiteSettings } from '../../lib/live-site-settings';
import { useRouter } from '../../lib/router';
import { nextWhatsAppPulsePhase, type WhatsAppPulsePhase } from '../../lib/scroll-helpers';
import { WhatsAppIcon } from '../ui';

export function FloatingWhatsApp() {
  const { pathname } = useRouter();
  const { settings } = useSiteSettings();
  const { compareSlugs } = useCarCollections();
  const [pulsePhase, setPulsePhase] = useState<WhatsAppPulsePhase>('intro');

  if (!shouldShowFloatingWhatsApp(pathname)) {
    return null;
  }

  const hasCompareBar = compareSlugs.length >= 2;

  return (
    <a
      href={buildWhatsAppUrl(settings.defaultWhatsAppMessage, settings.whatsapp)}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="floating-whatsapp"
      data-pulse-phase={pulsePhase}
      aria-label={`Chat with ${settings.name} on WhatsApp`}
      onMouseEnter={() => setPulsePhase((prev) => nextWhatsAppPulsePhase(prev, 'hover_enter'))}
      onMouseLeave={() => setPulsePhase((prev) => nextWhatsAppPulsePhase(prev, 'hover_leave'))}
      onFocus={() => setPulsePhase((prev) => nextWhatsAppPulsePhase(prev, 'hover_enter'))}
      onBlur={() => setPulsePhase((prev) => nextWhatsAppPulsePhase(prev, 'hover_leave'))}
      className={cn(
        'tactile-btn fixed bottom-[calc(0.875rem+env(safe-area-inset-bottom))] right-[calc(1rem+env(safe-area-inset-right))] sm:bottom-[calc(1.25rem+env(safe-area-inset-bottom))] sm:right-[calc(1.5rem+env(safe-area-inset-right))] z-30 inline-flex items-center justify-center gap-2 w-12 h-12 sm:w-auto sm:min-h-[48px] sm:px-4 rounded-[8px] bg-signal text-white font-sans text-sm font-semibold shadow-hover hover:bg-signal-hover hover:shadow-dark-hover active:scale-95 active:shadow-pressed cursor-pointer',
        hasCompareBar ? '-translate-y-16 sm:-translate-y-20' : 'translate-y-0 hover:-translate-y-1',
      )}
    >
      <span
        aria-hidden="true"
        data-testid="floating-whatsapp-pulse"
        onAnimationEnd={() => setPulsePhase((prev) => nextWhatsAppPulsePhase(prev, 'intro_end'))}
        className={cn(
          'pointer-events-none absolute -inset-0.5 rounded-[11px] border-2 border-signal/65 opacity-0',
          pulsePhase === 'intro' && 'mm-wa-pulse-intro',
          pulsePhase === 'active' && 'mm-wa-pulse-active',
        )}
      />
      <WhatsAppIcon className="relative z-10 w-5 h-5 shrink-0" />
      <span className="relative z-10 hidden sm:inline whitespace-nowrap">WhatsApp</span>
    </a>
  );
}
