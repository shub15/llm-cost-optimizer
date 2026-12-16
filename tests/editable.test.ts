import { describe, expect, it } from "vitest";
import {
  blankEditableLine,
  clearInferredForPatch,
  intakeToEditable,
  isEditableLine,
  parseNumber,
  validateEditableLine,
  workloadToEditable,
  type EditableLine,
} from "../src/lib/editable";
import { EXAMPLE_WORKLOADS } from "../src/lib/examples";
import { computeReport } from "../src/lib/engine";

function line(patch: Partial<EditableLine> = {}): EditableLine {
  return { ...blankEditableLine("k1"), ...patch };
}

describe("editable form helpers — number parsing", () => {
  it("accepts plain numbers, commas and k/m shorthand", () => {
    expect(parseNumber("180000")).toBe(180000);
    expect(parseNumber("18,000")).toBe(18000);
    expect(parseNumber(" 180k ")).toBe(180000);
    expect(parseNumber("1.2m")).toBe(1_200_000);
    expect(parseNumber("0")).toBe(0);
  });

  it("rejects empty, negative and malformed input instead of guessing", () => {
    expect(parseNumber("")).toBeNull();
    expect(parseNumber("   ")).toBeNull();
    expect(parseNumber("-5")).toBeNull();
    expect(parseNumber("12abc")).toBeNull();
    expect(parseNumber("1e6")).toBeNull();
  });
});

describe("editable form helpers — validation", () => {
  it("turns a valid editable line into a WorkloadLine with 0–1 shares", () => {
    const checked = validateEditableLine(
      line({
        label: "  Support bot  ",
        modelId: "openai:gpt-6.3-astra",
        requestsPerMonth: "180k",
        avgInputTokens: "6,000",
        avgOutputTokens: "500",
        taskType: "rag-qa",
        qualityRequirement: "frontier",
        prefixPct: "45",
        batchPct: "20",
      }),
    );
    expect(checked.errors).toEqual([]);
    expect(checked.workload).not.toBeNull();
    expect(checked.workload).toMatchObject({
      id: "k1",
      label: "Support bot",
      modelId: "openai:gpt-6.3-astra",
      requestsPerMonth: 180000,
      avgInputTokens: 6000,
      avgOutputTokens: 500,
      repeatedPrefixShare: 0.45,
      batchableShare: 0.2,
    });
  });

  it("reports field errors and returns no workload when a field is invalid", () => {
    const checked = validateEditableLine(
      line({
        modelId: "not-a-model",
        requestsPerMonth: "0",
        avgInputTokens: "",
        avgOutputTokens: "-1",
        prefixPct: "150",
        batchPct: "-5",
      }),
    );
    expect(checked.workload).toBeNull();
    expect(checked.fieldErrors.modelId).toBeTruthy();
    expect(checked.fieldErrors.requestsPerMonth).toBeTruthy();
    expect(checked.fieldErrors.avgInputTokens).toBeTruthy();
    expect(checked.fieldErrors.avgOutputTokens).toBeTruthy();
    expect(checked.fieldErrors.prefixPct).toBeTruthy();
    expect(checked.fieldErrors.batchPct).toBeTruthy();
    expect(checked.errors).toHaveLength(6);
  });

  it("allows zero output tokens for pure classification but not zero input tokens", () => {
    const ok = validateEditableLine(line({ avgOutputTokens: "0" }));
    expect(ok.workload?.avgOutputTokens).toBe(0);
    const bad = validateEditableLine(line({ avgInputTokens: "0" }));
    expect(bad.workload).toBeNull();
    expect(bad.fieldErrors.avgInputTokens).toBeTruthy();
  });

  it("every bundled example converts cleanly and computes a report", () => {
    for (const example of EXAMPLE_WORKLOADS) {
      const editable = example.lines.map((l) => workloadToEditable(l, l.id));
      const checked = editable.map(validateEditableLine);
      expect(checked.every((c) => c.workload !== null), example.id).toBe(true);
      const report = computeReport(checked.flatMap((c) => (c.workload ? [c.workload] : [])));
      expect(report.totals.currentMonthly, example.id).toBeGreaterThan(0);
    }
  });
});

describe("editable form helpers — AI inference tags and draft checks", () => {
  it("marks AI-extracted lines and clears the Inferred tag only for the edited field", () => {
    const ai = intakeToEditable(
      {
        providerId: "openai",
        modelId: "openai:gpt-6-luna",
        modelName: "GPT-6 Luna",
        requestsPerMonth: 10000,
        avgInputTokens: 1000,
        avgOutputTokens: 100,
        taskType: "chat",
        qualityRequirement: "good-enough",
        repeatedPrefixShare: 0,
        batchableShare: 0,
        inferredFields: ["avgInputTokens", "repeatedPrefixShare"],
        note: "Internal chat tool.",
      },
      "ai-1",
    );
    expect(ai.aiExtracted).toBe(true);
    expect(ai.inferred).toEqual(["avgInputTokens", "repeatedPrefixShare"]);

    const editedTokens = clearInferredForPatch(ai, { avgInputTokens: "1200" });
    expect(editedTokens.inferred).toEqual(["repeatedPrefixShare"]);
    expect(editedTokens.avgInputTokens).toBe("1200");

    const editedLabel = clearInferredForPatch(ai, { label: "Internal chat" });
    expect(editedLabel.inferred).toEqual(["avgInputTokens", "repeatedPrefixShare"]);
  });

  it("accepts well-formed saved drafts and rejects corrupt ones", () => {
    const good = line({ key: "draft-1" });
    expect(isEditableLine(good)).toBe(true);
    expect(isEditableLine({ ...good, modelId: "unknown:model" })).toBe(false);
    expect(isEditableLine({ ...good, taskType: "poetry" })).toBe(false);
    expect(isEditableLine({ ...good, requestsPerMonth: 180000 })).toBe(false);
    expect(isEditableLine({ ...good, inferred: "model" })).toBe(false);
    expect(isEditableLine(null)).toBe(false);
    expect(isEditableLine("nope")).toBe(false);
  });
});
