import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { SeedCar } from '../../db/seed-data';
import {
  computeFilterCounts,
  countActiveFilters,
  DEFAULT_CARS_FILTER_STATE,
  filterAndSortCars,
  type CarsFilterState,
} from '../../lib/cars-catalogue';
import { Button } from '../ui';
import { CarsFilterControls } from './CarsFilterControls';

interface MobileFilterSheetProps {
  open: boolean;
  cars: SeedCar[];
  soldCount: number;
  appliedFilters: CarsFilterState;
  onApply: (next: CarsFilterState) => void;
  onClose: () => void;
}

export function MobileFilterSheet({
  open,
  cars,
  soldCount,
  appliedFilters,
  onApply,
  onClose,
}: MobileFilterSheetProps) {
  const [draft, setDraft] = useState<CarsFilterState>(appliedFilters);

  useEffect(() => {
    if (open) {
      setDraft(appliedFilters);
    }
  }, [open, appliedFilters]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const draftCounts = useMemo(
    () => computeFilterCounts(cars, draft.includeSold),
    [cars, draft.includeSold],
  );
  const draftResultCount = useMemo(
    () => filterAndSortCars(cars, draft).length,
    [cars, draft],
  );
  const activeCount = countActiveFilters(draft);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] lg:hidden flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Filter cars"
      data-testid="mobile-filter-sheet"
    >
      {/* Scrim */}
      <button
        type="button"
        aria-label="Close filters"
        onClick={onClose}
        className="absolute inset-0 bg-midnight/60 cursor-pointer animate-scrim-in"
      />

      {/* Bottom sheet panel */}
      <div className="relative z-10 bg-surface rounded-t-[16px] border-t border-line max-h-[88dvh] flex flex-col shadow-header animate-sheet-up">
        {/* Grab handle */}
        <div className="flex justify-center pt-2.5 pb-1">
          <span className="w-10 h-1 rounded-full bg-line" aria-hidden="true" />
        </div>

        {/* Sticky header */}
        <div className="px-4 pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))] py-3 border-b border-line flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="font-heading font-semibold text-base text-midnight">Filters</h2>
            {activeCount > 0 ? (
              <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-[6px] bg-bone border border-line text-xs font-medium text-midnight tabular-nums">
                {activeCount}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            {activeCount > 0 ? (
              <button
                type="button"
                onClick={() => setDraft({ ...DEFAULT_CARS_FILTER_STATE, sort: draft.sort })}
                className="inline-flex items-center min-h-[44px] text-xs font-medium text-signal-hover hover:text-signal px-2.5 cursor-pointer"
              >
                Clear filters
              </button>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close filters"
              className="inline-flex items-center justify-center w-11 h-11 rounded-[8px] text-midnight hover:bg-bone active:scale-95 transition-transform duration-150 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable filters body */}
        <div className="flex-1 overflow-y-auto px-4 pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))] py-5">
          <CarsFilterControls
            filters={draft}
            counts={draftCounts}
            soldCount={soldCount}
            onChange={setDraft}
          />
        </div>

        {/* Sticky Apply footer with live result count & safe-area bottom inset */}
        <div className="px-4 pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))] pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] border-t border-line bg-surface flex items-center gap-3">
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            data-testid="mobile-filter-apply"
          >
            Apply ({draftResultCount} {draftResultCount === 1 ? 'car' : 'cars'})
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
