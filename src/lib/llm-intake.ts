import { MODELS, resolveModelName } from "./catalog";
import {
  adjustLlmSpend,
  getLlmBudgetStatus,
  getLlmDailyCapUsd,
  reserveLlmBudget,
} from "./limits";
import {
  parseIntakeResponse,
  type IntakeFields,
} from "./schema";

/**
 * Plain-English intake — the only place the product calls an LLM.
 *
 * Calls an OpenAI-compatible /chat/completions endpoint with JSON output mode.
 * The response is validated against a Zod schema (see schema.ts) and checked
 * against the model catalog before any cost is calculated. Every failure path
 * returns a typed error so the client can fall back to the manual form.
 */

export const INTAKE_MAX_INPUT_CHARS = 2000;
const INTAKE_MAX_OUTPUT_TOKENS = 1800;
const INTAKE_TIMEOUT_MS = 20_000;

/** Prices used only if the configured LLM model is not in the catalog (conservative). */
const FALLBACK_LLM_INPUT_PER_M = 0.5;
const FALLBACK_LLM_OUTPUT_PER_M = 2.0;

export interface LlmConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  jsonMode: boolean;
  reasoningEffort: string | null;
  maxInputChars: number;
  maxOutputTokens: number;
  timeoutMs: number;
}

/**
 * Reasoning models such as Groq's GPT-OSS spend output tokens on hidden
 * reasoning before emitting JSON. At the default effort that can exhaust
 * max_tokens before any JSON is written, which Groq rejects with HTTP 400
 * (json_validate_failed). Use low effort automatically for Groq GPT-OSS,
 * while allowing an explicit override for any provider.
 */
function resolveReasoningEffort(baseUrl: string, model: string): string | null {
  const configured = process.env.LLM_REASONING_EFFORT?.trim();
  if (configured) return configured;
  if (/groq\.com/i.test(baseUrl) && /gpt-oss/i.test(model)) return "low";
  return null;
}

export function getLlmConfig(): LlmConfig {
  const baseUrl = (process.env.LLM_BASE_URL || "https://api.openai.com/v1").replace(
    /\/+$/,
    "",
  );
  const model = process.env.LLM_MODEL || "gpt-6-luna";
  return {
    apiKey: process.env.LLM_API_KEY || process.env.OPENAI_API_KEY || "",
    baseUrl,
    model,
    jsonMode: process.env.LLM_JSON_MODE !== "false",
    reasoningEffort: resolveReasoningEffort(baseUrl, model),
    maxInputChars: INTAKE_MAX_INPUT_CHARS,
    maxOutputTokens: INTAKE_MAX_OUTPUT_TOKENS,
    timeoutMs: INTAKE_TIMEOUT_MS,
  };
}

export function isLlmConfigured(): boolean {
  return Boolean(getLlmConfig().apiKey);
}

