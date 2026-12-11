import React from 'react';
import { cn } from '../../lib/format';
import { Card } from './Card';
import { Container } from './Container';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: 'light' | 'dark';
}

export function Skeleton({ tone = 'light', className, ...rest }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'rounded-[8px] animate-skeleton',
        tone === 'dark' ? 'bg-line-dark/80 animate-skeleton-dark' : 'bg-[#E5E0D7]',
        className,
      )}
      {...rest}
    />
  );
}

/**
 * Matches VehicleCard 1:1 (4:3 photo + badge/heart silhouettes, 2-line title,
 * 3-icon spec strip, price + Compare button footer) so zero layout shift occurs.
 */
export function CarCardSkeleton() {
  return (
    <article
      className="h-full"
      aria-busy="true"
      aria-label="Loading vehicle"
      data-testid="vehicle-card-skeleton"
    >
      <Card padding="none" className="h-full flex flex-col">
        {/* 4:3 photo shimmer + subtle badge/heart/condition silhouettes matching VehicleCard */}
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          <Skeleton className="w-full h-full rounded-none" />
          <span
            aria-hidden="true"
            className="absolute top-2.5 left-2.5 z-10 h-5 w-20 rounded-[5px] bg-midnight/12 pointer-events-none"
          />
          <span
            aria-hidden="true"
            className="absolute top-2.5 right-2.5 z-10 w-11 h-11 lg:w-10 lg:h-10 rounded-[8px] bg-surface/65 border border-line/70 pointer-events-none"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-2.5 right-2.5 z-10 h-5 w-20 rounded-[4px] bg-midnight/14 pointer-events-none"
          />
        </div>

        {/* Details & price footer matching VehicleCard p-4 layout */}
        <div className="p-4 flex flex-col flex-1">
          <div className="space-y-1.5">
            <Skeleton className="h-[20px] w-[86%] rounded-[5px]" />
            <Skeleton className="h-[19px] w-[52%] rounded-[5px]" />
          </div>

          {/* Spec icons row silhouette: mileage, fuel, transmission */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <div className="inline-flex items-center gap-1">
              <Skeleton className="h-3.5 w-3.5 rounded-full" />
              <Skeleton className="h-[16px] w-[58px] rounded-[4px]" />
            </div>
            <div className="inline-flex items-center gap-1">
              <Skeleton className="h-3.5 w-3.5 rounded-full" />
              <Skeleton className="h-[16px] w-[42px] rounded-[4px]" />
            </div>
            <div className="inline-flex items-center gap-1">
              <Skeleton className="h-3.5 w-3.5 rounded-full" />
              <Skeleton className="h-[16px] w-[62px] rounded-[4px]" />
            </div>
          </div>

          {/* Price + Compare button row matching mt-auto pt-4 border-t border-line */}
          <div className="mt-auto pt-4 border-t border-line flex items-end justify-between gap-2">
            <div className="space-y-1">
              <Skeleton className="h-[13px] w-20 rounded-[4px]" />
              <Skeleton className="h-[21px] w-28 rounded-[5px]" />
            </div>
            <Skeleton className="h-[44px] lg:h-[38px] w-[96px] rounded-[6px] shrink-0" />
          </div>
        </div>
      </Card>
    </article>
  );
}

/**
 * Matches CarsPage layout: white header band, desktop filter sidebar (lg:col-span-3),
 * results toolbar + responsive 1/2/3-col grid of CarCardSkeletons.
 */
export function CarsCatalogueSkeleton() {
  return (
    <div
      className="surface-bone pb-24"
      aria-busy="true"
      aria-label="Loading cars catalogue"
      data-testid="cars-catalogue-skeleton"
    >
      {/* Header band matching CarsPage */}
      <section className="surface-white">
        <Container className="py-8 sm:py-12 space-y-3">
          <div className="flex items-center gap-2">
            <Skeleton className="h-[2px] w-5 rounded-full" />
            <Skeleton className="h-3.5 w-36 rounded-[4px]" />
          </div>
          <Skeleton className="h-9 sm:h-10 w-56 rounded-[6px]" />
          <Skeleton className="h-4 w-full max-w-2xl rounded-[5px]" />
          <Skeleton className="h-4 w-4/5 max-w-xl rounded-[5px]" />
        </Container>
        <div aria-hidden="true" className="hairline-brass" />
      </section>

      {/* Main grid: sidebar + toolbar + vehicle grid */}
      <section className="py-8">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Desktop sidebar skeleton */}
            <aside className="hidden lg:block lg:col-span-3">
              <Card padding="md" className="space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-line">
                  <Skeleton className="h-5 w-16 rounded-[5px]" />
                  <Skeleton className="h-4 w-20 rounded-[4px]" />
                </div>
                <div className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-12 rounded-[4px]" />
                    <Skeleton className="h-12 w-full rounded-[8px]" />
                  </div>
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-14 rounded-[4px]" />
                    <Skeleton className="h-12 w-full rounded-[8px]" />
                  </div>
                </div>
                <div className="pt-5 border-t border-line space-y-3">
                  <Skeleton className="h-3.5 w-24 rounded-[4px]" />
                  <Skeleton className="h-3 w-full rounded-full" />
                  <div className="grid grid-cols-2 gap-2.5">
                    <Skeleton className="h-10 w-full rounded-[8px]" />
                    <Skeleton className="h-10 w-full rounded-[8px]" />
                  </div>
                </div>
                <div className="pt-5 border-t border-line space-y-2">
                  <Skeleton className="h-3.5 w-20 rounded-[4px]" />
                  <Skeleton className="h-9 w-full rounded-[8px]" />
                  <Skeleton className="h-9 w-full rounded-[8px]" />
                  <Skeleton className="h-9 w-full rounded-[8px]" />
                </div>
              </Card>
            </aside>

            {/* Right results area */}
            <div className="lg:col-span-9 space-y-6">
              {/* Toolbar matching CarsPage */}
              <div className="bg-surface border border-line rounded-[8px] shadow-rest px-3 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="lg:hidden h-11 w-24 rounded-[8px]" />
                  <Skeleton className="h-5 w-28 rounded-[5px]" />
                </div>
                <div className="flex items-center gap-2 sm:shrink-0">
                  <Skeleton className="h-4 w-12 rounded-[4px]" />
                  <Skeleton className="h-11 lg:h-10 flex-1 sm:w-44 rounded-[8px]" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                <CarCardSkeleton />
                <CarCardSkeleton />
                <CarCardSkeleton />
                <div className="hidden sm:block">
                  <CarCardSkeleton />
                </div>
                <div className="hidden xl:block">
                  <CarCardSkeleton />
                </div>
                <div className="hidden xl:block">
                  <CarCardSkeleton />
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}

/**
 * Matches CarDetailPage layout: breadcrumb, 8-col 4:3 gallery + thumb strip,
 * 4-col sticky summary/action panel, 6-tile key facts strip, and accordions.
 */
export function CarDetailSkeleton() {
  return (
    <div
      className="surface-bone pb-24 lg:pb-16"
      aria-busy="true"
      aria-label="Loading vehicle details"
      data-testid="car-detail-skeleton"
    >
      <Container className="py-6 sm:py-8 space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-12 rounded-[4px]" />
          <Skeleton className="h-3.5 w-3.5 rounded-full" />
          <Skeleton className="h-4 w-10 rounded-[4px]" />
          <Skeleton className="h-3.5 w-3.5 rounded-full" />
          <Skeleton className="h-4 w-40 rounded-[4px]" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Gallery */}
          <div className="lg:col-span-8 space-y-3">
            <div className="-mx-4 md:mx-0">
              <Skeleton
                tone="dark"
                className="aspect-[4/3] w-full rounded-none md:rounded-[8px]"
              />
            </div>
            <div className="hidden md:grid grid-cols-4 sm:grid-cols-5 gap-2.5">
              {[0, 1, 2, 3, 4].map((idx) => (
                <Skeleton key={idx} className="aspect-[4/3] w-full rounded-[6px]" />
              ))}
            </div>
          </div>

          {/* Right sticky price & action card */}
          <aside className="lg:col-span-4">
            <Card padding="md" className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Skeleton className="h-6 w-20 rounded-[5px]" />
                  <Skeleton className="h-6 w-24 rounded-[6px]" />
                </div>
                <div className="flex items-center gap-1.5">
                  <Skeleton className="w-11 h-11 lg:w-10 lg:h-10 rounded-[8px]" />
                  <Skeleton className="h-11 lg:h-10 w-24 rounded-[8px]" />
                </div>
              </div>

              <div className="space-y-2">
                <Skeleton className="h-8 w-4/5 rounded-[6px]" />
                <Skeleton className="h-9 w-44 rounded-[6px]" />
                <Skeleton className="h-3.5 w-52 rounded-[4px]" />
              </div>

              <div className="pt-4 border-t border-line space-y-2.5">
                <Skeleton className="h-12 w-full rounded-[8px]" />
                <Skeleton className="h-12 w-full rounded-[8px]" />
                <div className="grid grid-cols-2 gap-2.5">
                  <Skeleton className="h-11 lg:h-10 w-full rounded-[8px]" />
                  <Skeleton className="h-11 lg:h-10 w-full rounded-[8px]" />
                </div>
                <div className="pt-4 border-t border-line grid grid-cols-2 gap-3">
                  <Skeleton className="h-11 w-full rounded-[8px]" />
                  <Skeleton className="h-11 w-full rounded-[8px]" />
                </div>
              </div>
            </Card>
          </aside>

          {/* Left details stack */}
          <div className="lg:col-span-8 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className="rounded-[8px] bg-surface border border-line px-3 py-3 space-y-2 shadow-rest"
                >
                  <Skeleton className="w-4 h-4 rounded-full" />
                  <Skeleton className="h-3 w-14 rounded-[4px]" />
                  <Skeleton className="h-4 w-20 rounded-[4px]" />
                </div>
              ))}
            </div>

            <Card padding="md" className="space-y-3">
              <Skeleton className="h-6 w-36 rounded-[5px]" />
              <Skeleton className="h-4 w-full rounded-[4px]" />
              <Skeleton className="h-4 w-11/12 rounded-[4px]" />
              <Skeleton className="h-4 w-3/4 rounded-[4px]" />
            </Card>
          </div>
        </div>
      </Container>

      {/* Mobile sticky bottom action bar spacer silhouette */}
      <div
        aria-hidden="true"
        className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-midnight border-t border-line-dark px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-3 gap-2">
          <Skeleton tone="dark" className="h-11 w-full rounded-[8px]" />
          <Skeleton tone="dark" className="h-11 w-full rounded-[8px]" />
          <Skeleton tone="dark" className="h-11 w-full rounded-[8px]" />
        </div>
      </div>
    </div>
  );
}

