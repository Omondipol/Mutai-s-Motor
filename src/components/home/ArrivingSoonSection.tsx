import React from 'react';
import { Calendar } from 'lucide-react';
import type { SeedCar } from '../../db/seed-data';
import { buildWhatsAppUrl, formatMileage, formatPrice } from '../../lib/format';
import { buildNotifyWhatsAppMessage, formatArrivalDate } from '../../lib/home-helpers';
import { getCarImageSrcSet, getCarImageUrl } from '../../lib/images';
import { useSiteSettings } from '../../lib/live-site-settings';
import { AppLink } from '../../lib/router';
import { Badge, ButtonLink, Card, Container, SectionHeading, StaggerGrid, WhatsAppIcon } from '../ui';
import { ProgressiveImage } from '../ui/ProgressiveImage';

interface ArrivingSoonSectionProps {
  cars: SeedCar[];
}

export function ArrivingSoonSection({ cars }: ArrivingSoonSectionProps) {
  const { settings } = useSiteSettings();
  if (cars.length === 0) return null;
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;

  return (
    <section className="surface-bone py-12 sm:py-16">
      <Container className="space-y-6 sm:space-y-8">
        <SectionHeading
          eyebrow={`On the way to ${settings.city}`}
          title="Arriving soon"
          underline
          description={`Vehicles currently clearing through Mombasa or in transit. Reserve early or ask ${ownerFirst} to message you once they land.`}
        />

        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {cars.map((car) => {
              const title = `${car.year} ${car.make} ${car.model}`;
              const primaryImage = car.images[0];
              const imageUrl = primaryImage
                ? getCarImageUrl(primaryImage.r2Key, 900)
                : '/placeholders/car-front-900.webp';
              const imageSrcSet = primaryImage ? getCarImageSrcSet(primaryImage.r2Key) : undefined;
              const notifyUrl = buildWhatsAppUrl(
                buildNotifyWhatsAppMessage(car, settings),
                settings.whatsapp,
              );

              return (
                <Card
                  key={car.slug}
                  padding="none"
                  interactive
                  className="group grid grid-cols-1 sm:grid-cols-12"
                >
                  <AppLink
                    href={`/cars/${car.slug}`}
                    className="sm:col-span-5 relative aspect-[4/3] sm:aspect-auto sm:min-h-full block overflow-hidden"
                  >
                    <ProgressiveImage
                      src={imageUrl}
                      srcSet={imageSrcSet}
                      sizes="(max-width: 640px) 92vw, 24vw"
                      alt={primaryImage?.altText ?? title}
                      fallbackLabel={title}
                      imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                    />
                    <div className="absolute top-3 left-3 z-20">
                      <Badge variant="arriving-soon" />
                    </div>
                  </AppLink>

                  <div className="sm:col-span-7 p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="inline-flex items-center gap-2 text-xs font-medium text-brass-dark">
                        <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Expected {formatArrivalDate(car.arrivalDate)}</span>
                      </div>

                      <AppLink href={`/cars/${car.slug}`} className="block">
                        <h3 className="font-heading font-semibold text-lg leading-snug text-midnight group-hover:text-signal">
                          {title}
                        </h3>
                      </AppLink>

                      <p className="text-[13px] text-ink-secondary tabular-nums">
                        {formatMileage(car.mileageKm)} · {car.fuel} · {car.transmission} · {car.drive}
                      </p>

                      <p className="font-heading font-semibold text-[18px] text-signal tabular-nums pt-1">
                        {formatPrice(car.price)}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-line flex flex-wrap items-center gap-4">
                      <ButtonLink
                        href={notifyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="primary"
                        size="sm"
                        leftIcon={<WhatsAppIcon className="w-4 h-4" />}
                      >
                        Notify me
                      </ButtonLink>

                      <ButtonLink href={`/cars/${car.slug}`} variant="secondary" size="sm">
                        View details
                      </ButtonLink>
                    </div>
                  </div>
                </Card>
              );
            })}
        </StaggerGrid>
      </Container>
    </section>
  );
}
