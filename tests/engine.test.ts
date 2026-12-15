import { describe, expect, it } from "vitest";
import {
  COMMITMENT_DISCOUNT,
  CACHE_HIT_SHARE,
  LEVER_KEYS,
  computeLine,
  computeReport,
  costForModel,
  type WorkloadLine,
} from "../src/lib/engine";
import {
  MODELS,
  TASK_TYPES,
  TIER_LABELS,
  WORKS_FLOOR,
  requireModel,
  type TaskType,
} from "../src/lib/catalog";

function line(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "line-1",
    modelId: "openai:gpt-6.3-astra",
    requestsPerMonth: 10_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "frontier",
    repeatedPrefixShare: 0,
    batchableShare: 0,
    ...overrides,
  };
}

function sumLevers(levers: Record<string, number>): number {
  return LEVER_KEYS.reduce((total, key) => total + levers[key], 0);
}

describe("cost engine — base cost", () => {
  it("computes current monthly cost from published list prices", () => {
    // 10,000 requests × (1,000 input + 500 output) tokens on GPT-6.3 Astra ($8 / $40 per 1M).
    const astra = requireModel("openai:gpt-6.3-astra");
    const cost = costForModel(astra, line(), { caching: false, batch: false });
    const expectedIn = (10_000 * 1_000 * 8) / 1_000_000; // $80
    const expectedOut = (10_000 * 500 * 40) / 1_000_000; // $200
    expect(cost).toBeCloseTo(expectedIn + expectedOut, 10);
    expect(cost).toBeCloseTo(280, 10);

    const result = computeLine(line());
    expect(result.currentMonthly).toBeCloseTo(280, 10);
  });

  it("returns zero cost for zero requests", () => {
    const astra = requireModel("openai:gpt-6.3-astra");
    expect(
      costForModel(astra, line({ requestsPerMonth: 0 }), {
        caching: true,
        batch: true,
      }),
    ).toBe(0);
  });
});

describe("cost engine — model right-sizing", () => {
  it("picks Sonnet 5.5 as the cheapest Frontier-tier model for chat from Astra", () => {
    const result = computeLine(line());
    // Sol and Sonnet tie on price for this token mix; both Frontier; Sonnet wins the id tie-break.
    expect(result.chosenModel.id).toBe("anthropic:claude-sonnet-5.5");
    expect(result.modelChange.changed).toBe(true);
    // 10,000 × (1,000 × $2 + 500 × $10) / 1M = $70.
    expect(result.steps.afterDowngrade).toBeCloseTo(70, 10);
    expect(result.levers.downgrade).toBeCloseTo(210, 10);
  });

  it("never recommends a model below a Frontier requirement for any task type", () => {
    for (const taskType of TASK_TYPES) {
      const result = computeLine(
        line({ taskType, qualityRequirement: "frontier" }),
      );
      expect(result.chosenModel.tierForTask, taskType).toBe(3);
      expect(result.chosenModel.tierLabel).toBe(TIER_LABELS[3]);
    }
  });

  it("respects the task works-floor for 'cheapest that works'", () => {
    // Complex tasks have a works-floor of Capable, so Economy models must not be picked.
    for (const taskType of ["rag-qa", "code-generation", "agentic"] as TaskType[]) {
      const result = computeLine(
        line({ taskType, qualityRequirement: "cheapest" }),
      );
      expect(result.chosenModel.tierForTask, taskType).toBeGreaterThanOrEqual(
        WORKS_FLOOR[taskType],
      );
    }
    // With a typical chat token mix the cheapest capable model is Mistral 5 Nano.
    const chat = computeLine(
      line({ qualityRequirement: "cheapest", taskType: "chat" }),
    );
    expect(chat.chosenModel.id).toBe("mistral:mistral-5-nano");
  });

  it("keeps the current model when it is already the cheapest eligible option", () => {
    const result = computeLine(
      line({
        modelId: "mistral:mistral-5-nano",
        qualityRequirement: "cheapest",
        taskType: "chat",
      }),
    );
    expect(result.modelChange.changed).toBe(false);
    expect(result.chosenModel.id).toBe(result.currentModel.id);
    expect(result.levers.downgrade).toBeCloseTo(0, 10);
    expect(result.currentMeetsRequirement).toBe(true);
  });

  it("flags an upgrade (negative saving) when the current model sits below the requirement", () => {
    const result = computeLine(
      line({
        modelId: "openai:gpt-6-luna",
        qualityRequirement: "frontier",
      }),
    );
    expect(result.currentMeetsRequirement).toBe(false);
    expect(result.modelChange.changed).toBe(true);
    expect(result.levers.downgrade).toBeLessThan(0);
    expect(result.monthlySavings).toBeLessThan(0);

    const report = computeReport([result.input]);
    expect(report.advice.kind).toBe("upgrade-needed");
    expect(report.advice.showMeterline).toBe(false);
  });
});

