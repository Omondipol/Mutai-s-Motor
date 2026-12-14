import { formatPrice } from './format';
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from './site-settings-schema';

export const DEFAULT_DEPOSIT_PERCENT = 30;
export const DEFAULT_INTEREST_RATE = 14;
export const DEFAULT_LOAN_MONTHS = 48;
export const MIN_LOAN_MONTHS = 12;
export const MAX_LOAN_MONTHS = 60;
export const MIN_INTEREST_RATE = 1;
export const MAX_INTEREST_RATE = 35;

export interface FinanceCalculatorInput {
  price: number;
  deposit: number;
  annualRatePercent: number;
  months: number;
}

export interface FinanceEstimateResult {
  price: number;
  deposit: number;
  depositPercent: number;
  loanAmount: number;
  annualRatePercent: number;
  months: number;
  monthlyPayment: number;
  totalRepayment: number;
  totalInterest: number;
  totalCostWithDeposit: number;
}

export function getDefaultDeposit(price: number): number {
  const safePrice = Math.max(0, Math.round(price));
  return Math.round((safePrice * DEFAULT_DEPOSIT_PERCENT) / 100);
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes standard reducing-balance monthly car finance estimates in KSh.
 * All figures are rounded to the nearest whole shilling for plain display.
 */
export function calculateFinanceEstimate(input: FinanceCalculatorInput): FinanceEstimateResult {
  const price = Math.max(0, Math.round(Number.isFinite(input.price) ? input.price : 0));
  const deposit = Math.round(clampNumber(input.deposit, 0, price));
  const annualRatePercent = clampNumber(
    Number.isFinite(input.annualRatePercent) ? input.annualRatePercent : DEFAULT_INTEREST_RATE,
    0,
    MAX_INTEREST_RATE,
  );
  const months = Math.round(
    clampNumber(
      Number.isFinite(input.months) ? input.months : DEFAULT_LOAN_MONTHS,
      MIN_LOAN_MONTHS,
      MAX_LOAN_MONTHS,
    ),
  );

  const loanAmount = Math.max(0, price - deposit);
  const depositPercent = price > 0 ? Math.round((deposit / price) * 100) : 0;

  if (loanAmount === 0) {
    return {
      price,
      deposit,
      depositPercent,
      loanAmount: 0,
      annualRatePercent,
      months,
      monthlyPayment: 0,
      totalRepayment: 0,
      totalInterest: 0,
      totalCostWithDeposit: deposit,
    };
  }

  const monthlyRate = annualRatePercent / 100 / 12;
  let exactMonthly: number;

  if (monthlyRate === 0) {
    exactMonthly = loanAmount / months;
  } else {
    const factor = Math.pow(1 + monthlyRate, months);
    exactMonthly = (loanAmount * (monthlyRate * factor)) / (factor - 1);
  }

  const monthlyPayment = Math.round(exactMonthly);
  const totalRepayment = Math.round(exactMonthly * months);
  const totalInterest = Math.max(0, totalRepayment - loanAmount);
  const totalCostWithDeposit = deposit + totalRepayment;

  return {
    price,
    deposit,
    depositPercent,
    loanAmount,
    annualRatePercent,
    months,
    monthlyPayment,
    totalRepayment,
    totalInterest,
    totalCostWithDeposit,
  };
}

export function buildFinanceWhatsAppMessage(
  estimate: FinanceEstimateResult,
  carTitle?: string,
  settings: Pick<SiteSettings, 'owner' | 'name' | 'city'> = DEFAULT_SITE_SETTINGS,
): string {
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  const intro = carTitle
    ? `Hello ${ownerFirst}, I ran a finance estimate on ${settings.name} for the ${carTitle}.`
    : `Hello ${ownerFirst}, I ran a car finance estimate on the ${settings.name} website.`;

  return [
    intro,
    `Car price: ${formatPrice(estimate.price)}`,
    `Deposit (${estimate.depositPercent}%): ${formatPrice(estimate.deposit)}`,
    `Loan amount: ${formatPrice(estimate.loanAmount)}`,
    `Rate & period: ${estimate.annualRatePercent}% p.a. over ${estimate.months} months`,
    `Estimated monthly payment: ${formatPrice(estimate.monthlyPayment)}`,
    `Estimated total repayment: ${formatPrice(estimate.totalRepayment)} (interest ${formatPrice(estimate.totalInterest)})`,
    `Could you advise on bank asset finance or Sacco options in ${settings.city}?`,
  ].join('\n');
}
