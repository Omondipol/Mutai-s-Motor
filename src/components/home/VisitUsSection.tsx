import React from 'react';
import { Clock, MapPin, Navigation, Phone } from 'lucide-react';
import { siteConfig } from '../../config/site.config';
import { ButtonLink, Card, Container, SectionHeading } from '../ui';
import { LazyShowroomMap } from './LazyShowroomMap';

export function VisitUsSection() {
  return (
    <section className="py-12 sm:py-16 border-t border-line bg-surface">
      <Container className="space-y-8">
        <SectionHeading
          eyebrow={`Find us in ${siteConfig.city}`}
          title="Visit us"
          description="Visit our car dealer yard in Nakuru to inspect vehicles in person, review original logbooks, and take a short test drive."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          <div className="lg:col-span-5 flex flex-col">
            <Card padding="md" className="flex-1 flex flex-col justify-between gap-6 bg-bone border-line shadow-none">
              <div className="space-y-5">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h3 className="font-heading font-semibold text-sm text-midnight">Address</h3>
                    <p className="mt-1 text-[15px] text-ink-secondary">
                      {siteConfig.address}, {siteConfig.country}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h3 className="font-heading font-semibold text-sm text-midnight">
                      Opening hours
                    </h3>
                    <p className="mt-1 text-[15px] text-ink-secondary">
                      {siteConfig.hours.weekdays}
                    </p>
                    <p className="text-sm text-ink-secondary">{siteConfig.hours.sunday}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h3 className="font-heading font-semibold text-sm text-midnight">Phone</h3>
                    <a
                      href={`tel:${siteConfig.phone}`}
                      className="mt-1 inline-block text-[15px] font-medium text-midnight hover:text-signal transition-colors tabular-nums"
                    >
                      {siteConfig.phoneDisplay}
                    </a>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-line grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ButtonLink
                  href={`tel:${siteConfig.phone}`}
                  variant="primary"
                  size="lg"
                  fullWidth
                  leftIcon={<Phone className="w-4 h-4" />}
                >
                  Call
                </ButtonLink>

                <ButtonLink
                  href={siteConfig.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="secondary"
                  size="lg"
                  fullWidth
                  leftIcon={<Navigation className="w-4 h-4" />}
                >
                  Directions
                </ButtonLink>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-7">
            <LazyShowroomMap />
          </div>
        </div>
      </Container>
    </section>
  );
}
