/**
 * Deterministic LLM cost optimisation engine.
 *
 * Levers are applied in a fixed order and each step is measured on the spend
 * that remains after the previous step, so the lever savings always add up to
 * exactly (current monthly cost − optimised monthly cost). No lever is ever
 * computed on a model or a token that another lever already removed.
 *
 * Order:
 *   1. Right-size the model (downgrade to the cheapest model that clears the
 *      line's quality requirement for its task type), priced at list.
 *   2. Prompt caching on the chosen model's repeated prefix.
 *   3. Batch / off-peak on the share of requests that can wait up to 24h.
 *   4. Easy-request routing: a task-specific share of easy requests goes to the
 *      cheapest model that still clears the task's works-floor, priced with
 *      its own caching/batch rules.
 *   5. Meterline committed capacity: flat 20% off the remaining spend.
 */

import {
  EASY_ROUTING,
  MODELS,
  QUALITY_LABELS,
  TASK_LABELS,
  TIER_LABELS,
  WORKS_FLOOR,
  getProvider,
  minTierForRequirement,
  modelTierForTask,
  requireModel,
  type BatchPricing,
  type Model,
  type ProviderId,
  type QualityRequirement,
  type SizeClass,
  type TaskType,
  type Tier,
} from "./catalog";
import { formatPricePerM, formatShare, formatUSD } from "./format";

export const COMMITMENT_DISCOUNT = 0.2;

/**
 * Share of repeated-prefix tokens that hit the cache (the rest pay the write /
 * cache-miss price). Assumption: requests are spread out enough that one in
 * ten misses the cache window. Stated on the results page and in ARCHITECTURE.
 */
export const CACHE_HIT_SHARE = 0.9;

export const LEVER_KEYS = [
  "downgrade",
  "caching",
  "batch",
  "routing",
  "commitment",
] as const;

export type LeverKey = (typeof LEVER_KEYS)[number];
export type LeverTotals = Record<LeverKey, number>;

export interface LeverMeta {
  key: LeverKey;
  step: number;
  name: string;
  short: string;
  blurb: string;
  whyThisOrder: string;
}

export const LEVER_META: LeverMeta[] = [
  {
    key: "downgrade",
    step: 1,
    name: "Right-size the model",
    short: "Model",
    blurb:
      "Swap each line to the cheapest model whose quality tier for that task clears its requirement. Priced at list price.",
    whyThisOrder:
      "The largest and most certain saving. Caching and batch discounts are then computed only on the model you keep — never on the one you replace.",
  },
  {
    key: "caching",
    step: 2,
    name: "Prompt caching",
    short: "Caching",
    blurb:
      "Put the repeated prefix of each request in the provider's prompt cache. Only the share of input you enter as a repeated prefix is cached; output is never cached.",
    whyThisOrder:
      "Caching is applied to the model chosen in step 1, using that provider's real cached-input and cache-write prices. If the cheaper model has no cache pricing, this lever pays $0.",
  },
  {
    key: "batch",
    step: 3,
    name: "Batch / off-peak",
    short: "Batch",
    blurb:
      "Send the share of requests that can wait up to 24 hours through the provider's 50%-off batch API — or, for DeepSeek, schedule them in off-peak hours.",
    whyThisOrder:
      "Applied only to the waitable share. Provider rules are respected: batch stacks with caching on OpenAI, Anthropic, Gemini and DeepSeek off-peak; Groq and Mistral do not stack, so batch is used only where it beats the cached sync price.",
  },
  {
    key: "routing",
    step: 4,
    name: "Easy-request routing",
    short: "Routing",
    blurb:
      "Send a task-specific share of easy requests to the cheapest model that still clears the task's works-floor; difficult requests stay on the primary model.",
    whyThisOrder:
      "Measured against the post-caching, post-batch cost of the primary model, and the routed share is priced with the routed model's own caching and batch rules. Nothing is counted twice.",
  },
  {
    key: "commitment",
    step: 5,
    name: "Meterline committed capacity",
    short: "Committed capacity",
    blurb:
      "Flat 20% off list price on whatever spend remains, via Meterline committed capacity.",
    whyThisOrder:
      "Applied last so it only discounts spend that survived every other lever. Assumption: flat 20% off, no term length, minimum or usage commitment modelled.",
  },
];

