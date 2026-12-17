/**
 * Model and provider catalog for the Meterline cost engine.
 *
 * Every price in this file was read from the official pricing page linked on
 * the provider entry on PRICES_CHECKED_DATE (2026-12-18). See PRICING_SOURCES.md
 * for the raw price list and source URLs.
 *
 * All prices are USD per 1,000,000 tokens unless noted.
 */

export const PRICES_CHECKED_DATE = "2026-12-18";

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarisation",
  "code-generation",
  "rag-qa",
  "agentic",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "frontier",
  "good-enough",
  "cheapest",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

/** 3 = Frontier, 2 = Capable, 1 = Economy. See MODEL_TIERS.md. */
export type Tier = 3 | 2 | 1;

export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq"
  | "together";

export type SizeClass = "flagship" | "mid" | "small";

export interface CachePricing {
  /** Cached input read price per 1M tokens. */
  readPerM: number;
  /** Price per 1M tokens on a cache miss / cache write. Equals inputPerM when there is no write premium. */
  writePerM: number;
  /** Plain-English summary shown in the UI and docs. */
  note: string;
}

export interface BatchPricing {
  /** Multiplier applied to the batchable share (0.5 = 50% off). */
  factor: number;
  /** Whether the provider's caching discount still applies on the batch share. */
  cacheStacks: boolean;
  /** Short label, e.g. "Batch API (50% off)". */
  label: string;
}

export interface Model {
  /** Globally unique key, e.g. "openai:gpt-6.3-astra". */
  id: string;
  providerId: ProviderId;
  name: string;
  size: SizeClass;
  /** Role label used to satisfy "flagship / mid-tier / smallest" per provider. */
  role: string;
  inputPerM: number;
  outputPerM: number;
  cache: CachePricing | null;
  batch: BatchPricing | null;
  /** Quality tier per task type. 3 = Frontier, 2 = Capable, 1 = Economy. */
  tiers: Record<TaskType, Tier>;
  /** Where the tier placement comes from (URL or short source note). */
  tierSource: string;
  /** True when at least one tier cell is judgment rather than a measured benchmark. */
  tierUsesJudgment: boolean;
  contextNote: string;
  pricingUrl: string;
  notes?: string;
}

export interface Provider {
  id: ProviderId;
  name: string;
  shortName: string;
  pricingUrl: string;
  cachingDocUrl?: string;
  batchDocUrl?: string;
  cacheSummary: string;
  batchSummary: string;
}

const AA_LEADERBOARD = "https://artificialanalysis.ai/leaderboards/models";

export const PROVIDERS: Provider[] = [
  {
    id: "openai",
    name: "OpenAI",
    shortName: "OpenAI",
    pricingUrl: "https://platform.openai.com/docs/pricing",
    cacheSummary:
      "Automatic prompt caching. Cached input is ~5–10% of input; 30-minute cache writes cost 1.25× input (we model the 30m cache).",
    batchSummary:
      "Batch API: 50% off input, output and cached input. Stacks with prompt caching.",
  },
  {
    id: "anthropic",
    name: "Anthropic",
    shortName: "Anthropic",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    cachingDocUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    cacheSummary:
      "Prompt caching: cache hits cost 5% of input ($0.10 per 1M on Sonnet 5.5 / Haiku 5.5, $0.20 on Opus 5.5) and 5-minute cache writes cost 1.25× input. Prices shown are for prompts ≤100K tokens.",
    batchSummary:
      "Batch API: 50% off input and output. Caching discounts stack (we assume the batch discount also applies to cache writes, which is not explicitly listed).",
  },
  {
    id: "google",
    name: "Google Gemini",
    shortName: "Gemini",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    cacheSummary:
      "Implicit context caching: cached input is ~5–10% of input ($0.20 on Carbon, $0.15 on Neon, $0.03 on Flash-Lite). No cache-write fee today; Google lists 1.25× writes from 2027-01-12. Explicit cache storage ($1 per 1M tokens/hour) is not modelled.",
    batchSummary:
      "Batch API: 50% off input, output and cached input. Stacks with context caching.",
  },
  {
    id: "mistral",
    name: "Mistral",
    shortName: "Mistral",
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
    cachingDocUrl:
      "https://docs.mistral.ai/inference/conversations/advanced/prompt-caching",
    cacheSummary:
      "Prompt caching: cached input is ~88–90% cheaper than input ($0.07 Large 4, $0.025 Flash, $0.0125 Nano per 1M); no separate cache-write fee is listed, so misses are billed at the input price.",
    batchSummary:
      "Batch processing: 50% off (pricing FAQ). Mistral does not document whether caching stacks with batch, so we conservatively do not stack them (batch is applied only where it beats the cached sync path).",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    shortName: "DeepSeek",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    cacheSummary:
      "Automatic context caching: cache hits are 97–98% cheaper than input at peak ($0.044 on V4 Pro, $0.006 on V4.1 Flash per 1M); cache misses pay the input price. Off-peak halves input, output and cache-hit prices.",
    batchSummary:
      "No batch API. Off-peak scheduling is 50% off peak rates (off-peak = all hours outside 01:00–04:00 and 06:00–10:00 UTC Mon–Fri). Cache-hit prices are also halved off-peak.",
  },
  {
    id: "groq",
    name: "Groq",
    shortName: "Groq",
    pricingUrl: "https://console.groq.com/docs/models",
    cachingDocUrl: "https://console.groq.com/docs/prompt-caching",
    batchDocUrl: "https://console.groq.com/docs/batch",
    cacheSummary:
      "Automatic prompt caching: cached input is billed at 50% of the input price, with no extra cache-write fees.",
    batchSummary:
      "Batch API: 50% off, 24-hour to 7-day window. Explicitly does not stack with prompt caching (batch share is billed at 50% of standard input/output).",
  },
  {
    id: "together",
    name: "Together AI",
    shortName: "Together",
    pricingUrl: "https://www.together.ai/pricing",
    cacheSummary:
      "Serverless prompt caching on selected models: cached input is $0.20 per 1M for Kimi K3.1 Pro (90% off) and $0.03 for GLM-5.3-Flash (80% off); Qwen3.5 9B has no cached-input price listed, so caching is not modelled for it.",
    batchSummary:
      "Batch API discounts apply to selected models only; per-model batch rates were not verified, so no batch saving is counted for Together lines (conservative).",
  },
];

