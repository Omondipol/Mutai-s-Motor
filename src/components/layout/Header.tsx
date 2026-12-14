import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronRight, Menu, Phone, X } from 'lucide-react';
import { siteConfig } from '../../config/site.config';
import { buildWhatsAppUrl, cn } from '../../lib/format';
import { useSiteSettings } from '../../lib/live-site-settings';
import { AppLink, useRouter } from '../../lib/router';
import { computeHeaderScrollState } from '../../lib/scroll-helpers';
import { ButtonLink, Container, WhatsAppIcon } from '../ui';

interface ActiveIndicatorState {
  left: number;
  width: number;
  visible: boolean;
  animate: boolean;
}

export function Header() {
  const { pathname } = useRouter();
  const { settings } = useSiteSettings();
  const [condensed, setCondensed] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const lastScrollYRef = useRef(0);
  const hiddenRef = useRef(false);
  const menuOpenRef = useRef(false);
  menuOpenRef.current = mobileMenuOpen;

  const navRef = useRef<HTMLElement | null>(null);
  const hasMeasuredRef = useRef(false);
  const [indicator, setIndicator] = useState<ActiveIndicatorState>({
    left: 0,
    width: 0,
    visible: false,
    animate: false,
  });

  const isActive = useCallback(
    (href: string) => {
      if (href === '/cars') {
        return pathname === '/cars' || pathname.startsWith('/cars/');
      }
      return pathname === href;
    },
    [pathname],
  );

  const activeIndex = siteConfig.navLinks.findIndex((link) => isActive(link.href));

  // Scroll listener for condense (blur + shadow) and hide-on-down / return-on-up
  useEffect(() => {
    lastScrollYRef.current = Math.max(0, window.scrollY);
    let rafId = 0;

    const applyScrollState = () => {
      rafId = 0;
      const currentY = Math.max(0, window.scrollY);
      const next = computeHeaderScrollState({
        scrollY: currentY,
        previousScrollY: lastScrollYRef.current,
        currentlyHidden: hiddenRef.current,
        menuOpen: menuOpenRef.current,
      });

      lastScrollYRef.current = currentY;
      hiddenRef.current = next.hidden;
      setCondensed(next.condensed);
      setHidden(next.hidden);
    };

    const scheduleScrollUpdate = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(applyScrollState);
    };

    applyScrollState();
    window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleScrollUpdate);
    };
  }, []);

  // Ensure header reappears cleanly whenever mobile drawer opens or route changes
  useEffect(() => {
    if (mobileMenuOpen) {
      hiddenRef.current = false;
      setHidden(false);
    }
  }, [mobileMenuOpen]);

  useEffect(() => {
    setMobileMenuOpen(false);
    hiddenRef.current = false;
    setHidden(false);
  }, [pathname]);

  // Measure and animate desktop active-page brass indicator
  const measureActiveIndicator = useCallback((shouldAnimate: boolean) => {
    const navEl = navRef.current;
    const links = navEl ? navEl.querySelectorAll<HTMLAnchorElement>('[data-nav-link]') : null;
    const activeEl = activeIndex >= 0 && links ? links[activeIndex] ?? null : null;
    if (!activeEl) {
      setIndicator((prev) => ({
        ...prev,
        visible: false,
        animate: shouldAnimate,
      }));
      return;
    }

    setIndicator({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
      visible: true,
      animate: shouldAnimate,
    });
  }, [activeIndex]);

  useLayoutEffect(() => {
    const shouldAnimate = hasMeasuredRef.current;
    measureActiveIndicator(shouldAnimate);
    if (!hasMeasuredRef.current) {
      hasMeasuredRef.current = true;
    }
  }, [measureActiveIndicator, condensed]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measureActiveIndicator(false));
    observer.observe(navEl);
    return () => observer.disconnect();
  }, [measureActiveIndicator]);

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

  const whatsAppHref = buildWhatsAppUrl(settings.defaultWhatsAppMessage, settings.whatsapp);

  return (
    <>
      {/* Layout spacer matching rest header height + top notch safe-area so condensing/hiding never shifts page content */}
      <div
        aria-hidden="true"
        className="h-[calc(4rem+env(safe-area-inset-top))] sm:h-[calc(4.5rem+env(safe-area-inset-top))] bg-midnight shrink-0"
      />

      <header
        data-condensed={condensed ? 'true' : 'false'}
        data-hidden={hidden ? 'true' : 'false'}
        className={cn(
          'mm-header fixed top-0 inset-x-0 z-40 text-white border-b pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]',
          condensed ? 'border-brass/25 shadow-header' : 'border-white/[0.06]',
          hidden && 'mm-header-hidden',
        )}
      >
        {/* Solid dark top surface + translucent blurred scrolled surface */}
        <span
          aria-hidden="true"
          className={cn(
            'mm-header-blur-layer pointer-events-none absolute inset-0 bg-midnight',
            condensed ? 'opacity-0' : 'opacity-100',
          )}
        />
        <span
          aria-hidden="true"
          className={cn(
            'mm-header-blur-layer pointer-events-none absolute inset-0 bg-midnight/85 backdrop-blur-md',
            condensed ? 'opacity-100' : 'opacity-0',
          )}
        />

        <Container
          className={cn(
            'mm-header-inner relative z-[1] flex items-center justify-between gap-4 lg:gap-8',
            condensed ? 'h-14 sm:h-[58px]' : 'h-16 sm:h-[72px]',
          )}
        >
          {/* Zone 1: Brand wordmark with Brass accent rule */}
          <AppLink
            href="/"
            aria-current={pathname === '/' ? 'page' : undefined}
            className={cn(
              'inline-flex flex-col items-start shrink-0 whitespace-nowrap origin-left transition-transform duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass rounded-[4px]',
              condensed ? 'scale-[0.94]' : 'scale-100',
            )}
          >
            <span className="font-heading font-semibold text-[18px] sm:text-[19px] leading-none tracking-[-0.02em] text-white">
              {settings.name}
            </span>
            <span
              className={cn(
                'mt-1.5 block h-[2px] bg-brass transition-transform duration-250 origin-left',
                pathname === '/' ? 'w-9 scale-x-100' : 'w-7 scale-x-90',
              )}
              aria-hidden="true"
            />
          </AppLink>

          {/* Zone 2: Primary navigation links (tablet and desktop) */}
          <nav
            ref={navRef}
            aria-label="Primary"
            className="hidden md:flex relative items-center gap-5 lg:gap-7"
          >
            {siteConfig.navLinks.map((link) => {
              const active = isActive(link.href);
              return (
                <AppLink
                  key={link.href}
                  data-nav-link=""
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'mm-nav-link group relative py-2 text-[13.5px] lg:text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass rounded-[4px]',
                    active ? 'text-white' : 'text-bone/80 hover:text-white',
                  )}
                >
                  {link.label}
                  {/* Hover brass underline that slides in from the left */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 right-0 bottom-0.5 h-[2px] overflow-hidden rounded-full"
                  >
                    <span
                      className={cn(
                        'mm-nav-brass-line block w-full h-full bg-brass/90',
                        active && 'hidden',
                      )}
                    />
                  </span>
                </AppLink>
              );
            })}

            {/* Smooth gliding active-page brass indicator */}
            <span
              aria-hidden="true"
              data-testid="desktop-active-indicator"
              style={{
                transform: `translate3d(${indicator.left}px, 0, 0) scaleX(${indicator.visible ? indicator.width : 0})`,
                opacity: indicator.visible ? 1 : 0,
              }}
              className={cn(
                'pointer-events-none absolute bottom-0.5 left-0 w-[1px] h-[2px] rounded-full bg-brass origin-left',
                indicator.animate &&
                  'transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
              )}
            />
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
              className="md:hidden tactile-btn tactile-btn-dark inline-flex items-center justify-center w-11 h-11 -mr-1.5 rounded-[8px] text-bone hover:text-white hover:bg-white/10 active:scale-95 cursor-pointer"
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
          'fixed inset-0 z-50 md:hidden',
          mobileMenuOpen
            ? 'visible pointer-events-auto'
            : 'invisible pointer-events-none transition-[visibility] duration-0 delay-300',
        )}
      >
        {/* Dimmed blurred backdrop */}
        <div
          className={cn(
            'absolute inset-0 bg-midnight/70 backdrop-blur-sm transition-opacity duration-300 ease-out',
            mobileMenuOpen ? 'opacity-100' : 'opacity-0',
          )}
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />

        {/* Spring-eased sliding panel (with right edge bleed so overshoot never reveals a gap) */}
        <div
          className={cn(
            'absolute top-0 right-0 bottom-0 w-[86vw] max-w-[340px] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pr-[env(safe-area-inset-right)] bg-midnight text-white border-l border-line-dark shadow-2xl flex flex-col after:content-[""] after:absolute after:top-0 after:bottom-0 after:left-full after:w-8 after:bg-midnight',
            mobileMenuOpen
              ? 'mm-drawer-panel-open translate-x-0'
              : 'mm-drawer-panel translate-x-full',
          )}
        >
          <div className="h-16 px-5 flex items-center justify-between border-b border-line-dark shrink-0">
            <AppLink
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex flex-col items-start"
            >
              <span className="font-heading font-semibold text-lg leading-none tracking-[-0.02em] text-white">
                {settings.name}
              </span>
              <span className="mt-1.5 block w-7 h-[2px] bg-brass" aria-hidden="true" />
            </AppLink>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="tactile-btn tactile-btn-dark inline-flex items-center justify-center w-11 h-11 -mr-1.5 rounded-[8px] text-bone hover:text-white hover:bg-white/10 active:scale-95 cursor-pointer"
            >
              <X className="w-6 h-6" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Mobile navigation" className="flex-1 overflow-y-auto px-5 py-4">
            <ul className="divide-y divide-line-dark/80">
              {siteConfig.navLinks.map((link, index) => {
                const active = isActive(link.href);
                return (
                  <li
                    key={link.href}
                    style={{
                      transitionDelay: mobileMenuOpen ? `${75 + index * 55}ms` : '0ms',
                    }}
                    className={cn(
                      'mm-drawer-item',
                      mobileMenuOpen ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-5',
                    )}
                  >
                    <AppLink
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'min-h-[56px] py-3 px-2 -mx-2 rounded-[6px] flex items-center justify-between font-heading text-[17px] font-medium transition-colors duration-150',
                        active
                          ? 'text-white bg-white/[0.06]'
                          : 'text-bone/85 hover:text-white hover:bg-white/[0.03]',
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={cn(
                            'w-1.5 h-5 bg-brass rounded-[2px] transition-[transform,opacity] duration-200 origin-center',
                            active ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-50 w-0 -mr-3',
                          )}
                          aria-hidden="true"
                        />
                        <span>{link.label}</span>
                      </span>
                      <ChevronRight
                        className={cn('w-4 h-4', active ? 'text-brass' : 'text-steel')}
                        aria-hidden="true"
                      />
                    </AppLink>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div
            style={{
              transitionDelay: mobileMenuOpen ? '360ms' : '0ms',
            }}
            className={cn(
              'mm-drawer-item p-5 border-t border-line-dark bg-graphite/60 space-y-3 shrink-0',
              mobileMenuOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3',
            )}
          >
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
              href={`tel:${settings.phone}`}
              variant="secondary"
              tone="dark"
              size="lg"
              fullWidth
              leftIcon={<Phone className="w-4 h-4" />}
            >
              Call {settings.phoneDisplay}
            </ButtonLink>
          </div>
        </div>
      </div>
    </>
  );
}
