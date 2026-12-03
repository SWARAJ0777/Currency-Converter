import { describe, expect, it } from 'vitest';
import {
  calculateRateMovement,
  convertAmount,
  MAX_AMOUNT,
  parseAmount,
} from './conversion';

describe('parseAmount', () => {
  it('parses valid positive amounts, including pasted grouping commas', () => {
    expect(parseAmount('1000').value).toBe(1000);
    expect(parseAmount('1,234.56').value).toBe(1234.56);
    expect(parseAmount('.5').value).toBe(0.5);
    expect(parseAmount('100.').value).toBe(100);
  });

  it('treats an empty field as empty rather than an error', () => {
    expect(parseAmount('')).toEqual({ value: null, error: null, isEmpty: true });
  });

  it('rejects zero, negatives, scientific notation, and malformed values', () => {
    expect(parseAmount('0').error).toMatch(/greater than zero/i);
    expect(parseAmount('-1').error).toMatch(/valid amount/i);
    expect(parseAmount('1e6').error).toMatch(/valid amount/i);
    expect(parseAmount('12..3').error).toMatch(/valid amount/i);
  });

  it('rejects values above the safe input ceiling', () => {
    expect(parseAmount(String(MAX_AMOUNT + 1)).error).toMatch(/too large/i);
    expect(parseAmount(String(MAX_AMOUNT)).value).toBe(MAX_AMOUNT);
  });
});

describe('convertAmount', () => {
  it('uses the quoted rate directly: amount × current rate', () => {
    expect(convertAmount(1000, 86)).toBe(86_000);
    expect(convertAmount(100, 0.921906)).toBeCloseTo(92.1906, 10);
    expect(convertAmount(1, 93.08069)).toBeCloseTo(93.08069, 10);
  });

  it('supports currency swap direction by using the reciprocal quote when provided', () => {
    const usdToInr = 86;
    const inrToUsd = 1 / usdToInr;

    expect(convertAmount(100, usdToInr)).toBe(8_600);
    expect(convertAmount(8_600, inrToUsd)).toBeCloseTo(100, 10);
  });

  it('returns null for invalid amounts or rates', () => {
    expect(convertAmount(Number.NaN, 1)).toBeNull();
    expect(convertAmount(1, Number.NaN)).toBeNull();
    expect(convertAmount(0, 1)).toBeNull();
    expect(convertAmount(1, 0)).toBeNull();
    expect(convertAmount(MAX_AMOUNT + 1, 1)).toBeNull();
  });
});

describe('calculateRateMovement', () => {
  const currentUpdatedAt = Date.UTC(2026, 11, 3);
  const previousUpdatedAt = Date.UTC(2026, 11, 2);

  it('reports an increase based on the quoted pair direction', () => {
    const movement = calculateRateMovement({
      pair: 'USD/INR',
      currentRate: 86,
      previousRate: 85,
      currentUpdatedAt,
      previousUpdatedAt,
    });

    expect(movement.direction).toBe('up');
    expect(movement.absoluteChange).toBe(1);
    expect(movement.percentageChange).toBeCloseTo(1.17647, 5);
  });

  it('does not change the conversion formula when the rate moves', () => {
    const movement = calculateRateMovement({
      pair: 'USD/INR',
      currentRate: 86,
      previousRate: 85,
      currentUpdatedAt,
      previousUpdatedAt,
    });

    expect(movement.absoluteChange).toBe(1);
    expect(convertAmount(100, movement.currentRate)).toBe(8_600);
    expect(convertAmount(100, movement.currentRate)).not.toBe(
      convertAmount(100, movement.previousRate ?? 85),
    );
  });

  it('reports a decrease and unchanged rates correctly', () => {
    const down = calculateRateMovement({
      pair: 'USD/INR',
      currentRate: 85,
      previousRate: 86,
      currentUpdatedAt,
      previousUpdatedAt,
    });
    const unchanged = calculateRateMovement({
      pair: 'USD/INR',
      currentRate: 86,
      previousRate: 86,
      currentUpdatedAt,
      previousUpdatedAt,
    });

    expect(down.direction).toBe('down');
    expect(unchanged.direction).toBe('unchanged');
    expect(unchanged.absoluteChange).toBe(0);
    expect(unchanged.percentageChange).toBe(0);
  });

  it('marks movement unavailable without a valid previous rate', () => {
    const movement = calculateRateMovement({
      pair: 'USD/INR',
      currentRate: 86,
      previousRate: null,
      currentUpdatedAt,
      previousUpdatedAt: null,
    });

    expect(movement.direction).toBe('unavailable');
    expect(movement.previousRate).toBeNull();
    expect(movement.absoluteChange).toBeNull();
    expect(movement.percentageChange).toBeNull();
  });
});
