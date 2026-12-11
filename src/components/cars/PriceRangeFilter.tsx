import React, { useEffect, useId, useState } from 'react';
import { formatPrice } from '../../lib/format';
import { computeSliderPercent } from '../../lib/scroll-helpers';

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
  const [activeThumb, setActiveThumb] = useState<'min' | 'max' | null>(null);

  const minInputId = useId();
  const maxInputId = useId();

  useEffect(() => {
    setMinText(minPrice !== undefined ? String(minPrice) : '');
  }, [minPrice]);

  useEffect(() => {
    setMaxText(maxPrice !== undefined ? String(maxPrice) : '');
  }, [maxPrice]);

  const leftPercent = computeSliderPercent(effectiveMin, sliderMin, sliderMax);
  const rightPercent = computeSliderPercent(effectiveMax, sliderMin, sliderMax);
  const activePercent = activeThumb === 'min' ? leftPercent : rightPercent;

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
      <div
        className="mm-slider-wrap relative h-11 flex items-center"
        data-dragging={activeThumb ? 'true' : undefined}
      >
        <div className="w-full h-1.5 rounded-full bg-line relative overflow-hidden">
          <div
            className="absolute top-0 bottom-0 bg-signal rounded-full"
            style={{
              left: `${leftPercent}%`,
              width: `${Math.max(0, rightPercent - leftPercent)}%`,
            }}
          />
        </div>

        <span
          aria-hidden="true"
          className="mm-slider-halo z-10"
          style={{
            left: `calc(${activePercent}% + ${10 - activePercent * 0.2}px)`,
          }}
        />

        <input
          type="range"
          min={sliderMin}
          max={sliderMax}
          step={STEP}
          value={effectiveMin}
          onChange={(e) => handleMinSliderChange(Number(e.target.value))}
          onPointerDown={() => setActiveThumb('min')}
          onPointerUp={() => setActiveThumb(null)}
          onPointerCancel={() => setActiveThumb(null)}
          onFocus={() => setActiveThumb('min')}
          onBlur={() => setActiveThumb(null)}
          aria-label="Minimum price in KSh"
          data-testid="price-slider-min"
          className="range-slider-thumb absolute inset-0 w-full h-11 z-20"
        />

        <input
          type="range"
          min={sliderMin}
          max={sliderMax}
          step={STEP}
          value={effectiveMax}
          onChange={(e) => handleMaxSliderChange(Number(e.target.value))}
          onPointerDown={() => setActiveThumb('max')}
          onPointerUp={() => setActiveThumb(null)}
          onPointerCancel={() => setActiveThumb(null)}
          onFocus={() => setActiveThumb('max')}
          onBlur={() => setActiveThumb(null)}
          aria-label="Maximum price in KSh"
          data-testid="price-slider-max"
          className="range-slider-thumb absolute inset-0 w-full h-11 z-30"
        />
      </div>

      {/* Paired typed inputs */}
      <div className="grid grid-cols-2 gap-2.5">
        <div
          className="mm-field group/field"
          data-tone="light"
          data-filled={minText.length > 0 ? 'true' : undefined}
        >
          <label
            htmlFor={minInputId}
            className="mm-field-label block text-[11px] font-medium text-ink-secondary group-focus-within/field:text-midnight mb-1"
          >
            Min (KSh)
          </label>
          <div className="mm-field-shell">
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
              className="w-full min-h-[44px] lg:min-h-[40px] px-3 py-2 rounded-[8px] border border-[#D4CFC5] bg-surface text-sm text-midnight placeholder:text-[#5B6472] tabular-nums focus:outline-none focus:border-midnight/70"
            />
            <span aria-hidden="true" className="mm-field-ring" />
            <span aria-hidden="true" className="mm-field-focus-bar" />
          </div>
        </div>

        <div
          className="mm-field group/field"
          data-tone="light"
          data-filled={maxText.length > 0 ? 'true' : undefined}
        >
          <label
            htmlFor={maxInputId}
            className="mm-field-label block text-[11px] font-medium text-ink-secondary group-focus-within/field:text-midnight mb-1"
          >
            Max (KSh)
          </label>
          <div className="mm-field-shell">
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
              className="w-full min-h-[44px] lg:min-h-[40px] px-3 py-2 rounded-[8px] border border-[#D4CFC5] bg-surface text-sm text-midnight placeholder:text-[#5B6472] tabular-nums focus:outline-none focus:border-midnight/70"
            />
            <span aria-hidden="true" className="mm-field-ring" />
            <span aria-hidden="true" className="mm-field-focus-bar" />
          </div>
        </div>
      </div>
    </div>
  );
}
