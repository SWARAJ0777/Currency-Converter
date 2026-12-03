import type { ConversionHistory } from '../types/currency';
import { formatCurrency, formatDateTime, formatTimestamp } from '../utils/format';

interface HistorySectionProps {
  history: ConversionHistory[];
  onSelectConversion: (conversion: ConversionHistory) => void;
}

export function HistorySection({ history, onSelectConversion }: HistorySectionProps) {
  if (history.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-7 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-300 shadow-sm">
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <p className="text-sm font-semibold text-slate-700">No conversions yet</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Completed conversions are saved here on this device.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-1.5">
      {history.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => onSelectConversion(item)}
            className="group flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left outline-none transition hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500"
          >
            <span className="sr-only">Restore conversion: </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <span>{item.from}</span>
                <svg className="h-3 w-3 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14m-5-5l5 5-5 5" />
                </svg>
                <span>{item.to}</span>
              </span>
              <span
                className="mt-0.5 block truncate text-[11px] text-slate-500"
                title={formatDateTime(item.timestamp)}
              >
                {formatTimestamp(item.timestamp)}
              </span>
            </span>
            <span className="min-w-0 shrink-0 text-right">
              <span className="block text-sm font-bold text-slate-900 tabular-nums">
                {formatCurrency(item.result, item.to)}
              </span>
              <span className="block text-[11px] text-slate-500 tabular-nums">
                from {formatCurrency(item.amount, item.from)}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