describe("cost engine — prompt caching", () => {
  it("prices the repeated prefix with cache-read, cache-write and hit-rate assumptions", () => {
    // Mistral 5 Nano ($0.105 in / $0.30 out; cached read $0.0125; no write premium)
    // 10,000 requests, 1,000 input / 500 output, 80% repeated prefix.
    const nano = requireModel("mistral:mistral-5-nano");
    const base = line({
      modelId: "mistral:mistral-5-nano",
      qualityRequirement: "cheapest",
      repeatedPrefixShare: 0.8,
    });

    const withoutCaching = costForModel(nano, base, { caching: false, batch: false });
    const withCaching = costForModel(nano, base, { caching: true, batch: false });

    const hits = CACHE_HIT_SHARE;
    const cacheRate = hits * 0.0125 + (1 - hits) * 0.105; // 0.02175 per 1M cached tokens
    const perRequest =
      200 * 0.105 + // uncached input tokens
      800 * cacheRate + // cached prefix tokens
      500 * 0.3; // output
    const expectedWithCaching = (10_000 * perRequest) / 1_000_000;

    expect(withoutCaching).toBeCloseTo(2.55, 10);
    expect(withCaching).toBeCloseTo(expectedWithCaching, 10);
    expect(withCaching).toBeCloseTo(1.884, 10);

    const result = computeLine(base);
    expect(result.levers.downgrade).toBeCloseTo(0, 10);
    expect(result.levers.caching).toBeCloseTo(2.55 - 1.884, 10);
  });

  it("charges the cache-write premium on OpenAI cache misses (30m cache = 1.25× input)", () => {
    // GPT-6.3 Astra: $8 input, $0.40 cache read, $10 cache write.
    const astra = requireModel("openai:gpt-6.3-astra");
    const base = line({ repeatedPrefixShare: 1 });
    const cost = costForModel(astra, base, { caching: true, batch: false });
    const expectedCacheRate = 0.9 * 0.4 + 0.1 * 10; // $1.36 per 1M cached tokens
    const expected = (10_000 * (1_000 * expectedCacheRate + 500 * 40)) / 1_000_000;
    expect(cost).toBeCloseTo(expected, 10);
    expect(cost).toBeCloseTo(213.6, 10);
  });
});

