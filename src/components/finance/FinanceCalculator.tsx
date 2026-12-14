import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Info } from 'lucide-react';
import {
  DEFAULT_DEPOSIT_PERCENT,
  DEFAULT_INTEREST_RATE,
  DEFAULT_LOAN_MONTHS,
  MAX_INTEREST_RATE,
  MAX_LOAN_MONTHS,
  MIN_INTEREST_RATE,
  MIN_LOAN_MONTHS,
  buildFinanceWhatsAppMessage,
  calculateFinanceEstimate,
  clampNumber,
  getDefaultDeposit,
} from '../../lib/finance-calculator';
import { buildWhatsAppUrl, cn, formatPrice } from '../../lib/format';
import { useSiteSettings } from '../../lib/live-site-settings';
import { computeSliderPercent } from '../../lib/scroll-helpers';
import { ButtonLink, Card, WhatsAppIcon } from '../ui';

export interface FinanceCalculatorProps {
  initialPrice?: number;
  carTitle?: string;
  variant?: 'full' | 'compact';
  disabled?: boolean;
  allowPriceEdit?: boolean;
}

const DEPOSIT_PRESETS = [20, 30, 40, 50] as const;
const PERIOD_PRESETS = [12, 24, 36, 48, 60] as const;

export function FinanceCalculator({
  initialPrice = 2_400_000,
  carTitle,
  variant = 'full',
  disabled = false,
  allowPriceEdit = true,
}: FinanceCalculatorProps) {
  const [price, setPrice] = useState<number>(Math.max(100_000, Math.round(initialPrice)));
  const [deposit, setDeposit] = useState<number>(() => getDefaultDeposit(initialPrice));
  const [interestRate, setInterestRate] = useState<number>(DEFAULT_INTEREST_RATE);
  const [months, setMonths] = useState<number>(DEFAULT_LOAN_MONTHS);
  const [activeSlider, setActiveSlider] = useState<'rate' | 'months' | null>(null);

  // Sync price & 30% default deposit when switching cars
  useEffect(() => {
    const safePrice = Math.max(100_000, Math.round(initialPrice));
    setPrice(safePrice);
    setDeposit(getDefaultDeposit(safePrice));
  }, [initialPrice]);

  const estimate = useMemo(
    () =>
      calculateFinanceEstimate({
        price,
        deposit,
        annualRatePercent: interestRate,
        months,
      }),
    [price, deposit, interestRate, months],
  );

  const handlePriceChange = (raw: string) => {
    const numeric = Number(raw.replace(/[^0-9]/g, ''));
    const nextPrice = Number.isFinite(numeric) ? Math.min(50_000_000, Math.max(0, numeric)) : 0;
    const prevRatio = price > 0 ? deposit / price : DEFAULT_DEPOSIT_PERCENT / 100;
    setPrice(nextPrice);
    setDeposit(Math.round(nextPrice * clampNumber(prevRatio, 0, 1)));
  };

  const handleDepositChange = (raw: string) => {
    const numeric = Number(raw.replace(/[^0-9]/g, ''));
    const nextDeposit = Number.isFinite(numeric) ? clampNumber(numeric, 0, price) : 0;
    setDeposit(nextDeposit);
  };

  const handleDepositPreset = (pct: number) => {
    setDeposit(Math.round((price * pct) / 100));
  };

  const handleRateChange = (raw: string) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      setInterestRate(DEFAULT_INTEREST_RATE);
      return;
    }
    setInterestRate(clampNumber(parsed, MIN_INTEREST_RATE, MAX_INTEREST_RATE));
  };

  const { settings } = useSiteSettings();
  const whatsAppHref = buildWhatsAppUrl(
    buildFinanceWhatsAppMessage(estimate, carTitle, settings),
    settings.whatsapp,
  );
  const isCompact = variant === 'compact';

  return (
    <Card
      padding={isCompact ? 'md' : 'lg'}
      className="space-y-6 bg-surface border-line shadow-rest"
      data-testid={isCompact ? 'finance-calculator-compact' : 'finance-calculator-full'}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-line">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] bg-bone border border-line text-brass-dark shrink-0">
            <Calculator className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-heading font-semibold text-lg text-midnight">
              {isCompact ? 'Instalment calculator' : 'Estimate your monthly instalments'}
            </h2>
            <p className="text-sm text-ink-secondary">
              {carTitle ? `Estimated for ${carTitle}` : 'Guide for Kenyan bank asset finance and Sacco loans'}
            </p>
          </div>
        </div>
        {isCompact ? (
          <ButtonLink href={`/finance?price=${price}${carTitle ? `&car=${encodeURIComponent(carTitle)}` : ''}`} variant="secondary" size="sm">
            Full calculator
          </ButtonLink>
        ) : null}
      </div>

      <div className={cn('grid grid-cols-1 gap-6', !isCompact && 'lg:grid-cols-12')}>
        {/* Left: Controls */}
        <div className={cn('space-y-5', !isCompact && 'lg:col-span-7')}>
          {/* Car price */}
          <div
            className="mm-field group/field space-y-1.5"
            data-tone="light"
            data-filled={price > 0 ? 'true' : undefined}
          >
            <label
              htmlFor={`calc-price-${variant}`}
              className="mm-field-label flex items-center justify-between text-sm font-medium text-midnight"
            >
              <span>Car price (KSh)</span>
              <span className="font-semibold tabular-nums text-midnight">{formatPrice(price)}</span>
            </label>
            <div className="mm-field-shell">
              <input
                id={`calc-price-${variant}`}
                type="text"
                inputMode="numeric"
                disabled={disabled || !allowPriceEdit}
                value={price ? price.toLocaleString('en-KE') : ''}
                onChange={(e) => handlePriceChange(e.target.value)}
                data-testid="calc-price-input"
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-[8px] border border-[#D4CFC5] bg-surface text-base text-midnight tabular-nums focus:outline-none focus:border-midnight/70 disabled:bg-bone disabled:text-ink-secondary"
              />
              <span aria-hidden="true" className="mm-field-ring" />
              <span aria-hidden="true" className="mm-field-focus-bar" />
            </div>
          </div>

          {/* Deposit (default 30%) */}
          <div
            className="mm-field group/field space-y-2.5"
            data-tone="light"
            data-filled="true"
          >
            <label
              htmlFor={`calc-deposit-${variant}`}
              className="mm-field-label flex items-center justify-between text-sm font-medium text-midnight"
            >
              <span>Deposit ({estimate.depositPercent}%)</span>
              <span className="font-semibold tabular-nums text-midnight">{formatPrice(deposit)}</span>
            </label>
            <div className="mm-field-shell">
              <input
                id={`calc-deposit-${variant}`}
                type="text"
                inputMode="numeric"
                disabled={disabled}
                value={deposit ? deposit.toLocaleString('en-KE') : '0'}
                onChange={(e) => handleDepositChange(e.target.value)}
                data-testid="calc-deposit-input"
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-[8px] border border-[#D4CFC5] bg-surface text-base text-midnight tabular-nums focus:outline-none focus:border-midnight/70 disabled:opacity-60"
              />
              <span aria-hidden="true" className="mm-field-ring" />
              <span aria-hidden="true" className="mm-field-focus-bar" />
            </div>
            <div className="grid grid-cols-4 gap-2">
              {DEPOSIT_PRESETS.map((pct) => {
                const active = estimate.depositPercent === pct;
                return (
                  <button
                    key={pct}
                    type="button"
                    disabled={disabled}
                    aria-pressed={active}
                    onClick={() => handleDepositPreset(pct)}
                    data-testid={`calc-deposit-preset-${pct}`}
                    className={cn(
                      'tactile-btn mm-chip min-h-[44px] lg:min-h-[40px] rounded-[8px] border text-sm font-medium hover:-translate-y-0.5 active:translate-y-px active:scale-[0.97] cursor-pointer tabular-nums',
                      active
                        ? 'text-white border-midnight shadow-rest'
                        : 'bg-bone text-midnight border-line hover:border-midnight/40',
                      disabled && 'opacity-50 cursor-not-allowed',
                    )}
                  >
                    <span aria-hidden="true" className="mm-chip-fill bg-midnight" />
                    <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="mm-chip-pip w-1.5 h-1.5 rounded-full bg-brass"
                      />
                      <span>{pct}%</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interest rate + Period row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              className="mm-field group/field space-y-2"
              data-tone="light"
              data-filled="true"
            >
              <label
                htmlFor={`calc-rate-${variant}`}
                className="mm-field-label flex items-center justify-between text-sm font-medium text-midnight"
              >
                <span>Interest rate (p.a.)</span>
                <span className="font-semibold tabular-nums text-midnight">{interestRate}%</span>
              </label>
              <div className="mm-field-shell">
                <input
                  id={`calc-rate-${variant}`}
                  type="number"
                  inputMode="decimal"
                  min={MIN_INTEREST_RATE}
                  max={MAX_INTEREST_RATE}
                  step={0.5}
                  disabled={disabled}
                  value={interestRate}
                  onChange={(e) => handleRateChange(e.target.value)}
                  data-testid="calc-rate-input"
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-[8px] border border-[#D4CFC5] bg-surface text-base text-midnight tabular-nums focus:outline-none focus:border-midnight/70 disabled:opacity-60"
                />
                <span aria-hidden="true" className="mm-field-ring" />
                <span aria-hidden="true" className="mm-field-focus-bar" />
              </div>

              {(() => {
                const ratePercent = computeSliderPercent(
                  interestRate,
                  MIN_INTEREST_RATE,
                  MAX_INTEREST_RATE,
                );
                return (
                  <div
                    className="mm-slider-wrap relative h-11 flex items-center"
                    data-dragging={activeSlider === 'rate' ? 'true' : undefined}
                  >
                    <div className="w-full h-1.5 rounded-full bg-line relative overflow-hidden">
                      <div
                        className="h-full bg-signal rounded-full origin-left"
                        style={{
                          width: `${ratePercent}%`,
                        }}
                      />
                    </div>
                    <span
                      aria-hidden="true"
                      className="mm-slider-halo z-10"
                      style={{
                        left: `calc(${ratePercent}% + ${10 - ratePercent * 0.2}px)`,
                      }}
                    />
                    <input
                      type="range"
                      aria-label="Interest rate percentage per year"
                      min={MIN_INTEREST_RATE}
                      max={MAX_INTEREST_RATE}
                      step={0.5}
                      disabled={disabled}
                      value={interestRate}
                      onChange={(e) => handleRateChange(e.target.value)}
                      onPointerDown={() => setActiveSlider('rate')}
                      onPointerUp={() => setActiveSlider(null)}
                      onPointerCancel={() => setActiveSlider(null)}
                      onFocus={() => setActiveSlider('rate')}
                      onBlur={() => setActiveSlider(null)}
                      className="range-slider-thumb absolute inset-0 w-full h-11 z-20"
                    />
                  </div>
                );
              })()}
            </div>

            <div className="space-y-2">
              <label
                htmlFor={`calc-months-${variant}`}
                className="flex items-center justify-between text-sm font-medium text-midnight"
              >
                <span>Repayment period</span>
                <span className="font-semibold tabular-nums text-midnight">{months} months</span>
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {PERIOD_PRESETS.map((m) => {
                  const active = months === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={disabled}
                      aria-pressed={active}
                      onClick={() => setMonths(m)}
                      data-testid={`calc-months-${m}`}
                      className={cn(
                        'tactile-btn mm-chip min-h-[48px] rounded-[8px] border text-sm font-medium hover:-translate-y-0.5 active:translate-y-px active:scale-[0.97] cursor-pointer tabular-nums',
                        active
                          ? 'text-white border-midnight shadow-rest'
                          : 'bg-bone text-midnight border-line hover:border-midnight/40',
                        disabled && 'opacity-50 cursor-not-allowed',
                      )}
                    >
                      <span aria-hidden="true" className="mm-chip-fill bg-midnight" />
                      <span className="relative z-10 inline-flex flex-col items-center justify-center leading-tight">
                        <span>{m}</span>
                        <span
                          aria-hidden="true"
                          className="mm-chip-pip mt-0.5 w-3 h-[2px] rounded-full bg-brass"
                        />
                      </span>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const monthsPercent = computeSliderPercent(
                  months,
                  MIN_LOAN_MONTHS,
                  MAX_LOAN_MONTHS,
                );
                return (
                  <div
                    className="mm-slider-wrap relative h-11 flex items-center"
                    data-dragging={activeSlider === 'months' ? 'true' : undefined}
                  >
                    <div className="w-full h-1.5 rounded-full bg-line relative overflow-hidden">
                      <div
                        className="h-full bg-signal rounded-full origin-left"
                        style={{
                          width: `${monthsPercent}%`,
                        }}
                      />
                    </div>
                    <span
                      aria-hidden="true"
                      className="mm-slider-halo z-10"
                      style={{
                        left: `calc(${monthsPercent}% + ${10 - monthsPercent * 0.2}px)`,
                      }}
                    />
                    <input
                      id={`calc-months-${variant}`}
                      type="range"
                      aria-label="Repayment period in months"
                      min={MIN_LOAN_MONTHS}
                      max={MAX_LOAN_MONTHS}
                      step={6}
                      disabled={disabled}
                      value={months}
                      onChange={(e) => setMonths(Number(e.target.value))}
                      onPointerDown={() => setActiveSlider('months')}
                      onPointerUp={() => setActiveSlider(null)}
                      onPointerCancel={() => setActiveSlider(null)}
                      onFocus={() => setActiveSlider('months')}
                      onBlur={() => setActiveSlider(null)}
                      data-testid="calc-months-slider"
                      className="range-slider-thumb absolute inset-0 w-full h-11 z-20"
                    />
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

        {/* Right / Bottom: Summary output */}
        <div
          className={cn(
            'surface-midnight rounded-[8px] border border-line-dark text-bone p-6 flex flex-col justify-between space-y-6 shadow-dark-rest',
            !isCompact && 'lg:col-span-5',
          )}
        >
          <div className="space-y-4">
            <div className="pb-4 border-b border-line-dark">
              <p className="text-sm text-steel">Estimated monthly payment</p>
              <p
                className="mt-1 font-heading font-bold text-3xl sm:text-[34px] leading-tight text-white tabular-nums"
                data-testid="calc-monthly-payment"
              >
                {formatPrice(estimate.monthlyPayment)}{' '}
                <span className="inline-block whitespace-nowrap text-sm font-normal text-steel">/ month</span>
              </p>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-steel">Amount financed</dt>
                <dd className="font-medium text-bone tabular-nums" data-testid="calc-loan-amount">
                  {formatPrice(estimate.loanAmount)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-steel">Total interest</dt>
                <dd className="font-medium text-bone tabular-nums" data-testid="calc-total-interest">
                  {formatPrice(estimate.totalInterest)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-line-dark">
                <dt className="text-bone font-medium">Total repayment ({months} mo)</dt>
                <dd
                  className="font-heading font-semibold text-base text-white tabular-nums"
                  data-testid="calc-total-repayment"
                >
                  {formatPrice(estimate.totalRepayment)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="space-y-3">
            {disabled ? (
              <div className="rounded-[8px] border border-line-dark bg-graphite px-3.5 py-2.5 text-sm text-steel text-center">
                This vehicle is sold. Use the full calculator on the Finance page for available cars.
              </div>
            ) : (
              <ButtonLink
                href={whatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                variant="primary"
                size="lg"
                fullWidth
                leftIcon={<WhatsAppIcon className="w-5 h-5" />}
                data-testid="calc-whatsapp-btn"
              >
                Send figures on WhatsApp
              </ButtonLink>
            )}

            <p className="flex items-start gap-2 text-xs leading-relaxed text-steel" data-testid="calc-disclaimer">
              <Info className="w-4 h-4 text-brass shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                These figures are estimates only and are not an offer of credit. Final instalments
                depend on your bank or Sacco terms, insurance, and valuation.
              </span>
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}
