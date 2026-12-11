import React, { useEffect, useId, useState } from 'react';
import {
  BODY_TYPES,
  CONDITION_TYPES,
  DRIVE_TYPES,
  FUEL_TYPES,
  TRANSMISSION_TYPES,
} from '../../lib/vehicle-constants';
import type { CarFilterCounts } from '../../db/queries';
import type { CarsFilterState } from '../../lib/cars-catalogue';
import { cn } from '../../lib/format';
import { Select } from '../ui';
import { PriceRangeFilter } from './PriceRangeFilter';

interface CarsFilterControlsProps {
  filters: CarsFilterState;
  counts: CarFilterCounts;
  soldCount: number;
  onChange: (next: CarsFilterState) => void;
}

interface FacetChoiceListProps<T extends string> {
  label: string;
  options: readonly T[];
  counts: Record<T, number>;
  selected?: T;
  onSelect: (value: T | undefined) => void;
  testIdPrefix: string;
}

function FacetChoiceList<T extends string>({
  label,
  options,
  counts,
  selected,
  onSelect,
  testIdPrefix,
}: FacetChoiceListProps<T>) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-semibold text-ink-secondary">
        {label}
      </legend>
      <div className="space-y-1">
        {options.map((option) => {
          const isSelected = selected === option;
          const count = counts[option] ?? 0;
          return (
            <button
              key={option}
              type="button"
              onClick={() => onSelect(isSelected ? undefined : option)}
              aria-pressed={isSelected}
              data-testid={`${testIdPrefix}-${option.toLowerCase().replace(/\s+/g, '-')}`}
              className={cn(
                'mm-chip w-full min-h-[44px] lg:min-h-[38px] px-3 py-2 lg:py-1.5 rounded-[8px] border text-sm flex items-center justify-between gap-2 text-left active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal',
                isSelected
                  ? 'text-bone border-midnight font-medium shadow-rest'
                  : 'bg-surface text-midnight border-transparent hover:bg-bone hover:border-line',
                count === 0 && !isSelected && 'opacity-65',
              )}
            >
              <span aria-hidden="true" className="mm-chip-fill bg-midnight" />
              <span className="relative z-10 flex items-center gap-2 min-w-0">
                <span
                  aria-hidden="true"
                  className={cn(
                    'mm-chip-pip w-1.5 h-1.5 rounded-full bg-brass shrink-0',
                    !isSelected && 'hidden sm:inline-block',
                  )}
                />
                <span className="truncate">{option}</span>
              </span>
              <span
                className={cn(
                  'relative z-10 text-xs tabular-nums shrink-0',
                  isSelected ? 'text-bone/80' : 'text-ink-secondary',
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function parseOptionalInt(raw: string): number | undefined {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return undefined;
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function CarsFilterControls({
  filters,
  counts,
  soldCount,
  onChange,
}: CarsFilterControlsProps) {
  const minMileageId = useId();
  const maxMileageId = useId();
  const soldToggleId = useId();

  const [minMileageText, setMinMileageText] = useState(
    filters.minMileage !== undefined ? String(filters.minMileage) : '',
  );
  const [maxMileageText, setMaxMileageText] = useState(
    filters.maxMileage !== undefined ? String(filters.maxMileage) : '',
  );

  useEffect(() => {
    setMinMileageText(filters.minMileage !== undefined ? String(filters.minMileage) : '');
  }, [filters.minMileage]);

  useEffect(() => {
    setMaxMileageText(filters.maxMileage !== undefined ? String(filters.maxMileage) : '');
  }, [filters.maxMileage]);

  const sortedMakes = Object.keys(counts.makes).sort((a, b) => a.localeCompare(b));
  const modelsForSelectedMake = filters.make
    ? Object.keys(counts.modelsByMake[filters.make] ?? {}).sort((a, b) => a.localeCompare(b))
    : [];

  const minYearBound = Math.min(2012, counts.bounds.minYear || 2012);
  const maxYearBound = Math.max(2022, counts.bounds.maxYear || 2022);
  const yearOptions: Array<{ value: string; label: string }> = [];
  for (let year = maxYearBound; year >= minYearBound; year -= 1) {
    yearOptions.push({ value: String(year), label: String(year) });
  }

  const update = (patch: Partial<CarsFilterState>) => {
    onChange({ ...filters, ...patch });
  };

  const commitMileage = (nextMinRaw: string, nextMaxRaw: string) => {
    let minMileage = parseOptionalInt(nextMinRaw);
    let maxMileage = parseOptionalInt(nextMaxRaw);
    if (minMileage !== undefined && maxMileage !== undefined && minMileage > maxMileage) {
      const swap = minMileage;
      minMileage = maxMileage;
      maxMileage = swap;
    }
    update({ minMileage, maxMileage });
  };

  return (
    <div className="space-y-6">
      {/* Make & Model */}
      <div className="space-y-3.5">
        <Select
          label="Make"
          placeholder="All makes"
          value={filters.make ?? ''}
          onChange={(e) => {
            const nextMake = e.target.value || undefined;
            update({ make: nextMake, model: undefined });
          }}
          options={sortedMakes.map((make) => ({
            value: make,
            label: `${make} (${counts.makes[make]})`,
          }))}
          data-testid="filter-make"
        />

        <Select
          label="Model"
          placeholder={filters.make ? 'All models' : 'Select make first'}
          disabled={!filters.make}
          value={filters.model ?? ''}
          onChange={(e) => update({ model: e.target.value || undefined })}
          options={modelsForSelectedMake.map((model) => ({
            value: model,
            label: `${model} (${counts.modelsByMake[filters.make!]?.[model] ?? 0})`,
          }))}
          data-testid="filter-model"
        />
      </div>

      {/* Price range (slider + typed inputs) */}
      <div className="pt-5 border-t border-line space-y-2.5">
        <p className="text-xs font-semibold text-ink-secondary">
          Price range
        </p>
        <PriceRangeFilter
          minBound={counts.bounds.minPrice}
          maxBound={counts.bounds.maxPrice}
          minPrice={filters.minPrice}
          maxPrice={filters.maxPrice}
          onChange={({ minPrice, maxPrice }) => update({ minPrice, maxPrice })}
        />
      </div>

      {/* Year range */}
      <div className="pt-5 border-t border-line space-y-2.5">
        <p className="text-xs font-semibold text-ink-secondary">
          Year range
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <Select
            label="From"
            placeholder="Any"
            value={filters.minYear !== undefined ? String(filters.minYear) : ''}
            onChange={(e) => {
              const nextMin = e.target.value ? Number(e.target.value) : undefined;
              const nextMax =
                nextMin !== undefined && filters.maxYear !== undefined && nextMin > filters.maxYear
                  ? nextMin
                  : filters.maxYear;
              update({ minYear: nextMin, maxYear: nextMax });
            }}
            options={yearOptions}
            data-testid="filter-year-min"
          />

          <Select
            label="To"
            placeholder="Any"
            value={filters.maxYear !== undefined ? String(filters.maxYear) : ''}
            onChange={(e) => {
              const nextMax = e.target.value ? Number(e.target.value) : undefined;
              const nextMin =
                nextMax !== undefined && filters.minYear !== undefined && nextMax < filters.minYear
                  ? nextMax
                  : filters.minYear;
              update({ minYear: nextMin, maxYear: nextMax });
            }}
            options={yearOptions}
            data-testid="filter-year-max"
          />
        </div>
      </div>

      {/* Mileage range */}
      <div className="pt-5 border-t border-line space-y-2.5">
        <p className="text-xs font-semibold text-ink-secondary">
          Mileage (km)
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <div
            className="mm-field group/field"
            data-tone="light"
            data-filled={minMileageText.length > 0 ? 'true' : undefined}
          >
            <label htmlFor={minMileageId} className="mm-field-label block text-[11px] font-medium text-ink-secondary group-focus-within/field:text-midnight mb-1">
              Min km
            </label>
            <div className="mm-field-shell">
              <input
                id={minMileageId}
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={minMileageText}
                onChange={(e) => setMinMileageText(e.target.value)}
                onBlur={() => commitMileage(minMileageText, maxMileageText)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitMileage(minMileageText, maxMileageText);
                  }
                }}
                data-testid="filter-mileage-min"
                className="w-full min-h-[44px] lg:min-h-[40px] px-3 py-2 rounded-[8px] border border-[#D4CFC5] bg-surface text-sm text-midnight placeholder:text-[#5B6472] tabular-nums focus:outline-none focus:border-midnight/70"
              />
              <span aria-hidden="true" className="mm-field-ring" />
              <span aria-hidden="true" className="mm-field-focus-bar" />
            </div>
          </div>

          <div
            className="mm-field group/field"
            data-tone="light"
            data-filled={maxMileageText.length > 0 ? 'true' : undefined}
          >
            <label htmlFor={maxMileageId} className="mm-field-label block text-[11px] font-medium text-ink-secondary group-focus-within/field:text-midnight mb-1">
              Max km
            </label>
            <div className="mm-field-shell">
              <input
                id={maxMileageId}
                type="text"
                inputMode="numeric"
                placeholder="200,000"
                value={maxMileageText}
                onChange={(e) => setMaxMileageText(e.target.value)}
                onBlur={() => commitMileage(minMileageText, maxMileageText)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitMileage(minMileageText, maxMileageText);
                  }
                }}
                data-testid="filter-mileage-max"
                className="w-full min-h-[44px] lg:min-h-[40px] px-3 py-2 rounded-[8px] border border-[#D4CFC5] bg-surface text-sm text-midnight placeholder:text-[#5B6472] tabular-nums focus:outline-none focus:border-midnight/70"
              />
              <span aria-hidden="true" className="mm-field-ring" />
              <span aria-hidden="true" className="mm-field-focus-bar" />
            </div>
          </div>
        </div>
      </div>

      {/* Body type */}
      <div className="pt-5 border-t border-line">
        <FacetChoiceList
          label="Body type"
          options={BODY_TYPES}
          counts={counts.bodyTypes}
          selected={filters.bodyType}
          onSelect={(bodyType) => update({ bodyType })}
          testIdPrefix="filter-body"
        />
      </div>

      {/* Fuel */}
      <div className="pt-5 border-t border-line">
        <FacetChoiceList
          label="Fuel"
          options={FUEL_TYPES}
          counts={counts.fuels}
          selected={filters.fuel}
          onSelect={(fuel) => update({ fuel })}
          testIdPrefix="filter-fuel"
        />
      </div>

      {/* Transmission */}
      <div className="pt-5 border-t border-line">
        <FacetChoiceList
          label="Transmission"
          options={TRANSMISSION_TYPES}
          counts={counts.transmissions}
          selected={filters.transmission}
          onSelect={(transmission) => update({ transmission })}
          testIdPrefix="filter-transmission"
        />
      </div>

      {/* Drive */}
      <div className="pt-5 border-t border-line">
        <FacetChoiceList
          label="Drive"
          options={DRIVE_TYPES}
          counts={counts.drives}
          selected={filters.drive}
          onSelect={(drive) => update({ drive })}
          testIdPrefix="filter-drive"
        />
      </div>

      {/* Condition */}
      <div className="pt-5 border-t border-line">
        <FacetChoiceList
          label="Condition"
          options={CONDITION_TYPES}
          counts={counts.conditions}
          selected={filters.condition}
          onSelect={(condition) => update({ condition })}
          testIdPrefix="filter-condition"
        />
      </div>

      {/* Include sold toggle */}
      <div className="pt-5 border-t border-line">
        <div className="flex items-center justify-between gap-3 min-h-[44px]">
          <label htmlFor={soldToggleId} className="cursor-pointer py-1 flex-1">
            <span className="block text-sm font-medium text-midnight">Include sold cars</span>
            <span className="block text-xs text-ink-secondary">
              Show {soldCount} recently sold {soldCount === 1 ? 'car' : 'cars'}
            </span>
          </label>
          <button
            id={soldToggleId}
            type="button"
            role="switch"
            aria-checked={filters.includeSold}
            onClick={() => update({ includeSold: !filters.includeSold })}
            data-testid="filter-include-sold"
            className={cn(
              'mm-switch-btn relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border overflow-visible cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal after:content-[""] after:absolute after:-inset-2',
              filters.includeSold
                ? 'border-signal bg-[#D6D1C7]'
                : 'bg-[#D6D1C7] border-[#C9C3B8]',
            )}
          >
            <span
              aria-hidden="true"
              className="mm-switch-fill absolute inset-0 rounded-full bg-signal"
            />
            <span
              className={cn(
                'mm-switch-thumb relative z-10 inline-block h-5 w-5 rounded-full bg-surface shadow-xs',
                filters.includeSold ? 'translate-x-6' : 'translate-x-1',
              )}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