describe("cost engine — batch / off-peak", () => {
  it("applies the batch discount only to the waitable share", () => {
    // OpenAI GPT-6.2 Sol: $2 / $10; batch stacks at 50%; no caching on this line.
    const sol = requireModel("openai:gpt-6.2-sol");
    const base = line({
      modelId: "openai:gpt-6.2-sol",
      qualityRequirement: "cheapest",
      batchableShare: 0.4,
    });
    const sync = costForModel(sol, base, { caching: false, batch: false });
    const batched = costForModel(sol, base, { caching: true, batch: true });
    // 10,000 × (1,000×2 + 500×10)/1M = $70; 40% of it is half price.
    expect(sync).toBeCloseTo(70, 10);
    expect(batched).toBeCloseTo(70 * 0.6 + 70 * 0.4 * 0.5, 10);
    expect(batched).toBeCloseTo(56, 10);
  });

  it("does not stack batch with caching on Groq — batch wins only where it beats the cached sync path", () => {
    // Groq gpt-oss-120b: $0.33 in / $0.71 out, cached input $0.165 (50% off),
    // batch 50% off with no caching stack. 1,000 requests, 1,000 in / 500 out,
    // 100% repeated prefix, 100% waitable.
    const oss = requireModel("groq:gpt-oss-120b");
    const base = line({
      modelId: "groq:gpt-oss-120b",
      requestsPerMonth: 1_000,
      repeatedPrefixShare: 1,
      batchableShare: 1,
      qualityRequirement: "good-enough",
    });

    const standard = costForModel(oss, base, { caching: false, batch: false });
    const cachedSync = costForModel(oss, base, { caching: true, batch: false });
    const cachedAndBatch = costForModel(oss, base, { caching: true, batch: true });

    // Standard: 1,000 × (1,000×0.33 + 500×0.71)/1M = $0.685
    expect(standard).toBeCloseTo(0.685, 10);
    // Cached sync: cache rate = 0.9×0.165 + 0.1×0.33 = 0.1815 → 1,000×(181.5+355)/1M = $0.5365
    expect(cachedSync).toBeCloseTo(0.5365, 10);
    // Batch without stacking: 0.5 × standard = $0.3425; no extra caching discount on top.
    expect(cachedAndBatch).toBeCloseTo(0.3425, 10);
  });

  it("models DeepSeek off-peak as 50% off and stacks it with cache-hit pricing", () => {
    // DeepSeek V4 Pro peak: $1.32 in / $3.96 out, cache hit $0.044; off-peak halves all rates.
    const ds = requireModel("deepseek:deepseek-v4-pro");
    const base = line({
      modelId: "deepseek:deepseek-v4-pro",
      qualityRequirement: "good-enough",
      repeatedPrefixShare: 0.5,
      batchableShare: 1,
    });
    const syncCached = costForModel(ds, base, { caching: true, batch: false });
    const offPeakCached = costForModel(ds, base, { caching: true, batch: true });
    expect(offPeakCached).toBeCloseTo(syncCached * 0.5, 10);
  });
});

describe("cost engine — easy-request routing", () => {
  it("routes the assumed easy share to the cheapest model that still clears the works-floor", () => {
    const result = computeLine(line({ taskType: "chat", qualityRequirement: "frontier" }));
    expect(result.routingShare).toBe(0.25);
    expect(result.routerModel?.id).toBe("mistral:mistral-5-nano");
    expect(result.levers.routing).toBeGreaterThan(0);

    const router = requireModel(result.routerModel!.id);
    const routerCost = costForModel(router, result.input, { caching: true, batch: true });
    const expectedSaving = 0.25 * (result.steps.afterBatch - routerCost);
    expect(result.levers.routing).toBeCloseTo(expectedSaving, 10);
    // Difficult requests stay on the primary model.
    expect(result.steps.afterRouting).toBeCloseTo(
      0.75 * result.steps.afterBatch + 0.25 * routerCost,
      10,
    );
  });

  it("counts no routing saving when the chosen model is already the cheapest works-floor model", () => {
    const result = computeLine(
      line({ taskType: "code-generation", qualityRequirement: "cheapest" }),
    );
    // Cheapest Capable-tier model for code is Mistral 5 Flash, which is also the routing floor.
    expect(result.chosenModel.id).toBe("mistral:mistral-5-flash");
    expect(result.levers.routing).toBeCloseTo(0, 10);
    expect(result.routerModel).toBeNull();
    expect(result.routingShare).toBe(0);
  });
});

