import React, { useEffect, useId, useState } from 'react';
import { formatPrice } from '../../lib/format';

interface PriceRangeFilterProps {
  minBound: number;
  maxBound: number;
  minPrice?: number;
  maxPrice?: number;
  onChange: (next: { minPrice?: number; maxPrice?: number }) => void;
}

const STEP = 50000;

function roundDownStep(value: number, step: number): number {
  return Math.max(0, Math.floor(value / step) * step);
}

function roundUpStep(value: number, step: number): number {
  return Math.ceil(value / step) * step;
}

function parseNumericInput(raw: string): number | undefined {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return undefined;
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function PriceRangeFilter({
  minBound,
  maxBound,
  minPrice,
  maxPrice,
  onChange,
}: PriceRangeFilterProps) {
  const sliderMin = roundDownStep(minBound, STEP);
  const sliderMax = Math.max(sliderMin + STEP, roundUpStep(maxBound, STEP));

  const effectiveMin = minPrice !== undefined ? Math.max(sliderMin, Math.min(minPrice, sliderMax)) : sliderMin;
  const effectiveMax = maxPrice !== undefined ? Math.max(sliderMin, Math.min(maxPrice, sliderMax)) : sliderMax;

  const [minText, setMinText] = useState(minPrice !== undefined ? String(minPrice) : '');
  const [maxText, setMaxText] = useState(maxPrice !== undefined ? String(maxPrice) : '');

  const minInputId = useId();
  const maxInputId = useId();

  useEffect(() => {
    setMinText(minPrice !== undefined ? String(minPrice) : '');
  }, [minPrice]);

  useEffect(() => {
    setMaxText(maxPrice !== undefined ? String(maxPrice) : '');
  }, [maxPrice]);

  const span = Math.max(STEP, sliderMax - sliderMin);
  const leftPercent = Math.max(0, Math.min(100, ((effectiveMin - sliderMin) / span) * 100));
  const rightPercent = Math.max(0, Math.min(100, ((effectiveMax - sliderMin) / span) * 100));

  const handleMinSliderChange = (rawVal: number) => {
    const clamped = Math.min(rawVal, effectiveMax);
    onChange({
      minPrice: clamped <= sliderMin ? undefined : clamped,
      maxPrice,
    });
  };

  const handleMaxSliderChange = (rawVal: number) => {
    const clamped = Math.max(rawVal, effectiveMin);
    onChange({
      minPrice,
      maxPrice: clamped >= sliderMax ? undefined : clamped,
    });
  };

  const commitTypedInputs = (nextMinText: string, nextMaxText: string) => {
    let parsedMin = parseNumericInput(nextMinText);
    let parsedMax = parseNumericInput(nextMaxText);

    if (parsedMin !== undefined && parsedMax !== undefined && parsedMin > parsedMax) {
      const swap = parsedMin;
      parsedMin = parsedMax;
      parsedMax = swap;
    }

    onChange({
      minPrice: parsedMin,
      maxPrice: parsedMax,
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs text-ink-secondary tabular-nums">
        <span>{formatPrice(effectiveMin)}</span>
        <span>{formatPrice(effectiveMax)}</span>
      </div>

      {/* Dual-thumb range slider */}
      <div className="relative h-7 flex items-center">
        <div className="w-full h-1.5 rounded-full bg-line relative overflow-hidden">
          <div
            className="absolute top-0 bottom-0 bg-signal rounded-full"
            style={{
              left: `${leftPercent}%`,
              width: `${Math.max(0, rightPercent - leftPercent)}%`,
            }}
          />
        </div>

        <input
          type="range"
          min={sliderMin}
          max={sliderMax}
          step={STEP}
          value={effectiveMin}
          onChange={(e) => handleMinSliderChange(Number(e.target.value))}
          aria-label="Minimum price in KSh"
          data-testid="price-slider-min"
          className="range-slider-thumb absolute inset-0 w-full h-7 z-20"
        />

        <input
          type="range"
          min={sliderMin}
          max={sliderMax}
          step={STEP}
          value={effectiveMax}
          onChange={(e) => handleMaxSliderChange(Number(e.target.value))}
          aria-label="Maximum price in KSh"
          data-testid="price-slider-max"
          className="range-slider-thumb absolute inset-0 w-full h-7 z-30"
        />
      </div>

      {/* Paired typed inputs */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label htmlFor={minInputId} className="block text-[11px] font-medium text-ink-secondary mb-1">
            Min (KSh)
          </label>
          <input
            id={minInputId}
            type="text"
            inputMode="numeric"
            placeholder={sliderMin.toLocaleString('en-KE')}
            value={minText}
            onChange={(e) => setMinText(e.target.value)}
            onBlur={() => commitTypedInputs(minText, maxText)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitTypedInputs(minText, maxText);
              }
            }}
            data-testid="price-input-min"
            className="w-full min-h-[40px] px-3 py-2 rounded-[8px] border border-[#D4CFC5] bg-surface text-sm text-midnight placeholder:text-[#5B6472] tabular-nums focus:outline-none focus:border-midnight focus:ring-2 focus:ring-midnight/12"
          />
        </div>

        <div>
          <label htmlFor={maxInputId} className="block text-[11px] font-medium text-ink-secondary mb-1">
            Max (KSh)
          </label>
          <input
            id={maxInputId}
            type="text"
            inputMode="numeric"
            placeholder={sliderMax.toLocaleString('en-KE')}
            value={maxText}
            onChange={(e) => setMaxText(e.target.value)}
            onBlur={() => commitTypedInputs(minText, maxText)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitTypedInputs(minText, maxText);
              }
            }}
            data-testid="price-input-max"
            className="w-full min-h-[40px] px-3 py-2 rounded-[8px] border border-[#D4CFC5] bg-surface text-sm text-midnight placeholder:text-[#5B6472] tabular-nums focus:outline-none focus:border-midnight focus:ring-2 focus:ring-midnight/12"
          />
        </div>
      </div>
    </div>
  );
}
