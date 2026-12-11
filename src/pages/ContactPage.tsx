import React from 'react';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { siteConfig } from '../config/site.config';
import { buildWhatsAppUrl } from '../lib/format';
import { ButtonLink, Card, Container, SectionHeading, WhatsAppIcon } from '../components/ui';
import { EnquiryForm } from '../components/forms/EnquiryForm';
import { VisitUsSection } from '../components/home/VisitUsSection';

export function ContactPage() {
  return (
    <div className="surface-bone animate-fade-in">
      {/* Dark intro band */}
      <section className="surface-midnight text-bone">
        <Container className="py-12 sm:py-16">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.06em] uppercase text-brass">
              <span className="inline-block w-6 h-[2px] bg-brass" aria-hidden="true" />
              <span>Contact Mutai Motors</span>
            </div>
            <h1 className="font-heading font-bold text-[32px] sm:text-[40px] leading-[1.12] tracking-[-0.025em] text-white">
              Speak directly with Joseph in Nakuru
            </h1>
            <p className="text-base text-steel leading-relaxed">
              Whether you have a question about a car on our yard, need a pro-forma invoice for your
              bank, or want us to source a clean vehicle, send a message or reach us on WhatsApp.
            </p>
          </div>
        </Container>
        <div aria-hidden="true" className="hairline-brass" />
      </section>

      {/* Main grid: Enquiry form + Direct contact details */}
      <section className="surface-bone py-12 sm:py-16">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7">
              <Card padding="lg" className="space-y-6">
                <SectionHeading
                  title="Send us a message"
                  description="Leave your Kenyan phone number and message. We will call you back within a few hours during opening times."
                />
                <EnquiryForm source="contact" submitLabel="Send message" />
              </Card>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <Card padding="lg" className="space-y-6">
                <h2 className="font-heading font-semibold text-lg text-midnight">
                  Fastest ways to reach us
                </h2>

                <div className="space-y-4">
                  <ButtonLink
                    href={buildWhatsAppUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="primary"
                    size="lg"
                    fullWidth
                    leftIcon={<WhatsAppIcon className="w-5 h-5" />}
                  >
                    Chat on WhatsApp
                  </ButtonLink>

                  <ButtonLink
                    href={`tel:${siteConfig.phone}`}
                    variant="dark"
                    size="lg"
                    fullWidth
                    leftIcon={<Phone className="w-4 h-4" />}
                  >
                    Call {siteConfig.phoneDisplay}
                  </ButtonLink>
                </div>

                <dl className="pt-4 border-t border-line space-y-4 text-sm">
                  <div className="flex items-start gap-4">
                    <MapPin className="w-5 h-5 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <dt className="font-medium text-midnight">Showroom location</dt>
                      <dd className="text-ink-secondary">
                        {siteConfig.address}, {siteConfig.country}
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <Clock className="w-5 h-5 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <dt className="font-medium text-midnight">Opening hours</dt>
                      <dd className="text-ink-secondary">{siteConfig.hours.weekdays}</dd>
                      <dd className="text-ink-secondary">{siteConfig.hours.sunday}</dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <Mail className="w-5 h-5 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <dt className="font-medium text-midnight">Email</dt>
                      <dd>
                        <a
                          href={`mailto:${siteConfig.email}`}
                          className="text-midnight underline decoration-line hover:decoration-signal"
                        >
                          {siteConfig.email}
                        </a>
                      </dd>
                    </div>
                  </div>
                </dl>
              </Card>

              <Card padding="md" className="bg-surface border-line space-y-4">
                <h3 className="font-heading font-semibold text-base text-midnight">
                  Want to drive a car before deciding?
                </h3>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  Book a dedicated time slot so we have the vehicle parked out front and ready when
                  you arrive in Nakuru.
                </p>
                <div>
                  <ButtonLink href="/test-drive" variant="secondary" size="sm">
                    Book a test drive
                  </ButtonLink>
                </div>
              </Card>
            </div>
          </div>
        </Container>
      </section>

      <VisitUsSection />
    </div>
  );
}
