import React, { useMemo } from 'react';
import { Phone, RotateCcw } from 'lucide-react';
import { SEED_CARS } from '../db/seed-data';
import { siteConfig } from '../config/site.config';
import { buildWhatsAppUrl, formatPrice } from '../lib/format';
import { filterCatalogueCars, parseCarsSearchParams } from '../lib/home-helpers';
import { useRouter } from '../lib/router';
import { VehicleCard } from '../components/cars/VehicleCard';
import { ButtonLink, Card, Container, SectionHeading, WhatsAppIcon } from '../components/ui';

interface SectionStubPageProps {
  section: 'cars' | 'sell-or-trade-in' | 'finance' | 'about' | 'contact';
}

const SECTION_COPY: Record<
  SectionStubPageProps['section'],
  { eyebrow: string; title: string; description: string }
> = {
  cars: {
    eyebrow: 'Nakuru stock',
    title: 'Available cars at Mutai Motors',
    description:
      'Every vehicle is inspected in Nakuru before listing. Tap any car to view details or message Joseph on WhatsApp for extra photos and service records.',
  },
  'sell-or-trade-in': {
    eyebrow: 'Trade-in & valuation',
    title: 'Sell or trade in your current car',
    description:
      'Upgrading your vehicle in Nakuru or nearby? Share your registration, mileage, and service history on WhatsApp for a straightforward valuation.',
  },
  finance: {
    eyebrow: 'Asset finance',
    title: 'Car financing in Kenya made clear',
    description:
      'We work with reputable Kenyan banks and asset finance partners to help salaried and business buyers structure practical monthly repayments.',
  },
  about: {
    eyebrow: 'About Mutai Motors',
    title: 'Honest car dealing in Nakuru, led by Joseph Mutai',
    description:
      'We built Mutai Motors on plain speaking, accurate mileage, clean logbooks, and letting buyers inspect every tyre and panel without pressure.',
  },
  contact: {
    eyebrow: 'Visit or message us',
    title: 'Speak with Mutai Motors in Nakuru',
    description: `Find us along ${siteConfig.address}. Open ${siteConfig.hours.summary}, or message us on WhatsApp for the fastest response.`,
  },
};

export function SectionStubPage({ section }: SectionStubPageProps) {
  const { search } = useRouter();
  const copy = SECTION_COPY[section];

  const activeFilters = useMemo(() => parseCarsSearchParams(search), [search]);
  const filteredCars = useMemo(
    () =>
      filterCatalogueCars(SEED_CARS, activeFilters).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      ),
    [activeFilters],
  );

  const filterSummaryParts: string[] = [];
  if (activeFilters.make) filterSummaryParts.push(activeFilters.make);
  if (activeFilters.model) filterSummaryParts.push(activeFilters.model);
  if (activeFilters.bodyType) filterSummaryParts.push(activeFilters.bodyType);
  if (activeFilters.minPrice !== undefined && activeFilters.maxPrice !== undefined) {
    filterSummaryParts.push(
      `${formatPrice(activeFilters.minPrice)} – ${formatPrice(activeFilters.maxPrice)}`,
    );
  } else if (activeFilters.minPrice !== undefined) {
    filterSummaryParts.push(`From ${formatPrice(activeFilters.minPrice)}`);
  } else if (activeFilters.maxPrice !== undefined) {
    filterSummaryParts.push(`Up to ${formatPrice(activeFilters.maxPrice)}`);
  }

  return (
    <div className="animate-fade-in">
      <section className="bg-midnight text-white py-12 sm:py-16 border-b border-line-dark">
        <Container>
          <SectionHeading
            as="h1"
            tone="dark"
            eyebrow={copy.eyebrow}
            title={copy.title}
            description={copy.description}
          />
        </Container>
      </section>

      <Container className="py-12 sm:py-16 space-y-8">
        {section === 'cars' ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-line">
              <div className="space-y-1">
                <p className="text-sm font-medium text-midnight tabular-nums">
                  Showing {filteredCars.length} {filteredCars.length === 1 ? 'car' : 'cars'}
                </p>
                {filterSummaryParts.length > 0 ? (
                  <p className="text-xs text-ink-secondary">
                    Filtered by: {filterSummaryParts.join(' · ')}
                  </p>
                ) : null}
              </div>

              {filterSummaryParts.length > 0 ? (
                <ButtonLink
                  href="/cars"
                  variant="secondary"
                  size="sm"
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                >
                  Clear filters
                </ButtonLink>
              ) : null}
            </div>

            {filteredCars.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredCars.map((car) => (
                  <VehicleCard key={car.slug} car={car} />
                ))}
              </div>
            ) : (
              <Card className="max-w-xl space-y-4">
                <h2 className="font-heading font-semibold text-lg text-midnight">
                  No cars match those filters right now
                </h2>
                <p className="text-sm leading-relaxed text-ink-secondary">
                  Try clearing your filters to browse all Nakuru stock, or message Joseph on
                  WhatsApp if you would like us to source a specific car.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <ButtonLink href="/cars" variant="primary" size="sm">
                    View all cars
                  </ButtonLink>
                  <ButtonLink
                    href={buildWhatsAppUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="secondary"
                    size="sm"
                    leftIcon={<WhatsAppIcon className="w-4 h-4" />}
                  >
                    WhatsApp Joseph
                  </ButtonLink>
                </div>
              </Card>
            )}
          </>
        ) : (
          <Card className="max-w-2xl space-y-5">
            <h2 className="font-heading font-semibold text-xl text-midnight">
              Reach Joseph directly while we prepare the full page
            </h2>
            <p className="text-[15px] leading-relaxed text-ink-secondary">
              You can reach our Nakuru desk directly by phone or WhatsApp during working hours (
              {siteConfig.hours.summary}).
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <ButtonLink
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                variant="primary"
                size="lg"
                leftIcon={<WhatsAppIcon className="w-4 h-4" />}
              >
                WhatsApp us
              </ButtonLink>
              <ButtonLink
                href={`tel:${siteConfig.phone}`}
                variant="secondary"
                size="lg"
                leftIcon={<Phone className="w-4 h-4" />}
              >
                Call {siteConfig.phoneDisplay}
              </ButtonLink>
            </div>
          </Card>
        )}
      </Container>
    </div>
  );
}
