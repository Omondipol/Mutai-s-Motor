import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { SeedCar } from '../../db/seed-data';
import { cn } from '../../lib/format';
import { computeHorizontalScrollEdges } from '../../lib/scroll-helpers';
import { VehicleCard } from '../cars/VehicleCard';
import { ButtonLink, Container, SectionHeading, StaggerGrid } from '../ui';

interface JustArrivedRowProps {
  cars: SeedCar[];
}

export function JustArrivedRow({ cars }: JustArrivedRowProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(cars.length > 1);

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const edges = computeHorizontalScrollEdges({
      scrollLeft: el.scrollLeft,
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
    });
    setCanScrollLeft(edges.canScrollLeft);
    setCanScrollRight(edges.canScrollRight);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = scrollerRef.current;
    if (!el) return;

    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => updateScrollState())
        : null;
    observer?.observe(el);

    return () => {
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
      observer?.disconnect();
    };
  }, [updateScrollState, cars.length]);

  const scrollByCards = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(264, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  if (cars.length === 0) return null;

  return (
    <section className="surface-bone py-12 sm:py-16">
      <Container className="space-y-6 sm:space-y-8">
        <SectionHeading
          eyebrow="Fresh on the yard"
          title="Just arrived"
          underline
          description="Our latest available cars in Nakuru, inspected and ready for a viewing."
          action={
            <div className="flex items-center gap-2">
              <div className="hidden md:flex items-center gap-2 mr-2">
                <button
                  type="button"
                  onClick={() => scrollByCards(-1)}
                  disabled={!canScrollLeft}
                  aria-label="Scroll to previous cars"
                  className="tactile-btn inline-flex items-center justify-center w-11 h-11 lg:w-10 lg:h-10 rounded-[8px] border border-midnight/20 bg-surface text-midnight shadow-rest hover:border-midnight hover:-translate-y-0.5 hover:shadow-hover active:translate-y-px active:scale-95 active:shadow-pressed disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollByCards(1)}
                  disabled={!canScrollRight}
                  aria-label="Scroll to next cars"
                  className="tactile-btn inline-flex items-center justify-center w-11 h-11 lg:w-10 lg:h-10 rounded-[8px] border border-midnight/20 bg-surface text-midnight shadow-rest hover:border-midnight hover:-translate-y-0.5 hover:shadow-hover active:translate-y-px active:scale-95 active:shadow-pressed disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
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

        <div className="relative -mx-4 sm:-mx-6 lg:mx-0">
          {/* Subtle left edge fade */}
          <div
            aria-hidden="true"
            data-testid="just-arrived-fade-left"
            className={cn(
              'pointer-events-none absolute inset-y-0 left-0 z-20 w-6 sm:w-8 lg:w-10 bg-gradient-to-r from-[#F3F0EA] via-[#F3F0EA]/78 to-transparent transition-opacity duration-200',
              canScrollLeft ? 'opacity-100' : 'opacity-0',
            )}
          />

          {/* Subtle right edge fade hinting scrollable peek */}
          <div
            aria-hidden="true"
            data-testid="just-arrived-fade-right"
            className={cn(
              'pointer-events-none absolute inset-y-0 right-0 z-20 w-7 sm:w-10 lg:w-12 bg-gradient-to-l from-[#F3F0EA] via-[#F3F0EA]/80 to-transparent transition-opacity duration-200',
              canScrollRight ? 'opacity-100' : 'opacity-0',
            )}
          />

          <StaggerGrid
            ref={scrollerRef}
            tabIndex={0}
            aria-label="Newest available cars"
            data-testid="just-arrived-scroller"
            className="flex gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth scroll-px-4 sm:scroll-px-6 lg:scroll-px-0 pt-2 pb-5 -mt-2 px-4 sm:px-6 lg:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {cars.map((car) => (
              <div
                key={car.slug}
                className="snap-start shrink-0 w-[74vw] min-w-[264px] max-w-[296px] sm:w-[300px] sm:max-w-none lg:w-[316px]"
              >
                <VehicleCard car={car} />
              </div>
            ))}
          </StaggerGrid>
        </div>
      </Container>
    </section>
  );
}

