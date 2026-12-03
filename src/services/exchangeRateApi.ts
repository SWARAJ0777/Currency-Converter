import type { ExchangeRates } from '../types/currency';

const API_BASE_URL = 'https://open.er-api.com/v6/latest';
const REQUEST_TIMEOUT_MS = 12_000;
const MEMORY_CACHE_TTL_MS = 10 * 60 * 1000;
const LOCAL_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const LOCAL_CACHE_KEY = 'currency_converter_rates_cache_v1';
const MAX_CACHED_BASES = 12;

interface ApiResponse {
  result?: string;
  provider?: string;
  time_last_update_unix?: number;
  time_last_update_utc?: string;
  time_next_update_unix?: number;
  base_code?: string;
  rates?: Record<string, number>;
  'error-type'?: string;
}

interface CachedRates {
  base: string;
  rates: Record<string, number>;
  lastUpdated: string;
  nextUpdate?: string;
  provider: string;
  cachedAt: number;
}

interface MemoryCacheEntry {
  data: ExchangeRates;
  storedAt: number;
}

export type RateErrorCode =
  | 'network'
  | 'timeout'
  | 'rate-limit'
  | 'service'
  | 'invalid-response'
  | 'unsupported-base';

export class ExchangeRateError extends Error {
  readonly code: RateErrorCode;

  constructor(message: string, code: RateErrorCode) {
    super(message);
    this.name = 'ExchangeRateError';
    this.code = code;
  }
}

const memoryCache = new Map<string, MemoryCacheEntry>();
const inFlightRequests = new Map<string, Promise<ExchangeRates>>();

function normalizeBase(base: string): string {
  return base.trim().toUpperCase();
}

function isValidRateTable(rates: unknown): rates is Record<string, number> {
  if (typeof rates !== 'object' || rates === null) return false;
  const entries = Object.values(rates);
  return (
    entries.length > 0 &&
    entries.every((rate) => typeof rate === 'number' && Number.isFinite(rate) && rate > 0)
  );
}

function readCacheStore(): Record<string, CachedRates> {
  try {
    if (typeof window === 'undefined') return {};
    const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return {};

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};

    const store: Record<string, CachedRates> = {};
    Object.entries(parsed as Record<string, unknown>).forEach(([code, candidate]) => {
      if (typeof candidate !== 'object' || candidate === null) return;
      const entry = candidate as Partial<CachedRates>;

      if (
        typeof entry.base === 'string' &&
        entry.base === code &&
        isValidRateTable(entry.rates) &&
        typeof entry.lastUpdated === 'string' &&
        Number.isFinite(Date.parse(entry.lastUpdated)) &&
        typeof entry.provider === 'string' &&
        typeof entry.cachedAt === 'number' &&
        Number.isFinite(entry.cachedAt)
      ) {
        store[code] = entry as CachedRates;
      }
    });

    return store;
  } catch {
    return {};
  }
}

function writeCachedRates(data: ExchangeRates): void {
  try {
    if (typeof window === 'undefined') return;

    const store = readCacheStore();
    store[data.base] = {
      base: data.base,
      rates: data.rates,
      lastUpdated: data.lastUpdated,
      nextUpdate: data.nextUpdate,
      provider: data.provider,
      cachedAt: Date.parse(data.fetchedAt),
    };

    const entries = Object.entries(store)
      .sort(([, a], [, b]) => b.cachedAt - a.cachedAt)
      .slice(0, MAX_CACHED_BASES);

    window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // A full or disabled localStorage must not block live conversion.
  }
}

function getLocalCachedRates(base: string): ExchangeRates | null {
  const entry = readCacheStore()[base];
  if (!entry) return null;

  const age = Date.now() - entry.cachedAt;
  if (!Number.isFinite(age) || age < 0 || age > LOCAL_CACHE_TTL_MS) return null;

  return {
    base: entry.base,
    rates: entry.rates,
    lastUpdated: entry.lastUpdated,
    fetchedAt: new Date(entry.cachedAt).toISOString(),
    nextUpdate: entry.nextUpdate,
    provider: entry.provider,
    source: 'cache',
  };
}

function createFetchError(error: unknown): ExchangeRateError {
  if (error instanceof ExchangeRateError) return error;

  return new ExchangeRateError(
    'Unable to reach the exchange rate service. Check your connection and try again.',
    'network',
  );
}

/**
 * Fetches the complete rate table for a base currency directly from
 * ExchangeRate-API's open endpoint. No API key is required.
 */
