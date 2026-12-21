import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  reserveLlmBudget: vi.fn(),
  adjustLlmSpend: vi.fn(),
  getLlmBudgetStatus: vi.fn(),
}));

vi.mock("../src/lib/limits", () => ({
  reserveLlmBudget: mocks.reserveLlmBudget,
  adjustLlmSpend: mocks.adjustLlmSpend,
  getLlmBudgetStatus: mocks.getLlmBudgetStatus,
  getLlmDailyCapUsd: () => 1,
}));

import {
  buildIntakeUserPrompt,
  getLlmConfig,
  getLlmPublicStatus,
  runLlmIntake,
} from "../src/lib/llm-intake";

const ENV_KEYS = [
  "LLM_API_KEY",
  "OPENAI_API_KEY",
  "LLM_MODEL",
  "LLM_BASE_URL",
  "LLM_JSON_MODE",
  "LLM_REASONING_EFFORT",
] as const;
let savedEnv: Record<string, string | undefined> = {};

function chatResponse(content: string, usage?: { prompt_tokens: number; completion_tokens: number }) {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content } }],
      usage,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

const VALID_LLM_JSON = JSON.stringify({
  lines: [
    {
      model: "GPT-6.3 Astra",
      requestsPerMonth: 40000,
      avgInputTokens: 6000,
      avgOutputTokens: 500,
      taskType: "rag-qa",
      qualityRequirement: "frontier",
      repeatedPrefixShare: 0.5,
      batchableShare: 0,
      inferredFields: ["avgInputTokens", "avgOutputTokens", "repeatedPrefixShare"],
      note: "Support bot with a long repeated system prompt.",
    },
  ],
  notes: "Token counts were estimated from the description.",
});

beforeEach(() => {
  savedEnv = {};
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
  process.env.LLM_API_KEY = "test-key-never-real";
  process.env.LLM_MODEL = "gpt-6-luna";
  process.env.LLM_BASE_URL = "https://llm.example.test/v1";
  mocks.reserveLlmBudget.mockReset().mockResolvedValue({
    allowed: true,
    worstCaseUsd: 0.001,
    spentAfterUsd: 0.001,
    capUsd: 1,
    remainingUsd: 0.999,
  });
  mocks.adjustLlmSpend.mockReset().mockResolvedValue(undefined);
  mocks.getLlmBudgetStatus.mockReset().mockResolvedValue({
    spentUsd: 0.001,
    remainingUsd: 0.999,
    sharedStore: false,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

describe("plain-English intake — guards before any LLM call", () => {
  it("returns ai_disabled without fetching when no key is configured", async () => {
    delete process.env.LLM_API_KEY;
    delete process.env.OPENAI_API_KEY;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await runLlmIntake("Support bot on GPT-6.3 Astra, 40k chats a month.");

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe("ai_disabled");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.reserveLlmBudget).not.toHaveBeenCalled();
  });

  it("rejects empty and over-long descriptions before spending anything", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const empty = await runLlmIntake("   ");
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.code).toBe("empty_input");

    const tooLong = await runLlmIntake("x".repeat(2001));
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) {
      expect(tooLong.code).toBe("input_too_long");
      expect(tooLong.message).toContain("2,000");
    }

    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.reserveLlmBudget).not.toHaveBeenCalled();
  });

  it("pauses when the daily budget reservation is refused (daily_cap)", async () => {
    mocks.reserveLlmBudget.mockResolvedValue({
      allowed: false,
      worstCaseUsd: 0.001,
      spentAfterUsd: 1,
      capUsd: 1,
      remainingUsd: 0,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await runLlmIntake("Support bot on GPT-6.3 Astra, 40k chats a month.");

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.code).toBe("daily_cap");
      expect(outcome.message).toContain("manual form");
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.adjustLlmSpend).not.toHaveBeenCalled();
  });
});

