import React from 'react';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { siteConfig } from '../../config/site.config';
import { buildWhatsAppUrl } from '../../lib/format';
import { useSiteSettings } from '../../lib/live-site-settings';
import { AppLink } from '../../lib/router';
import { isSafeHttpUrl } from '../../lib/site-settings-schema';
import { Container, SocialIcon, WhatsAppIcon } from '../ui';

export function Footer() {
  const { settings } = useSiteSettings();
  const year = new Date().getFullYear();
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  const whatsAppHref = buildWhatsAppUrl(settings.defaultWhatsAppMessage, settings.whatsapp);
  const validSocialLinks = settings.socialLinks.filter((social) => isSafeHttpUrl(social.href));

  return (
    <footer className="surface-midnight text-bone">
      <div aria-hidden="true" className="hairline-brass" />
      <Container className="pt-12 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pt-16 sm:pb-[calc(4rem+env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Column 1: About blurb & social icons */}
          <div className="space-y-4">
            <AppLink href="/" className="inline-flex flex-col items-start justify-center min-h-[44px]">
              <span className="font-heading font-semibold text-xl leading-none tracking-[-0.02em] text-white">
                {settings.name}
              </span>
              <span className="mt-2 block w-8 h-[2px] bg-brass" aria-hidden="true" />
            </AppLink>

            <p className="text-sm leading-relaxed text-steel">{settings.aboutBlurb}</p>

            {validSocialLinks.length > 0 ? (
              <div className="flex items-center gap-2.5 pt-2">
                {validSocialLinks.map((social) => (
                  <a
                    key={social.name}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${settings.name} on ${social.name}`}
                    className="tactile-btn tactile-btn-dark inline-flex items-center justify-center w-11 h-11 rounded-[8px] bg-graphite border border-line-dark text-bone shadow-dark-rest hover:text-white hover:border-brass/60 hover:-translate-y-0.5 hover:shadow-dark-hover active:translate-y-px active:scale-95 active:shadow-pressed"
                  >
                    <SocialIcon name={social.name} className="w-4 h-4" />
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          {/* Column 2: Quick links */}
          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-white tracking-[0.02em]">
              Quick links
            </h2>
            <ul className="space-y-0.5">
              {siteConfig.navLinks.map((link) => (
                <li key={link.href}>
                  <AppLink
                    href={link.href}
                    className="inline-flex items-center min-w-[44px] min-h-[44px] lg:min-h-[36px] py-1.5 text-sm text-steel hover:text-white"
                  >
                    {link.label}
                  </AppLink>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Contact details with tap-to-call and tap-to-WhatsApp */}
          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-white tracking-[0.02em]">
              Contact
            </h2>
            <ul className="space-y-1 text-sm">
              <li>
                <a
                  href={`tel:${settings.phone}`}
                  className="inline-flex items-center gap-2.5 min-h-[44px] lg:min-h-[36px] py-1.5 text-bone hover:text-white"
                >
                  <Phone className="w-4 h-4 text-brass shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">{settings.phoneDisplay}</span>
                </a>
              </li>
              <li>
                <a
                  href={whatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 min-h-[44px] lg:min-h-[36px] py-1.5 text-bone hover:text-white"
                >
                  <WhatsAppIcon className="w-4 h-4 text-signal shrink-0" />
                  <span>WhatsApp {ownerFirst} directly</span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${settings.email}`}
                  className="inline-flex items-center gap-2.5 min-h-[44px] lg:min-h-[36px] py-1.5 text-steel hover:text-white break-all"
                >
                  <Mail className="w-4 h-4 text-steel shrink-0" aria-hidden="true" />
                  <span>{settings.email}</span>
                </a>
              </li>
              <li className="flex items-start gap-2.5 pt-0.5 text-steel">
                <MapPin className="w-4 h-4 text-steel shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {settings.address}, {settings.country}
                </span>
              </li>
            </ul>
          </div>

          {/* Column 4: Opening hours */}
          <div className="space-y-4">
            <h2 className="font-heading text-sm font-semibold text-white tracking-[0.02em]">
              Opening hours
            </h2>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5 text-bone">
                <Clock className="w-4 h-4 text-brass shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p>{settings.hours.weekdays}</p>
                  <p className="text-steel">{settings.hours.sunday}</p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-steel pt-1">
                Karibu anytime. Driving in from Nairobi, Naivasha, or Eldoret? Send a quick
                WhatsApp message first so we pull the car out front for you.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom trust line, legal links & copyright */}
        <div className="mt-12 pt-6 border-t border-line-dark flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 text-xs text-steel">
          <p className="leading-relaxed">{settings.trustLine}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 shrink-0">
            <nav aria-label="Legal" className="flex items-center gap-4">
              <AppLink
                href="/privacy"
                className="inline-flex items-center min-h-[36px] text-steel hover:text-white underline decoration-line-dark hover:decoration-brass"
              >
                Privacy Policy
              </AppLink>
              <AppLink
                href="/terms"
                className="inline-flex items-center min-h-[36px] text-steel hover:text-white underline decoration-line-dark hover:decoration-brass"
              >
                Terms of Use
              </AppLink>
            </nav>
            <p className="shrink-0">
              &copy; {year} {settings.name}. All rights reserved.
            </p>
          </div>
        </div>
      </Container>
    </footer>
  );
}
