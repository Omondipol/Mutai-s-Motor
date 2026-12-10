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
        'fixed right-4 sm:right-6 z-30 inline-flex items-center justify-center gap-2 w-12 h-12 sm:w-auto sm:min-h-[48px] sm:px-5 rounded-[8px] bg-signal text-white font-sans text-sm font-medium shadow-card-hover hover:bg-signal-hover hover:-translate-y-0.5 active:translate-y-0 transition-[bottom,background-color,transform,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal',
        hasCompareBar ? 'bottom-20 sm:bottom-24' : 'bottom-4 sm:bottom-6',
      )}
    >
      <WhatsAppIcon className="w-5 h-5 shrink-0" />
      <span className="hidden sm:inline whitespace-nowrap">WhatsApp</span>
    </a>
  );
}
