import React from 'react';
import { BODY_TYPES, type BodyType } from '../../lib/vehicle-constants';
import type { SeedCar } from '../../db/seed-data';
import { buildCarsSearchUrl, getBodyTypeStockCounts } from '../../lib/home-helpers';
import { AppLink } from '../../lib/router';
import { Container, Reveal, SectionHeading } from '../ui';

interface BrowseByTypeSectionProps {
  cars: SeedCar[];
}

function BodyTypeIcon({ type }: { type: BodyType }) {
  const shared =
    'w-11 h-7 text-midnight group-hover:text-signal group-hover:translate-x-1 transition-transform duration-200 ease-out';

  switch (type) {
    case 'SUV':
      return (
        <svg viewBox="0 0 48 28" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={shared} aria-hidden="true">
          <path d="M5 19h3m32 0h3v-6l-4-2-5-6H15l-4 6-6 2v6Z" />
          <circle cx="13" cy="20" r="3.5" />
          <circle cx="35" cy="20" r="3.5" />
          <path d="M16.5 20h15M15 11h19" />
        </svg>
      );
    case 'Saloon':
      return (
        <svg viewBox="0 0 48 28" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={shared} aria-hidden="true">
          <path d="M4 19h4m32 0h4v-4l-6-2-6-6H17l-5 6-8 2v4Z" />
          <circle cx="13" cy="20" r="3.2" />
          <circle cx="35" cy="20" r="3.2" />
          <path d="M16.2 20h15.6" />
        </svg>
      );
    case 'Hatchback':
      return (
        <svg viewBox="0 0 48 28" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={shared} aria-hidden="true">
          <path d="M7 19h3m28 0h3v-5l-4-7H18l-5 6-6 2v4Z" />
          <circle cx="14" cy="20" r="3.2" />
          <circle cx="34" cy="20" r="3.2" />
          <path d="M17.2 20h13.6" />
        </svg>
      );
    case 'Pickup':
      return (
        <svg viewBox="0 0 48 28" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={shared} aria-hidden="true">
          <path d="M4 19h4m32 0h4v-6H28V7H16l-4 6-8 1.5V19Z" />
          <circle cx="13" cy="20" r="3.5" />
          <circle cx="35" cy="20" r="3.5" />
          <path d="M16.5 20h15" />
        </svg>
      );
    case 'Van':
      return (
        <svg viewBox="0 0 48 28" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={shared} aria-hidden="true">
          <path d="M5 19h3m32 0h3V7H15l-5 5-5 2v5Z" />
          <circle cx="13" cy="20" r="3.3" />
          <circle cx="35" cy="20" r="3.3" />
          <path d="M16.3 20h15.4M15 12h28" />
        </svg>
      );
    case 'Station wagon':
      return (
        <svg viewBox="0 0 48 28" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={shared} aria-hidden="true">
          <path d="M4 19h4m32 0h4v-6l-2-6H16l-4 6-8 2v4Z" />
          <circle cx="13" cy="20" r="3.2" />
          <circle cx="35" cy="20" r="3.2" />
          <path d="M16.2 20h15.6M16 13h25" />
        </svg>
      );
  }
}

export function BrowseByTypeSection({ cars }: BrowseByTypeSectionProps) {
  const counts = getBodyTypeStockCounts(cars);

  return (
    <section className="surface-white">
      <div aria-hidden="true" className="hairline-brass" />
      <Container className="py-12 sm:py-16 space-y-6 sm:space-y-8">
        <SectionHeading
          eyebrow="Filter quickly"
          title="Browse by type"
          description="Jump straight to the body style that fits your family, business, or Nakuru roads."
        />

        <Reveal>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {BODY_TYPES.map((type) => {
              const count = counts[type];
              return (
                <AppLink
                  key={type}
                  href={buildCarsSearchUrl({ bodyType: type })}
                  className="group tactile-btn flex flex-col items-start justify-between gap-4 min-h-[120px] p-4 rounded-[8px] bg-surface border border-line shadow-rest hover:-translate-y-0.5 hover:shadow-hover hover:border-midnight/30 active:translate-y-px active:scale-[0.985] active:shadow-pressed"
                >
                  <BodyTypeIcon type={type} />
                  <div>
                    <p className="font-heading font-semibold text-sm text-midnight group-hover:text-signal">
                      {type}
                    </p>
                    <p className="mt-1 text-xs text-ink-secondary tabular-nums">
                      {count} {count === 1 ? 'car' : 'cars'} in stock
                    </p>
                  </div>
                </AppLink>
              );
            })}
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
