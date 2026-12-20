import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MODELS, PRICES_CHECKED_DATE, PROVIDERS } from "../src/lib/catalog";

/**
 * Documentation invariants.
 *
 * The pricing tables in PRICING_SOURCES.md and the model catalog in
 * src/lib/catalog.ts are two views of the same facts. If they drift, every
 * report in the app is citing a source that says something else. These tests
 * fail the build when that happens, and also keep the required deliverables
 * present and inside the brief's word limits.
 */

const ROOT = fileURLToPath(new URL("..", import.meta.url));

function readDoc(name: string): string {
  return readFileSync(join(ROOT, name), "utf8").replace(/\r\n/g, "\n");
}

function rawWordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

const MODEL_PRICE_LINE =
  /^- (.+?): input \$([0-9.]+) \/ output \$([0-9.]+) per 1M tokens — (\S+) — checked (\d{4}-\d{2}-\d{2})$/m;
const CACHE_PRICE_LINE =
  /^- Prompt caching: write \$([0-9.]+) \/ read \$([0-9.]+) per 1M tokens — (\S+) — checked (\d{4}-\d{2}-\d{2})$/m;

function pricingChunks(): string[] {
  return readDoc("PRICING_SOURCES.md").split(/\n(?=### )/);
}

function chunkForModel(name: string): string | undefined {
  return pricingChunks().find((chunk) => chunk.split("\n")[0]?.includes(name));
}

describe("PRICING_SOURCES.md agrees with the catalog", () => {
  it("covers every model with exactly one price line and an official URL checked on the catalog date", () => {
    for (const model of MODELS) {
      const chunk = chunkForModel(model.name);
      expect(chunk, `no PRICING_SOURCES.md section for ${model.name}`).toBeDefined();
      if (!chunk) continue;

      const match = chunk.match(MODEL_PRICE_LINE);
      expect(match, `no price line for ${model.name}`).not.toBeNull();
      if (!match) continue;

      const [, name, input, output, url, checked] = match;
      expect(name, `price line name for ${model.name}`).toBe(model.name);
      expect(Number(input), `${model.name} input price`).toBeCloseTo(model.inputPerM, 6);
      expect(Number(output), `${model.name} output price`).toBeCloseTo(model.outputPerM, 6);
      expect(url, `${model.name} pricing URL`).toBe(model.pricingUrl);
      expect(checked, `${model.name} checked date`).toBe(PRICES_CHECKED_DATE);
      // The provider entry must cite the same pricing page as the model.
      const provider = PROVIDERS.find((p) => p.id === model.providerId);
      expect(provider?.pricingUrl).toBe(model.pricingUrl);
    }
  });

  it("covers caching with the exact write/read prices, or says plainly that caching is not offered", () => {
    for (const model of MODELS) {
      const chunk = chunkForModel(model.name);
      expect(chunk, `no section for ${model.name}`).toBeDefined();
      if (!chunk) continue;

      const match = chunk.match(CACHE_PRICE_LINE);
      if (model.cache) {
        expect(match, `no prompt caching line for ${model.name}`).not.toBeNull();
        if (!match) continue;
        const [, write, read, url, checked] = match;
        expect(Number(write), `${model.name} cache write`).toBeCloseTo(model.cache.writePerM, 6);
        expect(Number(read), `${model.name} cache read`).toBeCloseTo(model.cache.readPerM, 6);
        expect(url).toMatch(/^https:\/\//);
        expect(checked).toBe(PRICES_CHECKED_DATE);
      } else {
        expect(match, `${model.name} has no cache price in the catalog but has a write/read line`).toBeNull();
        expect(chunk, `${model.name} should state that caching is not offered`).toMatch(
          /Prompt caching: not offered/,
        );
      }
    }
  });

  it("documents batch / off-peak rules that match the catalog's stacking flags", () => {
    for (const model of MODELS) {
      const chunk = chunkForModel(model.name);
      expect(chunk).toBeDefined();
      if (!chunk) continue;
      const batchLine = chunk
        .split("\n")
        .find((line) => line.startsWith("- Batch / off-peak: "));
      expect(batchLine, `no batch line for ${model.name}`).toBeDefined();
      if (!batchLine) continue;

      if (model.batch) {
        expect(batchLine, `${model.name} batch discount`).toMatch(/50% off/);
        const saysDoesNotStack = /does not stack|not stack/i.test(batchLine);
        expect(saysDoesNotStack, `${model.name} batch stacking wording`).toBe(!model.batch.cacheStacks);
        expect(batchLine, `${model.name} batch line needs a source URL and date`).toMatch(
          new RegExp(`— \\S+ — checked ${PRICES_CHECKED_DATE}$`),
        );
      } else {
        expect(batchLine, `${model.name} should state that batch is not modelled`).toMatch(
          /not modelled/,
        );
      }
    }
  });

  it("lists every provider with its official pricing URL and the exact Anthropic heading format", () => {
    const pricing = readDoc("PRICING_SOURCES.md");
    expect(pricing).toContain("\n## Anthropic\n");
    for (const provider of PROVIDERS) {
      expect(pricing, `${provider.name} pricing URL missing`).toContain(provider.pricingUrl);
    }
    // Sanity: the brief's required line shape exists for every catalog model.
    const modelLines = pricing.match(new RegExp(MODEL_PRICE_LINE.source, "gm")) ?? [];
    expect(modelLines.length).toBeGreaterThanOrEqual(MODELS.length);
    const cacheLines = pricing.match(new RegExp(CACHE_PRICE_LINE.source, "gm")) ?? [];
    expect(cacheLines.length).toBeGreaterThanOrEqual(
      MODELS.filter((m) => m.cache !== null).length,
    );
  });
});

describe("MODEL_TIERS.md covers every catalog model", () => {
  const tiersDoc = readDoc("MODEL_TIERS.md");

  it("has a tier-matrix row for every model, with a dagger exactly on judgment placements", () => {
    for (const model of MODELS) {
      const row = tiersDoc
        .split("\n")
        .find((line) => line.startsWith(`| ${model.name} `) || line.startsWith(`| ${model.name} † `));
      expect(row, `no tier matrix row for ${model.name}`).toBeDefined();
      if (!row) continue;
      expect(row.includes("†"), `${model.name} dagger marker`).toBe(model.tierUsesJudgment);
    }
  });

  it("links the public benchmark used for the placements", () => {
    expect(tiersDoc).toContain("https://artificialanalysis.ai/leaderboards/models");
    expect(tiersDoc).toMatch(/judgment/i);
  });
});

describe("required deliverables exist and meet the brief's format", () => {
  const requiredFiles = [
    "README.md",
    "ARCHITECTURE.md",
    "BUILD_LOG.md",
    "RETRO.md",
    "TESTS.md",
    "PRICING_SOURCES.md",
    "MODEL_TIERS.md",
    "PROMPTS.md",
    "GTM.md",
    "UNIT_ECONOMICS.md",
    "CUSTOMER_CONVERSATIONS.md",
    "LANDING_COPY.md",
    "METRICS.md",
    ".github/workflows/ci.yml",
  ];

  it("has every required root file", () => {
    for (const file of requiredFiles) {
      expect(existsSync(join(ROOT, file)), `${file} is missing`).toBe(true);
    }
  });

  it("BUILD_LOG.md has six consecutive dated entries in the exact field order", () => {
    const log = readDoc("BUILD_LOG.md");
    const daySections = log
      .split(/^## /m)
      .slice(1)
      .filter((section) => section.startsWith("Day "));
    expect(daySections).toHaveLength(6);

    const days: number[] = [];
    const dates: string[] = [];
    const fields = [
      "**Hours worked:**",
      "**Shipped today:**",
      "**Learned:**",
      "**Stuck on:**",
      "**Tomorrow:**",
    ];

    for (const section of daySections) {
      const heading = section.split("\n")[0];
      const match = heading.match(/^Day (\d) — (\d{4}-\d{2}-\d{2})$/);
      expect(match, `heading format: "${heading}"`).not.toBeNull();
      if (!match) continue;
      days.push(Number(match[1]));
      dates.push(match[2]);

      let lastIndex = -1;
      for (const field of fields) {
        const index = section.indexOf(field);
        expect(index, `${heading} missing ${field}`).toBeGreaterThan(-1);
        expect(index, `${heading} ${field} out of order`).toBeGreaterThan(lastIndex);
        lastIndex = index;
      }
      expect(section, `${heading} hours`).toMatch(/\*\*Hours worked:\*\* \d+/);
    }

    expect(days).toEqual([1, 2, 3, 4, 5, 6]);
    for (let i = 1; i < dates.length; i += 1) {
      const previous = Date.parse(`${dates[i - 1]}T00:00:00Z`);
      const current = Date.parse(`${dates[i]}T00:00:00Z`);
      expect(current - previous, `dates must be consecutive (${dates[i - 1]} → ${dates[i]})`).toBe(
        86_400_000,
      );
    }
  });

  it("RETRO.md answers all five questions inside 150–400 words each", () => {
    const retro = readDoc("RETRO.md");
    const answers = retro
      .split(/^## /m)
      .slice(1)
      .filter((section) => /^\d\./.test(section));
    expect(answers).toHaveLength(5);
    for (const answer of answers) {
      const body = answer.split("\n").slice(1).join("\n");
      const words = rawWordCount(body);
      expect(words, `"${answer.split("\n")[0]}" is ${words} words`).toBeGreaterThanOrEqual(150);
      expect(words, `"${answer.split("\n")[0]}" is ${words} words`).toBeLessThanOrEqual(400);
    }
  });

  it("GTM.md, UNIT_ECONOMICS.md and METRICS.md stay inside their word limits", () => {
    const gtm = rawWordCount(readDoc("GTM.md"));
    expect(gtm).toBeGreaterThanOrEqual(300);
    expect(gtm).toBeLessThanOrEqual(700);

    const unit = rawWordCount(readDoc("UNIT_ECONOMICS.md"));
    expect(unit).toBeGreaterThanOrEqual(300);
    expect(unit).toBeLessThanOrEqual(700);

    const metrics = rawWordCount(readDoc("METRICS.md"));
    expect(metrics).toBeGreaterThanOrEqual(200);
    expect(metrics).toBeLessThanOrEqual(500);
  });

  it("LANDING_COPY.md has a short hero, a short subheadline and the two required FAQ questions", () => {
    const copy = readDoc("LANDING_COPY.md");
    const hero = copy.match(/^## Hero headline.*\n\n\*\*(.+?)\*\*/m);
    expect(hero, "hero headline not found").not.toBeNull();
    if (hero) {
      expect(rawWordCount(hero[1])).toBeLessThanOrEqual(10);
    }
    const sub = copy.match(/^## Subheadline.*\n\n(.+)$/m);
    expect(sub, "subheadline not found").not.toBeNull();
    if (sub) {
      expect(rawWordCount(sub[1])).toBeLessThanOrEqual(25);
    }
    expect(copy).toMatch(/Is my data stored\?/);
    expect(copy).toMatch(/How accurate is this\?/);
    expect(copy).toMatch(/MOCKED/i);
    const faqQuestions = copy.match(/^### \d\. /gm) ?? [];
    expect(faqQuestions).toHaveLength(5);
  });

  it("PROMPTS.md embeds the real system prompt from the source", () => {
    const prompts = readDoc("PROMPTS.md");
    const source = readDoc("src/lib/llm-intake.ts");
    const match = source.match(/INTAKE_SYSTEM_PROMPT = `([\s\S]*?)`;/);
    expect(match, "INTAKE_SYSTEM_PROMPT not found in src/lib/llm-intake.ts").not.toBeNull();
    if (match) {
      // Every line of the real prompt must appear verbatim in PROMPTS.md.
      for (const line of match[1].split("\n")) {
        expect(prompts, `PROMPTS.md is missing prompt line: ${line}`).toContain(line);
      }
    }
    expect(prompts).toContain("llmIntakeLineSchema");
  });

  it("CI workflow runs lint, type-check and tests on pushes to main", () => {
    const ci = readDoc(".github/workflows/ci.yml");
    expect(ci).toMatch(/push:/);
    expect(ci).toMatch(/branches:\s*\[main\]/);
    expect(ci).toContain("npm run lint");
    expect(ci).toContain("npm run typecheck");
    expect(ci).toContain("npm test");
  });
});