export const INTAKE_SYSTEM_PROMPT = `You are the workload intake parser for Meterline, a tool that estimates LLM API costs. You convert a founder's or engineer's free-text description of their LLM usage into structured workload lines. You are a careful extractor, not a salesperson: never invent detail the description does not support.

Return ONLY a single JSON object matching this schema (no markdown, no commentary, no code fences):
{
  "lines": [
    {
      "provider": "<provider name>",
      "model": "<exact catalog model id from the list below>",
      "requestsPerMonth": <number greater than 0>,
      "avgInputTokens": <number greater than 0>,
      "avgOutputTokens": <number 0 or greater>,
      "taskType": "chat" | "classification" | "summarisation" | "code-generation" | "rag-qa" | "agentic",
      "qualityRequirement": "frontier" | "good-enough" | "cheapest",
      "repeatedPrefixShare": <number from 0 to 1>,
      "batchableShare": <number from 0 to 1>,
      "inferredFields": [<names of fields you inferred or defaulted>],
      "note": "<one short sentence describing this line>"
    }
  ],
  "notes": "<optional: up to two sentences on assumptions you made>"
}

Rules:
1. Create one line per distinct workload (same model + task type + quality need). If the user describes several models or use cases, return several lines; keep each workload's own request volume on its own line. Maximum 10 lines.
2. Use ONLY models from the catalog below. Put the exact catalog id in "model" (including the provider prefix). If the user names a model that is not in the catalog, pick the closest catalog model from the same provider and add "model" to inferredFields.
3. requestsPerMonth is the total number of API requests per month for that single workload. Use the volume the user states for that workload and never add, split or combine volumes from two different workloads into one line. Convert weekly volumes to monthly (× 4.33) and daily volumes to monthly (× 30). avgInputTokens and avgOutputTokens are per single request. If the user does not state a number, estimate a realistic value from what is written and add that field name to inferredFields. Never output 0 for requestsPerMonth or avgInputTokens. Use avgOutputTokens 0 only when the model produces no text (for example pure classification).
4. taskType: "chat" = general assistant or conversational chat; "classification" = classification, tagging, routing or extraction into JSON; "summarisation" = summaries, digests, shortening or rewriting a document; "code-generation" = writing code, tests or SQL, code review; "rag-qa" = questions answered over retrieved documents, knowledge base or support assistant; "agentic" = multi-step agents, tool use, planning, browsing, computer use.
5. qualityRequirement: "frontier" when quality must stay best-in-class, the user says they cannot downgrade, or accuracy is critical; "cheapest" when cost minimisation is the priority as long as it works; "good-enough" for everything else, including when quality is not discussed. Add "qualityRequirement" to inferredFields when you chose it yourself.
6. repeatedPrefixShare is the share (0 to 1) of avgInputTokens that is identical on every request: system prompt, standing instructions, few-shot examples, or a fixed document. Compute it from token counts the user gives (for example "a 4k-token system prompt out of 6k input" = 0.67). If nothing is said about a repeated prefix, use 0 and add "repeatedPrefixShare" to inferredFields. Do NOT invent caching savings.
7. batchableShare is the share (0 to 1) of requests that can wait up to 24 hours: nightly jobs, backfills, async emails, scheduled reports, bulk evals. If the work must be real-time or it is live chat, use 0. If nothing is said about async or batch work, use 0 and add "batchableShare" to inferredFields.
8. inferredFields must contain the exact field names you inferred or defaulted: model, requestsPerMonth, avgInputTokens, avgOutputTokens, taskType, qualityRequirement, repeatedPrefixShare, batchableShare. Fields read directly from the description must NOT be listed.
9. Do not add workloads, providers or capabilities the user did not mention. Keep each "note" to one short sentence.
10. If the description is not about LLM or API usage at all, return {"lines": [], "notes": "No LLM workload found in the description."}.
11. Output JSON numbers (not strings), shares between 0 and 1 (never percentages), and nothing outside the JSON object.`;

export function buildIntakeUserPrompt(description: string, maxInputChars = INTAKE_MAX_INPUT_CHARS): string {
  const catalog = MODELS.map(
    (m) =>
      `- ${m.id} — ${m.providerId} ${m.name} — $${m.inputPerM} input / $${m.outputPerM} output per 1M tokens`,
  ).join("\n");
  const trimmed = description.trim().slice(0, maxInputChars);
  return `CATALOG (USD per 1M tokens, checked 2026-12-18):
${catalog}

DESCRIPTION:
"""
${trimmed}
"""

Convert the description above into the JSON object. Remember: one line per distinct workload, exact catalog model ids, shares between 0 and 1, and list every field you inferred or defaulted in inferredFields.`;
}

function llmModelPrices(modelName: string): { inputPerM: number; outputPerM: number; known: boolean } {
  const model = resolveModelName(modelName);
  if (model) {
    return { inputPerM: model.inputPerM, outputPerM: model.outputPerM, known: true };
  }
  return {
    inputPerM: FALLBACK_LLM_INPUT_PER_M,
    outputPerM: FALLBACK_LLM_OUTPUT_PER_M,
    known: false,
  };
}

