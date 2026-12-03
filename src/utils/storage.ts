import type { ConversionHistory, FavoritePair } from '../types/currency';

const HISTORY_KEY = 'currency_converter_history';
const FAVORITES_KEY = 'currency_converter_favorites';

export const MAX_HISTORY_ITEMS = 10;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function isFinitePositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isConversionHistory(value: unknown): value is ConversionHistory {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === 'string' &&
    typeof value.from === 'string' &&
    typeof value.to === 'string' &&
    isFinitePositiveNumber(value.amount) &&
    isFinitePositiveNumber(value.result) &&
    typeof value.rate === 'number' &&
    Number.isFinite(value.rate) &&
    value.rate > 0 &&
    typeof value.timestamp === 'number' &&
    Number.isFinite(value.timestamp)
  );
}

function isValidFavoritePair(value: unknown): value is FavoritePair {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === 'string' &&
    typeof value.from === 'string' &&
    typeof value.to === 'string' &&
    value.from.length === 3 &&
    value.to.length === 3 &&
    value.from !== value.to
  );
}

export function getConversionHistory(): ConversionHistory[] {
  const storage = getStorage();
  if (!storage) return [];

  try {
    const stored = storage.getItem(HISTORY_KEY);
    if (!stored) return [];

    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(isConversionHistory).slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function saveConversionHistory(history: ConversionHistory[]): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Storage can be disabled or full; the app remains usable without it.
  }
}

export function addConversionToHistory(conversion: ConversionHistory): void {
  const history = getConversionHistory();
  const newHistory = [
    conversion,
    ...history.filter(
      (item) =>
        !(
          item.from === conversion.from &&
          item.to === conversion.to &&
          item.amount === conversion.amount
        )
    ),
  ];

  saveConversionHistory(newHistory);
}

export function clearConversionHistory(): void {
  getStorage()?.removeItem(HISTORY_KEY);
}

export function getFavoritePairs(): FavoritePair[] {
  const storage = getStorage();
  if (!storage) return [];

  try {
    const stored = storage.getItem(FAVORITES_KEY);
    if (!stored) return [];

    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];

    const unique = new Map<string, FavoritePair>();
    parsed.filter(isValidFavoritePair).forEach((favorite) => {
      unique.set(`${favorite.from}/${favorite.to}`, favorite);
    });

    return [...unique.values()];
  } catch {
    return [];
  }
}

export function saveFavoritePairs(favorites: FavoritePair[]): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  } catch {
    // Ignore unavailable storage.
  }
}

export function addFavoritePair(from: string, to: string): void {
  const favorites = getFavoritePairs();
  const exists = favorites.some((favorite) => favorite.from === from && favorite.to === to);

  if (!exists) {
    saveFavoritePairs([...favorites, { id: `${from}-${to}`, from, to }]);
  }
}

export function removeFavoritePair(from: string, to: string): void {
  saveFavoritePairs(
    getFavoritePairs().filter((favorite) => !(favorite.from === from && favorite.to === to)),
  );
}

export function isFavoritePair(from: string, to: string): boolean {
  return getFavoritePairs().some((favorite) => favorite.from === from && favorite.to === to);
}
