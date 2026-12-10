import React from 'react';
import { ArrowRight, CheckCircle2, Phone } from 'lucide-react';
import { featuredCarPlaceholders } from '../data/featuredCars';
import { siteConfig } from '../config/site.config';
import { buildWhatsAppUrl } from '../lib/format';
import { FeaturedCarCard } from '../components/cars/FeaturedCarCard';
import { ButtonLink, Card, Container, SectionHeading, WhatsAppIcon } from '../components/ui';

export function HomeShellPage() {
  return (
    <div className="animate-fade-in">
      {/* Midnight Hero */}
      <section className="bg-midnight text-white py-14 sm:py-20 lg:py-24 border-b border-line-dark">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.04em] text-brass">
                <span className="inline-block w-6 h-[2px] bg-brass" aria-hidden="true" />
                <span>Nakuru, Kenya</span>
              </div>

              <h1 className="font-heading font-semibold text-[32px] sm:text-[42px] lg:text-[48px] leading-[1.12] tracking-[-0.02em] text-white">
                Clean, inspected cars in Nakuru without the guesswork.
              </h1>

              <p className="text-[15px] sm:text-base leading-relaxed text-steel max-w-xl">
                {siteConfig.aboutBlurb} Visit our yard along {siteConfig.address} or message Joseph
                directly on WhatsApp for genuine photos, inspection notes, and honest KSh pricing.
              </p>

              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <ButtonLink
                  href="/cars"
                  variant="primary"
                  size="lg"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Browse available cars
                </ButtonLink>

                <ButtonLink
                  href={buildWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="secondary"
                  tone="dark"
                  size="lg"
                  leftIcon={<WhatsAppIcon className="w-4 h-4" />}
                >
                  WhatsApp Joseph
                </ButtonLink>
              </div>
            </div>

            <div className="lg:col-span-5">
              <Card tone="dark" padding="lg" className="space-y-5">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-brass">Direct from Joseph Mutai</p>
                  <h2 className="font-heading font-semibold text-lg text-white">
                    What comes with every vehicle
                  </h2>
                </div>

                <ul className="space-y-3.5 text-sm text-bone/90">
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-brass shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Original logbook check and guided NTSA TIMS transfer</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-brass shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Independent mechanical and tyre inspection welcome before paying</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-brass shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Trade-in valuations and local Kenyan bank asset finance support</span>
                  </li>
                </ul>

                <div className="pt-4 border-t border-line-dark flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="text-xs text-steel">Showroom line</p>
                    <a
                      href={`tel:${siteConfig.phone}`}
                      className="font-medium text-white hover:text-brass transition-colors tabular-nums"
                    >
                      {siteConfig.phoneDisplay}
                    </a>
                  </div>
                  <ButtonLink
                    href={`tel:${siteConfig.phone}`}
                    variant="dark"
                    tone="dark"
                    size="sm"
                    leftIcon={<Phone className="w-4 h-4" />}
                  >
                    Call now
                  </ButtonLink>
                </div>
              </Card>
            </div>
          </div>
        </Container>
      </section>

      {/* Featured stock preview */}
      <section className="py-14 sm:py-20">
        <Container className="space-y-8">
          <SectionHeading
            eyebrow="Featured stock"
            title="Ready to view in Nakuru"
            description="A small preview of our forecourt stock. Tap any vehicle to inspect key details and reach us directly on WhatsApp."
            action={
              <ButtonLink href="/cars" variant="secondary" size="sm">
                View all cars
              </ButtonLink>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredCarPlaceholders.map((car) => (
              <FeaturedCarCard key={car.slug} car={car} />
            ))}
          </div>
        </Container>
      </section>
    </div>
  );
}