const PROVIDER_MAP = new Map(PROVIDERS.map((p) => [p.id, p]));

export function getProvider(id: ProviderId): Provider {
  const provider = PROVIDER_MAP.get(id);
  if (!provider) throw new Error(`Unknown provider: ${id}`);
  return provider;
}

type TierTuple = [Tier, Tier, Tier, Tier, Tier, Tier];

function tiers(tuple: TierTuple): Record<TaskType, Tier> {
  // Order: chat, classification, summarisation, code-generation, rag-qa, agentic
  const [chat, classification, summarisation, codeGeneration, ragQa, agentic] =
    tuple;
  return {
    chat,
    classification,
    summarisation,
    "code-generation": codeGeneration,
    "rag-qa": ragQa,
    agentic,
  };
}

const OPENAI_BATCH: BatchPricing = {
  factor: 0.5,
  cacheStacks: true,
  label: "Batch API (50% off, stacks with caching)",
};
const ANTHROPIC_BATCH: BatchPricing = {
  factor: 0.5,
  cacheStacks: true,
  label: "Batch API (50% off, stacks with caching)",
};
const GEMINI_BATCH: BatchPricing = {
  factor: 0.5,
  cacheStacks: true,
  label: "Batch API (50% off, stacks with caching)",
};
const MISTRAL_BATCH: BatchPricing = {
  factor: 0.5,
  cacheStacks: false,
  label: "Batch API (50% off, caching not stacked)",
};
const DEEPSEEK_OFF_PEAK: BatchPricing = {
  factor: 0.5,
  cacheStacks: true,
  label: "Off-peak scheduling (50% off peak rates)",
};
const GROQ_BATCH: BatchPricing = {
  factor: 0.5,
  cacheStacks: false,
  label: "Batch API (50% off, does not stack with caching)",
};

