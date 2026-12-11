import React, { useEffect, useState } from 'react';
import { ArrowRight, Fuel, Gauge, Heart, Settings2 } from 'lucide-react';
import type { SeedCar } from '../../db/seed-data';
import { useCarCollections } from '../../lib/car-collections';
import { getCarPhotoBadges } from '../../lib/cars-catalogue';
import { cn, formatMileage, formatPrice } from '../../lib/format';
import { getCarImageSrcSet, getCarImageUrl } from '../../lib/images';
import { AppLink } from '../../lib/router';
import { Badge, Card, CarCardSkeleton } from '../ui';
import { ProgressiveImage } from '../ui/ProgressiveImage';

interface VehicleCardProps {
  car?: SeedCar;
  loading?: boolean;
}

const HEART_BURST_SPARKS: ReadonlyArray<{ x: string; y: string; tone: 'signal' | 'brass' }> = [
  { x: '0px', y: '-18px', tone: 'signal' },
  { x: '16px', y: '-9px', tone: 'brass' },
  { x: '16px', y: '9px', tone: 'signal' },
  { x: '0px', y: '18px', tone: 'brass' },
  { x: '-16px', y: '9px', tone: 'signal' },
  { x: '-16px', y: '-9px', tone: 'brass' },
];

export { CarCardSkeleton as VehicleCardSkeleton };

export function VehicleCard({ car, loading = false }: VehicleCardProps) {
  const { isFavourite, isComparing, toggleFavourite, toggleCompare } = useCarCollections();
  const [heartBurst, setHeartBurst] = useState(false);

  useEffect(() => {
    if (!heartBurst) return;
    const timer = window.setTimeout(() => setHeartBurst(false), 480);
    return () => window.clearTimeout(timer);
  }, [heartBurst]);

  if (loading || !car) {
    return <CarCardSkeleton />;
  }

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

  const handleSaveClick = () => {
    if (!saved) {
      setHeartBurst(true);
    } else {
      setHeartBurst(false);
    }
    toggleFavourite(car.slug);
  };

  return (
    <article className="mm-vehicle-card relative h-full" data-testid={`car-card-${car.slug}`}>
      {/* Separate GPU-composited shadow layer (only opacity & transform animate) */}
      <span
        aria-hidden="true"
        className="mm-vehicle-card-shadow pointer-events-none absolute inset-0 rounded-[8px]"
      />

      <Card padding="none" className="mm-vehicle-card-surface relative z-[1] h-full flex flex-col">
        {/* 4:3 photo area with slow zoom, hover bottom gradient, View details pill, badges & save heart */}
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          <AppLink
            href={`/cars/${car.slug}`}
            className="mm-vehicle-photo-link block w-full h-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-signal"
            aria-label={`View details for ${title}`}
          >
            <ProgressiveImage
              src={imageUrl}
              srcSet={imageSrcSet}
              sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 28vw"
              alt={primaryImage?.altText ?? title}
              imgClassName="mm-vehicle-photo"
              fallbackLabel={title}
            />

            {/* Soft gradient revealed at the bottom of the photo on desktop hover */}
            <span
              aria-hidden="true"
              className="mm-vehicle-gradient pointer-events-none absolute inset-x-0 bottom-0 h-2/3 z-10"
            />

            {/* Small "View details" pill sliding in on desktop hover */}
            <span
              aria-hidden="true"
              className="mm-vehicle-pill pointer-events-none absolute bottom-2.5 left-2.5 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface/95 text-midnight text-[11px] font-semibold tracking-[0.01em] shadow-rest"
            >
              <span>View details</span>
              <ArrowRight className="w-3 h-3 text-signal" />
            </span>
          </AppLink>

          {badges.length > 0 ? (
            <div className="absolute top-2.5 left-2.5 z-20 flex flex-wrap gap-1.5 max-w-[calc(100%-68px)] pointer-events-none">
              {badges.map((variant) => (
                <Badge key={variant} variant={variant} />
              ))}
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleSaveClick}
            aria-pressed={saved}
            aria-label={saved ? `Remove ${title} from saved cars` : `Save ${title}`}
            data-testid={`save-car-${car.slug}`}
            className={cn(
              'tactile-btn absolute top-2.5 right-2.5 z-20 inline-flex items-center justify-center w-11 h-11 lg:w-10 lg:h-10 rounded-[8px] border shadow-rest hover:-translate-y-0.5 hover:shadow-hover active:translate-y-px active:scale-90 active:shadow-pressed cursor-pointer',
              saved
                ? 'bg-signal text-white border-signal hover:bg-signal-hover'
                : 'bg-surface/95 text-midnight border-line hover:border-midnight',
            )}
          >
            {heartBurst ? (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <span className="mm-heart-ring w-6 h-6 rounded-full border border-signal" />
                {HEART_BURST_SPARKS.map((spark, index) => (
                  <span
                    key={index}
                    style={{
                      '--spark-x': spark.x,
                      '--spark-y': spark.y,
                    } as React.CSSProperties}
                    className={cn(
                      'mm-heart-spark absolute w-1.5 h-1.5 rounded-full',
                      spark.tone === 'brass' ? 'bg-brass' : 'bg-signal',
                    )}
                  />
                ))}
              </span>
            ) : null}

            <Heart
              className={cn('relative z-10 w-4 h-4', saved && 'fill-current', heartBurst && 'animate-heart-pop')}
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
              <Gauge className="w-3.5 h-3.5 text-ink-secondary/85 shrink-0" aria-hidden="true" />
              <span>{formatMileage(car.mileageKm)}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Fuel className="w-3.5 h-3.5 text-ink-secondary/85 shrink-0" aria-hidden="true" />
              <span>{car.fuel}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Settings2 className="w-3.5 h-3.5 text-ink-secondary/85 shrink-0" aria-hidden="true" />
              <span>{car.transmission}</span>
            </span>
          </div>

          <div className="mt-auto pt-4 border-t border-line flex items-end justify-between gap-2">
            <div className="min-w-0">
              {hasPriceDrop && car.previousPrice ? (
                <p className="text-xs text-ink-secondary tabular-nums">
                  <span className="inline-block origin-left line-through mm-price-drop-pulse">
                    {formatPrice(car.previousPrice)}
                  </span>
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
                'tactile-btn inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-[38px] px-3 py-1.5 rounded-[6px] border text-xs font-medium whitespace-nowrap shrink-0 hover:-translate-y-0.5 active:translate-y-px active:scale-95 cursor-pointer',
                comparing
                  ? 'bg-midnight text-bone border-midnight shadow-rest'
                  : 'bg-surface text-ink-secondary border-line hover:border-midnight hover:text-midnight',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'relative inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border overflow-hidden',
                  comparing
                    ? 'border-signal bg-surface mm-compare-box-checked'
                    : 'border-[#B8B2A6] bg-surface',
                )}
              >
                <span
                  className={cn(
                    'absolute inset-0 bg-signal transition-[transform,opacity] duration-200 ease-out',
                    comparing ? 'opacity-100 scale-100' : 'opacity-0 scale-50',
                  )}
                />
                <svg
                  viewBox="0 0 12 12"
                  fill="none"
                  className={cn(
                    'relative z-10 w-2.5 h-2.5 text-white',
                    comparing ? 'mm-compare-tick-in' : 'mm-compare-tick-out',
                  )}
                >
                  <path
                    d="M2.2 6.3L4.9 9L9.8 3.4"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span>Compare</span>
            </button>
          </div>
        </div>
      </Card>
    </article>
  );
}