export async function fetchExchangeRates(baseCurrency: string): Promise<ExchangeRates> {
  const base = normalizeBase(baseCurrency);
  if (!/^[A-Z]{3}$/.test(base)) {
    throw new ExchangeRateError('That base currency is not valid.', 'unsupported-base');
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}/${encodeURIComponent(base)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store',
    });

    if (response.status === 429) {
      throw new ExchangeRateError(
        'The rate service is temporarily rate-limiting requests. Please wait a moment and try again.',
        'rate-limit',
      );
    }

    if (response.status === 404) {
      throw new ExchangeRateError(
        `Exchange rates are not available for ${base}.`,
        'unsupported-base',
      );
    }

    if (!response.ok) {
      throw new ExchangeRateError(
        'The exchange rate service is temporarily unavailable. Please try again shortly.',
        'service',
      );
    }

    let data: ApiResponse;
    try {
      data = (await response.json()) as ApiResponse;
    } catch {
      throw new ExchangeRateError(
        'The exchange rate service returned an unreadable response.',
        'invalid-response',
      );
    }

    if (data.result !== 'success') {
      throw new ExchangeRateError(
        'The exchange rate service could not provide rates for this currency.',
        data['error-type'] === 'unsupported-code' ? 'unsupported-base' : 'invalid-response',
      );
    }

    if (data.base_code !== base || !isValidRateTable(data.rates)) {
      throw new ExchangeRateError(
        'The exchange rate service returned incomplete data.',
        'invalid-response',
      );
    }

    const providerTimestamp = Number(data.time_last_update_unix) * 1000;
    const parsedUtcTimestamp = data.time_last_update_utc
      ? Date.parse(data.time_last_update_utc)
      : Number.NaN;
    const lastUpdatedMs =
      Number.isFinite(providerTimestamp) && providerTimestamp > 0
        ? providerTimestamp
        : parsedUtcTimestamp;

    if (!Number.isFinite(lastUpdatedMs) || lastUpdatedMs <= 0) {
      throw new ExchangeRateError(
        'The exchange rate service did not provide an update timestamp.',
        'invalid-response',
      );
    }

    const nextUpdateMs = Number(data.time_next_update_unix) * 1000;
    const now = new Date().toISOString();

    return {
      base,
      rates: data.rates,
      lastUpdated: new Date(lastUpdatedMs).toISOString(),
      fetchedAt: now,
      nextUpdate:
        Number.isFinite(nextUpdateMs) && nextUpdateMs > 0
          ? new Date(nextUpdateMs).toISOString()
          : undefined,
      provider: data.provider || 'ExchangeRate-API',
      source: 'network',
    };
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ExchangeRateError(
        'The exchange rate request timed out. Please try again.',
        'timeout',
      );
    }
    throw createFetchError(error);
  } finally {
    window.clearTimeout(timeout);
  }
}

/**
 * Cache-aware loader:
 * - deduplicates concurrent requests for the same base;
 * - reuses fresh in-memory data for 10 minutes;
 * - falls back to a locally cached response up to 24 hours old only if the
 *   network request fails, and marks it explicitly as cached.
 */
export async function getExchangeRates(
  baseCurrency: string,
  options: { forceRefresh?: boolean } = {},
): Promise<ExchangeRates> {
  const base = normalizeBase(baseCurrency);
  const forceRefresh = options.forceRefresh === true;

  if (!forceRefresh) {
    const memoryEntry = memoryCache.get(base);
    if (memoryEntry && Date.now() - memoryEntry.storedAt < MEMORY_CACHE_TTL_MS) {
      return memoryEntry.data;
    }

    const pending = inFlightRequests.get(base);
    if (pending) return pending;
  }

  const request = (async (): Promise<ExchangeRates> => {
    try {
      const data = await fetchExchangeRates(base);
      memoryCache.set(base, { data, storedAt: Date.now() });
      writeCachedRates(data);
      return data;
    } catch (error) {
      const cached = getLocalCachedRates(base);
      if (cached) return cached;
      throw error;
    }
  })();

  inFlightRequests.set(base, request);

  try {
    return await request;
  } finally {
    inFlightRequests.delete(base);
  }
}

export function clearRatesCache(): void {
  memoryCache.clear();
  inFlightRequests.clear();

  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(LOCAL_CACHE_KEY);
    }
  } catch {
    // Ignore storage failures during cleanup.
  }
}
