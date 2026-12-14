import React from 'react';
import { Clock, MapPin, Navigation, Phone } from 'lucide-react';
import { useSiteSettings } from '../../lib/live-site-settings';
import { ButtonLink, Card, Container, SectionHeading, StaggerGrid } from '../ui';
import { LazyShowroomMap } from './LazyShowroomMap';

export function VisitUsSection() {
  const { settings } = useSiteSettings();
  return (
    <section className="surface-white">
      <div aria-hidden="true" className="hairline-brass" />
      <Container className="py-12 sm:py-16 space-y-8">
        <SectionHeading
          eyebrow={`Find us in ${settings.city}`}
          title="Visit us"
          underline
          description={`Karibu to our yard in ${settings.city}. Look over any car in person, check the original logbook, and take it for a short drive.`}
        />

        <StaggerGrid className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col">
              <Card padding="md" className="flex-1 flex flex-col justify-between gap-6 bg-bone border-line shadow-rest">
                <div className="space-y-6">
                  <div className="flex items-start gap-4">
                    <MapPin className="w-5 h-5 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <h3 className="font-heading font-semibold text-sm text-midnight">Address</h3>
                      <p className="mt-1 text-[15px] text-ink-secondary">
                        {settings.address}, {settings.country}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <Clock className="w-5 h-5 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <h3 className="font-heading font-semibold text-sm text-midnight">
                        Opening hours
                      </h3>
                      <p className="mt-1 text-[15px] text-ink-secondary">
                        {settings.hours.weekdays}
                      </p>
                      <p className="text-sm text-ink-secondary">{settings.hours.sunday}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <Phone className="w-5 h-5 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <h3 className="font-heading font-semibold text-sm text-midnight">Phone</h3>
                      <a
                        href={`tel:${settings.phone}`}
                        className="mt-1 inline-block text-[15px] font-medium text-midnight hover:text-signal tabular-nums"
                      >
                        {settings.phoneDisplay}
                      </a>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-line grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <ButtonLink
                    href={`tel:${settings.phone}`}
                    variant="primary"
                    size="lg"
                    fullWidth
                    leftIcon={<Phone className="w-4 h-4" />}
                  >
                    Call
                  </ButtonLink>

                  <ButtonLink
                    href={settings.directionsUrl}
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
        </StaggerGrid>
      </Container>
    </section>
  );
}
