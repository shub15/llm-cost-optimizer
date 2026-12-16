import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getGlobalStores, withStoreLock } from "./store-global";

/**
 * Rate limiting and the daily LLM spend cap.
 *
 * Uses Upstash Redis REST when UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
 * are set (shared across serverless instances). Otherwise falls back to
 * process memory, plus a small JSON file in local development so restarting
 * `next dev` does not reset the daily spend counter. The production memory
 * fallback is per-instance; see ARCHITECTURE.md for the trade-off.
 */

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/+$/, "");
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const IS_PRODUCTION = process.env.NODE_ENV === "production";

export const LLM_DAILY_CAP_HARD_LIMIT_USD = 5;
const DEFAULT_LLM_DAILY_CAP_USD = 1;
const DATA_DIR = path.join(process.cwd(), ".data");
const SPEND_FILE = path.join(DATA_DIR, "llm-spend.json");

function upstashConfigured(): boolean {
  return Boolean(UPSTASH_URL && UPSTASH_TOKEN);
}

async function upstashPipeline(
  commands: Array<Array<string | number>>,
): Promise<Array<{ result: unknown; error?: string }>> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) throw new Error("Upstash is not configured");
  const response = await fetch(`${UPSTASH_URL}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${UPSTASH_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    cache: "no-store",
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error(`Upstash HTTP ${response.status}`);
  return (await response.json()) as Array<{ result: unknown; error?: string }>;
}

// ─────────────────────────────── IP helpers ────────────────────────────────

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export function hashIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT || "meterline-dev-salt-change-me";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 24);
}

// ────────────────────────────── Rate limiting ──────────────────────────────

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Fixed-window rate limit. `bucket` names the endpoint (e.g. "intake"), and
 * `identifier` is the client IP (or a hashed IP).
 */
export async function rateLimit(
  bucket: string,
  identifier: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowStart = Math.floor(now / (windowSeconds * 1000));
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil(((windowStart + 1) * windowSeconds * 1000 - now) / 1000),
  );
  const key = `meterline:rl:${bucket}:${identifier}:${windowStart}`;

  if (upstashConfigured()) {
    try {
      const results = await upstashPipeline([
        ["INCR", key],
        ["EXPIRE", key, windowSeconds + 5],
      ]);
      const count = Number(results[0]?.result ?? 0);
      return {
        allowed: count <= limit,
        limit,
        remaining: Math.max(0, limit - count),
        retryAfterSeconds,
      };
    } catch {
      // Fall through to the in-memory limiter if Upstash is unreachable.
    }
  }

  const stores = getGlobalStores();
  // Opportunistic cleanup of expired windows.
  if (now - stores.lastCleanupAt > 60_000) {
    stores.lastCleanupAt = now;
    for (const [entryKey, entry] of stores.rateBuckets) {
      if (entry.resetAt <= now) stores.rateBuckets.delete(entryKey);
    }
  }
  const existing = stores.rateBuckets.get(key);
  const count = (existing?.count ?? 0) + 1;
  stores.rateBuckets.set(key, {
    count,
    resetAt: (windowStart + 1) * windowSeconds * 1000,
  });
  return {
    allowed: count <= limit,
    limit,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds,
  };
}

// ────────────────────────────── Daily LLM cap ──────────────────────────────

export function utcDay(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/** Daily LLM spend cap in USD. Clamped to [$0, $5] so a misconfigured env can't lift the hard ceiling. */
export function getLlmDailyCapUsd(): number {
  const raw = process.env.LLM_DAILY_CAP_USD;
  const parsed = raw === undefined || raw === "" ? NaN : Number(raw);
  const value = Number.isFinite(parsed) ? parsed : DEFAULT_LLM_DAILY_CAP_USD;
  return Math.min(LLM_DAILY_CAP_HARD_LIMIT_USD, Math.max(0, value));
}

async function readSpend(day: string): Promise<number> {
  if (upstashConfigured()) {
    try {
      const results = await upstashPipeline([
        ["GET", `meterline:llm_spend:${day}`],
      ]);
      const raw = results[0]?.result;
      const value = raw === null || raw === undefined ? 0 : Number(raw);
      return Number.isFinite(value) ? Math.max(0, value) : 0;
    } catch {
      // Fall through to the local counter.
    }
  }

  const stores = getGlobalStores();
  let memoryValue = stores.llmSpend.get(day) ?? 0;

  if (!IS_PRODUCTION) {
    try {
      const raw = await fs.readFile(SPEND_FILE, "utf8");
      const data = JSON.parse(raw) as Record<string, number>;
      const fileValue = Number(data[day] ?? 0);
      if (Number.isFinite(fileValue)) {
        memoryValue = Math.max(memoryValue, fileValue);
        stores.llmSpend.set(day, memoryValue);
      }
    } catch {
      // No file yet — memory value stands.
    }
  }
  return memoryValue;
}

async function writeSpend(day: string, amountUsd: number): Promise<void> {
  const safeAmount = Math.max(0, Number.isFinite(amountUsd) ? amountUsd : 0);
  const stores = getGlobalStores();
  stores.llmSpend.set(day, safeAmount);

  if (upstashConfigured()) {
    try {
      const ttl = 3 * 24 * 60 * 60;
      await upstashPipeline([
        ["SET", `meterline:llm_spend:${day}`, safeAmount.toFixed(8), "EX", ttl],
      ]);
    } catch {
      // Local counters still updated; cap is best-effort across instances.
    }
  }

  if (!IS_PRODUCTION) {
    try {
      let data: Record<string, number> = {};
      try {
        data = JSON.parse(await fs.readFile(SPEND_FILE, "utf8")) as Record<string, number>;
      } catch {
        data = {};
      }
      // Keep only the last 7 days.
      const days = Object.keys(data).sort().slice(-6);
      const next: Record<string, number> = {};
      for (const d of days) next[d] = data[d];
      next[day] = safeAmount;
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(SPEND_FILE, JSON.stringify(next, null, 2), "utf8");
    } catch {
      // Non-fatal: dev-only persistence.
    }
  }
}

export interface LlmBudgetStatus {
  day: string;
  spentUsd: number;
  capUsd: number;
  remainingUsd: number;
  hardLimitUsd: number;
  sharedStore: boolean;
}

export async function getLlmBudgetStatus(): Promise<LlmBudgetStatus> {
  const day = utcDay();
  const spentUsd = await readSpend(day);
  const capUsd = getLlmDailyCapUsd();
  return {
    day,
    spentUsd,
    capUsd,
    remainingUsd: Math.max(0, capUsd - spentUsd),
    hardLimitUsd: LLM_DAILY_CAP_HARD_LIMIT_USD,
    sharedStore: upstashConfigured(),
  };
}

export interface BudgetReservation {
  allowed: boolean;
  worstCaseUsd: number;
  spentAfterUsd: number;
  capUsd: number;
  remainingUsd: number;
}

/**
 * Reserve the worst-case cost of one LLM call before making it. The actual
 * cost is reconciled with adjustLlmSpend() once usage is known. Reserving up
 * front means concurrent requests cannot race past the cap.
 */
export async function reserveLlmBudget(
  worstCaseUsd: number,
): Promise<BudgetReservation> {
  const safeWorstCase = Math.max(0, worstCaseUsd);
  return withStoreLock(async () => {
    const day = utcDay();
    const spent = await readSpend(day);
    const cap = getLlmDailyCapUsd();
    if (spent + safeWorstCase > cap + 1e-12) {
      return {
        allowed: false,
        worstCaseUsd: safeWorstCase,
        spentAfterUsd: spent,
        capUsd: cap,
        remainingUsd: Math.max(0, cap - spent),
      };
    }
    const next = spent + safeWorstCase;
    await writeSpend(day, next);
    return {
      allowed: true,
      worstCaseUsd: safeWorstCase,
      spentAfterUsd: next,
      capUsd: cap,
      remainingUsd: Math.max(0, cap - next),
    };
  });
}

/** Add a positive or negative delta to today's LLM spend (reconciliation). */
export async function adjustLlmSpend(deltaUsd: number): Promise<void> {
  if (!Number.isFinite(deltaUsd) || deltaUsd === 0) return;
  await withStoreLock(async () => {
    const day = utcDay();
    const spent = await readSpend(day);
    await writeSpend(day, Math.max(0, spent + deltaUsd));
  });
}
