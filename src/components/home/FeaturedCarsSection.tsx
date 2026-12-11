import React from 'react';
import type { SeedCar } from '../../db/seed-data';
import { VehicleCard } from '../cars/VehicleCard';
import { ButtonLink, Container, Reveal, SectionHeading } from '../ui';

interface FeaturedCarsSectionProps {
  cars: SeedCar[];
}

export function FeaturedCarsSection({ cars }: FeaturedCarsSectionProps) {
  if (cars.length === 0) return null;

  return (
    <section className="surface-bone">
      <div aria-hidden="true" className="hairline-brass" />
      <Container className="py-12 sm:py-16 space-y-6 sm:space-y-8">
        <SectionHeading
          eyebrow="Hand-picked stock"
          title="Featured cars"
          description="Clean, high-demand used cars in Nakuru currently standing on our forecourt, including inspected Toyota, Mazda, Subaru, and Honda models."
          action={
            <ButtonLink href="/cars" variant="secondary" size="sm">
              Browse all cars
            </ButtonLink>
          }
        />

        <Reveal>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {cars.map((car) => (
              <VehicleCard key={car.slug} car={car} />
            ))}
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
