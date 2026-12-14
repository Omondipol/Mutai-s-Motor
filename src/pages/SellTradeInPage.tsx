import React from 'react';
import { Camera, CheckCircle2, Phone } from 'lucide-react';
import { buildWhatsAppUrl } from '../lib/format';
import { useSiteSettings } from '../lib/live-site-settings';
import { ButtonLink, Card, Container, SectionHeading, WhatsAppIcon } from '../components/ui';
import { SellTradeInForm } from '../components/forms/SellTradeInForm';

export function SellTradeInPage() {
  const { settings } = useSiteSettings();
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  const whatsAppValuationHref = buildWhatsAppUrl(
    `Hello ${ownerFirst}, I would like to sell or trade in my car with ${settings.name} in ${settings.city}.`,
    settings.whatsapp,
  );

  return (
    <div className="surface-bone pb-16">
      <section className="surface-midnight text-bone">
        <Container className="py-12 sm:py-16">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.06em] uppercase text-brass">
              <span className="inline-block w-6 h-[2px] bg-brass" aria-hidden="true" />
              <span>Sell or Trade In</span>
            </div>
            <h1 className="font-heading font-bold text-[32px] sm:text-[40px] leading-[1.12] tracking-[-0.025em] text-white">
              Get an honest {settings.city} valuation for your car
            </h1>
            <p className="text-base text-steel leading-relaxed">
              Upgrading to another vehicle on our yard or selling outright? Share your car&apos;s
              details and up to six photos below. {ownerFirst} reviews every submission personally.
            </p>
          </div>
        </Container>
        <div aria-hidden="true" className="hairline-brass" />
      </section>

      <section className="py-12 sm:py-16">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7">
              <Card padding="lg" className="space-y-6">
                <SectionHeading
                  title="Tell us about your vehicle"
                  description="We buy clean, accident-free Kenyan-registered cars with genuine logbooks and clear ownership."
                />
                <SellTradeInForm />
              </Card>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <Card padding="lg" className="space-y-4">
                <h2 className="font-heading font-semibold text-lg text-midnight">
                  How selling or trading in works
                </h2>
                <ul className="space-y-4 text-sm text-ink-secondary">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1E7A4C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong className="text-midnight">Initial phone valuation:</strong> We call
                      you within a few hours during opening times with a realistic guide figure.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1E7A4C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong className="text-midnight">Physical check in {settings.city}:</strong> Bring the
                      car and original logbook to our yard for a straightforward 30-minute
                      inspection.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1E7A4C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong className="text-midnight">Same-day settlement:</strong> Apply the
                      agreed value towards your next car or receive bank transfer payment once NTSA
                      TIMS transfer is initiated.
                    </span>
                  </li>
                </ul>
              </Card>

              <Card padding="lg" className="space-y-4">
                <div className="flex items-center gap-3">
                  <Camera className="w-5 h-5 text-brass-dark shrink-0" aria-hidden="true" />
                  <h3 className="font-heading font-semibold text-base text-midnight">
                    Prefer sending photos on WhatsApp?
                  </h3>
                </div>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  You can also send your registration plate, mileage, and a few walk-around photos
                  directly to {ownerFirst} on WhatsApp.
                </p>
                <div className="space-y-4">
                  <ButtonLink
                    href={whatsAppValuationHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="primary"
                    size="lg"
                    fullWidth
                    leftIcon={<WhatsAppIcon className="w-4 h-4" />}
                  >
                    Send car details on WhatsApp
                  </ButtonLink>
                  <ButtonLink
                    href={`tel:${settings.phone}`}
                    variant="secondary"
                    size="lg"
                    fullWidth
                    leftIcon={<Phone className="w-4 h-4" />}
                  >
                    Call {settings.phoneDisplay}
                  </ButtonLink>
                </div>
              </Card>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