describe("cost engine — no double counting", () => {
  const workload: WorkloadLine[] = [
    line({
      id: "support",
      modelId: "openai:gpt-6.3-astra",
      taskType: "rag-qa",
      qualityRequirement: "good-enough",
      repeatedPrefixShare: 0.6,
      batchableShare: 0.3,
    }),
    line({
      id: "extraction",
      modelId: "anthropic:claude-opus-5.5",
      taskType: "classification",
      qualityRequirement: "cheapest",
      requestsPerMonth: 250_000,
      avgInputTokens: 2_500,
      avgOutputTokens: 150,
      repeatedPrefixShare: 0.8,
      batchableShare: 0.6,
    }),
    line({
      id: "batch-heavy",
      modelId: "groq:gpt-oss-120b",
      taskType: "summarisation",
      qualityRequirement: "good-enough",
      requestsPerMonth: 50_000,
      avgInputTokens: 1_200,
      avgOutputTokens: 400,
      repeatedPrefixShare: 1,
      batchableShare: 1,
    }),
    line({
      id: "agent",
      modelId: "google:gemini-4-carbon",
      taskType: "agentic",
      qualityRequirement: "frontier",
      requestsPerMonth: 20_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 800,
      repeatedPrefixShare: 0.5,
      batchableShare: 0.2,
    }),
  ];

  it("lever savings add up exactly to current minus optimised on every line", () => {
    for (const workloadLine of workload) {
      const result = computeLine(workloadLine);
      const leverSum = sumLevers(result.levers);
      expect(leverSum).toBeCloseTo(result.currentMonthly - result.optimizedMonthly, 9);
      for (const key of LEVER_KEYS) {
        expect(result.levers[key], `${workloadLine.id}.${key}`).toBeGreaterThanOrEqual(0);
      }
      // Optimum equals the last step of the waterfall.
      expect(result.optimizedMonthly).toBeCloseTo(result.steps.afterCommitment, 10);
      expect(result.steps.afterDowngrade).toBeGreaterThanOrEqual(result.steps.afterCaching - 1e-9);
      expect(result.steps.afterCaching).toBeGreaterThanOrEqual(result.steps.afterBatch - 1e-9);
      expect(result.steps.afterBatch).toBeGreaterThanOrEqual(result.steps.afterRouting - 1e-9);
      expect(result.steps.afterRouting).toBeGreaterThanOrEqual(result.steps.afterCommitment - 1e-9);
    }
  });

  it("report totals equal the sum of line levers, with 20% commitment only on remaining spend", () => {
    const report = computeReport(workload);
    const sumLines = (key: (typeof LEVER_KEYS)[number]) =>
      report.lines.reduce((total, l) => total + l.levers[key], 0);
    for (const key of LEVER_KEYS) {
      expect(report.totals.levers[key]).toBeCloseTo(sumLines(key), 9);
    }
    const expectedCommitment =
      COMMITMENT_DISCOUNT * report.lines.reduce((total, l) => total + l.steps.afterRouting, 0);
    expect(report.totals.levers.commitment).toBeCloseTo(expectedCommitment, 9);
    expect(report.totals.optimizedMonthly).toBeCloseTo(
      report.totals.currentMonthly - sumLevers(report.totals.levers),
      9,
    );
    expect(report.totals.annualSavings).toBeCloseTo(report.totals.monthlySavings * 12, 9);
    expect(report.totals.optimizationSavings).toBeCloseTo(
      report.totals.levers.downgrade +
        report.totals.levers.caching +
        report.totals.levers.batch +
        report.totals.levers.routing,
      9,
    );
  });

  it("computes the caching lever on the recommended model, not the model being replaced", () => {
    // Astra has 83%-off cache pricing; the recommended replacement (Qwen3.5 9B,
    // chosen because this line is output-heavy) has no cache pricing at all.
    // Even with a 100% repeated prefix, caching must pay $0.
    const result = computeLine(
      line({
        modelId: "openai:gpt-6.3-astra",
        taskType: "chat",
        qualityRequirement: "cheapest",
        requestsPerMonth: 100_000,
        avgInputTokens: 100,
        avgOutputTokens: 2_000,
        repeatedPrefixShare: 1,
        batchableShare: 0,
      }),
    );
    expect(result.chosenModel.id).toBe("together:qwen3.5-9b");
    expect(result.chosenModel.cacheReadPerM).toBeNull();
    expect(result.levers.caching).toBeCloseTo(0, 10);
    expect(result.levers.downgrade).toBeGreaterThan(0);
    expect(result.reasons.caching).toContain("no published prompt-caching price");
  });

  it("never credits caching beyond the non-batch share when batch does not stack (Mistral)", () => {
    // Mistral 5 Flash: $0.21 in / $0.60 out; cached read $0.025; batch 50% off
    // but Mistral does not stack it with caching. 100% repeated prefix and 100%
    // waitable on the cheapest Capable code-generation model: the line's
    // choice is already Mistral 5 Flash, so only caching/batch levers apply.
    const result = computeLine(
      line({
        id: "mistral-batch",
        modelId: "mistral:mistral-5-flash",
        taskType: "code-generation",
        qualityRequirement: "cheapest",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        repeatedPrefixShare: 1,
        batchableShare: 1,
      }),
    );
    expect(result.chosenModel.id).toBe("mistral:mistral-5-flash");
    expect(result.modelChange.changed).toBe(false);
    expect(result.levers.downgrade).toBeCloseTo(0, 10);
    expect(result.levers.routing).toBeCloseTo(0, 10);

    const flash = requireModel("mistral:mistral-5-flash");
    const std = costForModel(flash, result.input, { caching: false, batch: false });
    const cacheSync = costForModel(flash, result.input, { caching: true, batch: false });
    const batchOnly = costForModel(flash, result.input, { caching: false, batch: true });

    // Cache rate = 0.9 × 0.025 + 0.1 × 0.21 = $0.0435 per 1M cached tokens.
    // 100,000 requests × (1,000 × 0.0435 + 500 × 0.60) / 1M = $34.35.
    expect(cacheSync).toBeCloseTo(34.35, 10);
    // Batch without stacking: 50% off the standard $51.00 = $25.50, which beats $34.35.
    expect(batchOnly).toBeCloseTo(25.5, 10);
    expect(batchOnly).toBeLessThan(cacheSync);

    const combined = result.steps.afterBatch;
    expect(combined).toBeCloseTo(batchOnly, 10);
    // Double counting would have produced 0.5 × cached sync ($17.175) — not allowed.
    expect(combined).not.toBeCloseTo(0.5 * cacheSync, 6);
    // The two levers together still add up to standard − optimised-before-commitment.
    expect(result.levers.caching + result.levers.batch).toBeCloseTo(std - combined, 10);
    expect(result.levers.caching).toBeGreaterThan(0);
    expect(result.levers.batch).toBeGreaterThan(0);
  });
});

