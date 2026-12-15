import { describe, expect, it } from "vitest";
import {
  MODELS,
  PRICES_CHECKED_DATE,
  PROVIDERS,
  SIZE_LABELS,
  TASK_TYPES,
  WORKS_FLOOR,
  getModelsBySize,
  getProvider,
  resolveModelName,
  type SizeClass,
} from "../src/lib/catalog";

describe("catalog invariants", () => {
  it("has at least six providers and three size classes for each provider", () => {
    expect(PROVIDERS.length).toBeGreaterThanOrEqual(6);
    const requiredProviders = [
      "openai",
      "anthropic",
      "google",
      "mistral",
      "deepseek",
      "groq",
      "together",
    ];
    expect(PROVIDERS.map((p) => p.id).sort()).toEqual(requiredProviders.sort());
    for (const provider of PROVIDERS) {
      for (const size of ["flagship", "mid", "small"] as SizeClass[]) {
        expect(
          getModelsBySize(provider.id, size).length,
          `${provider.id} ${SIZE_LABELS[size]}`,
        ).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("gives every model prices, a pricing URL checked on the same date, and all six tier cells", () => {
    const ids = new Set<string>();
    for (const model of MODELS) {
      expect(ids.has(model.id), `duplicate id ${model.id}`).toBe(false);
      ids.add(model.id);
      expect(model.inputPerM).toBeGreaterThan(0);
      expect(model.outputPerM).toBeGreaterThan(0);
      expect(model.pricingUrl).toMatch(/^https:\/\//);
      expect(getProvider(model.providerId).pricingUrl).toMatch(/^https:\/\//);
      expect(PRICES_CHECKED_DATE).toBe("2026-12-18");
      expect(model.tierSource.length).toBeGreaterThan(10);
      for (const task of TASK_TYPES) {
        expect([1, 2, 3]).toContain(model.tiers[task]);
      }
      if (model.cache) {
        expect(model.cache.readPerM).toBeGreaterThan(0);
        expect(model.cache.readPerM).toBeLessThanOrEqual(model.inputPerM);
        expect(model.cache.writePerM).toBeGreaterThanOrEqual(model.cache.readPerM);
      }
    }
    expect(MODELS).toHaveLength(21);
  });

  it("never stacks caching with batch when the provider docs say it does not stack", () => {
    for (const model of MODELS) {
      if (model.batch) {
        expect(model.batch.factor).toBeGreaterThan(0);
        expect(model.batch.factor).toBeLessThanOrEqual(1);
      }
    }
    const groq = MODELS.filter((m) => m.providerId === "groq" && m.batch);
    expect(groq.length).toBeGreaterThan(0);
    for (const model of groq) expect(model.batch?.cacheStacks).toBe(false);
    const deepseek = MODELS.filter((m) => m.providerId === "deepseek");
    for (const model of deepseek) expect(model.batch?.cacheStacks).toBe(true);
  });

  it("has a Frontier-tier model for every task type so 'must stay frontier' is always satisfiable", () => {
    for (const task of TASK_TYPES) {
      const frontier = MODELS.filter((m) => m.tiers[task] === 3);
      expect(frontier.length, task).toBeGreaterThanOrEqual(3);
      // At least three eligible models for every requirement/task combination (for top-3 options).
      const floor = WORKS_FLOOR[task];
      expect(MODELS.filter((m) => m.tiers[task] >= floor).length, task).toBeGreaterThanOrEqual(3);
    }
  });

  it("resolves unambiguous model names and refuses unknown ones", () => {
    expect(resolveModelName("GPT-6.2 Sol")?.id).toBe("openai:gpt-6.2-sol");
    expect(resolveModelName("openai:gpt-6.3-astra")?.id).toBe("openai:gpt-6.3-astra");
    expect(resolveModelName("Claude Haiku 5.5")?.id).toBe("anthropic:claude-haiku-5.5");
    expect(resolveModelName("gpt-oss-120b")?.id).toBe("groq:gpt-oss-120b");
    expect(resolveModelName("gpt-oss-20b")?.id).toBe("groq:gpt-oss-20b");
    expect(resolveModelName("Kimi K3.1 Pro")?.id).toBe("together:kimi-k3.1-pro");
    expect(resolveModelName("Mistral 5 Flash")?.id).toBe("mistral:mistral-5-flash");
    expect(resolveModelName("some model that does not exist")).toBeNull();
    expect(resolveModelName("")).toBeNull();
  });
});
