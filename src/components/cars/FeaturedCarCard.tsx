import React, { useState } from 'react';
import { ArrowRight, Car } from 'lucide-react';
import type { FeaturedCarPreview } from '../../data/featuredCars';
import { formatMileage, formatPrice } from '../../lib/format';
import { AppLink } from '../../lib/router';
import { Badge, Card } from '../ui';

interface FeaturedCarCardProps {
  car: FeaturedCarPreview;
}

export function FeaturedCarCard({ car }: FeaturedCarCardProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <AppLink
      href={`/cars/${car.slug}`}
      className="group block h-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal rounded-[8px]"
    >
      <Card padding="none" interactive className="h-full flex flex-col">
        <div className="relative aspect-[4/3] w-full bg-midnight overflow-hidden">
          {!imageError ? (
            <img
              src={car.image}
              alt={car.imageAlt}
              width={900}
              height={675}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-graphite text-steel p-6 text-center">
              <Car className="w-8 h-8 text-brass" aria-hidden="true" />
              <span className="text-xs font-medium text-bone">{car.title}</span>
            </div>
          )}

          <div className="absolute top-3 left-3">
            <Badge variant={car.status} />
          </div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col flex-1">
          <p className="text-xs text-ink-secondary">{car.location}</p>
          <h3 className="mt-1 font-heading font-semibold text-base sm:text-[17px] leading-snug text-midnight group-hover:text-signal transition-colors">
            {car.title}
          </h3>

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-secondary tabular-nums">
            <span>{formatMileage(car.mileageKm)}</span>
            <span aria-hidden="true">·</span>
            <span>{car.fuel}</span>
            <span aria-hidden="true">·</span>
            <span>{car.transmission}</span>
          </div>

          <div className="mt-auto pt-4 mt-4 border-t border-line flex items-center justify-between gap-3">
            <span className="font-heading font-semibold text-[17px] text-signal tabular-nums">
              {formatPrice(car.priceKes)}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-midnight group-hover:translate-x-0.5 transition-transform">
              <span>View car</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </div>
        </div>
      </Card>
    </AppLink>
  );
}