export const MODELS: Model[] = [
  // ───────────────────────────── OpenAI ─────────────────────────────
  {
    id: "openai:gpt-6.3-astra",
    providerId: "openai",
    name: "GPT-6.3 Astra",
    size: "flagship",
    role: "Flagship",
    inputPerM: 8.0,
    outputPerM: 40.0,
    cache: {
      readPerM: 0.4,
      writePerM: 10.0,
      note: "Cached input $0.40; 30-minute cache write $10.00 (1.25× input).",
    },
    batch: OPENAI_BATCH,
    tiers: tiers([3, 3, 3, 3, 3, 3]),
    tierSource: `${AA_LEADERBOARD} — Intelligence Index 61`,
    tierUsesJudgment: false,
    contextNote: "Standard context (≤272K); long-context >272K pricing is not modelled.",
    pricingUrl: "https://platform.openai.com/docs/pricing",
  },
  {
    id: "openai:gpt-6.2-sol",
    providerId: "openai",
    name: "GPT-6.2 Sol",
    size: "mid",
    role: "Mid-tier",
    inputPerM: 2.0,
    outputPerM: 10.0,
    cache: {
      readPerM: 0.1,
      writePerM: 2.5,
      note: "Cached input $0.10; 30-minute cache write $2.50 (1.25× input).",
    },
    batch: OPENAI_BATCH,
    tiers: tiers([3, 3, 3, 2, 3, 2]),
    tierSource: `${AA_LEADERBOARD} — Intelligence Index 54. Capable (not Frontier) for code & agentic is our judgment: mid-tier model below the 55-point bar we use for those tasks.`,
    tierUsesJudgment: true,
    contextNote: "Standard context (≤272K).",
    pricingUrl: "https://platform.openai.com/docs/pricing",
  },
  {
    id: "openai:gpt-6-luna",
    providerId: "openai",
    name: "GPT-6 Luna",
    size: "small",
    role: "Smallest",
    inputPerM: 0.1,
    outputPerM: 0.5,
    cache: {
      readPerM: 0.01,
      writePerM: 0.125,
      note: "Cached input $0.01; 30-minute cache write $0.125 (1.25× input).",
    },
    batch: OPENAI_BATCH,
    tiers: tiers([2, 2, 2, 1, 1, 1]),
    tierSource: `${AA_LEADERBOARD} — Intelligence Index 24`,
    tierUsesJudgment: false,
    contextNote: "Standard context.",
    pricingUrl: "https://platform.openai.com/docs/pricing",
  },

  // ──────────────────────────── Anthropic ───────────────────────────
  {
    id: "anthropic:claude-opus-5.5",
    providerId: "anthropic",
    name: "Claude Opus 5.5",
    size: "flagship",
    role: "Flagship",
    inputPerM: 4.0,
    outputPerM: 20.0,
    cache: {
      readPerM: 0.2,
      writePerM: 5.0,
      note: "5-minute cache write $5.00 (1.25× input); cache hit $0.20 (0.05× input).",
    },
    batch: ANTHROPIC_BATCH,
    tiers: tiers([3, 3, 3, 3, 3, 3]),
    tierSource: `${AA_LEADERBOARD} — Intelligence Index 55`,
    tierUsesJudgment: false,
    contextNote: "≤200K context assumed; long-context pricing is not modelled.",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
  },
  {
    id: "anthropic:claude-sonnet-5.5",
    providerId: "anthropic",
    name: "Claude Sonnet 5.5",
    size: "mid",
    role: "Mid-tier",
    inputPerM: 2.0,
    outputPerM: 10.0,
    cache: {
      readPerM: 0.1,
      writePerM: 2.5,
      note: "5-minute cache write $2.50 (1.25× input); cache hit $0.10 (0.05× input).",
    },
    batch: ANTHROPIC_BATCH,
    tiers: tiers([3, 3, 3, 2, 3, 2]),
    tierSource: `${AA_LEADERBOARD} — Intelligence Index 52. Capable (not Frontier) for code & agentic is our judgment: mid-tier model below the 55-point bar we use for those tasks.`,
    tierUsesJudgment: true,
    contextNote: "≤200K context assumed.",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
  },
  {
    id: "anthropic:claude-haiku-5.5",
    providerId: "anthropic",
    name: "Claude Haiku 5.5",
    size: "small",
    role: "Smallest",
    inputPerM: 0.1,
    outputPerM: 0.5,
    cache: {
      readPerM: 0.01,
      writePerM: 0.125,
      note: "5-minute cache write $0.125 (1.25× input); cache hit $0.01. Prices shown are for prompts ≤100K tokens.",
    },
    batch: ANTHROPIC_BATCH,
    tiers: tiers([2, 2, 2, 1, 1, 1]),
    tierSource: `${AA_LEADERBOARD} — Intelligence Index 34`,
    tierUsesJudgment: false,
    contextNote: "Prompts ≤100K tokens (higher pricing above 100K is not modelled).",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    notes: "≤100K-token prompts.",
  },

  // ──────────────────────────── Google Gemini ───────────────────────
  {
    id: "google:gemini-4-carbon",
    providerId: "google",
    name: "Gemini 4 Carbon",
    size: "flagship",
    role: "Flagship",
    inputPerM: 4.0,
    outputPerM: 20.0,
    cache: {
      readPerM: 0.2,
      writePerM: 4.0,
      note: "Cached input $0.20. Implicit caching only today (no write fee); Google's page says cache writes will cost 1.25× input from 2027-01-12.",
    },
    batch: GEMINI_BATCH,
    tiers: tiers([3, 3, 3, 3, 3, 3]),
    tierSource: `${AA_LEADERBOARD} — Intelligence Index 55`,
    tierUsesJudgment: false,
    contextNote: "Standard tier; prompts ≤200K tokens assumed.",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  {
    id: "google:gemini-4-neon",
    providerId: "google",
    name: "Gemini 4 Neon",
    size: "mid",
    role: "Mid-tier",
    inputPerM: 3.0,
    outputPerM: 15.0,
    cache: {
      readPerM: 0.15,
      writePerM: 3.0,
      note: "Cached input $0.15. Implicit caching only today (no write fee); 1.25× write applies from 2027-01-12.",
    },
    batch: GEMINI_BATCH,
    tiers: tiers([3, 3, 3, 3, 3, 3]),
    tierSource: `${AA_LEADERBOARD} — Intelligence Index 59`,
    tierUsesJudgment: false,
    contextNote: "Standard tier; prompts ≤200K tokens assumed.",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    notes: "Scores higher than Carbon on Artificial Analysis at a lower price — the engine will pick it when it is the cheaper Frontier fit.",
  },
  {
    id: "google:gemini-3.5-flash-lite",
    providerId: "google",
    name: "Gemini 3.5 Flash-Lite",
    size: "small",
    role: "Smallest",
    inputPerM: 0.3,
    outputPerM: 2.5,
    cache: {
      readPerM: 0.03,
      writePerM: 0.3,
      note: "Cached input $0.03; explicit context caching also lists storage at $1.00 per 1M tokens/hour (storage fee not modelled).",
    },
    batch: GEMINI_BATCH,
    tiers: tiers([1, 1, 1, 1, 1, 1]),
    tierSource: "Judgment: Artificial Analysis has no Intelligence Index for this model as of 2026-12-18; Google positions Flash-Lite as its lightweight, lowest-cost line, so we treat it as Economy until benchmarked.",
    tierUsesJudgment: true,
    contextNote: "Standard tier; paid-tier prices shown (free tier exists but is rate-limited and data may be used to improve products).",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    notes: "Context-cache storage ($1.00/1M tokens/hour) is not modelled.",
  },

  // ───────────────────────────── Mistral ────────────────────────────
  {
    id: "mistral:mistral-large-4",
    providerId: "mistral",
    name: "Mistral Large 4",
    size: "flagship",
    role: "Flagship",
    inputPerM: 0.7,
    outputPerM: 2.1,
    cache: {
      readPerM: 0.07,
      writePerM: 0.7,
      note: "Cached input $0.07 (90% off input); no cache write fee listed.",
    },
    batch: MISTRAL_BATCH,
    tiers: tiers([2, 2, 2, 1, 1, 1]),
    tierSource: `${AA_LEADERBOARD} — Intelligence Index 24`,
    tierUsesJudgment: false,
    contextNote: "Standard pricing.",
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
  },
  {
    id: "mistral:mistral-5-flash",
    providerId: "mistral",
    name: "Mistral 5 Flash",
    size: "mid",
    role: "Mid-tier",
    inputPerM: 0.21,
    outputPerM: 0.6,
    cache: {
      readPerM: 0.025,
      writePerM: 0.21,
      note: "Cached input $0.025 per pricing table (~88% off input); no write fee listed.",
    },
    batch: MISTRAL_BATCH,
    tiers: tiers([2, 2, 2, 2, 2, 2]),
    tierSource: `${AA_LEADERBOARD} — Intelligence Index 37`,
    tierUsesJudgment: false,
    contextNote: "Standard pricing.",
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
  },
  {
    id: "mistral:mistral-5-nano",
    providerId: "mistral",
    name: "Mistral 5 Nano",
    size: "small",
    role: "Smallest",
    inputPerM: 0.105,
    outputPerM: 0.3,
    cache: {
      readPerM: 0.0125,
      writePerM: 0.105,
      note: "Cached input $0.0125 per pricing table; no write fee listed.",
    },
    batch: MISTRAL_BATCH,
    tiers: tiers([2, 2, 2, 1, 1, 1]),
    tierSource: `${AA_LEADERBOARD} — Intelligence Index 33`,
    tierUsesJudgment: false,
    contextNote: "Standard pricing.",
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
  },

  // ───────────────────────────── DeepSeek ───────────────────────────
  {
    id: "deepseek:deepseek-v4-pro",
    providerId: "deepseek",
    name: "DeepSeek V4 Pro",
    size: "flagship",
    role: "Flagship",
    inputPerM: 1.32,
    outputPerM: 3.96,
    cache: {
      readPerM: 0.044,
      writePerM: 1.32,
      note: "Peak cache-hit input $0.044 (97% off); cache miss $1.32. Off-peak: $0.022 / $0.66 / $1.98.",
    },
    batch: DEEPSEEK_OFF_PEAK,
    tiers: tiers([2, 2, 2, 2, 2, 2]),
    tierSource: "Judgment: Artificial Analysis lists no Intelligence Index for DeepSeek V4 Pro 0813 as of 2026-12-18. We place the provider's flagship at Capable rather than Frontier until an independent score exists.",
    tierUsesJudgment: true,
    contextNote: "Peak prices; off-peak is 50% lower (model the batch/off-peak lever). 1M context.",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    notes: "Only two DeepSeek API models exist; V4 Pro is the flagship.",
  },
  {
    id: "deepseek:deepseek-flash-thinking",
    providerId: "deepseek",
    name: "DeepSeek V4.1 Flash (thinking)",
    size: "mid",
    role: "Mid-tier",
    inputPerM: 0.3,
    outputPerM: 1.2,
    cache: {
      readPerM: 0.006,
      writePerM: 0.3,
      note: "Peak cache-hit input $0.006 (98% off); cache miss $0.30. Off-peak: $0.003 / $0.15 / $0.60.",
    },
    batch: DEEPSEEK_OFF_PEAK,
    tiers: tiers([2, 2, 2, 2, 2, 2]),
    tierSource: `${AA_LEADERBOARD} — DeepSeek V4.1 Flash 1214 (Max) Intelligence Index 38; thinking mode is the default.`,
    tierUsesJudgment: false,
    contextNote: "Peak prices; off-peak is 50% lower. 1M context.",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  },
  {
    id: "deepseek:deepseek-flash",
    providerId: "deepseek",
    name: "DeepSeek V4.1 Flash (non-thinking)",
    size: "small",
    role: "Smallest (same API model, non-thinking mode)",
    inputPerM: 0.3,
    outputPerM: 1.2,
    cache: {
      readPerM: 0.006,
      writePerM: 0.3,
      note: "Peak cache-hit input $0.006; cache miss $0.30. Off-peak: $0.003 / $0.15 / $0.60.",
    },
    batch: DEEPSEEK_OFF_PEAK,
    tiers: tiers([2, 2, 2, 1, 1, 1]),
    tierSource: `${AA_LEADERBOARD} — DeepSeek V4.1 Flash 1214 score 38 is for thinking mode. Judgment: non-thinking mode is treated as Economy for RAG, code and agentic tasks and as Capable for simple tasks.`,
    tierUsesJudgment: true,
    contextNote: "Same price as thinking mode; off-peak is 50% lower.",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    notes: "DeepSeek's pricing page lists V4.1 Flash as one model with thinking (default) and non-thinking modes. We list non-thinking separately so the catalog has a smallest-tier DeepSeek entry.",
  },

  // ─────────────────────────────── Groq ─────────────────────────────
  {
    id: "groq:gpt-oss-120b",
    providerId: "groq",
    name: "gpt-oss-120b",
    size: "flagship",
    role: "Flagship (largest hosted open-weight model on Groq)",
    inputPerM: 0.33,
    outputPerM: 0.71,
    cache: {
      readPerM: 0.165,
      writePerM: 0.33,
      note: "Automatic prompt caching: cached input billed at 50% of input, no extra fees.",
    },
    batch: GROQ_BATCH,
    tiers: tiers([2, 2, 2, 1, 2, 1]),
    tierSource: "Judgment: Artificial Analysis has no Intelligence Index for gpt-oss-120b as of 2026-12-18. Open-weight 120B reasoning model — Capable for chat, extraction, summarisation and RAG; Economy for code and agentic until benchmarked.",
    tierUsesJudgment: true,
    contextNote: "131K context, 65K max output.",
    pricingUrl: "https://console.groq.com/docs/models",
  },
  {
    id: "groq:qwen3.8-27b",
    providerId: "groq",
    name: "Qwen3.8-27B (preview)",
    size: "mid",
    role: "Mid-tier (preview)",
    inputPerM: 0.8,
    outputPerM: 4.0,
    cache: null,
    batch: null,
    tiers: tiers([2, 2, 2, 1, 2, 1]),
    tierSource: "Judgment: preview model; no independent score as of 2026-12-18. Groq's model card claims frontier-level agentic coding, but we stay conservative for a preview: Capable for knowledge tasks, Economy for code and agentic.",
    tierUsesJudgment: true,
    contextNote: "131K context, 16K max output. Preview status; no prompt caching or batch pricing verified.",
    pricingUrl: "https://console.groq.com/docs/models",
    notes: "Preview; prompt caching and batch discounts are not verified, so neither is modelled.",
  },
  {
    id: "groq:gpt-oss-20b",
    providerId: "groq",
    name: "gpt-oss-20b",
    size: "small",
    role: "Smallest",
    inputPerM: 0.17,
    outputPerM: 0.36,
    cache: {
      readPerM: 0.085,
      writePerM: 0.17,
      note: "Automatic prompt caching: cached input billed at 50% of input, no extra fees.",
    },
    batch: GROQ_BATCH,
    tiers: tiers([1, 1, 1, 1, 1, 1]),
    tierSource: "Judgment: Artificial Analysis has no Intelligence Index for gpt-20b as of 2026-12-18; 20B open-weight model positioned by Groq as its cheap, fast model — Economy across tasks.",
    tierUsesJudgment: true,
    contextNote: "131K context, 65K max output.",
    pricingUrl: "https://console.groq.com/docs/models",
  },

  // ────────────────────────────── Together ──────────────────────────
  {
    id: "together:kimi-k3.1-pro",
    providerId: "together",
    name: "Kimi K3.1 Pro",
    size: "flagship",
    role: "Flagship (highest-scoring open-weight model)",
    inputPerM: 2.0,
    outputPerM: 10.0,
    cache: {
      readPerM: 0.2,
      writePerM: 2.0,
      note: "Serverless cached input $0.20 per 1M tokens (90% off input); no write fee listed.",
    },
    batch: null,
    tiers: tiers([2, 2, 2, 2, 2, 2]),
    tierSource: `${AA_LEADERBOARD} — Intelligence Index 43, the highest-ranked open-weight model on the leaderboard`,
    tierUsesJudgment: false,
    contextNote: "1M context.",
    pricingUrl: "https://www.together.ai/pricing",
  },
  {
    id: "together:glm-5.3-flash",
    providerId: "together",
    name: "GLM-5.3-Flash",
    size: "mid",
    role: "Mid-tier",
    inputPerM: 0.15,
    outputPerM: 0.5,
    cache: {
      readPerM: 0.03,
      writePerM: 0.15,
      note: "Serverless cached input $0.03 per 1M tokens (80% off input); no write fee listed.",
    },
    batch: null,
    tiers: tiers([2, 2, 2, 1, 1, 1]),
    tierSource: `${AA_LEADERBOARD} — Intelligence Index 26`,
    tierUsesJudgment: false,
    contextNote: "Standard serverless pricing.",
    pricingUrl: "https://www.together.ai/pricing",
  },
  {
    id: "together:qwen3.5-9b",
    providerId: "together",
    name: "Qwen3.5 9B",
    size: "small",
    role: "Smallest",
    inputPerM: 0.17,
    outputPerM: 0.25,
    cache: null,
    batch: null,
    tiers: tiers([1, 1, 1, 1, 1, 1]),
    tierSource: "Judgment: no Artificial Analysis Intelligence Index for Qwen3.5 9B as of 2026-12-18; 9B open-weight model — Economy across tasks. No cached-input price listed.",
    tierUsesJudgment: true,
    contextNote: "262K context. No cached-input price listed, so caching is not modelled.",
    pricingUrl: "https://www.together.ai/pricing",
  },
];

const MODEL_MAP = new Map(MODELS.map((m) => [m.id, m]));

export function getModelById(id: string): Model | undefined {
  return MODEL_MAP.get(id);
}

export function requireModel(id: string): Model {
  const model = MODEL_MAP.get(id);
  if (!model) throw new Error(`Unknown model: ${id}`);
  return model;
}

export function getModelsForProvider(providerId: ProviderId): Model[] {
  return MODELS.filter((m) => m.providerId === providerId);
}

export function getModelsBySize(providerId: ProviderId, size: SizeClass): Model[] {
  return MODELS.filter((m) => m.providerId === providerId && m.size === size);
}

export const TIER_LABELS: Record<Tier, string> = {
  3: "Frontier",
  2: "Capable",
  1: "Economy",
};

export const SIZE_LABELS: Record<SizeClass, string> = {
  flagship: "Flagship",
  mid: "Mid-tier",
  small: "Smallest",
};

export const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat / assistant",
  classification: "Classification / extraction",
  summarisation: "Summarisation",
  "code-generation": "Code generation",
  "rag-qa": "RAG / Q&A",
  agentic: "Agentic / multi-step",
};

