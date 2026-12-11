import React from 'react';
import { cn } from '../../lib/format';
import { Card } from './Card';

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

export function CarCardSkeleton() {
  return (
    <article
      className="h-full"
      aria-busy="true"
      aria-label="Loading vehicle"
      data-testid="vehicle-card-skeleton"
    >
      <Card padding="none" className="h-full flex flex-col">
        {/* 4:3 photo shimmer + subtle badge/heart silhouettes matching VehicleCard */}
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          <Skeleton className="w-full h-full rounded-none" />
          <span
            aria-hidden="true"
            className="absolute top-2.5 right-2.5 z-10 w-9 h-9 rounded-[8px] bg-surface/55 border border-line/70 pointer-events-none"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-2.5 right-2.5 z-10 h-5 w-20 rounded-[4px] bg-midnight/12 pointer-events-none"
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
            <Skeleton className="h-[17px] w-[74px] rounded-[4px]" />
            <Skeleton className="h-[17px] w-[52px] rounded-[4px]" />
            <Skeleton className="h-[17px] w-[76px] rounded-[4px]" />
          </div>

          {/* Price + Compare button row matching mt-auto pt-4 border-t border-line */}
          <div className="mt-auto pt-4 border-t border-line flex items-end justify-between gap-2">
            <Skeleton className="h-[22px] w-28 rounded-[5px]" />
            <Skeleton className="h-[34px] w-[88px] rounded-[6px] shrink-0" />
          </div>
        </div>
      </Card>
    </article>
  );
}
