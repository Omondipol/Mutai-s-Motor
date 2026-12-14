import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Heart, SlidersHorizontal, X } from 'lucide-react';
import type { CarSortOption } from '../db/queries';
import { useCarCollections } from '../lib/car-collections';
import { useLiveCars } from '../lib/live-cars';
import { useSiteSettings } from '../lib/live-site-settings';
import {
  buildSourcingWhatsAppMessage,
  CAR_SORT_OPTIONS,
  CARS_PAGE_SIZE,
  computeFilterCounts,
  countActiveFilters,
  DEFAULT_CARS_FILTER_STATE,
  filterAndSortCars,
  parseCarsUrlFilters,
  serializeCarsUrlFilters,
  type CarsFilterState,
} from '../lib/cars-catalogue';
import { buildWhatsAppUrl, cn } from '../lib/format';
import { useRouter } from '../lib/router';
import { Button, ButtonLink, Card, CarLineArtIllustration, Container, WhatsAppIcon } from '../components/ui';
import { CarsFilterControls } from '../components/cars/CarsFilterControls';
import { MobileFilterSheet } from '../components/cars/MobileFilterSheet';
import { VehicleCard } from '../components/cars/VehicleCard';

export function CarsPage() {
  const { search, navigate } = useRouter();
  const { cars } = useLiveCars();
  const { settings } = useSiteSettings();
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  const { favourites, compareNotice } = useCarCollections();

  const filters = useMemo(() => parseCarsUrlFilters(search), [search]);
  const [visibleCount, setVisibleCount] = useState(CARS_PAGE_SIZE);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);

  const [sortChangedPop, setSortChangedPop] = useState(false);

  // Reset pagination to 12 whenever filters, sort, or saved-only toggle changes
  useEffect(() => {
    setVisibleCount(CARS_PAGE_SIZE);
  }, [search, savedOnly]);

  // Turn off savedOnly automatically if the user clears their last saved car
  useEffect(() => {
    if (savedOnly && favourites.length === 0) {
      setSavedOnly(false);
    }
  }, [savedOnly, favourites.length]);

  useEffect(() => {
    if (!sortChangedPop) return;
    const timer = window.setTimeout(() => setSortChangedPop(false), 260);
    return () => window.clearTimeout(timer);
  }, [sortChangedPop]);

  const soldCount = useMemo(
    () => cars.filter((car) => car.status === 'sold').length,
    [cars],
  );

  // Mirrors the 2-query server budget:
  // Query 1: filterAndSortCars (equivalent to single-query listCars)
  // Query 2: computeFilterCounts (equivalent to single-query getCarFilterCounts)
  const filterCounts = useMemo(
    () => computeFilterCounts(cars, filters.includeSold),
    [cars, filters.includeSold],
  );

  const matchingCars = useMemo(() => {
    const list = filterAndSortCars(cars, filters);
    if (!savedOnly) return list;
    const favSet = new Set(favourites);
    return list.filter((car) => favSet.has(car.slug));
  }, [cars, filters, savedOnly, favourites]);

  const visibleCars = useMemo(
    () => matchingCars.slice(0, visibleCount),
    [matchingCars, visibleCount],
  );

  const activeFilterCount = countActiveFilters(filters);
  const remainingCount = Math.max(0, matchingCars.length - visibleCars.length);

  const applyFiltersToUrl = (nextFilters: CarsFilterState) => {
    const nextUrl = serializeCarsUrlFilters(nextFilters);
    navigate(nextUrl, { scroll: false });
  };

  const handleSortChange = (nextSort: CarSortOption) => {
    setSortChangedPop(true);
    applyFiltersToUrl({ ...filters, sort: nextSort });
  };

  const handleClearFilters = () => {
    setSavedOnly(false);
    navigate('/cars', { scroll: false });
  };

  const sourcingWhatsAppHref = buildWhatsAppUrl(
    buildSourcingWhatsAppMessage(filters, settings),
    settings.whatsapp,
  );

  return (
    <div className="surface-bone pb-24">
      {/* Page header band */}
      <section className="surface-white">
        <Container className="py-8 sm:py-12 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.06em] uppercase text-brass-dark">
              <span className="inline-block w-5 h-[2px] bg-brass" aria-hidden="true" />
              <span>{settings.city} showroom stock</span>
            </div>
            <h1 className="font-heading font-bold text-[28px] sm:text-[36px] leading-[1.14] tracking-[-0.025em] text-midnight">
              Available cars
            </h1>
            <p className="text-[15px] text-ink-secondary leading-relaxed">
              Every listed car is inspected before going onto our {settings.city} yard. Whether you want to
              buy a Toyota in {settings.city} or compare other clean imports and locally used cars, filter by
              make, budget, or mileage and share any search.
            </p>
          </div>

          {favourites.length > 0 ? (
            <button
              type="button"
              onClick={() => setSavedOnly((prev) => !prev)}
              aria-pressed={savedOnly}
              data-testid="toggle-saved-only"
              className={cn(
                'tactile-btn mm-chip inline-flex items-center gap-2 self-start sm:self-auto min-h-[44px] lg:min-h-[40px] px-4 py-2 rounded-[8px] border text-sm font-medium shadow-rest hover:-translate-y-0.5 hover:shadow-hover active:translate-y-px active:scale-[0.97] active:shadow-pressed cursor-pointer',
                savedOnly
                  ? 'text-white border-signal'
                  : 'bg-bone text-midnight border-line hover:border-midnight',
              )}
            >
              <span aria-hidden="true" className="mm-chip-fill bg-signal" />
              <Heart
                className={cn('relative z-10 w-4 h-4', savedOnly && 'fill-current animate-heart-pop')}
                aria-hidden="true"
              />
              <span className="relative z-10">Saved ({favourites.length})</span>
            </button>
          ) : null}
        </Container>
        <div aria-hidden="true" className="hairline-brass" />
      </section>

      {/* Main layout: desktop left filter sidebar + right results column */}
      <section className="py-8">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Desktop filter sidebar */}
            <aside
              aria-label="Vehicle filters"
              className="hidden lg:block lg:col-span-3 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto"
              data-testid="desktop-filter-sidebar"
            >
              <Card padding="md" className="space-y-6">
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-line">
                  <div className="flex items-center gap-2">
                    <h2 className="font-heading font-semibold text-base text-midnight">Filters</h2>
                    {activeFilterCount > 0 ? (
                      <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-[6px] bg-bone border border-line text-xs font-medium text-midnight tabular-nums">
                        {activeFilterCount}
                      </span>
                    ) : null}
                  </div>
                  {activeFilterCount > 0 || savedOnly ? (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="text-xs font-medium text-signal-hover hover:underline cursor-pointer"
                    >
                      Clear filters
                    </button>
                  ) : null}
                </div>

                <CarsFilterControls
                  filters={filters}
                  counts={filterCounts}
                  soldCount={soldCount}
                  onChange={applyFiltersToUrl}
                />
              </Card>
            </aside>

            {/* Right results area */}
            <div className="lg:col-span-9 space-y-6">
              {/* Top results toolbar */}
              <div className="bg-surface border border-line rounded-[8px] shadow-rest px-3 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
                <div className="flex flex-wrap items-center justify-between sm:justify-start gap-3 sm:gap-4">
                  {/* Mobile Filters button (opens bottom sheet) */}
                  <button
                    type="button"
                    onClick={() => setMobileSheetOpen(true)}
                    data-testid="mobile-filters-trigger"
                    className="lg:hidden tactile-btn tactile-btn-dark inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-[8px] bg-midnight text-bone text-sm font-medium shadow-rest cursor-pointer hover:bg-graphite hover:-translate-y-0.5 active:translate-y-px active:scale-[0.98]"
                  >
                    <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                    <span>Filters</span>
                    {activeFilterCount > 0 ? (
                      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-[4px] bg-signal text-white text-xs font-semibold tabular-nums">
                        {activeFilterCount}
                      </span>
                    ) : null}
                  </button>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p
                      className="text-sm font-medium text-midnight tabular-nums"
                      data-testid="cars-result-count"
                    >
                      {matchingCars.length === 0
                        ? '0 cars found'
                        : visibleCars.length < matchingCars.length
                          ? `Showing ${visibleCars.length} of ${matchingCars.length} cars`
                          : `${matchingCars.length} ${matchingCars.length === 1 ? 'car' : 'cars'} found`}
                    </p>

                    {activeFilterCount > 0 || savedOnly ? (
                      <button
                        type="button"
                        onClick={handleClearFilters}
                        data-testid="clear-filters-btn"
                        className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-[32px] px-2 -mx-2 text-xs font-medium text-signal-hover hover:text-signal underline underline-offset-2 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Clear filters</span>
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* Sort dropdown */}
                <div className="mm-field group/field flex items-center gap-2 sm:shrink-0" data-tone="light" data-filled="true">
                  <label
                    htmlFor="cars-sort-select"
                    className="mm-field-label text-xs font-medium text-ink-secondary group-focus-within/field:text-midnight whitespace-nowrap"
                  >
                    Sort by
                  </label>
                  <div
                    className={cn('mm-field-shell flex-1 sm:flex-none', sortChangedPop && 'mm-control-pop')}
                    onAnimationEnd={() => setSortChangedPop(false)}
                  >
                    <select
                      id="cars-sort-select"
                      value={filters.sort}
                      onChange={(e) => handleSortChange(e.target.value as CarSortOption)}
                      data-testid="cars-sort"
                      className="w-full min-h-[44px] lg:min-h-[40px] pl-3 pr-9 py-1.5 rounded-[8px] border border-[#D4CFC5] bg-surface text-sm text-midnight appearance-none focus:outline-none focus:border-midnight/70 cursor-pointer"
                    >
                      {CAR_SORT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="mm-select-chevron w-4 h-4 text-ink-secondary group-focus-within/field:text-midnight pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <span aria-hidden="true" className="mm-field-ring" />
                    <span aria-hidden="true" className="mm-field-focus-bar" />
                  </div>
                </div>
              </div>

              {/* Max 3 compare notice */}
              {compareNotice ? (
                <div
                  role="status"
                  className="rounded-[8px] border border-brass/50 bg-[#FBF7EE] px-4 py-3 text-sm text-midnight"
                >
                  {compareNotice}
                </div>
              ) : null}

              {/* Vehicle grid OR helpful empty state */}
              {visibleCars.length > 0 ? (
                <>
                  <h2 className="sr-only">Matching cars in stock</h2>
                  <div
                    className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6"
                    data-testid="cars-grid"
                  >
                    {visibleCars.map((car) => (
                      <VehicleCard key={car.slug} car={car} />
                    ))}
                  </div>

                  {/* Load more pagination (12 at a time, not infinite scroll) */}
                  {remainingCount > 0 ? (
                    <div className="pt-4 flex flex-col items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="lg"
                        onClick={() => setVisibleCount((prev) => prev + CARS_PAGE_SIZE)}
                        data-testid="cars-load-more"
                      >
                        Load more ({remainingCount} remaining)
                      </Button>
                      <p className="text-xs text-ink-secondary tabular-nums">
                        Showing {visibleCars.length} of {matchingCars.length} cars
                      </p>
                    </div>
                  ) : null}
                </>
              ) : (
                <Card
                  padding="lg"
                  className="text-center space-y-5 max-w-xl mx-auto my-4 sm:my-6 lg:sticky lg:top-24"
                  data-testid="cars-empty-state"
                >
                  <CarLineArtIllustration tone="light" className="pt-1" />

                  <div className="space-y-2">
                    <h2 className="font-heading font-semibold text-xl text-midnight">
                      Nothing matches those filters today
                    </h2>
                    <p className="text-[15px] text-ink-secondary leading-relaxed">
                      Cars on our {settings.city} yard move fast, and we also source clean units to order.
                      Tell {ownerFirst} your preferred model and budget on WhatsApp and he will help find
                      the right one for you.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
                    <ButtonLink
                      href={sourcingWhatsAppHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="primary"
                      size="lg"
                      leftIcon={<WhatsAppIcon className="w-4 h-4" />}
                      data-testid="empty-state-whatsapp"
                    >
                      Ask {ownerFirst} to help find a car
                    </ButtonLink>

                    <Button
                      type="button"
                      variant="secondary"
                      size="lg"
                      onClick={handleClearFilters}
                    >
                      Clear filters
                    </Button>
                  </div>
                </Card>
              )}
            </div>
          </div>
        </Container>
      </section>

      {/* Mobile bottom sheet */}
      <MobileFilterSheet
        open={mobileSheetOpen}
        cars={cars}
        soldCount={soldCount}
        appliedFilters={{ ...DEFAULT_CARS_FILTER_STATE, ...filters }}
        onApply={applyFiltersToUrl}
        onClose={() => setMobileSheetOpen(false)}
      />
    </div>
  );
}