describe("plain-English intake — bounded calls and validation", () => {
  it("sends a tightly bounded request and validates the returned JSON into catalog lines", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        chatResponse(VALID_LLM_JSON, { prompt_tokens: 2000, completion_tokens: 300 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await runLlmIntake("We run a support bot on GPT-6.3 Astra, 40k chats a month.");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://llm.example.test/v1/chat/completions");
    const body = JSON.parse(String(init.body)) as {
      model: string;
      temperature: number;
      max_tokens: number;
      reasoning_effort?: string;
      response_format: { type: string };
      messages: Array<{ role: string; content: string }>;
    };
    expect(body.model).toBe("gpt-6-luna");
    expect(body.temperature).toBe(0.1);
    expect(body.max_tokens).toBe(1800);
    expect(body.reasoning_effort).toBeUndefined();
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.messages.map((m) => m.role)).toEqual(["system", "user"]);
    expect(body.messages[1].content).toContain("DESCRIPTION:");

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.lines).toHaveLength(1);
    expect(outcome.lines[0].modelId).toBe("openai:gpt-6.3-astra");
    expect(outcome.lines[0].inferredFields).toContain("avgInputTokens");
    expect(outcome.notes).toContain("estimated");
    expect(outcome.meta.model).toBe("gpt-6-luna");
    expect(outcome.meta.inputTokens).toBe(2000);
    expect(outcome.meta.outputTokens).toBe(300);
    // gpt-6-luna is in the catalog ($0.10 in / $0.50 out per 1M):
    // (2000 × 0.10 + 300 × 0.50) / 1M = $0.00035.
    expect(outcome.meta.costUsd).toBeCloseTo(0.00035, 10);
    // Reservation was reconciled down to actual usage (a negative adjustment).
    expect(mocks.adjustLlmSpend).toHaveBeenCalledTimes(1);
    expect(mocks.adjustLlmSpend.mock.calls[0][0]).toBeLessThan(0);
  });

  it("sets low reasoning effort for Groq GPT-OSS and lets LLM_REASONING_EFFORT override it", async () => {
    process.env.LLM_BASE_URL = "https://api.groq.com/openai/v1";
    process.env.LLM_MODEL = "openai/gpt-oss-120b";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        chatResponse(VALID_LLM_JSON, { prompt_tokens: 2000, completion_tokens: 300 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await runLlmIntake("Support bot on GPT-6.3 Astra, 40k chats a month.");

    expect(outcome.ok).toBe(true);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as {
      max_tokens: number;
      reasoning_effort?: string;
    };
    expect(body.max_tokens).toBe(1800);
    expect(body.reasoning_effort).toBe("low");

    process.env.LLM_REASONING_EFFORT = "medium";
    expect(getLlmConfig().reasoningEffort).toBe("medium");
  });

  it("maps Groq json_validate_failed (400) to invalid_output and refunds the reservation", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              message: "Failed to validate JSON.",
              type: "invalid_request_error",
              code: "json_validate_failed",
            },
          }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    const outcome = await runLlmIntake("Support bot on GPT-6.3 Astra, 40k chats a month.");

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.code).toBe("invalid_output");
      expect(outcome.message).toContain("valid JSON");
      expect(outcome.message).not.toContain("HTTP 400");
    }
    expect(mocks.adjustLlmSpend).toHaveBeenCalledTimes(1);
    const [delta] = mocks.adjustLlmSpend.mock.calls[0] as [number];
    expect(delta).toBeLessThan(0);
  });

  it("maps a provider 429 to a clear rate-limit message and refunds the reservation", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("rate limit reached", { status: 429 })),
    );

    const outcome = await runLlmIntake("Support bot on GPT-6.3 Astra, 40k chats a month.");

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.code).toBe("llm_error");
      expect(outcome.message).toContain("rate-limited");
    }
    expect(mocks.adjustLlmSpend).toHaveBeenCalledTimes(1);
  });

  it("rejects an unknown model in the LLM output (invalid_output) and still reconciles spend", async () => {
    const bad = JSON.stringify({
      lines: [
        {
          model: "GPT-4o",
          requestsPerMonth: 40000,
          avgInputTokens: 6000,
          avgOutputTokens: 500,
          taskType: "rag-qa",
          qualityRequirement: "frontier",
          repeatedPrefixShare: 0.5,
          batchableShare: 0,
          inferredFields: [],
        },
      ],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        chatResponse(bad, { prompt_tokens: 1800, completion_tokens: 200 }),
      ),
    );

    const outcome = await runLlmIntake("Support bot on GPT-4o.");

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.code).toBe("invalid_output");
      expect(outcome.message).toContain("schema validation");
      expect(outcome.errors?.join(" ")).toContain('unknown model "GPT-4o"');
    }
    expect(mocks.adjustLlmSpend).toHaveBeenCalledTimes(1);
  });

  it("returns invalid_output for non-JSON prose from the model", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        chatResponse("Sure! Your workload sounds like about 40k chats a month.", {
          prompt_tokens: 1800,
          completion_tokens: 50,
        }),
      ),
    );
    const outcome = await runLlmIntake("Support bot on GPT-6.3 Astra, 40k chats a month.");
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe("invalid_output");
  });

  it("maps an HTTP error to llm_error and refunds the worst-case reservation", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("upstream overloaded", { status: 503 })),
    );

    const outcome = await runLlmIntake("Support bot on GPT-6.3 Astra, 40k chats a month.");

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.code).toBe("llm_error");
      expect(outcome.message).toContain("HTTP 503");
    }
    expect(mocks.adjustLlmSpend).toHaveBeenCalledTimes(1);
    const [delta] = mocks.adjustLlmSpend.mock.calls[0] as [number];
    expect(delta).toBeLessThan(0);
  });

  it("maps a timeout to a typed error and keeps the reservation charged", async () => {
    const timeoutError = new Error("The operation timed out");
    timeoutError.name = "TimeoutError";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(timeoutError));

    const outcome = await runLlmIntake("Support bot on GPT-6.3 Astra, 40k chats a month.");

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.code).toBe("timeout");
      expect(outcome.message).toContain("manual form");
    }
    // The provider may still bill a timed-out request, so the reservation stands.
    expect(mocks.adjustLlmSpend).not.toHaveBeenCalled();
  });
});

describe("plain-English intake — prompt and public status", () => {
  it("embeds every catalog model in the user prompt and caps the description length", () => {
    const prompt = buildIntakeUserPrompt("A".repeat(5000), 2000);
    expect(prompt).toContain("openai:gpt-6.3-astra");
    expect(prompt).toContain("together:qwen3.5-9b");
    expect(prompt).toContain("groq:gpt-oss-120b");
    // Only the first 2,000 characters of the description are sent.
    expect(prompt).not.toContain("A".repeat(2001));
  });

  it("never exposes the API key in the public status payload", async () => {
    const status = await getLlmPublicStatus();
    expect(status.configured).toBe(true);
    expect(status.model).toBe("gpt-6-luna");
    expect(status.maxInputChars).toBe(2000);
    expect(status.dailyCapUsd).toBe(1);
    expect(JSON.stringify(status)).not.toContain("test-key-never-real");
    expect(getLlmConfig().apiKey).toBe("test-key-never-real");
  });
});
