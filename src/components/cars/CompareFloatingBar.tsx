import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, X } from 'lucide-react';
import type { SeedCar } from '../../db/seed-data';
import { useCarCollections } from '../../lib/car-collections';
import { useLiveCars } from '../../lib/live-cars';
import { useSiteSettings } from '../../lib/live-site-settings';
import {
  buildWhatsAppUrl,
  formatMileage,
  formatPrice,
  shouldShowFloatingWhatsApp,
} from '../../lib/format';
import { getCarImageUrl } from '../../lib/images';
import { AppLink, useRouter } from '../../lib/router';
import { Button, ButtonLink, WhatsAppIcon } from '../ui';
import { ProgressiveImage } from '../ui/ProgressiveImage';

export function CompareFloatingBar() {
  const { pathname } = useRouter();
  const { cars } = useLiveCars();
  const { settings } = useSiteSettings();
  const { compareSlugs, removeCompare, clearCompare } = useCarCollections();
  const [modalOpen, setModalOpen] = useState(false);

  const selectedCars = useMemo(() => {
    const bySlug = new Map<string, SeedCar>(cars.map((car) => [car.slug, car]));
    return compareSlugs
      .map((slug) => bySlug.get(slug))
      .filter((car): car is SeedCar => Boolean(car));
  }, [cars, compareSlugs]);

  useEffect(() => {
    if (selectedCars.length < 2 && modalOpen) {
      setModalOpen(false);
    }
  }, [selectedCars.length, modalOpen]);

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [modalOpen]);

  if (selectedCars.length < 2 || !shouldShowFloatingWhatsApp(pathname)) {
    return null;
  }

  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  const compareWhatsAppMessage = `Hello ${ownerFirst}, I am comparing ${selectedCars
    .map((car) => `${car.year} ${car.make} ${car.model} (${formatPrice(car.price)})`)
    .join(' vs ')} on ${settings.name}. Could you advise which best suits my needs?`;

  const specRows: Array<{ label: string; render: (car: SeedCar) => string }> = [
    { label: 'Year', render: (car) => String(car.year) },
    { label: 'Mileage', render: (car) => formatMileage(car.mileageKm) },
    { label: 'Engine', render: (car) => `${car.engineCc.toLocaleString('en-KE')} cc` },
    { label: 'Fuel', render: (car) => car.fuel },
    { label: 'Transmission', render: (car) => car.transmission },
    { label: 'Body type', render: (car) => car.bodyType },
    { label: 'Drive', render: (car) => car.drive },
    { label: 'Condition', render: (car) => car.condition },
    { label: 'Colour', render: (car) => car.colour },
    { label: 'Registration', render: (car) => car.registrationStatus },
  ];

  return (
    <>
      {/* Floating compare bar */}
      <div
        role="region"
        aria-label="Selected cars for comparison"
        data-testid="compare-floating-bar"
        className="fixed inset-x-0 bottom-0 z-40 bg-midnight text-bone border-t border-line-dark shadow-header animate-bar-rise pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] bg-graphite border border-line-dark text-brass shrink-0">
              <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-steel">
                Comparing {selectedCars.length} of 3 cars
              </p>
              <div className="mt-1 hidden md:flex items-center gap-2 flex-wrap">
                {selectedCars.map((car) => (
                  <span
                    key={car.slug}
                    className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-0.5 rounded-[6px] bg-graphite border border-line-dark text-xs text-bone"
                  >
                    <span className="truncate max-w-[180px]">
                      {car.year} {car.make} {car.model}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeCompare(car.slug)}
                      aria-label={`Remove ${car.year} ${car.make} ${car.model} from comparison`}
                      className="p-0.5 text-steel hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
              <p className="md:hidden text-xs text-bone truncate">
                {selectedCars.map((c) => `${c.year} ${c.make} ${c.model}`).join(' · ')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={clearCompare}
              data-testid="compare-bar-clear"
              className="inline-flex items-center min-h-[44px] lg:min-h-[38px] px-3 py-2 text-xs sm:text-sm font-medium text-steel hover:text-white cursor-pointer"
            >
              Clear
            </button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setModalOpen(true)}
              data-testid="compare-bar-open"
            >
              Compare ({selectedCars.length})
            </Button>
          </div>
        </div>
      </div>

      {/* Side-by-side comparison modal */}
      {modalOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6"
              role="dialog"
              aria-modal="true"
              aria-label="Compare selected cars"
              data-testid="compare-modal"
            >
              <button
                type="button"
                aria-label="Close comparison"
                onClick={() => setModalOpen(false)}
                className="absolute inset-0 bg-midnight/70 cursor-pointer animate-scrim-in"
              />

              <div className="relative z-10 w-full max-w-5xl max-h-[90dvh] bg-surface rounded-[8px] border border-line shadow-header flex flex-col overflow-hidden animate-modal-pop">
                <div className="px-4 sm:px-6 py-4 bg-midnight text-bone border-b border-line-dark flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-heading font-semibold text-lg text-white">
                      Compare vehicles
                    </h2>
                    <p className="text-xs text-steel mt-0.5">
                      Side-by-side specifications for your shortlisted cars
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    aria-label="Close comparison modal"
                    className="inline-flex items-center justify-center w-11 h-11 rounded-[8px] text-bone hover:bg-graphite cursor-pointer"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex-1 overflow-auto p-4 sm:p-6">
                  <table className="w-full min-w-[540px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-line align-top">
                        <th className="w-32 sm:w-40 py-3 pr-4 text-xs font-semibold uppercase tracking-[0.04em] text-ink-secondary">
                          Vehicle
                        </th>
                        {selectedCars.map((car) => {
                          const title = `${car.year} ${car.make} ${car.model}`;
                          const primary = car.images[0];
                          return (
                            <th key={car.slug} className="py-3 px-3 align-top font-normal">
                              <div className="space-y-2.5">
                                <div className="relative aspect-[4/3] w-full rounded-[6px] overflow-hidden border border-line">
                                  <ProgressiveImage
                                    src={
                                      primary
                                        ? getCarImageUrl(primary.r2Key, 400)
                                        : '/placeholders/car-front-400.webp'
                                    }
                                    alt={primary?.altText ?? title}
                                    fallbackLabel={title}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => removeCompare(car.slug)}
                                    aria-label={`Remove ${title}`}
                                    className="absolute top-1.5 right-1.5 z-20 inline-flex items-center justify-center w-9 h-9 rounded-[6px] bg-midnight/85 text-white hover:bg-midnight cursor-pointer"
                                  >
                                    <X className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                </div>

                                <AppLink
                                  href={`/cars/${car.slug}`}
                                  onClick={() => setModalOpen(false)}
                                  className="block font-heading font-semibold text-sm text-midnight hover:text-signal"
                                >
                                  {title}
                                </AppLink>

                                <div>
                                  {car.previousPrice !== null && car.previousPrice > car.price ? (
                                    <p className="text-xs text-ink-secondary line-through tabular-nums">
                                      {formatPrice(car.previousPrice)}
                                    </p>
                                  ) : null}
                                  <p className="font-heading font-bold text-base text-signal tabular-nums">
                                    {formatPrice(car.price)}
                                  </p>
                                </div>
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-sm">
                      {specRows.map((row) => (
                        <tr key={row.label}>
                          <th
                            scope="row"
                            className="py-2.5 pr-4 text-xs font-medium text-ink-secondary"
                          >
                            {row.label}
                          </th>
                          {selectedCars.map((car) => (
                            <td
                              key={`${row.label}-${car.slug}`}
                              className="py-2.5 px-3 text-midnight tabular-nums"
                            >
                              {row.render(car)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="px-4 sm:px-6 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-line bg-bone flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <p className="text-xs text-ink-secondary">
                    Unsure which fits {settings.city} roads or your budget best? Ask {ownerFirst} directly.
                  </p>
                  <ButtonLink
                    href={buildWhatsAppUrl(compareWhatsAppMessage, settings.whatsapp)}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="primary"
                    size="sm"
                    leftIcon={<WhatsAppIcon className="w-4 h-4" />}
                  >
                    Ask {ownerFirst} about these cars
                  </ButtonLink>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