/** Conservative token estimate: ~3.5 characters per token. */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3.5);
}

export function estimateCallCostUsd(
  inputTokens: number,
  outputTokens: number,
  modelName: string,
): number {
  const prices = llmModelPrices(modelName);
  return (
    (inputTokens * prices.inputPerM + outputTokens * prices.outputPerM) / 1_000_000
  );
}

export type IntakeErrorCode =
  | "ai_disabled"
  | "empty_input"
  | "input_too_long"
  | "daily_cap"
  | "timeout"
  | "llm_error"
  | "invalid_output";

export type IntakeOutcome =
  | {
      ok: true;
      lines: IntakeFields[];
      warnings: string[];
      notes?: string;
      meta: {
        model: string;
        inputTokens: number | null;
        outputTokens: number | null;
        costUsd: number;
      };
    }
  | {
      ok: false;
      code: IntakeErrorCode;
      message: string;
      errors?: string[];
    };

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }> | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    input_tokens?: number;
    output_tokens?: number;
  };
}

function extractContent(data: ChatCompletionResponse): string | null {
  const content = data.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    const text = content
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("");
    return text || null;
  }
  return null;
}

/**
 * Run the plain-English intake. Never throws for expected failures: callers
 * get a typed outcome and the client decides how to fall back.
 */