export interface WorkloadLine {
  id: string;
  label?: string;
  /** Catalog model id, e.g. "openai:gpt-6.3-astra". */
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** 0–1 share of avg input tokens that repeat across requests. */
  repeatedPrefixShare: number;
  /** 0–1 share of requests that can wait up to 24h. */
  batchableShare: number;
}

export interface CostFlags {
  caching: boolean;
  batch: boolean;
}

export interface ModelSummary {
  id: string;
  providerId: ProviderId;
  providerName: string;
  name: string;
  size: SizeClass;
  role: string;
  inputPerM: number;
  outputPerM: number;
  cacheReadPerM: number | null;
  cacheWritePerM: number | null;
  batchLabel: string | null;
  contextNote: string;
  pricingUrl: string;
  tierForTask: Tier;
  tierLabel: string;
  notes?: string;
}

export function summarizeModel(model: Model, taskType: TaskType): ModelSummary {
  const tier = modelTierForTask(model, taskType);
  return {
    id: model.id,
    providerId: model.providerId,
    providerName: getProvider(model.providerId).name,
    name: model.name,
    size: model.size,
    role: model.role,
    inputPerM: model.inputPerM,
    outputPerM: model.outputPerM,
    cacheReadPerM: model.cache?.readPerM ?? null,
    cacheWritePerM: model.cache?.writePerM ?? null,
    batchLabel: model.batch?.label ?? null,
    contextNote: model.contextNote,
    pricingUrl: model.pricingUrl,
    tierForTask: tier,
    tierLabel: TIER_LABELS[tier],
    notes: model.notes,
  };
}

/**
 * Cost per month of running a line on a single model with the given levers.
 * Routing and the Meterline discount are applied outside this function.
 */
export function costForModel(
  model: Model,
  line: WorkloadLine,
  flags: CostFlags,
): number {
  const requests = Math.max(0, line.requestsPerMonth);
  const inputTokens = Math.max(0, line.avgInputTokens);
  const outputTokens = Math.max(0, line.avgOutputTokens);
  const cacheShare = clampShare(line.repeatedPrefixShare);
  const batchShare = flags.batch ? clampShare(line.batchableShare) : 0;

  if (requests === 0 || inputTokens + outputTokens === 0) return 0;

  const stdInput = inputTokens * model.inputPerM;
  const stdOutput = outputTokens * model.outputPerM;
  const stdPerRequest = stdInput + stdOutput;

  // The uncached response path: caching only touches the repeated prefix.
  let syncPerRequest = stdPerRequest;
  if (flags.caching && model.cache && cacheShare > 0) {
    const cachedRate =
      CACHE_HIT_SHARE * model.cache.readPerM +
      (1 - CACHE_HIT_SHARE) * model.cache.writePerM;
    const cachedTokens = inputTokens * cacheShare;
    const uncachedTokens = inputTokens - cachedTokens;
    syncPerRequest =
      uncachedTokens * model.inputPerM +
      cachedTokens * cachedRate +
      stdOutput;
  }

  // The batchable share is routed through batch / off-peak only when that is
  // cheaper than the sync cost for this token mix (relevant when a provider's
  // batch discount does not stack with caching).
  let effectivePerRequest = syncPerRequest;
  if (model.batch && batchShare > 0) {
    const batchPerRequest = batchPerRequestCost(
      model.batch,
      syncPerRequest,
      stdPerRequest,
    );
    effectivePerRequest =
      (1 - batchShare) * syncPerRequest +
      batchShare * Math.min(syncPerRequest, batchPerRequest);
  }

  return (requests * effectivePerRequest) / 1_000_000;
}

function batchPerRequestCost(
  batch: BatchPricing,
  syncPerRequest: number,
  stdPerRequest: number,
): number {
  return batch.cacheStacks
    ? batch.factor * syncPerRequest
    : batch.factor * stdPerRequest;
}

