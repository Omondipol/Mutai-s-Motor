import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { SeedCar } from '../../db/seed-data';
import { VehicleCard } from '../cars/VehicleCard';
import { ButtonLink, Container, Reveal, SectionHeading } from '../ui';

interface JustArrivedRowProps {
  cars: SeedCar[];
}

export function JustArrivedRow({ cars }: JustArrivedRowProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = scrollerRef.current;
    if (!el) return;
    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);
    return () => {
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
    };
  }, [updateScrollState]);

  const scrollByCards = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(300, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  if (cars.length === 0) return null;

  return (
    <section className="surface-bone py-12 sm:py-16">
      <Container className="space-y-6 sm:space-y-8">
        <SectionHeading
          eyebrow="Fresh on the yard"
          title="Just arrived"
          description="Our latest available cars in Nakuru, inspected and ready for a viewing."
          action={
            <div className="flex items-center gap-2">
              <div className="hidden md:flex items-center gap-2 mr-2">
                <button
                  type="button"
                  onClick={() => scrollByCards(-1)}
                  disabled={!canScrollLeft}
                  aria-label="Scroll to previous cars"
                  className="tactile-btn inline-flex items-center justify-center w-10 h-10 rounded-[8px] border border-midnight/20 bg-surface text-midnight shadow-rest hover:border-midnight hover:-translate-y-0.5 hover:shadow-hover active:translate-y-px active:scale-95 active:shadow-pressed disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollByCards(1)}
                  disabled={!canScrollRight}
                  aria-label="Scroll to next cars"
                  className="tactile-btn inline-flex items-center justify-center w-10 h-10 rounded-[8px] border border-midnight/20 bg-surface text-midnight shadow-rest hover:border-midnight hover:-translate-y-0.5 hover:shadow-hover active:translate-y-px active:scale-95 active:shadow-pressed disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <ButtonLink href="/cars" variant="secondary" size="sm">
                See all stock
              </ButtonLink>
            </div>
          }
        />

        <Reveal>
          <div
            ref={scrollerRef}
            tabIndex={0}
            aria-label="Newest available cars"
            className="flex gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {cars.map((car) => (
              <div
                key={car.slug}
                className="snap-start shrink-0 w-[280px] sm:w-[304px] lg:w-[320px]"
              >
                <VehicleCard car={car} />
              </div>
            ))}
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
