import type { RateMovement } from '../types/currency';
import { calculateRateMovement } from './conversion';

const SNAPSHOTS_KEY = 'currency_converter_rate_snapshots_v1';
const MAX_PAIRS = 150;

interface RateCheckpoint {
  rate: number;
  providerUpdatedAt: number;
  checkedAt: number;
}

interface StoredPair {
  latest: RateCheckpoint;
  previous?: RateCheckpoint;
}

interface SnapshotStore {
  version: 1;
  pairs: Record<string, StoredPair>;
}

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function isCheckpoint(value: unknown): value is RateCheckpoint {
  if (typeof value !== 'object' || value === null) return false;
  const checkpoint = value as Partial<RateCheckpoint>;

  return (
    typeof checkpoint.rate === 'number' &&
    Number.isFinite(checkpoint.rate) &&
    checkpoint.rate > 0 &&
    typeof checkpoint.providerUpdatedAt === 'number' &&
    Number.isFinite(checkpoint.providerUpdatedAt) &&
    typeof checkpoint.checkedAt === 'number' &&
    Number.isFinite(checkpoint.checkedAt)
  );
}

function isStoredPair(value: unknown): value is StoredPair {
  if (typeof value !== 'object' || value === null) return false;
  const pair = value as Partial<StoredPair>;

  return isCheckpoint(pair.latest) && (pair.previous === undefined || isCheckpoint(pair.previous));
}

function readStore(): SnapshotStore {
  const empty: SnapshotStore = { version: 1, pairs: {} };
  const storage = getStorage();
  if (!storage) return empty;

  try {
    const raw = storage.getItem(SNAPSHOTS_KEY);
    if (!raw) return empty;

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return empty;

    const candidate = parsed as Partial<SnapshotStore>;
    if (candidate.version !== 1 || typeof candidate.pairs !== 'object' || candidate.pairs === null) {
      return empty;
    }

    const pairs: Record<string, StoredPair> = {};
    Object.entries(candidate.pairs).forEach(([key, value]) => {
      if (isStoredPair(value)) pairs[key] = value;
    });

    return { version: 1, pairs };
  } catch {
    return empty;
  }
}

function saveStore(store: SnapshotStore): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    const entries = Object.entries(store.pairs);
    const trimmed =
      entries.length > MAX_PAIRS
        ? entries
            .sort(([, a], [, b]) => b.latest.checkedAt - a.latest.checkedAt)
            .slice(0, MAX_PAIRS)
        : entries;

    storage.setItem(
      SNAPSHOTS_KEY,
      JSON.stringify({ version: 1, pairs: Object.fromEntries(trimmed) }),
    );
  } catch {
    // Movement history is optional; conversion must continue without it.
  }
}

function unavailable(pair: string, currentRate: number, updatedAt: number): RateMovement {
  return calculateRateMovement({
    pair,
    currentRate,
    previousRate: null,
    currentUpdatedAt: updatedAt,
    previousUpdatedAt: null,
  });
}

/**
 * Stores the latest two distinct provider updates for a pair. Movement is only
 * reported when two real, distinct provider timestamps are available.
 */
export function recordRateSnapshot(
  pair: string,
  rate: number,
  providerUpdatedAt: number,
  checkedAt = Date.now(),
): RateMovement {
  const normalizedPair = pair.toUpperCase();
  if (!Number.isFinite(rate) || rate <= 0 || !Number.isFinite(providerUpdatedAt)) {
    return unavailable(normalizedPair, rate, checkedAt);
  }

  const store = readStore();
  const existing = store.pairs[normalizedPair];
  const checkpoint: RateCheckpoint = { rate, providerUpdatedAt, checkedAt };

  if (!existing) {
    store.pairs[normalizedPair] = { latest: checkpoint };
    saveStore(store);

    return unavailable(normalizedPair, rate, providerUpdatedAt);
  }

  // A cached (older) response must never replace a newer stored observation.
  if (providerUpdatedAt < existing.latest.providerUpdatedAt) {
    return unavailable(normalizedPair, rate, providerUpdatedAt);
  }

  if (providerUpdatedAt === existing.latest.providerUpdatedAt) {
    store.pairs[normalizedPair] = {
      latest: { ...existing.latest, checkedAt },
      previous: existing.previous,
    };
    saveStore(store);

    return calculateRateMovement({
      pair: normalizedPair,
      currentRate: rate,
      previousRate: existing.previous?.rate ?? null,
      currentUpdatedAt: providerUpdatedAt,
      previousUpdatedAt: existing.previous?.providerUpdatedAt ?? null,
    });
  }

  store.pairs[normalizedPair] = {
    previous: existing.latest,
    latest: checkpoint,
  };
  saveStore(store);

  return calculateRateMovement({
    pair: normalizedPair,
    currentRate: rate,
    previousRate: existing.latest.rate,
    currentUpdatedAt: providerUpdatedAt,
    previousUpdatedAt: existing.latest.providerUpdatedAt,
  });
}

export function clearRateSnapshots(): void {
  getStorage()?.removeItem(SNAPSHOTS_KEY);
}
