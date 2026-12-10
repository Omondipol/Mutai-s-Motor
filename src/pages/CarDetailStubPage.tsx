import React from 'react';
import { ArrowLeft, Phone } from 'lucide-react';
import { featuredCarPlaceholders } from '../data/featuredCars';
import { siteConfig } from '../config/site.config';
import { buildWhatsAppUrl, formatMileage, formatPrice } from '../lib/format';
import { AppLink } from '../lib/router';
import { Badge, ButtonLink, Card, Container, WhatsAppIcon } from '../components/ui';
import { NotFoundPage } from './NotFoundPage';

interface CarDetailStubPageProps {
  slug: string;
}

export function CarDetailStubPage({ slug }: CarDetailStubPageProps) {
  const car = featuredCarPlaceholders.find((item) => item.slug === slug);

  if (!car) {
    return <NotFoundPage />;
  }

  const whatsAppHref = buildWhatsAppUrl(
    `Hello Joseph, I am interested in the ${car.title} listed at ${formatPrice(car.priceKes)} on Mutai Motors. Is it still available for viewing in Nakuru?`,
  );

  return (
    <div className="animate-fade-in pb-24 md:pb-16">
      <Container className="py-8 sm:py-12 space-y-6">
        <AppLink
          href="/cars"
          className="inline-flex items-center gap-2 text-sm font-medium text-ink-secondary hover:text-midnight transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to all cars</span>
        </AppLink>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            <div className="rounded-[8px] overflow-hidden border border-line bg-midnight aspect-[4/3]">
              <img
                src={car.image}
                alt={car.imageAlt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <Badge variant={car.status} />
                <span className="text-xs text-ink-secondary">{car.location}</span>
              </div>

              <div className="space-y-2">
                <h1 className="font-heading font-semibold text-2xl sm:text-[28px] leading-tight text-midnight">
                  {car.title}
                </h1>
                <p className="font-heading font-semibold text-2xl text-signal tabular-nums">
                  {formatPrice(car.priceKes)}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-4 pt-4 border-t border-line text-sm">
                <div>
                  <dt className="text-xs text-ink-secondary">Year</dt>
                  <dd className="font-medium text-midnight tabular-nums">{car.year}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-secondary">Mileage</dt>
                  <dd className="font-medium text-midnight tabular-nums">
                    {formatMileage(car.mileageKm)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-secondary">Fuel</dt>
                  <dd className="font-medium text-midnight">{car.fuel}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-secondary">Gearbox</dt>
                  <dd className="font-medium text-midnight">{car.transmission}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-secondary">Colour</dt>
                  <dd className="font-medium text-midnight">{car.colour}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-secondary">Viewing</dt>
                  <dd className="font-medium text-midnight">{siteConfig.city}</dd>
                </div>
              </dl>

              <div className="pt-4 border-t border-line space-y-3">
                <ButtonLink
                  href={whatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="primary"
                  size="lg"
                  fullWidth
                  leftIcon={<WhatsAppIcon className="w-4 h-4" />}
                >
                  Enquire on WhatsApp
                </ButtonLink>

                <ButtonLink
                  href={`tel:${siteConfig.phone}`}
                  variant="secondary"
                  size="lg"
                  fullWidth
                  leftIcon={<Phone className="w-4 h-4" />}
                >
                  Call {siteConfig.phoneDisplay}
                </ButtonLink>
              </div>
            </Card>
          </div>
        </div>
      </Container>

      {/* Dedicated mobile action bar for car detail page (replaces FloatingWhatsApp) */}
      <div
        data-testid="car-detail-action-bar"
        className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-midnight border-t border-line-dark px-4 py-3 flex items-center gap-3"
      >
        <ButtonLink
          href={`tel:${siteConfig.phone}`}
          variant="secondary"
          tone="dark"
          size="sm"
          className="flex-1"
          leftIcon={<Phone className="w-4 h-4" />}
        >
          Call
        </ButtonLink>
        <ButtonLink
          href={whatsAppHref}
          target="_blank"
          rel="noopener noreferrer"
          variant="primary"
          size="sm"
          className="flex-[2]"
          leftIcon={<WhatsAppIcon className="w-4 h-4" />}
        >
          WhatsApp about this car
        </ButtonLink>
      </div>
    </div>
  );
}