function clampShare(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function monthlyInputTokens(line: WorkloadLine): number {
  return (line.requestsPerMonth * line.avgInputTokens) / 1_000_000;
}

export function monthlyOutputTokens(line: WorkloadLine): number {
  return (line.requestsPerMonth * line.avgOutputTokens) / 1_000_000;
}

export interface ModelOption {
  modelId: string;
  name: string;
  providerId: ProviderId;
  providerName: string;
  size: SizeClass;
  inputPerM: number;
  outputPerM: number;
  /** Estimated monthly cost with caching + batch/off-peak on this model. */
  monthlyCost: number;
  tier: Tier;
  tierLabel: string;
  /** Whether this option clears the line's stated quality requirement. */
  meetsRequirement: boolean;
  isCurrent: boolean;
  isRecommended: boolean;
  /** Plain-English trade-off versus the recommended option. */
  tradeoff: string;
}

export interface LineReasons {
  caching: string;
  batch: string;
  routing: string;
  commitment: string;
}

export interface LineSteps {
  afterDowngrade: number;
  afterCaching: number;
  afterBatch: number;
  afterRouting: number;
  afterCommitment: number;
}

export interface LineResult {
  id: string;
  label?: string;
  input: WorkloadLine;
  currentModel: ModelSummary;
  chosenModel: ModelSummary;
  currentMonthly: number;
  /** After all five levers, including committed capacity. */
  optimizedMonthly: number;
  monthlySavings: number;
  levers: LeverTotals;
  steps: LineSteps;
  modelChange: {
    changed: boolean;
    reason: string;
  };
  reasons: LineReasons;
  routerModel: ModelSummary | null;
  routingShare: number;
  /** Top three eligible models for this line, cheapest first. */
  topOptions: ModelOption[];
  /** True when the line's current model does not meet the stated requirement. */
  currentMeetsRequirement: boolean;
}

export interface RoutingAssumption {
  taskType: TaskType;
  taskLabel: string;
  share: number;
  rationale: string;
}

export type AdviceKind =
  | "upgrade-needed"
  | "under-50"
  | "already-efficient"
  | "high-value"
  | "standard";

export interface ReportAdvice {
  kind: AdviceKind;
  headline: string;
  body: string;
  /** Surface a Meterline call to action (under-$50 reports say no). */
  showMeterline: boolean;
  /** Surface Meterline prominently (savings > $1,000/month). */
  prominentMeterline: boolean;
}

export interface ReportTotals {
  currentMonthly: number;
  optimizedMonthly: number;
  monthlySavings: number;
  annualSavings: number;
  /** Monthly savings / current monthly, as a 0–100 percentage. */
  savingsPct: number;
  levers: LeverTotals;
  /** Savings from model, caching, batch and routing only (no Meterline discount). */
  optimizationSavings: number;
  /** optimizationSavings / currentMonthly as a 0–100 percentage. */
  optimizationSavingsPct: number;
  /** 12 × optimizationSavings — what the levers alone save per year. */
  automationAnnualSavings: number;
}

export interface ReportResult {
  version: 1;
  pricesCheckedDate: string;
  computedAt: string;
  lines: LineResult[];
  totals: ReportTotals;
  advice: ReportAdvice;
  routingAssumptions: RoutingAssumption[];
}

interface Candidate {
  model: Model;
  cost: number;
  tier: Tier;
}

function zeroLevers(): LeverTotals {
  return { downgrade: 0, caching: 0, batch: 0, routing: 0, commitment: 0 };
}

function compareCandidates(a: Candidate, b: Candidate): number {
  const diff = a.cost - b.cost;
  // Costs within a millionth of a dollar count as tied so tie-breaks are stable.
  if (Math.abs(diff) > 1e-6) return diff;
  if (a.tier !== b.tier) return b.tier - a.tier;
  if (a.model.outputPerM !== b.model.outputPerM) {
    return a.model.outputPerM - b.model.outputPerM;
  }
  if (a.model.inputPerM !== b.model.inputPerM) {
    return a.model.inputPerM - b.model.inputPerM;
  }
  return a.model.id.localeCompare(b.model.id);
}

function pickCheapest(
  models: Model[],
  line: WorkloadLine,
  flags: CostFlags,
): Candidate | null {
  const candidates: Candidate[] = models.map((model) => ({
    model,
    cost: costForModel(model, line, flags),
    tier: modelTierForTask(model, line.taskType),
  }));
  candidates.sort(compareCandidates);
  return candidates[0] ?? null;
}

function meetsRequirement(model: Model, line: WorkloadLine): boolean {
  const minTier = minTierForRequirement(line.qualityRequirement, line.taskType);
  return modelTierForTask(model, line.taskType) >= minTier;
}

export function eligibleModels(line: WorkloadLine): Model[] {
  const minTier = minTierForRequirement(line.qualityRequirement, line.taskType);
  const eligible = MODELS.filter(
    (model) => modelTierForTask(model, line.taskType) >= minTier,
  );
  if (eligible.length > 0) return eligible;
  // Defensive fallback: if no model clears the bar, use the highest tier available.
  const bestTier = Math.max(...MODELS.map((m) => modelTierForTask(m, line.taskType)));
  return MODELS.filter((m) => modelTierForTask(m, line.taskType) === bestTier);
}

function buildTopOptions(
  line: WorkloadLine,
  chosenId: string,
  eligible: Model[],
): ModelOption[] {
  const chosenModel = requireModel(chosenId);
  const chosenTier = modelTierForTask(chosenModel, line.taskType);
  const scored = eligible
    .map((model) => ({
      model,
      cost: costForModel(model, line, { caching: true, batch: true }),
      tier: modelTierForTask(model, line.taskType),
    }))
    .sort(compareCandidates);

  const chosenCost =
    scored.find((s) => s.model.id === chosenId)?.cost ??
    costForModel(chosenModel, line, { caching: true, batch: true });

  return scored.slice(0, 3).map(({ model, cost, tier }) => {
    const isRecommended = model.id === chosenId;
    const isCurrent = model.id === line.modelId;
    const delta = cost - chosenCost;
    let tradeoff: string;
    if (isRecommended && isCurrent) {
      tradeoff =
        "Your current model is already the cheapest option that clears your requirement.";
    } else if (isRecommended) {
      tradeoff =
        "Cheapest option that clears your requirement — recommended.";
    } else if (tier > chosenTier) {
      tradeoff = `Higher quality tier: +${formatUSD(delta)}/mo. Pay for it only if your evals justify it.`;
    } else if (isCurrent) {
      tradeoff = `Your current model: +${formatUSD(delta)}/mo versus the recommendation.`;
    } else {
      tradeoff = `Same tier, +${formatUSD(delta)}/mo — consider only for provider or eval reasons.`;
    }
    return {
      modelId: model.id,
      name: model.name,
      providerId: model.providerId,
      providerName: getProvider(model.providerId).name,
      size: model.size,
      inputPerM: model.inputPerM,
      outputPerM: model.outputPerM,
      monthlyCost: cost,
      tier,
      tierLabel: TIER_LABELS[tier],
      meetsRequirement: meetsRequirement(model, line),
      isCurrent,
      isRecommended,
      tradeoff,
    };
  });
}

export function computeLine(line: WorkloadLine): LineResult {
  const currentModel = requireModel(line.modelId);
  const eligible = eligibleModels(line);
  const requirementLabel = QUALITY_LABELS[line.qualityRequirement];
  const taskLabel = TASK_LABELS[line.taskType];

  // Step 1 — right-size the model at list price.
  const currentMonthly = costForModel(currentModel, line, {
    caching: false,
    batch: false,
  });
  const chosen =
    pickCheapest(eligible, line, { caching: false, batch: false }) ??
    pickCheapest(MODELS, line, { caching: false, batch: false });
  if (!chosen) throw new Error("No models available in catalog");
  const chosenModel = chosen.model;
  const afterDowngrade = chosen.cost;

  const changedModel = chosenModel.id !== currentModel.id;
  const currentMeets = meetsRequirement(currentModel, line);

  let modelReason: string;
  if (changedModel) {
    modelReason = `${currentModel.name} costs ${formatUSD(currentMonthly)}/mo at list; ${chosenModel.name} is the cheapest ${TIER_LABELS[chosen.tier]} tier model that clears "${requirementLabel}" for ${taskLabel.toLowerCase()} (${formatUSD(afterDowngrade)}/mo at list).`;
  } else if (currentMeets) {
    modelReason = `${currentModel.name} is already the cheapest ${TIER_LABELS[chosen.tier]} tier model that clears "${requirementLabel}" for ${taskLabel.toLowerCase()}.`;
  } else {
    modelReason = `${currentModel.name} is kept: no eligible replacement is cheaper, but it sits below your stated requirement — see the warning above.`;
  }

  // Step 2 — prompt caching on the chosen model's repeated prefix.
  const prefixShare = clampShare(line.repeatedPrefixShare);
  const afterCaching = costForModel(chosenModel, line, {
    caching: true,
    batch: false,
  });
  const cachingSaving = afterDowngrade - afterCaching;

  let cachingReason: string;
  if (!chosenModel.cache) {
    cachingReason = `${chosenModel.name} has no published prompt-caching price, so no caching saving is counted on this line.`;
  } else if (prefixShare <= 0) {
    cachingReason =
      "No repeated prefix was entered, so caching removes nothing from this line.";
  } else {
    cachingReason = `Caches ${formatShare(prefixShare)} of input on ${chosenModel.name}: cache reads ${formatPricePerM(chosenModel.cache.readPerM)} vs ${formatPricePerM(chosenModel.inputPerM)} list per 1M tokens (90% hit rate, cache misses at ${formatPricePerM(chosenModel.cache.writePerM)}), saving ${formatUSD(cachingSaving)}/mo.`;
  }

  // Step 3 — batch / off-peak on the waitable share.
  const batchableShare = clampShare(line.batchableShare);
  const afterBatch = costForModel(chosenModel, line, {
    caching: true,
    batch: true,
  });
  const batchSaving = afterCaching - afterBatch;

  let batchReason: string;
  if (!chosenModel.batch) {
    batchReason = `No batch or off-peak discount is modelled for ${chosenModel.name}, so nothing is counted here.`;
  } else if (batchableShare <= 0) {
    batchReason =
      "None of this line's traffic was marked as able to wait up to 24h, so batch/off-peak adds $0.";
  } else if (batchSaving <= 0.005) {
    batchReason = `${chosenModel.batch.label} does not beat the cached sync path for this token mix, so nothing extra is counted.`;
  } else {
    batchReason = `${formatShare(batchableShare)} of requests go through ${chosenModel.batch.label}, saving ${formatUSD(batchSaving)}/mo on ${chosenModel.name}.`;
  }

  // Step 4 — route the easy share to the cheapest model that still clears the
  // task's works-floor, priced with its own caching and batch rules.
  const routing = EASY_ROUTING[line.taskType];
  const floor = WORKS_FLOOR[line.taskType];
  const routerCandidates = MODELS.filter(
    (m) => modelTierForTask(m, line.taskType) >= floor,
  );
  const router = pickCheapest(routerCandidates, line, {
    caching: true,
    batch: true,
  });

  let afterRouting = afterBatch;
  let routingSaving = 0;
  let routerModel: Model | null = null;
  let routingShare = 0;
  let routingReason: string;

  if (routing.share <= 0) {
    routingReason = "No easy-request share is assumed for this task type.";
  } else if (!router || router.model.id === chosenModel.id) {
    routingReason = `No cheaper model still clears the ${taskLabel.toLowerCase()} works-floor, so routing adds $0.`;
  } else if (router.cost >= afterBatch - 1e-6) {
    routingReason = `Routing ${formatShare(routing.share)} of easy requests to ${router.model.name} would not be cheaper after its own caching/batch rules, so routing adds $0.`;
  } else {
    routerModel = router.model;
    routingShare = routing.share;
    afterRouting = (1 - routingShare) * afterBatch + routingShare * router.cost;
    routingSaving = afterBatch - afterRouting;
    routingReason = `Assume ${formatShare(routingShare)} of requests are "easy" and go to ${routerModel.name} (${TIER_LABELS[modelTierForTask(routerModel, line.taskType)]} tier) at ${formatUSD(routerShareCost(router.cost, routingShare))}/mo, saving ${formatUSD(routingSaving)}/mo. ${routing.rationale}`;
  }

  // Step 5 — Meterline committed capacity: 20% off the remaining spend.
  const commitmentSaving = afterRouting * COMMITMENT_DISCOUNT;
  const afterCommitment = afterRouting - commitmentSaving;
  const commitmentReason = `Meterline committed capacity: flat 20% off the remaining ${formatUSD(afterRouting)}/mo = ${formatUSD(commitmentSaving)}/mo (assumption: flat 20%, no term or minimum modelled).`;

  const levers: LeverTotals = {
    downgrade: currentMonthly - afterDowngrade,
    caching: cachingSaving,
    batch: batchSaving,
    routing: routingSaving,
    commitment: commitmentSaving,
  };

  const topOptions = buildTopOptions(line, chosenModel.id, eligible);

  return {
    id: line.id,
    label: line.label,
    input: {
      ...line,
      repeatedPrefixShare: prefixShare,
      batchableShare,
    },
    currentModel: summarizeModel(currentModel, line.taskType),
    chosenModel: summarizeModel(chosenModel, line.taskType),
    currentMonthly,
    optimizedMonthly: afterCommitment,
    monthlySavings: currentMonthly - afterCommitment,
    levers,
    steps: {
      afterDowngrade,
      afterCaching,
      afterBatch,
      afterRouting,
      afterCommitment,
    },
    modelChange: { changed: changedModel, reason: modelReason },
    reasons: {
      caching: cachingReason,
      batch: batchReason,
      routing: routingReason,
      commitment: commitmentReason,
    },
    routerModel: routerModel ? summarizeModel(routerModel, line.taskType) : null,
    routingShare,
    topOptions,
    currentMeetsRequirement: currentMeets,
  };
}

function routerShareCost(routerMonthlyCostForAllRequests: number, share: number) {
  return routerMonthlyCostForAllRequests * share;
}

/** Meterline discount applied to the remaining spend for every task type. */
export function computeReport(
  lines: WorkloadLine[],
  options?: { computedAt?: string; pricesCheckedDate?: string },
): ReportResult {
  const lineResults = lines.map(computeLine);

  const totals = zeroLevers();
  let currentMonthly = 0;
  let optimizedMonthly = 0;

  for (const line of lineResults) {
    currentMonthly += line.currentMonthly;
    optimizedMonthly += line.optimizedMonthly;
    for (const key of LEVER_KEYS) totals[key] += line.levers[key];
  }

  const monthlySavings = currentMonthly - optimizedMonthly;
  const annualSavings = monthlySavings * 12;
  const savingsPct = currentMonthly > 0 ? (monthlySavings / currentMonthly) * 100 : 0;
  const optimizationSavings =
    totals.downgrade + totals.caching + totals.batch + totals.routing; // excludes commitment
  const optimizationSavingsPct =
    currentMonthly > 0 ? (optimizationSavings / currentMonthly) * 100 : 0;

  const reportTotals: ReportTotals = {
    currentMonthly,
    optimizedMonthly,
    monthlySavings,
    annualSavings,
    savingsPct,
    levers: totals,
    optimizationSavings,
    optimizationSavingsPct,
    automationAnnualSavings: optimizationSavings * 12,
  };

  const advice = buildAdvice(reportTotals);

  const usedTasks = Array.from(
    new Set(lineResults.map((line) => line.input.taskType)),
  );
  const routingAssumptions: RoutingAssumption[] = usedTasks.map((taskType) => ({
    taskType,
    taskLabel: TASK_LABELS[taskType],
    share: EASY_ROUTING[taskType].share,
    rationale: EASY_ROUTING[taskType].rationale,
  }));

  return {
    version: 1,
    pricesCheckedDate: options?.pricesCheckedDate ?? "2026-12-18",
    computedAt: options?.computedAt ?? new Date().toISOString(),
    lines: lineResults,
    totals: reportTotals,
    advice,
    routingAssumptions,
  };
}

function biggestLever(levers: LeverTotals): { key: LeverKey; amount: number } {
  let best: { key: LeverKey; amount: number } = { key: "downgrade", amount: 0 };
  for (const key of LEVER_KEYS) {
    if (levers[key] > best.amount) best = { key, amount: levers[key] };
  }
  return best;
}

function leverName(key: LeverKey): string {
  return LEVER_META.find((l) => l.key === key)?.name ?? key;
}

function buildAdvice(totals: ReportTotals): ReportAdvice {
  const {
    currentMonthly,
    optimizedMonthly,
    monthlySavings,
    annualSavings,
    optimizationSavings,
    optimizationSavingsPct,
  } = totals;

  if (currentMonthly <= 0) {
    return {
      kind: "standard",
      headline: "Add a workload line to see your savings.",
      body: "Enter at least one workload line with requests and tokens to get an estimate.",
      showMeterline: false,
      prominentMeterline: false,
    };
  }

  if (monthlySavings <= 0) {
    const extra = -monthlySavings;
    return {
      kind: "upgrade-needed",
      headline: "Your current stack sits below the quality bar you set.",
      body: `The cheapest setup that meets your requirements costs ${formatUSD(optimizedMonthly)}/mo versus ${formatUSD(currentMonthly)}/mo today — ${formatUSD(extra)}/mo more. Either budget for the upgrade or relax the quality requirement to "Good enough is fine" and re-run the estimate.`,
      showMeterline: false,
      prominentMeterline: false,
    };
  }

  if (monthlySavings < 50) {
    return {
      kind: "under-50",
      headline: "Savings are under $50/month — not worth switching today.",
      body: `Your estimated spend is ${formatUSD(currentMonthly)}/mo and the realistic saving is ${formatUSD(monthlySavings)}/mo (${formatUSD(annualSavings)}/yr). That is small enough that a migration probably is not worth the engineering time. Leave your email and we'll tell you when prices drop for your exact stack.`,
      showMeterline: false,
      prominentMeterline: false,
    };
  }

  const biggest = biggestLever(totals.levers);
  const commitmentShare = totals.levers.commitment;

  if (optimizationSavingsPct < 5) {
    return {
      kind: "already-efficient",
      headline: "Your model choices are already efficient.",
      body: `Model swaps, caching, batch and routing together save only ${formatUSD(optimizationSavings)}/mo (${optimizationSavingsPct.toFixed(1)}% of ${formatUSD(currentMonthly)}/mo) — you have picked sensible models and levers. The remaining ${formatUSD(commitmentShare)}/mo (${formatUSD(monthlySavings)}/mo total) comes from Meterline's 20% committed-capacity discount on the spend that remains.`,
      showMeterline: true,
      prominentMeterline: false,
    };
  }

  if (monthlySavings > 1000) {
    return {
      kind: "high-value",
      headline: `You could cut ${formatUSD(monthlySavings)} a month — ${formatUSD(annualSavings)} a year.`,
      body: `The biggest lever is ${leverName(biggest.key)} (${formatUSD(biggest.amount)}/mo). At this spend level, a 30-minute call with Meterline is worth it: committed capacity alone would take ${formatUSD(commitmentShare)}/mo off the remaining bill.`,
      showMeterline: true,
      prominentMeterline: true,
    };
  }

  return {
    kind: "standard",
    headline: `You could save ${formatUSD(monthlySavings)} a month — ${formatUSD(annualSavings)} a year.`,
    body: `The biggest lever is ${leverName(biggest.key)} (${formatUSD(biggest.amount)}/mo). Committed capacity through Meterline accounts for ${formatUSD(commitmentShare)}/mo of the total, applied last so it only discounts what the other levers leave behind.`,
    showMeterline: true,
    prominentMeterline: false,
  };
}
