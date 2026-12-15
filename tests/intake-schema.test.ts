import { describe, expect, it } from "vitest";
import {
  extractJsonObject,
  parseIntakeResponse,
  validateIntakeOutput,
} from "../src/lib/schema";

const validOutput = {
  lines: [
    {
      provider: "OpenAI",
      model: "GPT-6.3 Astra",
      requestsPerMonth: 120000,
      avgInputTokens: 2500,
      avgOutputTokens: 400,
      taskType: "rag-qa",
      qualityRequirement: "frontier",
      repeatedPrefixShare: 0.55,
      batchableShare: 0,
      inferredFields: [
        "avgInputTokens",
        "avgOutputTokens",
        "taskType",
        "repeatedPrefixShare",
        "batchableShare",
      ],
      note: "Customer support assistant grounded in help-centre articles.",
    },
  ],
  notes: "One workload line.",
};

describe("LLM intake validation — accepting valid structured output", () => {
  it("accepts a well-formed LLM payload and resolves the model against the catalog", () => {
    const result = validateIntakeOutput(validOutput);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.lines).toHaveLength(1);
    const line = result.lines[0];
    expect(line.modelId).toBe("openai:gpt-6.3-astra");
    expect(line.providerId).toBe("openai");
    expect(line.requestsPerMonth).toBe(120000);
    expect(line.taskType).toBe("rag-qa");
    expect(line.qualityRequirement).toBe("frontier");
    expect(line.repeatedPrefixShare).toBe(0.55);
    expect(line.batchableShare).toBe(0);
    expect(line.inferredFields).toEqual(
      expect.arrayContaining([
        "avgInputTokens",
        "avgOutputTokens",
        "taskType",
        "repeatedPrefixShare",
      ]),
    );
    expect(result.warnings).toEqual([]);
  });

  it("parses JSON wrapped in code fences and prose, and coerces numeric strings", () => {
    const fenced = `Here is the structured workload you asked for:
\`\`\`json
{
  "lines": [
    {
      "provider": "Anthropic",
      "model": "Claude Opus 5.5",
      "requestsPerMonth": "80000",
      "avgInputTokens": "1800",
      "avgOutputTokens": "350",
      "taskType": "classification",
      "qualityRequirement": "good-enough",
      "repeatedPrefixShare": "0.7",
      "batchableShare": "0.4",
      "inferredFields": ["requestsPerMonth", "avgOutputTokens"]
    }
  ]
}
\`\`\`
`;
    const result = parseIntakeResponse(fenced);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.lines[0].modelId).toBe("anthropic:claude-opus-5.5");
    expect(result.lines[0].requestsPerMonth).toBe(80000);
    expect(result.lines[0].repeatedPrefixShare).toBeCloseTo(0.7, 10);
    expect(result.lines[0].batchableShare).toBeCloseTo(0.4, 10);
  });

  it("resolves provider:model ids and short aliases the LLM may emit", () => {
    const aliases: Array<[string, string]> = [
      ["openai:gpt-6-luna", "openai:gpt-6-luna"],
      ["GPT-6.3 Astra", "openai:gpt-6.3-astra"],
      ["claude sonnet 5.5", "anthropic:claude-sonnet-5.5"],
      ["Gemini 4 Carbon", "google:gemini-4-carbon"],
      ["gemini-3.5-flash-lite", "google:gemini-3.5-flash-lite"],
      ["Mistral Large 4", "mistral:mistral-large-4"],
      ["Mistral 5 Nano", "mistral:mistral-5-nano"],
      ["deepseek-v4-pro", "deepseek:deepseek-v4-pro"],
      ["DeepSeek V4.1 Flash (thinking)", "deepseek:deepseek-flash-thinking"],
      ["gpt-oss-120b", "groq:gpt-oss-120b"],
      ["gpt-oss-20b", "groq:gpt-oss-20b"],
      ["Kimi K3.1 Pro", "together:kimi-k3.1-pro"],
      ["GLM-5.3-Flash", "together:glm-5.3-flash"],
      ["Qwen3.5 9B", "together:qwen3.5-9b"],
    ];
    for (const [input, expectedId] of aliases) {
      const result = validateIntakeOutput({
        lines: [
          {
            ...validOutput.lines[0],
            provider: undefined,
            model: input,
          },
        ],
      });
      expect(result.ok, `failed to resolve "${input}"`).toBe(true);
      if (result.ok) expect(result.lines[0].modelId, input).toBe(expectedId);
    }
  });

  it("fills missing optional shares with conservative 0 defaults and marks them inferred", () => {
    const result = validateIntakeOutput({
      lines: [
        {
          model: "Claude Sonnet 5.5",
          requestsPerMonth: 5000,
          avgInputTokens: 900,
          avgOutputTokens: 300,
          taskType: "chat",
          qualityRequirement: "good-enough",
        },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const line = result.lines[0];
    expect(line.repeatedPrefixShare).toBe(0);
    expect(line.batchableShare).toBe(0);
    expect(line.inferredFields).toEqual(
      expect.arrayContaining(["repeatedPrefixShare", "batchableShare"]),
    );
    expect(result.warnings).toHaveLength(2);
  });
});

describe("LLM intake validation — rejecting bad structured output", () => {
  it("rejects an unknown model with a helpful error listing supported models", () => {
    const result = validateIntakeOutput({
      lines: [{ ...validOutput.lines[0], provider: undefined, model: "GPT-4o" }],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.join(" ")).toContain('unknown model "GPT-4o"');
    expect(result.errors.join(" ")).toContain("GPT-6.3 Astra");
  });

  it("rejects missing required fields and invalid enum values", () => {
    const result = validateIntakeOutput({
      lines: [
        {
          model: "GPT-6 Luna",
          requestsPerMonth: 1000,
          // avgInputTokens missing
          avgOutputTokens: 200,
          taskType: "write-marketing-copy", // not a supported task type
          qualityRequirement: "cheapest",
        },
      ],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const message = result.errors.join(" | ");
    expect(message).toContain("avgInputTokens");
    expect(message).toContain("taskType");
  });

  it("rejects out-of-range numbers and shares instead of clamping silently", () => {
    const cases = [
      { requestsPerMonth: -5 },
      { requestsPerMonth: 0 },
      { avgInputTokens: 5_000_000 },
      { avgOutputTokens: -10 },
      { repeatedPrefixShare: 1.5 },
      { batchableShare: 40 }, // shares must be 0–1, not percentages
    ];
    for (const patch of cases) {
      const result = validateIntakeOutput({
        lines: [{ ...validOutput.lines[0], ...patch }],
      });
      expect(result.ok, JSON.stringify(patch)).toBe(false);
    }
  });

  it("rejects empty line arrays, non-JSON text and JSON that is not an object", () => {
    expect(validateIntakeOutput({ lines: [] }).ok).toBe(false);
    expect(validateIntakeOutput(null).ok).toBe(false);

    const notJson = parseIntakeResponse("Sure! I think your workload has about 10,000 requests.");
    expect(notJson.ok).toBe(false);
    if (!notJson.ok) expect(notJson.errors[0]).toContain("not valid JSON");

    const arrayJson = parseIntakeResponse("[1, 2, 3]");
    expect(arrayJson.ok).toBe(false);

    const broken = parseIntakeResponse('{"lines": [ { "model": "GPT-6 Luna", ');
    expect(broken.ok).toBe(false);
  });

  it("ignores unknown extra keys the LLM adds but keeps known inferred fields only", () => {
    const result = validateIntakeOutput({
      lines: [
        {
          ...validOutput.lines[0],
          surprise: "extra",
          inferredFields: ["avgInputTokens", "madeUpField", 42],
        },
      ],
      confidence: 0.9,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.lines[0].inferredFields).toEqual(["avgInputTokens"]);
  });

  it("extractJsonObject finds the first complete object in noisy text", () => {
    const value = extractJsonObject('blah {"lines": []} trailing text');
    expect(value).toEqual({ lines: [] });
  });
});