export const QUALITY_LABELS: Record<QualityRequirement, string> = {
  frontier: "Must stay frontier",
  "good-enough": "Good enough is fine",
  cheapest: "Cheapest that works",
};

/**
 * Minimum tier a model must have to "work" for each task type. This is the
 * floor used by the "Cheapest that works" requirement and by easy-request
 * routing. Judgment, documented in METHODOLOGY / MODEL_TIERS.
 */
export const WORKS_FLOOR: Record<TaskType, Tier> = {
  chat: 1,
  classification: 1,
  summarisation: 1,
  "rag-qa": 2,
  "code-generation": 2,
  agentic: 2,
};

/** Minimum quality tier required by each quality requirement for a task type. */
export function minTierForRequirement(
  requirement: QualityRequirement,
  taskType: TaskType,
): Tier {
  if (requirement === "frontier") return 3;
  if (requirement === "good-enough") return Math.max(2, WORKS_FLOOR[taskType]) as Tier;
  return WORKS_FLOOR[taskType];
}

export function modelTierForTask(model: Model, taskType: TaskType): Tier {
  return model.tiers[taskType];
}

/**
 * Share of requests in a line that we assume are "easy" enough to route to a
 * cheaper model that still clears the task's works-floor. Judgment values,
 * explained on the results page and in ARCHITECTURE.md.
 */
