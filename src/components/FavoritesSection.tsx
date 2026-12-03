import type { FavoritePair } from '../types/currency';
import { POPULAR_CURRENCIES } from '../types/currency';

interface FavoritesSectionProps {
  favorites: FavoritePair[];
  onRemove: (from: string, to: string) => void;
  onSelectPair: (from: string, to: string) => void;
}

function getCurrency(code: string) {
  return (
    POPULAR_CURRENCIES.find((currency) => currency.code === code) ?? {
      code,
      name: code,
      symbol: code,
      flag: '🌐',
    }
  );
}

export function FavoritesSection({ favorites, onRemove, onSelectPair }: FavoritesSectionProps) {
  if (favorites.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-7 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-300 shadow-sm">
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
              d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
            />
          </svg>
        </div>
        <p className="text-sm font-semibold text-slate-700">No saved pairs yet</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Tap the heart beside the converter to pin a pair for quick access.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {favorites.map((favorite) => {
        const from = getCurrency(favorite.from);
        const to = getCurrency(favorite.to);

        return (
          <li
            key={favorite.id}
            className="group flex items-stretch overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-teal-200 hover:shadow-sm"
          >
            <button
              type="button"
              onClick={() => onSelectPair(favorite.from, favorite.to)}
              className="flex min-w-0 flex-1 items-center gap-2 px-3 py-3 text-left outline-none transition hover:bg-teal-50/40 focus-visible:bg-teal-50/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500"
              aria-label={`Load favorite pair ${favorite.from} to ${favorite.to}`}
            >
              <span className="text-lg leading-none" aria-hidden="true">
                {from.flag}
              </span>
              <span className="text-sm font-bold text-slate-800">{favorite.from}</span>
              <svg className="h-3.5 w-3.5 shrink-0 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14m-5-5l5 5-5 5" />
              </svg>
              <span className="text-lg leading-none" aria-hidden="true">
                {to.flag}
              </span>
              <span className="text-sm font-bold text-slate-800">{favorite.to}</span>
            </button>
            <button
              type="button"
              onClick={() => onRemove(favorite.from, favorite.to)}
              className="flex w-11 shrink-0 items-center justify-center border-l border-slate-100 text-slate-300 outline-none transition hover:bg-rose-50 hover:text-rose-600 focus-visible:bg-rose-50 focus-visible:text-rose-600 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rose-500"
              aria-label={`Remove favorite pair ${favorite.from} to ${favorite.to}`}
              title="Remove favorite"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