/**
 * Matches secondary pages (Finance, Sell/Trade-in, Test Drive, About, Contact)
 * with midnight hero band + bone body grid.
 */
export function ContentPageSkeleton() {
  return (
    <div
      className="surface-bone pb-20"
      aria-busy="true"
      aria-label="Loading page"
      data-testid="content-page-skeleton"
    >
      <section className="surface-midnight text-white">
        <Container className="py-10 sm:py-14 space-y-4">
          <div className="flex items-center gap-2">
            <Skeleton tone="dark" className="h-[2px] w-5 rounded-full" />
            <Skeleton tone="dark" className="h-3.5 w-32 rounded-[4px]" />
          </div>
          <Skeleton tone="dark" className="h-10 sm:h-11 w-72 max-w-full rounded-[6px]" />
          <Skeleton tone="dark" className="h-4 w-full max-w-xl rounded-[4px]" />
          <Skeleton tone="dark" className="h-4 w-3/4 max-w-lg rounded-[4px]" />
        </Container>
        <div aria-hidden="true" className="hairline-brass" />
      </section>

      <section className="py-10 sm:py-14">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
            <div className="lg:col-span-7">
              <Card padding="lg" className="space-y-5">
                <Skeleton className="h-7 w-52 rounded-[6px]" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Skeleton className="h-12 w-full rounded-[8px]" />
                  <Skeleton className="h-12 w-full rounded-[8px]" />
                </div>
                <Skeleton className="h-12 w-full rounded-[8px]" />
                <Skeleton className="h-24 w-full rounded-[8px]" />
                <Skeleton className="h-12 w-48 rounded-[8px]" />
              </Card>
            </div>

            <div className="lg:col-span-5">
              <Card padding="md" className="space-y-4">
                <Skeleton className="h-6 w-44 rounded-[6px]" />
                <Skeleton className="h-4 w-full rounded-[4px]" />
                <Skeleton className="h-4 w-5/6 rounded-[4px]" />
                <Skeleton className="h-24 w-full rounded-[8px]" />
              </Card>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