export const EASY_ROUTING: Record<TaskType, { share: number; rationale: string }> = {
  chat: {
    share: 0.25,
    rationale:
      "About a quarter of chat turns are greetings, short lookups or formatting requests that a smaller model handles.",
  },
  classification: {
    share: 0.4,
    rationale:
      "Around 40% of classification/extraction items are short, clean inputs; long or ambiguous ones stay on the primary model.",
  },
  summarisation: {
    share: 0.3,
    rationale:
      "Roughly 30% of summarisation requests are short or routine documents where a cheaper model is usually enough.",
  },
  "rag-qa": {
    share: 0.3,
    rationale:
      "About 30% of RAG questions are simple factual lookups; multi-hop or ambiguous questions stay on the primary model.",
  },
  "code-generation": {
    share: 0.15,
    rationale:
      "Only about 15% of coding requests are boilerplate completions or small edits safe to send to a cheaper model.",
  },
  agentic: {
    share: 0.1,
    rationale:
      "At most 10% of agentic steps are simple tool-call formatting or extraction that can be routed without hurting reliability.",
  },
};

// ─────────────────────────── Model name resolution ────────────────────────
// Used by the plain-English intake parser to map whatever the LLM wrote onto
// a catalog model id. Ambiguous or unknown names must fail validation rather
// than silently guessing an expensive model.