export async function runLlmIntake(descriptionInput: string): Promise<IntakeOutcome> {
  const config = getLlmConfig();
  const description = (descriptionInput ?? "").trim();

  if (!config.apiKey) {
    return {
      ok: false,
      code: "ai_disabled",
      message:
        "AI intake is off because no LLM key is configured on the server. Fill in the workload form below — the cost engine works fully without AI.",
    };
  }
  if (description.length === 0) {
    return {
      ok: false,
      code: "empty_input",
      message: "Describe your workload in a sentence or two first.",
    };
  }
  if (description.length > config.maxInputChars) {
    return {
      ok: false,
      code: "input_too_long",
      message: `Descriptions are limited to ${config.maxInputChars.toLocaleString("en-US")} characters (yours is ${description.length.toLocaleString("en-US")}). Shorten it, or use the manual form below.`,
    };
  }

  const userPrompt = buildIntakeUserPrompt(description, config.maxInputChars);
  const estimatedInputTokens =
    estimateTokens(INTAKE_SYSTEM_PROMPT) + estimateTokens(userPrompt) + 64;
  const worstCaseUsd = estimateCallCostUsd(
    estimatedInputTokens,
    config.maxOutputTokens,
    config.model,
  );

  // Reserve the worst case before calling so concurrent requests cannot race
  // past the daily cap. Reconciled against actual usage below.
  const reservation = await reserveLlmBudget(worstCaseUsd);
  if (!reservation.allowed) {
    return {
      ok: false,
      code: "daily_cap",
      message:
        "The daily AI budget has been used up, so plain-English intake is paused until tomorrow (UTC). The manual form and the cost engine are unaffected.",
    };
  }

  let response: Response;
  try {
    const body: Record<string, unknown> = {
      model: config.model,
      messages: [
        { role: "system", content: INTAKE_SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.1,
      max_tokens: config.maxOutputTokens,
    };
    if (config.reasoningEffort) body.reasoning_effort = config.reasoningEffort;
    if (config.jsonMode) body.response_format = { type: "json_object" };

    response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    const isTimeout = name === "TimeoutError" || name === "AbortError";
    if (isTimeout) {
      // Keep the reservation charged: the provider may still bill the call.
      return {
        ok: false,
        code: "timeout",
        message:
          "The AI intake timed out before it answered, so nothing was calculated. Use the manual form below — the cost engine is unaffected.",
      };
    }
    await adjustLlmSpend(-worstCaseUsd);
    return {
      ok: false,
      code: "llm_error",
      message:
        "Could not reach the AI intake service. Use the manual form below — the cost engine is unaffected.",
    };
  }

  if (!response.ok) {
    await adjustLlmSpend(-worstCaseUsd);
    if (response.status === 429) {
      return {
        ok: false,
        code: "llm_error",
        message:
          "The AI intake service is rate-limited right now. Wait about a minute and try again, or use the manual form below - the cost engine is unaffected.",
      };
    }
    if (response.status === 400) {
      let providerCode = "";
      try {
        const errorBody = (await response.json()) as {
          error?: { code?: unknown };
        };
        if (typeof errorBody.error?.code === "string") {
          providerCode = errorBody.error.code;
        }
      } catch {
        // Non-JSON error body; fall through to the generic message.
      }
      if (providerCode === "json_validate_failed") {
        return {
          ok: false,
          code: "invalid_output",
          message:
            "The AI response was cut off before it finished valid JSON. Try a shorter description or use the manual form below - the cost engine is unaffected.",
        };
      }
    }
    return {
      ok: false,
      code: "llm_error",
      message: `The AI intake service returned an error (HTTP ${response.status}). Use the manual form below - the cost engine is unaffected.`,
    };
  }

  let data: ChatCompletionResponse;
  try {
    data = (await response.json()) as ChatCompletionResponse;
  } catch {
    await adjustLlmSpend(-worstCaseUsd);
    return {
      ok: false,
      code: "llm_error",
      message:
        "The AI intake service returned an unreadable response. Use the manual form below.",
    };
  }

  const inputTokens =
    typeof data.usage?.prompt_tokens === "number"
      ? data.usage.prompt_tokens
      : typeof data.usage?.input_tokens === "number"
        ? data.usage.input_tokens
        : null;
  const outputTokens =
    typeof data.usage?.completion_tokens === "number"
      ? data.usage.completion_tokens
      : typeof data.usage?.output_tokens === "number"
        ? data.usage.output_tokens
        : null;

  const actualCostUsd =
    inputTokens !== null || outputTokens !== null
      ? estimateCallCostUsd(
          inputTokens ?? estimatedInputTokens,
          outputTokens ?? config.maxOutputTokens,
          config.model,
        )
      : worstCaseUsd;
  // Reconcile: remove the worst-case reservation and record actual usage.
  await adjustLlmSpend(actualCostUsd - worstCaseUsd);

  const content = extractContent(data);
  if (!content) {
    return {
      ok: false,
      code: "invalid_output",
      message:
        "The AI returned an empty response. Nothing was calculated — use the manual form below.",
    };
  }

  const validation = parseIntakeResponse(content);
  if (!validation.ok) {
    return {
      ok: false,
      code: "invalid_output",
      message: `The AI response did not pass schema validation (${validation.errors
        .slice(0, 2)
        .join("; ")}). Nothing was calculated — check the form below or try again.`,
      errors: validation.errors,
    };
  }

  return {
    ok: true,
    lines: validation.lines,
    warnings: validation.warnings,
    notes: validation.notes,
    meta: {
      model: config.model,
      inputTokens,
      outputTokens,
      costUsd: actualCostUsd,
    },
  };
}

export interface LlmPublicStatus {
  configured: boolean;
  model: string | null;
  maxInputChars: number;
  dailyCapUsd: number;
  spentTodayUsd: number;
  remainingUsd: number;
  sharedSpendStore: boolean;
}

/** Safe-to-expose intake status for the UI (no keys, no prompts). */
export async function getLlmPublicStatus(): Promise<LlmPublicStatus> {
  const config = getLlmConfig();
  const budget = await getLlmBudgetStatus();
  return {
    configured: Boolean(config.apiKey),
    model: config.apiKey ? config.model : null,
    maxInputChars: config.maxInputChars,
    dailyCapUsd: getLlmDailyCapUsd(),
    spentTodayUsd: Number(budget.spentUsd.toFixed(6)),
    remainingUsd: Number(budget.remainingUsd.toFixed(6)),
    sharedSpendStore: budget.sharedStore,
  };
}

export { parseIntakeResponse };
