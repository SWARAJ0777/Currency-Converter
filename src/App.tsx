import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AmountInput } from './components/AmountInput';
import { ConversionResult } from './components/ConversionResult';
import { CurrencySelector } from './components/CurrencySelector';
import { FavoritesSection } from './components/FavoritesSection';
import { HistorySection } from './components/HistorySection';
import { RateDetails } from './components/RateDetails';
import { SwapButton } from './components/SwapButton';
import {
  ExchangeRateError,
  getExchangeRates,
} from './services/exchangeRateApi';
import {
  DEFAULT_FROM_CURRENCY,
  DEFAULT_TO_CURRENCY,
  POPULAR_CURRENCIES,
  type ConversionHistory,
  type Currency,
  type ExchangeRates,
  type RateMovement,
} from './types/currency';
import { cn } from './utils/cn';
import { convertAmount, parseAmount, type AmountValidation } from './utils/conversion';
import { formatDateTime } from './utils/format';
import {
  addConversionToHistory,
  addFavoritePair,
  clearConversionHistory,
  getConversionHistory,
  getFavoritePairs,
  removeFavoritePair,
} from './utils/storage';
import { recordRateSnapshot } from './utils/rateHistory';

interface LoadedRate {
  pair: string;
  rate: number;
  rates: ExchangeRates;
  movement: RateMovement;
}

interface ConversionSnapshot {
  from: Currency;
  to: Currency;
  amount: number;
  result: number;
  rate: number;
}

type StatusTone = 'live' | 'loading' | 'cached' | 'error';

const CURRENCY_BY_CODE = new Map(POPULAR_CURRENCIES.map((currency) => [currency.code, currency]));

function getStatus(
  isLoading: boolean,
  loadedRate: LoadedRate | null,
  error: string | null,
): { label: string; tone: StatusTone } {
  if (error && !loadedRate) return { label: 'Rates unavailable', tone: 'error' };
  if (error && loadedRate) return { label: 'Refresh failed', tone: 'error' };
  if (isLoading) return { label: loadedRate ? 'Refreshing' : 'Connecting', tone: 'loading' };
  if (loadedRate?.rates.source === 'cache') return { label: 'Cached rates', tone: 'cached' };
  if (loadedRate) return { label: 'Live rates', tone: 'live' };
  return { label: 'Connecting', tone: 'loading' };
}

const STATUS_STYLES: Record<StatusTone, string> = {
  live: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
  loading: 'bg-sky-50 text-sky-700 ring-sky-200/70',
  cached: 'bg-amber-50 text-amber-700 ring-amber-200/70',
  error: 'bg-rose-50 text-rose-700 ring-rose-200/70',
};

const STATUS_DOTS: Record<StatusTone, string> = {
  live: 'bg-emerald-500',
  loading: 'bg-sky-500 animate-pulse',
  cached: 'bg-amber-500',
  error: 'bg-rose-500',
};

function StatusBadge({ status }: { status: { label: string; tone: StatusTone } }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold ring-1 ring-inset',
        STATUS_STYLES[status.tone],
      )}
      aria-live="polite"
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', STATUS_DOTS[status.tone])} aria-hidden="true" />
      {status.label}
    </span>
  );
}

function RateDetailsSkeleton() {
  return (
    <div className="mt-5 border-t border-slate-100 pt-5" aria-label="Loading exchange rate details">
      <div className="animate-pulse space-y-3">
        <div className="h-4 w-2/5 rounded bg-slate-200" />
        <div className="h-3 w-3/5 rounded bg-slate-100" />
        <div className="h-28 rounded-2xl bg-slate-100" />
      </div>
    </div>
  );
}