function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const MODEL_ALIASES: Array<[string, string]> = [
  ["gpt-6.3-astra", "openai:gpt-6.3-astra"],
  ["gpt 6.3 astra", "openai:gpt-6.3-astra"],
  ["gpt 6 3 astra", "openai:gpt-6.3-astra"],
  ["astra", "openai:gpt-6.3-astra"],
  ["gpt-6.2-sol", "openai:gpt-6.2-sol"],
  ["gpt 6.2 sol", "openai:gpt-6.2-sol"],
  ["gpt 6 2 sol", "openai:gpt-6.2-sol"],
  ["sol", "openai:gpt-6.2-sol"],
  ["gpt-6-luna", "openai:gpt-6-luna"],
  ["gpt 6 luna", "openai:gpt-6-luna"],
  ["luna", "openai:gpt-6-luna"],
  ["claude-opus-5.5", "anthropic:claude-opus-5.5"],
  ["claude opus 5.5", "anthropic:claude-opus-5.5"],
  ["claude opus 5 5", "anthropic:claude-opus-5.5"],
  ["opus 5.5", "anthropic:claude-opus-5.5"],
  ["opus", "anthropic:claude-opus-5.5"],
  ["claude-sonnet-5.5", "anthropic:claude-sonnet-5.5"],
  ["claude sonnet 5.5", "anthropic:claude-sonnet-5.5"],
  ["claude sonnet 5 5", "anthropic:claude-sonnet-5.5"],
  ["sonnet 5.5", "anthropic:claude-sonnet-5.5"],
  ["sonnet", "anthropic:claude-sonnet-5.5"],
  ["claude-haiku-5.5", "anthropic:claude-haiku-5.5"],
  ["claude haiku 5.5", "anthropic:claude-haiku-5.5"],
  ["claude haiku 5 5", "anthropic:claude-haiku-5.5"],
  ["haiku 5.5", "anthropic:claude-haiku-5.5"],
  ["haiku", "anthropic:claude-haiku-5.5"],
  ["gemini-4-carbon", "google:gemini-4-carbon"],
  ["gemini 4 carbon", "google:gemini-4-carbon"],
  ["carbon", "google:gemini-4-carbon"],
  ["gemini-4-neon", "google:gemini-4-neon"],
  ["gemini 4 neon", "google:gemini-4-neon"],
  ["neon", "google:gemini-4-neon"],
  ["gemini-3.5-flash-lite", "google:gemini-3.5-flash-lite"],
  ["gemini 3.5 flash-lite", "google:gemini-3.5-flash-lite"],
  ["gemini 3 5 flash lite", "google:gemini-3.5-flash-lite"],
  ["gemini 3.5 flash lite", "google:gemini-3.5-flash-lite"],
  ["flash-lite", "google:gemini-3.5-flash-lite"],
  ["flash lite", "google:gemini-3.5-flash-lite"],
  ["mistral-large-4", "mistral:mistral-large-4"],
  ["mistral large 4", "mistral:mistral-large-4"],
  ["mistral large", "mistral:mistral-large-4"],
  ["mistral-5-flash", "mistral:mistral-5-flash"],
  ["mistral 5 flash", "mistral:mistral-5-flash"],
  ["mistral-5-nano", "mistral:mistral-5-nano"],
  ["mistral 5 nano", "mistral:mistral-5-nano"],
  ["deepseek-v4-pro", "deepseek:deepseek-v4-pro"],
  ["deepseek v4 pro", "deepseek:deepseek-v4-pro"],
  ["deepseek pro", "deepseek:deepseek-v4-pro"],
  ["v4 pro", "deepseek:deepseek-v4-pro"],
  ["deepseek-v4.1-flash-thinking", "deepseek:deepseek-flash-thinking"],
  ["deepseek v4.1 flash thinking", "deepseek:deepseek-flash-thinking"],
  ["deepseek v4 1 flash thinking", "deepseek:deepseek-flash-thinking"],
  ["deepseek flash thinking", "deepseek:deepseek-flash-thinking"],
  ["deepseek-flash", "deepseek:deepseek-flash-thinking"],
  ["deepseek flash", "deepseek:deepseek-flash-thinking"],
  ["deepseek v4 flash", "deepseek:deepseek-flash-thinking"],
  ["deepseek-flash-non-thinking", "deepseek:deepseek-flash"],
  ["deepseek v4.1 flash non-thinking", "deepseek:deepseek-flash"],
  ["deepseek flash non-thinking", "deepseek:deepseek-flash"],
  ["deepseek flash non thinking", "deepseek:deepseek-flash"],
  ["gpt-oss-120b", "groq:gpt-oss-120b"],
  ["gpt oss 120b", "groq:gpt-oss-120b"],
  ["oss 120b", "groq:gpt-oss-120b"],
  ["gpt-oss-20b", "groq:gpt-oss-20b"],
  ["gpt oss 20b", "groq:gpt-oss-20b"],
  ["oss 20b", "groq:gpt-oss-20b"],
  ["qwen3.8-27b", "groq:qwen3.8-27b"],
  ["qwen 3.8 27b", "groq:qwen3.8-27b"],
  ["qwen3 8 27b", "groq:qwen3.8-27b"],
  ["qwen 27b", "groq:qwen3.8-27b"],
  ["kimi-k3.1-pro", "together:kimi-k3.1-pro"],
  ["kimi k3.1 pro", "together:kimi-k3.1-pro"],
  ["kimi k3 1 pro", "together:kimi-k3.1-pro"],
  ["kimi k3.1", "together:kimi-k3.1-pro"],
  ["kimi", "together:kimi-k3.1-pro"],
  ["glm-5.3-flash", "together:glm-5.3-flash"],
  ["glm 5.3 flash", "together:glm-5.3-flash"],
  ["glm 5 3 flash", "together:glm-5.3-flash"],
  ["glm flash", "together:glm-5.3-flash"],
  ["qwen3.5-9b", "together:qwen3.5-9b"],
  ["qwen 3.5 9b", "together:qwen3.5-9b"],
  ["qwen 3 5 9b", "together:qwen3.5-9b"],
  ["qwen 9b", "together:qwen3.5-9b"],
];

