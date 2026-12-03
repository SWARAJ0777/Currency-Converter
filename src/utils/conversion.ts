import type { RateMovement } from '../types/currency';

/**
 * A deliberately generous ceiling that remains inside safe arithmetic for all
 * supported quote rates (including high-denomination currencies such as VND).
 */
export const MAX_AMOUNT = 1_000_000_000;

export interface AmountValidation {
  value: number | null;
  error: string | null;
  isEmpty: boolean;
}

/**
 * Parses a user-entered amount. Commas and spaces are tolerated for pasted
 * values, while negatives, zero, scientific notation, and NaN are rejected.
 */
export function parseAmount(raw: string): AmountValidation {
  const normalized = raw.replace(/,/g, '').replace(/\s/g, '').trim();

  if (normalized === '') {
    return { value: null, error: null, isEmpty: true };
  }

  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(normalized)) {
    return { value: null, error: 'Enter a valid amount using numbers only.', isEmpty: false };
  }

  const value = Number(normalized);

  if (!Number.isFinite(value)) {
    return { value: null, error: 'Enter a valid amount.', isEmpty: false };
  }

  if (value <= 0) {
    return { value: null, error: 'Enter an amount greater than zero.', isEmpty: false };
  }

  if (value > MAX_AMOUNT) {
    return {
      value: null,
      error: 'That amount is too large. Enter a value of 1 billion or less.',
      isEmpty: false,
    };
  }

  return { value, error: null, isEmpty: false };
}

/**
 * The single conversion formula used by the UI and tests:
 * converted amount = source amount × current quoted rate.
 */
export function convertAmount(amount: number, rate: number): number | null {
  if (!Number.isFinite(amount) || !Number.isFinite(rate)) return null;
  if (amount <= 0 || rate <= 0) return null;
  if (amount > MAX_AMOUNT) return null;

  const result = amount * rate;
  return Number.isFinite(result) ? result : null;
}

export interface MovementInput {
  pair: string;
  currentRate: number;
  previousRate: number | null;
  currentUpdatedAt: number;
  previousUpdatedAt: number | null;
}

/**
 * Calculates movement in the quoted pair direction. For USD/INR, a rise from
 * 85 to 86 means one USD buys more INR; the rate increased and USD strengthened
 * against INR. This function never changes the conversion rate itself.
 */
export function calculateRateMovement(input: MovementInput): RateMovement {
  const { pair, currentRate, previousRate, currentUpdatedAt, previousUpdatedAt } = input;

  if (!Number.isFinite(currentRate) || currentRate <= 0) {
    return {
      pair,
      direction: 'unavailable',
      currentRate,
      previousRate: null,
      absoluteChange: null,
      percentageChange: null,
      currentUpdatedAt,
      previousUpdatedAt: null,
    };
  }

  if (
    previousRate === null ||
    !Number.isFinite(previousRate) ||
    previousRate <= 0 ||
    previousUpdatedAt === null
  ) {
    return {
      pair,
      direction: 'unavailable',
      currentRate,
      previousRate: null,
      absoluteChange: null,
      percentageChange: null,
      currentUpdatedAt,
      previousUpdatedAt: null,
    };
  }

  const absoluteChange = currentRate - previousRate;
  const percentageChange = previousRate === 0 ? null : (absoluteChange / previousRate) * 100;

  // Avoid presenting floating-point noise as a market movement.
  const direction =
    Math.abs(absoluteChange) < 1e-12 ? 'unchanged' : absoluteChange > 0 ? 'up' : 'down';

  return {
    pair,
    direction,
    currentRate,
    previousRate,
    absoluteChange,
    percentageChange,
    currentUpdatedAt,
    previousUpdatedAt,
  };
}
