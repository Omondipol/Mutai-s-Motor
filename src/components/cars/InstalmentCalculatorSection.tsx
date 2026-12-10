import React from 'react';
import { FinanceCalculator } from '../finance/FinanceCalculator';

interface InstalmentCalculatorSectionProps {
  price: number;
  carTitle?: string;
  disabled?: boolean;
}

/**
 * Compact interactive instalment calculator rendered directly on /cars/[slug].
 * Reuses the shared FinanceCalculator component from /finance.
 */
export function InstalmentCalculatorSection({
  price,
  carTitle,
  disabled = false,
}: InstalmentCalculatorSectionProps) {
  return (
    <FinanceCalculator
      initialPrice={price}
      carTitle={carTitle}
      variant="compact"
      disabled={disabled}
      allowPriceEdit={false}
    />
  );
}
