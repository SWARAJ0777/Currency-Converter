const FALLBACK_LOCALE = 'en-US';

function safeNumber(amount: number): number {
  return Number.isFinite(amount) ? amount : 0;
}

function getCurrencyFractionDigits(currencyCode: string): number {
  try {
    return new Intl.NumberFormat(FALLBACK_LOCALE, {
      style: 'currency',
      currency: currencyCode,
    }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/**
 * Formats using each currency's native minor-unit convention (JPY = 0,
 * USD = 2, KWD = 3). Very small non-zero values receive extra digits rather
 * than misleadingly rounding to zero.
 */
export function formatCurrency(amount: number, currencyCode: string): string {
  const value = safeNumber(amount);

  try {
    const nativeDigits = getCurrencyFractionDigits(currencyCode);
    const hasMeaningfulValue = value !== 0 && Math.abs(value) < 10 ** -nativeDigits;
    const digits = hasMeaningfulValue ? Math.min(nativeDigits + 4, 8) : nativeDigits;

    return new Intl.NumberFormat(FALLBACK_LOCALE, {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: nativeDigits,
      maximumFractionDigits: digits,
    }).format(value);
  } catch {
    return `${currencyCode} ${value.toFixed(2)}`;
  }
}

export function formatAmount(amount: number, decimals = 2): string {
  return safeNumber(amount).toLocaleString(FALLBACK_LOCALE, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatNumber(amount: number): string {
  return safeNumber(amount).toLocaleString(FALLBACK_LOCALE);
}

export function formatDateTime(timestamp: number | string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Unavailable';

  return new Intl.DateTimeFormat(FALLBACK_LOCALE, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Unknown time';

  const diff = Math.max(0, Date.now() - date.getTime());
  const minutes = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;

  return date.toLocaleDateString(FALLBACK_LOCALE, {
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Rates need more precision than money displays. This uses 4–8 decimals
 * depending on magnitude and omits noisy trailing zeroes.
 */
export function formatRate(rate: number): string {
  if (!Number.isFinite(rate)) return '—';

  const absolute = Math.abs(rate);
  const maximumFractionDigits =
    absolute >= 1_000 ? 2 : absolute >= 1 ? 4 : absolute >= 0.01 ? 6 : 8;

  return new Intl.NumberFormat(FALLBACK_LOCALE, {
    minimumFractionDigits: 2,
    maximumFractionDigits,
  }).format(rate);
}

export function formatRateChange(change: number): string {
  if (!Number.isFinite(change)) return '—';
  const sign = change > 0 ? '+' : change < 0 ? '−' : '';
  return `${sign}${formatRate(Math.abs(change))}`;
}

export function formatPercentChange(change: number | null): string {
  if (change === null || !Number.isFinite(change)) return '—';
  const absolute = Math.abs(change);
  const sign = change > 0 ? '+' : change < 0 ? '−' : '';
  const digits = absolute >= 1 ? 2 : absolute >= 0.01 ? 4 : 6;
  return `${sign}${absolute.toFixed(digits)}%`;
}

export function getCurrencyDisplayName(currency: { flag: string; code: string; name: string }): string {
  return `${currency.flag} ${currency.code} — ${currency.name}`;
}
