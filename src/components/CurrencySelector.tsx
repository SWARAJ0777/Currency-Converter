import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { Currency } from '../types/currency';
import { POPULAR_CURRENCIES } from '../types/currency';
import { cn } from '../utils/cn';

interface CurrencySelectorProps {
  selectedCurrency: Currency;
  onSelectCurrency: (currency: Currency) => void;
  label: string;
  excludeCurrency?: string;
  compact?: boolean;
  inverse?: boolean;
  menuAlign?: 'left' | 'right';
  disabled?: boolean;
}

export function CurrencySelector({
  selectedCurrency,
  onSelectCurrency,
  label,
  excludeCurrency,
  compact = false,
  inverse = false,
  menuAlign = 'left',
  disabled = false,
}: CurrencySelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const filteredCurrencies = POPULAR_CURRENCIES.filter(
    (currency) =>
      currency.code !== excludeCurrency &&
      (currency.code.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
        currency.name.toLowerCase().includes(searchQuery.trim().toLowerCase())),
  );

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    const isMobile = window.matchMedia('(max-width: 639px)').matches;
    const previousOverflow = document.body.style.overflow;
    if (isMobile) document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      if (isMobile) document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      return;
    }

    const timer = window.setTimeout(() => searchRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const moveFocus = (direction: 1 | -1) => {
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>('button[role="option"]');
    if (!buttons || buttons.length === 0) return;

    const activeElement = document.activeElement as HTMLButtonElement | null;
    const currentIndex = activeElement ? [...buttons].indexOf(activeElement) : -1;
    const nextIndex =
      currentIndex === -1
        ? direction === 1
          ? 0
          : buttons.length - 1
        : (currentIndex + direction + buttons.length) % buttons.length;

    buttons[nextIndex]?.focus();
  };

  const handleListKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocus(-1);
    }
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(1);
    }
  };

  return (
    <div ref={wrapperRef} className={cn('relative', !compact && 'w-full')}>
      {!compact && (
        <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
          {label}
        </span>
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        disabled={disabled}
        className={cn(
          'group/selector flex items-center justify-center gap-2 rounded-xl border font-semibold outline-none transition',
          'focus-visible:ring-4 focus-visible:ring-teal-100 disabled:cursor-not-allowed disabled:opacity-50',
          compact ? 'h-10 px-2.5 text-sm' : 'h-14 w-full justify-between px-4 text-left',
          inverse
            ? 'border-white/15 bg-white/10 text-white hover:border-white/30 hover:bg-white/15 focus-visible:ring-teal-300/30'
            : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50 focus-visible:border-teal-500',
        )}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-label={`${label}: ${selectedCurrency.code} — ${selectedCurrency.name}. Choose currency`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="text-xl leading-none" aria-hidden="true">
            {selectedCurrency.flag}
          </span>
          <span className="font-bold tracking-tight">{selectedCurrency.code}</span>
        </span>
        <svg
          className={cn(
            'h-4 w-4 shrink-0 transition-transform duration-200',
            isOpen && 'rotate-180',
            inverse ? 'text-white/60' : 'text-slate-400 group-hover/selector:text-slate-600',
          )}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-[70] bg-slate-950/25 backdrop-blur-[2px] sm:hidden"
            aria-label="Close currency menu"
            onClick={() => setIsOpen(false)}
          />

          <div
            id={listboxId}
            className={cn(
              'fixed inset-x-3 top-[10vh] z-[80] flex max-h-[72vh] flex-col overflow-hidden',
              'rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15',
              'animate-menu-in',
              'sm:absolute sm:inset-x-auto sm:top-full sm:mt-2 sm:max-h-[22rem] sm:w-[22rem]',
              menuAlign === 'right' ? 'sm:right-0' : 'sm:left-0',
            )}
            role="dialog"
            aria-label={`Choose ${label.toLowerCase()}`}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Choose currency</p>
                <p className="text-xs text-slate-500">{POPULAR_CURRENCIES.length} currencies available</p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 sm:hidden"
                aria-label="Close currency menu"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="border-b border-slate-100 bg-slate-50/70 p-3">
              <div className="relative">
                <svg
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <input
                  ref={searchRef}
                  type="search"
                  placeholder="Search by currency or code"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-50"
                  aria-label="Search currencies"
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {filteredCurrencies.length === 0 ? (
                <div className="px-6 py-10 text-center">
                  <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.8}
                        d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z"
                      />
                    </svg>
                  </div>
                  <p className="text-sm font-semibold text-slate-700">No currencies found</p>
                  <p className="mt-1 text-xs text-slate-500">Try a different name or currency code.</p>
                </div>
              ) : (
                <ul ref={listRef} className="py-1.5" role="listbox" onKeyDown={handleListKeyDown}>
                  {filteredCurrencies.map((currency) => {
                    const isSelected = selectedCurrency.code === currency.code;

                    return (
                      <li key={currency.code} role="presentation">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectCurrency(currency);
                            setIsOpen(false);
                            triggerRef.current?.focus();
                          }}
                          className={cn(
                            'flex w-full items-center gap-3 px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500',
                            isSelected ? 'bg-teal-50/80' : 'hover:bg-slate-50',
                          )}
                          role="option"
                          aria-selected={isSelected}
                        >
                          <span className="text-xl leading-none" aria-hidden="true">
                            {currency.flag}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-slate-900">
                              {currency.code}
                            </span>
                            <span className="block truncate text-xs text-slate-500">{currency.name}</span>
                          </span>
                          {isSelected && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-white">
                              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                              </svg>
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
