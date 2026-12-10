import React, { useEffect, useState } from 'react';
import { Menu, Phone, X, ChevronRight } from 'lucide-react';
import { siteConfig } from '../../config/site.config';
import { buildWhatsAppUrl, cn } from '../../lib/format';
import { AppLink, useRouter } from '../../lib/router';
import { ButtonLink, Container, WhatsAppIcon } from '../ui';

export function Header() {
  const { pathname } = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Lock body scroll and listen for Escape when drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  const whatsAppHref = buildWhatsAppUrl();

  const isActive = (href: string) => {
    if (href === '/cars') {
      return pathname === '/cars' || pathname.startsWith('/cars/');
    }
    return pathname === href;
  };

  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-40 bg-midnight text-white border-b transition-[box-shadow,border-color] duration-200',
          scrolled ? 'border-line-dark shadow-header' : 'border-white/[0.06]',
        )}
      >
        <Container className="h-16 sm:h-[72px] flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand wordmark with Brass accent rule */}
          <AppLink
            href="/"
            className="inline-flex flex-col items-start shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass rounded-[4px]"
          >
            <span className="font-heading font-semibold text-[18px] sm:text-[19px] leading-none tracking-[-0.02em] text-white">
              {siteConfig.name}
            </span>
            <span className="mt-1.5 block w-7 h-[2px] bg-brass" aria-hidden="true" />
          </AppLink>

          {/* Zone 2: Primary navigation links (tablet and desktop) */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-5 lg:gap-7"
          >
            {siteConfig.navLinks.map((link) => {
              const active = isActive(link.href);
              return (
                <AppLink
                  key={link.href}
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative py-2 text-[13.5px] lg:text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass rounded-[4px]',
                    active ? 'text-white' : 'text-bone/80 hover:text-white',
                  )}
                >
                  {link.label}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute left-0 right-0 bottom-0 h-[2px] transition-opacity duration-150',
                      active ? 'bg-brass opacity-100' : 'bg-bone/40 opacity-0',
                    )}
                  />
                </AppLink>
              );
            })}
          </nav>

          {/* Zone 3: Primary action (desktop/tablet) or menu trigger (mobile) */}
          <div className="flex items-center shrink-0">
            <div className="hidden md:flex">
              <ButtonLink
                href={whatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                variant="primary"
                size="sm"
                leftIcon={<WhatsAppIcon className="w-4 h-4" />}
              >
                WhatsApp us
              </ButtonLink>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation-drawer"
              className="md:hidden inline-flex items-center justify-center w-11 h-11 -mr-1.5 rounded-[8px] text-bone hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass cursor-pointer"
            >
              <Menu className="w-6 h-6" aria-hidden="true" />
            </button>
          </div>
        </Container>
      </header>

      {/* Mobile full-height slide-out navigation panel */}
      <div
        id="mobile-navigation-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Site navigation"
        aria-hidden={!mobileMenuOpen}
        className={cn(
          'fixed inset-0 z-50 md:hidden transition-[opacity,visibility] duration-200',
          mobileMenuOpen
            ? 'opacity-100 visible pointer-events-auto'
            : 'opacity-0 invisible pointer-events-none',
        )}
      >
        <div
          className="absolute inset-0 bg-midnight/75"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />

        <div
          className={cn(
            'absolute top-0 right-0 bottom-0 w-[86vw] max-w-[340px] bg-midnight text-white border-l border-line-dark flex flex-col transition-transform duration-200 ease-out',
            mobileMenuOpen ? 'translate-x-0' : 'translate-x-full',
          )}
        >
          <div className="h-16 px-5 flex items-center justify-between border-b border-line-dark shrink-0">
            <AppLink
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex flex-col items-start"
            >
              <span className="font-heading font-semibold text-lg leading-none tracking-[-0.02em] text-white">
                {siteConfig.name}
              </span>
              <span className="mt-1.5 block w-7 h-[2px] bg-brass" aria-hidden="true" />
            </AppLink>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="inline-flex items-center justify-center w-11 h-11 -mr-1.5 rounded-[8px] text-bone hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass cursor-pointer"
            >
              <X className="w-6 h-6" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Mobile navigation" className="flex-1 overflow-y-auto px-5 py-4">
            <ul className="divide-y divide-line-dark/80">
              {siteConfig.navLinks.map((link) => {
                const active = isActive(link.href);
                return (
                  <li key={link.href}>
                    <AppLink
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'min-h-[56px] py-3 flex items-center justify-between font-heading text-[17px] font-medium transition-colors',
                        active ? 'text-white' : 'text-bone/85 hover:text-white',
                      )}
                    >
                      <span className="flex items-center gap-3">
                        {active ? (
                          <span className="w-1.5 h-5 bg-brass rounded-[2px]" aria-hidden="true" />
                        ) : null}
                        <span>{link.label}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-steel" aria-hidden="true" />
                    </AppLink>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="p-5 border-t border-line-dark bg-graphite/60 space-y-3 shrink-0">
            <ButtonLink
              href={whatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              variant="primary"
              size="lg"
              fullWidth
              leftIcon={<WhatsAppIcon className="w-4 h-4" />}
            >
              WhatsApp us
            </ButtonLink>

            <ButtonLink
              href={`tel:${siteConfig.phone}`}
              variant="secondary"
              tone="dark"
              size="lg"
              fullWidth
              leftIcon={<Phone className="w-4 h-4" />}
            >
              Call {siteConfig.phoneDisplay}
            </ButtonLink>
          </div>
        </div>
      </div>
    </>
  );
}
