import React from 'react';
import { useCarCollections } from '../../lib/car-collections';
import { buildWhatsAppUrl, cn, shouldShowFloatingWhatsApp } from '../../lib/format';
import { useRouter } from '../../lib/router';
import { WhatsAppIcon } from '../ui';

export function FloatingWhatsApp() {
  const { pathname } = useRouter();
  const { compareSlugs } = useCarCollections();

  if (!shouldShowFloatingWhatsApp(pathname)) {
    return null;
  }

  const hasCompareBar = compareSlugs.length >= 2;

  return (
    <a
      href={buildWhatsAppUrl()}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="floating-whatsapp"
      aria-label="Chat with Mutai Motors on WhatsApp"
      className={cn(
        'tactile-btn fixed bottom-3.5 right-3.5 sm:bottom-5 sm:right-5 z-30 inline-flex items-center justify-center gap-2 w-11 h-11 sm:w-auto sm:min-h-[48px] sm:px-4 rounded-[8px] bg-signal text-white font-sans text-sm font-semibold shadow-hover hover:bg-signal-hover hover:shadow-dark-hover active:scale-95 active:shadow-pressed cursor-pointer',
        hasCompareBar ? '-translate-y-16 sm:-translate-y-20' : 'translate-y-0 hover:-translate-y-1',
      )}
    >
      <WhatsAppIcon className="w-5 h-5 shrink-0" />
      <span className="hidden sm:inline whitespace-nowrap">WhatsApp</span>
    </a>
  );
}
