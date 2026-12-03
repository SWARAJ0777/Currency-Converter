import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatDateTime,
  formatPercentChange,
  formatRate,
  formatRateChange,
} from './format';

describe('formatCurrency', () => {
  it('respects each currency native decimal convention', () => {
    expect(formatCurrency(1234.5, 'USD')).toContain('1,234.50');
    expect(formatCurrency(1234, 'JPY')).not.toContain('.00');
    expect(formatCurrency(1234.567, 'KWD')).toContain('1,234.567');
  });

  it('shows meaningful precision for very small non-zero amounts', () => {
    const formatted = formatCurrency(0.004, 'USD');
    expect(formatted).toContain('0.004');
  });
});

describe('rate formatting', () => {
  it('formats quote rates and signed movement clearly', () => {
    expect(formatRate(86)).toBe('86.00');
    expect(formatRate(0.921906)).toBe('0.921906');
    expect(formatRate(160.864648)).toBe('160.8646');
    expect(formatRateChange(1)).toBe('+1.00');
    expect(formatRateChange(-1)).toBe('−1.00');
    expect(formatPercentChange(1.17647)).toBe('+1.18%');
    expect(formatPercentChange(null)).toBe('—');
  });

  it('returns a readable fallback for invalid timestamps', () => {
    expect(formatDateTime('not-a-date')).toBe('Unavailable');
  });
});
