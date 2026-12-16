import type { StoredLead, StoredReport } from "./stored-types";

/**
 * Process-wide in-memory state. Next.js may evaluate route modules in separate
 * bundles, so shared mutable state lives on globalThis. This is the fallback
 * when Supabase / Upstash are not configured; it is per-instance and not
 * durable across cold starts (documented in ARCHITECTURE.md).
 */
export interface RateBucket {
  count: number;
  resetAt: number;
}

export interface GlobalStores {
  rateBuckets: Map<string, RateBucket>;
  /** Spend in USD keyed by UTC day (YYYY-MM-DD). */
  llmSpend: Map<string, number>;
  reports: Map<string, StoredReport>;
  leads: StoredLead[];
  /** Serialises check-then-act updates inside this process. */
  lock: Promise<unknown>;
  lastCleanupAt: number;
}

const globalForStores = globalThis as unknown as {
  __meterlineStores?: GlobalStores;
};

export function getGlobalStores(): GlobalStores {
  if (!globalForStores.__meterlineStores) {
    globalForStores.__meterlineStores = {
      rateBuckets: new Map(),
      llmSpend: new Map(),
      reports: new Map(),
      leads: [],
      lock: Promise.resolve(),
      lastCleanupAt: 0,
    };
  }
  return globalForStores.__meterlineStores;
}

/** Run an async function under a simple in-process mutex. */
export async function withStoreLock<T>(fn: () => Promise<T>): Promise<T> {
  const stores = getGlobalStores();
  const previous = stores.lock;
  let release!: () => void;
  stores.lock = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous.catch(() => undefined);
  try {
    return await fn();
  } finally {
    release();
  }
}
