import React, { useMemo } from 'react';
import { ArrowLeft } from 'lucide-react';
import { buildWhatsAppUrl } from '../lib/format';
import { useLiveCars } from '../lib/live-cars';
import { useSiteSettings } from '../lib/live-site-settings';
import { VehicleCard } from '../components/cars/VehicleCard';
import { ButtonLink, CarLineArtIllustration, Container, SectionHeading, WhatsAppIcon } from '../components/ui';

export function NotFoundPage() {
  const { cars } = useLiveCars();
  const { settings } = useSiteSettings();
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;

  const availableHighlights = useMemo(() => {
    const active = cars.filter((car) => car.status === 'available');
    const featured = active.filter((car) => car.featured);
    return (featured.length >= 3 ? featured : active).slice(0, 3);
  }, [cars]);

  return (
    <div>
      <section className="surface-midnight text-white py-12 sm:py-20">
        <Container>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="md:col-span-7 max-w-2xl space-y-5">
              <div className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.04em] text-brass">
                <span className="inline-block w-5 h-[2px] bg-brass" aria-hidden="true" />
                <span>404 — Page not found</span>
              </div>

              <h1 className="font-heading font-semibold text-[30px] sm:text-[40px] leading-[1.15] tracking-[-0.02em] text-white">
                This one has found a new owner
              </h1>

              <p className="text-[15px] sm:text-base leading-relaxed text-steel">
                The car or page you followed may have been sold or moved. Our {settings.city} stock changes
                every week, so take a look at what is standing on our yard today or send {ownerFirst} a
                quick WhatsApp message.
              </p>

              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <ButtonLink
                  href="/cars"
                  variant="primary"
                  size="lg"
                  leftIcon={<ArrowLeft className="w-4 h-4" />}
                >
                  Back to all cars
                </ButtonLink>

                <ButtonLink
                  href={buildWhatsAppUrl(
                    `Hello ${ownerFirst}, I clicked a link on ${settings.name} that is no longer available. Could you share your current stock in ${settings.city}?`,
                    settings.whatsapp,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="secondary"
                  tone="dark"
                  size="lg"
                  leftIcon={<WhatsAppIcon className="w-4 h-4" />}
                >
                  Ask {ownerFirst} on WhatsApp
                </ButtonLink>
              </div>
            </div>

            <div className="md:col-span-5 flex justify-center">
              <div className="w-full max-w-[300px] md:max-w-[340px] rounded-[8px] border border-brass/25 bg-graphite/55 px-4 py-6 sm:p-6 shadow-dark-rest">
                <CarLineArtIllustration tone="dark" className="max-w-full" />
              </div>
            </div>
          </div>
        </Container>
      </section>
      <div aria-hidden="true" className="hairline-brass" />

      {availableHighlights.length > 0 ? (
        <section className="py-12 sm:py-16">
          <Container className="space-y-8">
            <SectionHeading
              eyebrow={`Currently in ${settings.city}`}
              title="Similar cars ready for viewing"
              description="Every car on our yard is checked for clean mileage, solid tyres, and verified NTSA logbook details."
              action={
                <ButtonLink href="/cars" variant="secondary" size="sm">
                  View all cars
                </ButtonLink>
              }
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {availableHighlights.map((car) => (
                <VehicleCard key={car.slug} car={car} />
              ))}
            </div>
          </Container>
        </section>
      ) : null}
    </div>
  );
}