describe("cost engine — commitment, totals and advice", () => {
  it("takes a flat 20% off remaining spend and leaves optimised cost at 80% of that spend", () => {
    const result = computeLine(
      line({ repeatedPrefixShare: 0.4, batchableShare: 0.2 }),
    );
    const remaining = result.steps.afterRouting;
    expect(result.levers.commitment).toBeCloseTo(remaining * 0.2, 10);
    expect(result.optimizedMonthly).toBeCloseTo(remaining * 0.8, 10);
  });

  it("surfaces Meterline prominently above $1,000/month and stays quiet under $50/month", () => {
    const highValue = computeReport([
      line({ requestsPerMonth: 200_000, avgInputTokens: 2_000, avgOutputTokens: 800 }),
    ]);
    expect(highValue.totals.monthlySavings).toBeGreaterThan(1000);
    expect(highValue.advice.kind).toBe("high-value");
    expect(highValue.advice.prominentMeterline).toBe(true);
    expect(highValue.advice.showMeterline).toBe(true);

    const small = computeReport([
      line({
        modelId: "mistral:mistral-5-nano",
        qualityRequirement: "cheapest",
        requestsPerMonth: 1_000,
      }),
    ]);
    expect(small.totals.monthlySavings).toBeLessThan(50);
    expect(small.advice.kind).toBe("under-50");
    expect(small.advice.showMeterline).toBe(false);
    expect(small.advice.prominentMeterline).toBe(false);
  });

  it("says so honestly when the workload is already efficient", () => {
    const report = computeReport([
      line({
        modelId: "mistral:mistral-5-nano",
        qualityRequirement: "cheapest",
        taskType: "chat",
        requestsPerMonth: 2_000_000,
        repeatedPrefixShare: 0,
        batchableShare: 0,
      }),
    ]);
    // No model, caching, batch or routing saving is available; only the 20% commitment remains.
    expect(report.totals.optimizationSavings).toBeCloseTo(0, 9);
    expect(report.totals.monthlySavings).toBeGreaterThan(50);
    expect(report.advice.kind).toBe("already-efficient");
    expect(report.advice.headline).toContain("already efficient");
  });

  it("keeps all 21 models 3 tiers and top-3 options sorted cheapest first", () => {
    const result = computeLine(line({ repeatedPrefixShare: 0.5, batchableShare: 0.5 }));
    expect(result.topOptions).toHaveLength(3);
    const costs = result.topOptions.map((o) => o.monthlyCost);
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
    expect(result.topOptions.some((o) => o.isRecommended)).toBe(true);
    expect(result.topOptions.every((o) => o.meetsRequirement)).toBe(true);
    const leader = MODELS.filter((m) => m.tiers.chat === 3);
    expect(leader.length).toBeGreaterThanOrEqual(3);
  });
});
