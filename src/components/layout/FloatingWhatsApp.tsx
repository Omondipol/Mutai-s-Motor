import React from 'react';
import { buildWhatsAppUrl, shouldShowFloatingWhatsApp } from '../../lib/format';
import { useRouter } from '../../lib/router';
import { WhatsAppIcon } from '../ui';

export function FloatingWhatsApp() {
  const { pathname } = useRouter();

  if (!shouldShowFloatingWhatsApp(pathname)) {
    return null;
  }

  return (
    <a
      href={buildWhatsAppUrl()}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="floating-whatsapp"
      aria-label="Chat with Mutai Motors on WhatsApp"
      className="fixed bottom-5 right-4 sm:bottom-6 sm:right-6 z-30 inline-flex items-center gap-2 min-h-[48px] px-4 sm:px-5 rounded-[8px] bg-signal text-white font-sans text-sm font-medium shadow-card-hover hover:bg-signal-hover hover:-translate-y-0.5 active:translate-y-0 transition-[background-color,transform,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
    >
      <WhatsAppIcon className="w-5 h-5 shrink-0" />
      <span className="whitespace-nowrap">WhatsApp</span>
    </a>
  );
}