export default function App() {
  const [fromCurrency, setFromCurrency] = useState<Currency>(DEFAULT_FROM_CURRENCY);
  const [toCurrency, setToCurrency] = useState<Currency>(DEFAULT_TO_CURRENCY);
  const [amount, setAmount] = useState('1000');
  const [loadedRate, setLoadedRate] = useState<LoadedRate | null>(null);
  const [isRateLoading, setIsRateLoading] = useState(true);
  const [rateError, setRateError] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [history, setHistory] = useState<ConversionHistory[]>([]);
  const [favorites, setFavorites] = useState(() => getFavoritePairs());

  const forceRefreshRef = useRef(false);
  const requestSequenceRef = useRef(0);
  const converterRef = useRef<HTMLDivElement>(null);

  const amountValidation = useMemo<AmountValidation>(() => parseAmount(amount), [amount]);
  const pairKey = `${fromCurrency.code}/${toCurrency.code}`;
  const currentRate = loadedRate?.pair === pairKey ? loadedRate : null;

  useEffect(() => {
    setHistory(getConversionHistory());
  }, []);

  useEffect(() => {
    const requestSequence = ++requestSequenceRef.current;
    const forceRefresh = forceRefreshRef.current;
    forceRefreshRef.current = false;

    let isActive = true;
    if (!forceRefresh) setLoadedRate(null);
    setRateError(null);
    setIsRateLoading(true);

    const timer = window.setTimeout(
      async () => {
        try {
          const rates = await getExchangeRates(fromCurrency.code, { forceRefresh });
          if (!isActive || requestSequence !== requestSequenceRef.current) return;

          const rate = rates.rates[toCurrency.code];
          if (!Number.isFinite(rate) || rate <= 0) {
            throw new ExchangeRateError(
              `A ${fromCurrency.code}/${toCurrency.code} rate is not available right now.`,
              'invalid-response',
            );
          }

          const providerUpdatedAt = Date.parse(rates.lastUpdated);
          const movement = recordRateSnapshot(
            pairKey,
            rate,
            Number.isFinite(providerUpdatedAt) ? providerUpdatedAt : Date.now(),
            Date.now(),
          );

          setLoadedRate({
            pair: pairKey,
            rate,
            rates,
            movement,
          });
        } catch (error) {
          if (!isActive || requestSequence !== requestSequenceRef.current) return;

          const message =
            error instanceof ExchangeRateError
              ? error.message
              : 'Unable to load exchange rates. Please try again.';
          setRateError(message);
        } finally {
          if (isActive && requestSequence === requestSequenceRef.current) {
            setIsRateLoading(false);
          }
        }
      },
      forceRefresh ? 0 : 180,
    );

    return () => {
      isActive = false;
      window.clearTimeout(timer);
    };
  }, [fromCurrency.code, toCurrency.code, pairKey, refreshNonce]);

  const conversion = useMemo<ConversionSnapshot | null>(() => {
    if (!currentRate || amountValidation.value === null) return null;

    const converted = convertAmount(amountValidation.value, currentRate.rate);
    if (converted === null) return null;

    return {
      from: fromCurrency,
      to: toCurrency,
      amount: amountValidation.value,
      result: converted,
      rate: currentRate.rate,
    };
  }, [amountValidation.value, currentRate, fromCurrency, toCurrency]);

  useEffect(() => {
    if (!conversion) return undefined;

    const timer = window.setTimeout(() => {
      const entry: ConversionHistory = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        from: conversion.from.code,
        to: conversion.to.code,
        amount: conversion.amount,
        result: conversion.result,
        rate: conversion.rate,
        timestamp: Date.now(),
      };

      addConversionToHistory(entry);
      setHistory(getConversionHistory());
    }, 900);

    return () => window.clearTimeout(timer);
  }, [conversion]);

  const isFavorite = useMemo(
    () =>
      favorites.some(
        (favorite) => favorite.from === fromCurrency.code && favorite.to === toCurrency.code,
      ),
    [favorites, fromCurrency.code, toCurrency.code],
  );

  const status = getStatus(isRateLoading, currentRate, rateError);
  const hasBlockingRateError = Boolean(rateError) && !currentRate;

  const handleSwap = useCallback(() => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  }, [fromCurrency, toCurrency]);

  const handleRefresh = useCallback(() => {
    if (isRateLoading) return;
    forceRefreshRef.current = true;
    setRefreshNonce((value) => value + 1);
  }, [isRateLoading]);

  const handleToggleFavorite = useCallback(() => {
    if (isFavorite) {
      removeFavoritePair(fromCurrency.code, toCurrency.code);
    } else {
      addFavoritePair(fromCurrency.code, toCurrency.code);
    }
    setFavorites(getFavoritePairs());
  }, [fromCurrency.code, isFavorite, toCurrency.code]);

  const handleSelectPair = useCallback((from: string, to: string) => {
    const fromOption = CURRENCY_BY_CODE.get(from);
    const toOption = CURRENCY_BY_CODE.get(to);
    if (!fromOption || !toOption || fromOption.code === toOption.code) return;

    setFromCurrency(fromOption);
    setToCurrency(toOption);
  }, []);

  const scrollToConverter = useCallback(() => {
    if (!converterRef.current) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    converterRef.current.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  }, []);

  const handleSelectConversion = useCallback(
    (item: ConversionHistory) => {
      const fromOption = CURRENCY_BY_CODE.get(item.from);
      const toOption = CURRENCY_BY_CODE.get(item.to);
      if (!fromOption || !toOption) return;

      setFromCurrency(fromOption);
      setToCurrency(toOption);
      setAmount(String(item.amount));
      window.setTimeout(scrollToConverter, 0);
    },
    [scrollToConverter],
  );

  const handleClearHistory = useCallback(() => {
    clearConversionHistory();
    setHistory([]);
  }, []);

  return (
    <div className="min-h-screen text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white shadow-sm shadow-slate-900/20">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 7h12m0 0l-3.5-3.5M20 7l-3.5 3.5M16 17H4m0 0l3.5 3.5M4 17l3.5-3.5"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-[-0.01em] text-slate-950 sm:text-base">
                Currency Converter
              </p>
              <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
                Precision currency exchange
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-[11px] font-medium text-slate-400 lg:inline">
              Rates by ExchangeRate-API
            </span>
            <StatusBadge status={status} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-4 pb-12 pt-7 sm:px-6 sm:pt-9 lg:px-8">
        <div className="mb-6 flex flex-col gap-2 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-teal-700">
              Global currency exchange
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-[-0.035em] text-slate-950 sm:text-[2rem]">
              Convert with confidence
            </h1>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
              Latest available rates across {POPULAR_CURRENCIES.length} currencies, with clear
              movement tracking and no conversion markup applied.
            </p>
          </div>
          <div className="hidden shrink-0 rounded-xl border border-slate-200 bg-white/70 px-3.5 py-2.5 text-right md:block">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Data source
            </p>
            <p className="mt-0.5 text-xs font-semibold text-slate-700">ExchangeRate-API</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(18rem,0.85fr)] lg:items-start">
          <div ref={converterRef} className="scroll-mt-24">
            <section
              className="overflow-visible rounded-3xl border border-slate-200/90 bg-white shadow-[0_20px_60px_-32px_rgba(15,23,42,0.28)]"
              aria-labelledby="converter-heading"
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
                <div>
                  <h2 id="converter-heading" className="text-base font-bold tracking-[-0.01em] text-slate-950">
                    Convert currencies
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">Latest exchange rate information</p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={handleToggleFavorite}
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-xl outline-none transition',
                      'focus-visible:ring-4 focus-visible:ring-rose-100',
                      isFavorite
                        ? 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                        : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700',
                    )}
                    aria-label={isFavorite ? 'Remove current pair from favorites' : 'Add current pair to favorites'}
                    aria-pressed={isFavorite}
                    title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                  >
                    <svg
                      className="h-5 w-5"
                      fill={isFavorite ? 'currentColor' : 'none'}
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.8}
                        d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                      />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={isRateLoading}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 outline-none transition hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-4 focus-visible:ring-teal-100 disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label="Refresh exchange rates"
                    title="Refresh exchange rates"
                  >
                    <svg
                      className={cn('h-5 w-5', isRateLoading && 'animate-spin')}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.9}
                        d="M20 11a8.1 8.1 0 00-15.5-2M4 4v5h5M4 13a8.1 8.1 0 0015.5 2M20 20v-5h-5"
                      />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="px-5 py-5 sm:px-6 sm:py-6">
                <div
                  className={cn(
                    'rounded-2xl border bg-slate-50/60 p-4 transition focus-within:border-teal-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-teal-50 sm:p-5',
                    amountValidation.error ? 'border-rose-200 bg-rose-50/30' : 'border-slate-200',
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="conversion-amount"
                      className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500"
                    >
                      You send
                    </label>
                    <CurrencySelector
                      selectedCurrency={fromCurrency}
                      onSelectCurrency={setFromCurrency}
                      label="From currency"
                      excludeCurrency={toCurrency.code}
                      compact
                      menuAlign="right"
                    />
                  </div>

                  <div className="mt-1.5">
                    <AmountInput
                      value={amount}
                      onChange={setAmount}
                      currency={fromCurrency}
                      error={amountValidation.error}
                    />
                  </div>
                </div>

                <div className="my-1.5 flex items-center justify-center">
                  <SwapButton onSwap={handleSwap} />
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 shadow-lg shadow-slate-900/10 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/60">
                      You receive
                    </span>
                    <CurrencySelector
                      selectedCurrency={toCurrency}
                      onSelectCurrency={setToCurrency}
                      label="To currency"
                      excludeCurrency={fromCurrency.code}
                      compact
                      inverse
                      menuAlign="right"
                    />
                  </div>

                  <ConversionResult
                    fromCurrency={fromCurrency}
                    toCurrency={toCurrency}
                    amount={amountValidation.value}
                    result={conversion?.result ?? null}
                    isLoading={isRateLoading}
                    hasRateError={hasBlockingRateError}
                  />
                </div>

                {rateError && (
                  <div
                    className="mt-4 flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between"
                    role="alert"
                  >
                    <div className="flex items-start gap-2.5">
                      <svg className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 9v4m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"
                        />
                      </svg>
                      <div>
                        <p className="font-semibold">
                          {currentRate ? 'Could not refresh rates' : 'Exchange rates unavailable'}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-rose-700">
                          {currentRate
                            ? `${rateError} The last loaded rate is still shown.`
                            : rateError}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleRefresh}
                      className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-rose-700 shadow-sm ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    >
                      Try again
                    </button>
                  </div>
                )}

                {!rateError && currentRate?.rates.source === 'cache' && (
                  <div
                    className="mt-4 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
                    role="status"
                  >
                    <div className="flex items-start gap-2.5">
                      <svg className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 8v4l3 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <div>
                        <p className="font-semibold">Live rates are temporarily unavailable</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
                          Showing cached rates from the last successful update on{' '}
                          {formatDateTime(currentRate.rates.lastUpdated)}. These are not current live
                          rates.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleRefresh}
                      className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-amber-800 shadow-sm ring-1 ring-inset ring-amber-200 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {currentRate ? (
                  <RateDetails
                    fromCurrency={fromCurrency}
                    toCurrency={toCurrency}
                    rate={currentRate.rate}
                    movement={currentRate.movement}
                    source={currentRate.rates.source}
                    lastUpdated={currentRate.rates.lastUpdated}
                    fetchedAt={currentRate.rates.fetchedAt}
                  />
                ) : isRateLoading ? (
                  <RateDetailsSkeleton />
                ) : null}
              </div>
            </section>

            <p className="mt-3 px-1 text-[11px] leading-relaxed text-slate-400">
              Rates are indicative and provided for information only. They may differ from rates
              offered by banks or payment providers. Rate movement compares the latest provider
              update with your last saved check on this device.
            </p>
          </div>

          <aside className="space-y-5" aria-label="Favorites and conversion history">
            <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-[0_16px_50px_-36px_rgba(15,23,42,0.3)]">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-500">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.9}
                        d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                      />
                    </svg>
                  </span>
                  <h2 className="text-sm font-bold text-slate-950">Favorite pairs</h2>
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold tabular-nums text-slate-500">
                  {favorites.length}
                </span>
              </div>

              <FavoritesSection
                favorites={favorites}
                onRemove={(from, to) => {
                  removeFavoritePair(from, to);
                  setFavorites(getFavoritePairs());
                }}
                onSelectPair={(from, to) => {
                  handleSelectPair(from, to);
                  window.setTimeout(scrollToConverter, 0);
                }}
              />
            </section>

            <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-[0_16px_50px_-36px_rgba(15,23,42,0.3)]">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.9}
                        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </span>
                  <h2 className="text-sm font-bold text-slate-950">Recent conversions</h2>
                </div>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 outline-none transition hover:bg-rose-50 hover:text-rose-600 focus-visible:ring-2 focus-visible:ring-rose-400"
                  >
                    Clear all
                  </button>
                )}
              </div>

              <HistorySection history={history} onSelectConversion={handleSelectConversion} />
            </section>
          </aside>
        </div>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/50">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            Rates by{' '}
            <a
              href="https://www.exchangerate-api.com"
              target="_blank"
              rel="noreferrer noopener"
              className="font-semibold text-slate-700 underline decoration-slate-300 underline-offset-2 transition hover:text-teal-700"
            >
              ExchangeRate-API
            </a>
            . Updated daily by the provider.
          </p>
          <p className="text-slate-400">
            Informational use only. Not financial, trading, or tax advice.
          </p>
        </div>
      </footer>
    </div>
  );
}