const NORMALIZED_ALIASES = MODEL_ALIASES.map(
  ([alias, id]) => [normalizeName(alias), id] as const,
).sort((a, b) => b[0].length - a[0].length);

/** Exact catalog names, short ids, or unambiguous aliases → catalog model. */
export function resolveModelName(raw: string): Model | null {
  const q = normalizeName(raw);
  if (!q) return null;

  for (const model of MODELS) {
    const idTail = model.id.split(":")[1];
    if (
      normalizeName(model.id) === q ||
      normalizeName(idTail) === q ||
      normalizeName(model.name) === q
    ) {
      return model;
    }
  }

  for (const [alias, id] of NORMALIZED_ALIASES) {
    if (alias === q) return MODEL_MAP.get(id) ?? null;
  }

  // Fuzzy fallback for verbose names like "OpenAI GPT-6.3 Astra (flagship)".
  // Only aliases at least 4 characters long can match, and the longest alias
  // wins so "gpt-oss-120b" never resolves to "gpt-oss-20b".
  let bestId: string | null = null;
  let bestLength = 0;
  for (const [alias, id] of NORMALIZED_ALIASES) {
    if (alias.length < 4) continue;
    if (q.includes(alias) && alias.length > bestLength) {
      bestId = id;
      bestLength = alias.length;
    }
  }
  return bestId ? (MODEL_MAP.get(bestId) ?? null) : null;
}
