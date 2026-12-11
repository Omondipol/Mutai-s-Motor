import React, { useState } from 'react';
import { Check, Fuel, Gauge, Heart, Settings2 } from 'lucide-react';
import type { SeedCar } from '../../db/seed-data';
import { useCarCollections } from '../../lib/car-collections';
import { getCarPhotoBadges } from '../../lib/cars-catalogue';
import { cn, formatMileage, formatPrice } from '../../lib/format';
import { getCarImageSrcSet, getCarImageUrl } from '../../lib/images';
import { AppLink } from '../../lib/router';
import { Badge, Card } from '../ui';
import { ProgressiveImage } from '../ui/ProgressiveImage';

interface VehicleCardProps {
  car: SeedCar;
}

export function VehicleCard({ car }: VehicleCardProps) {
  const { isFavourite, isComparing, toggleFavourite, toggleCompare } = useCarCollections();

  const title = `${car.year} ${car.make} ${car.model}`;
  const primaryImage = car.images[0];
  const imageUrl = primaryImage
    ? getCarImageUrl(primaryImage.r2Key, 900)
    : '/placeholders/car-front-900.webp';
  const imageSrcSet = primaryImage ? getCarImageSrcSet(primaryImage.r2Key) : undefined;

  const badges = getCarPhotoBadges(car);
  const hasPriceDrop = car.previousPrice !== null && car.previousPrice > car.price;
  const saved = isFavourite(car.slug);
  const comparing = isComparing(car.slug);
  const [heartPulse, setHeartPulse] = useState(false);

  const handleSaveClick = () => {
    if (!saved) {
      setHeartPulse(true);
    }
    toggleFavourite(car.slug);
  };

  return (
    <article className="h-full" data-testid={`car-card-${car.slug}`}>
      <Card padding="none" interactive className="h-full flex flex-col">
        {/* 4:3 photo area with photo badges & save heart */}
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          <AppLink
            href={`/cars/${car.slug}`}
            className="group block w-full h-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-signal"
            aria-label={`View details for ${title}`}
          >
            <ProgressiveImage
              src={imageUrl}
              srcSet={imageSrcSet}
              sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 28vw"
              alt={primaryImage?.altText ?? title}
              imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
              fallbackLabel={title}
            />
          </AppLink>

          {badges.length > 0 ? (
            <div className="absolute top-2.5 left-2.5 z-20 flex flex-wrap gap-1.5 max-w-[calc(100%-60px)] pointer-events-none">
              {badges.map((variant) => (
                <Badge key={variant} variant={variant} />
              ))}
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleSaveClick}
            onAnimationEnd={() => setHeartPulse(false)}
            aria-pressed={saved}
            aria-label={saved ? `Remove ${title} from saved cars` : `Save ${title}`}
            data-testid={`save-car-${car.slug}`}
            className={cn(
              'tactile-btn absolute top-2.5 right-2.5 z-20 inline-flex items-center justify-center w-9 h-9 rounded-[8px] border shadow-rest hover:-translate-y-0.5 hover:shadow-hover active:translate-y-px active:scale-90 active:shadow-pressed cursor-pointer',
              saved
                ? 'bg-signal text-white border-signal hover:bg-signal-hover'
                : 'bg-surface/95 text-midnight border-line hover:border-midnight',
            )}
          >
            <Heart
              className={cn('w-4 h-4', saved && 'fill-current', heartPulse && 'animate-heart-pop')}
              aria-hidden="true"
            />
          </button>

          <div className="absolute bottom-2.5 right-2.5 z-20 px-2 py-0.5 rounded-[4px] bg-midnight/75 text-[11px] font-medium text-bone pointer-events-none">
            {car.condition}
          </div>
        </div>

        {/* Details & price footer */}
        <div className="p-4 flex flex-col flex-1">
          <AppLink
            href={`/cars/${car.slug}`}
            className="group block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal rounded-[4px]"
          >
            <h3 className="font-heading font-semibold text-[15.5px] sm:text-base leading-snug text-midnight group-hover:text-signal line-clamp-2">
              {title}
            </h3>
          </AppLink>

          {/* Compact spec icons row: mileage, fuel, transmission */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] text-ink-secondary tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-steel shrink-0" aria-hidden="true" />
              <span>{formatMileage(car.mileageKm)}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Fuel className="w-3.5 h-3.5 text-steel shrink-0" aria-hidden="true" />
              <span>{car.fuel}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Settings2 className="w-3.5 h-3.5 text-steel shrink-0" aria-hidden="true" />
              <span>{car.transmission}</span>
            </span>
          </div>

          <div className="mt-auto pt-4 border-t border-line flex items-end justify-between gap-2">
            <div className="min-w-0">
              {hasPriceDrop && car.previousPrice ? (
                <p className="text-xs text-ink-secondary line-through tabular-nums">
                  {formatPrice(car.previousPrice)}
                </p>
              ) : null}
              <p className="font-heading font-bold text-[17px] leading-tight text-signal tabular-nums">
                {formatPrice(car.price)}
              </p>
            </div>

            <button
              type="button"
              onClick={() => toggleCompare(car.slug)}
              aria-pressed={comparing}
              aria-label={comparing ? `Remove ${title} from compare` : `Compare ${title}`}
              data-testid={`compare-car-${car.slug}`}
              className={cn(
                'tactile-btn inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-[6px] border text-xs font-medium whitespace-nowrap shrink-0 hover:-translate-y-0.5 active:translate-y-px active:scale-95 cursor-pointer',
                comparing
                  ? 'bg-midnight text-bone border-midnight shadow-rest'
                  : 'bg-surface text-ink-secondary border-line hover:border-midnight hover:text-midnight',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border',
                  comparing
                    ? 'bg-signal border-signal text-white'
                    : 'border-[#B8B2A6] bg-surface',
                )}
              >
                {comparing ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : null}
              </span>
              <span>Compare</span>
            </button>
          </div>
        </div>
      </Card>
    </article>
  );
}
