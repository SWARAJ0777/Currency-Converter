import type { Currency } from '../types/currency';
import { formatCurrency } from '../utils/format';

interface ConversionResultProps {
  fromCurrency: Currency;
  toCurrency: Currency;
  amount: number | null;
  result: number | null;
  isLoading: boolean;
  hasRateError: boolean;
}

export function ConversionResult({
  fromCurrency,
  toCurrency,
  amount,
  result,
  isLoading,
  hasRateError,
}: ConversionResultProps) {
  return (
    <div className="min-h-[4.5rem] pt-2" aria-live="polite" aria-atomic="true">
      {isLoading && result === null ? (
        <div className="space-y-3 py-2" aria-label="Loading conversion result">
          <div className="h-9 w-3/5 animate-pulse rounded-lg bg-white/10" />
          <div className="h-3 w-2/5 animate-pulse rounded bg-white/5" />
        </div>
      ) : hasRateError ? (
        <>
          <p className="text-3xl font-semibold tracking-[-0.03em] text-white/55 sm:text-4xl">—</p>
          <p className="mt-2 text-sm text-white/65">Live rate unavailable</p>
        </>
      ) : amount === null ? (
        <>
          <p className="text-3xl font-semibold tracking-[-0.03em] text-white/55 sm:text-4xl">—</p>
          <p className="mt-2 text-sm text-white/65">Enter a valid amount to convert</p>
        </>
      ) : result === null ? (
        <>
          <p className="text-3xl font-semibold tracking-[-0.03em] text-white/55 sm:text-4xl">—</p>
          <p className="mt-2 text-sm text-white/65">Waiting for a usable rate</p>
        </>
      ) : (
        <>
          <p className="break-words text-[clamp(2rem,7vw,3.4rem)] font-semibold leading-[1.08] tracking-[-0.04em] text-white tabular-nums">
            {formatCurrency(result, toCurrency.code)}
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-sm text-white/60">
            <span className="tabular-nums">{formatCurrency(amount, fromCurrency.code)}</span>
            <span aria-hidden="true">·</span>
            <span>{toCurrency.code}</span>
            {isLoading && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-teal-300">
                  <svg className="h-3 w-3 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                  </svg>
                  Refreshing
                </span>
              </>
            )}
          </p>
        </>
      )}
    </div>
  );
}
