import type { ChangeEvent } from 'react';
import { QUICK_PRESETS, type Currency } from '../types/currency';
import { cn } from '../utils/cn';
import { formatNumber } from '../utils/format';

interface AmountInputProps {
  value: string;
  onChange: (value: string) => void;
  currency: Currency;
  inputId?: string;
  placeholder?: string;
  error?: string | null;
}

const MAX_INPUT_LENGTH = 24;
const VALID_INPUT = /^\d*\.?\d{0,8}$/;

export function AmountInput({
  value,
  onChange,
  currency,
  inputId = 'conversion-amount',
  placeholder = '0.00',
  error = null,
}: AmountInputProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    // Accept pasted grouping commas but store a clean numeric string.
    const candidate = event.target.value.replace(/,/g, '');

    if (candidate.length <= MAX_INPUT_LENGTH && VALID_INPUT.test(candidate)) {
      onChange(candidate);
    }
  };

  return (
    <div>
      <div className="flex min-w-0 items-center gap-2">
        <span
          className="shrink-0 text-2xl font-medium text-slate-400 sm:text-3xl"
          aria-hidden="true"
        >
          {currency.symbol}
        </span>
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="done"
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          maxLength={MAX_INPUT_LENGTH}
          aria-label={`Amount in ${currency.code}`}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={cn(
            'min-w-0 flex-1 bg-transparent py-1 text-3xl font-semibold tracking-[-0.03em] text-slate-950',
            'outline-none placeholder:text-slate-300 sm:text-4xl',
            'tabular-nums',
          )}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-medium uppercase tracking-wide text-slate-600">
          Quick
        </span>
        {QUICK_PRESETS.map((preset) => {
          const isActive = value === String(preset);

          return (
            <button
              key={preset}
              type="button"
              onClick={() => onChange(String(preset))}
              className={cn(
                'rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular-nums outline-none transition',
                'focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2',
                isActive
                  ? 'bg-teal-700 text-white shadow-sm shadow-teal-700/20'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-800',
              )}
              aria-pressed={isActive}
            >
              {formatNumber(preset)}
            </button>
          );
        })}
      </div>

      {error && (
        <p
          id={`${inputId}-error`}
          className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-rose-600"
          role="alert"
        >
          <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v4m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"
            />
          </svg>
          {error}
        </p>
      )}
    </div>
  );
}
