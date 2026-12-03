import type { Currency, RateMovement, RateSource } from '../types/currency';
import { cn } from '../utils/cn';
import {
  formatDateTime,
  formatPercentChange,
  formatRate,
  formatRateChange,
} from '../utils/format';

interface RateDetailsProps {
  fromCurrency: Currency;
  toCurrency: Currency;
  rate: number;
  movement: RateMovement;
  source: RateSource;
  lastUpdated: string;
  fetchedAt: string;
}

function MovementIcon({ direction }: { direction: RateMovement['direction'] }) {
  if (direction === 'up') {
    return (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M7 17L17 7m0 0H8m9 0v9" />
      </svg>
    );
  }

  if (direction === 'down') {
    return (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M7 7l10 10m0 0H8m9 0V8" />
      </svg>
    );
  }

  if (direction === 'unchanged') {
    return (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 12h14" />
      </svg>
    );
  }

  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function ChangeValue({
  label,
  value,
  subvalue,
  tone = 'default',
}: {
  label: string;
  value: string;
  subvalue?: string;
  tone?: 'default' | 'up' | 'down' | 'neutral';
}) {
  return (
    <div className="min-w-0 px-1 py-2 sm:px-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</p>
      <p
        className={cn(
          'mt-1 break-words text-sm font-bold tabular-nums sm:text-base',
          tone === 'up' && 'text-emerald-700',
          tone === 'down' && 'text-rose-700',
          tone === 'neutral' && 'text-slate-600',
          tone === 'default' && 'text-slate-900',
        )}
      >
        {value}
      </p>
      {subvalue && <p className="mt-0.5 text-[11px] font-medium text-slate-500">{subvalue}</p>}
    </div>
  );
}

export function RateDetails({
  fromCurrency,
  toCurrency,
  rate,
  movement,
  source,
  lastUpdated,
  fetchedAt,
}: RateDetailsProps) {
  const direction = movement.direction;
  const isUnavailable = direction === 'unavailable';
  const pairLabel = `${fromCurrency.code}/${toCurrency.code}`;
  const base = fromCurrency.code;
  const quote = toCurrency.code;

  const directionLabel =
    direction === 'up'
      ? 'Rate increased'
      : direction === 'down'
        ? 'Rate decreased'
        : direction === 'unchanged'
          ? 'No change'
          : 'Movement unavailable';

  const directionSentence =
    direction === 'up'
      ? `${base} strengthened against ${quote}: one ${base} now buys more ${quote}.`
      : direction === 'down'
        ? `${base} weakened against ${quote}: one ${base} now buys fewer ${quote}.`
        : direction === 'unchanged'
          ? `One ${base} buys the same amount of ${quote} as at the previous check.`
          : '';

  return (
    <section className="mt-1 border-t border-slate-100 pt-5" aria-labelledby="rate-details-heading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="rate-details-heading" className="text-sm font-semibold text-slate-900">
              1 {fromCurrency.code} ={' '}
              <span className="tabular-nums text-slate-950">{formatRate(rate)}</span>{' '}
              {toCurrency.code}
            </h2>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-[0.1em]',
                source === 'network'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700',
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  source === 'network' ? 'bg-emerald-500' : 'bg-amber-500',
                )}
                aria-hidden="true"
              />
              {source === 'network' ? 'Live' : 'Cached'}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Provider rate updated{' '}
            <time dateTime={lastUpdated} className="font-medium text-slate-600">
              {formatDateTime(lastUpdated)}
            </time>
            {' · '}Retrieved{' '}
            <time dateTime={fetchedAt} className="font-medium text-slate-600">
              {formatDateTime(fetchedAt)}
            </time>
          </p>
        </div>

        <span className="shrink-0 self-start rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-600">
          {pairLabel}
        </span>
      </div>

      <div
        className={cn(
          'mt-4 rounded-2xl border p-4',
          direction === 'up'
            ? 'border-emerald-100 bg-emerald-50/45'
            : direction === 'down'
              ? 'border-rose-100 bg-rose-50/40'
              : 'border-slate-200 bg-slate-50/70',
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full',
                direction === 'up'
                  ? 'bg-emerald-100 text-emerald-700'
                  : direction === 'down'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-slate-200 text-slate-600',
              )}
            >
              <MovementIcon direction={direction} />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Rate movement</h3>
              <p className="text-[11px] text-slate-500">Compared with the previous saved check</p>
            </div>
          </div>

          {!isUnavailable && movement.percentageChange !== null ? (
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums',
                direction === 'up'
                  ? 'bg-emerald-100 text-emerald-800'
                  : direction === 'down'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-slate-200 text-slate-700',
              )}
            >
              <MovementIcon direction={direction} />
              {directionLabel} {formatPercentChange(movement.percentageChange)}
            </span>
          ) : (
            <span className="rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600">
              {directionLabel}
            </span>
          )}
        </div>

        {isUnavailable ? (
          <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-white/70 px-3.5 py-3">
            <p className="text-xs leading-relaxed text-slate-600">
              No previous valid rate is stored for this pair. Today&apos;s provider rate has been
              saved as the first reference point. A comparison will appear after the provider
              publishes its next update.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-3 grid divide-y divide-slate-200/70 rounded-xl border border-white/80 bg-white/65 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <ChangeValue
                label="Previous rate"
                value={formatRate(movement.previousRate ?? 0)}
                subvalue={
                  movement.previousUpdatedAt
                    ? formatDateTime(movement.previousUpdatedAt)
                    : undefined
                }
              />
              <ChangeValue
                label="Current rate"
                value={formatRate(movement.currentRate)}
                subvalue={formatDateTime(movement.currentUpdatedAt)}
              />
              <ChangeValue
                label="Change"
                value={formatRateChange(movement.absoluteChange ?? 0)}
                subvalue={formatPercentChange(movement.percentageChange)}
                tone={direction === 'up' ? 'up' : direction === 'down' ? 'down' : 'neutral'}
              />
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
              {directionSentence} Your conversion uses the current rate, not the difference.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
