# Prompts

Plain-English intake is the only place the product calls an LLM. The model's only job is to turn a description into **draft workload lines**; it never sees a price it can change, never computes a cost, and never produces a savings figure. Everything after extraction is deterministic code (`src/lib/engine.ts`).

- **Source of truth:** `src/lib/llm-intake.ts` (`INTAKE_SYSTEM_PROMPT`, `buildIntakeUserPrompt`, `runLlmIntake`) and `src/lib/schema.ts` (`llmIntakeLineSchema`, `llmIntakeOutputSchema`, `parseIntakeResponse`).
- **Provider:** any OpenAI-compatible `POST {LLM_BASE_URL}/chat/completions`, default `https://api.openai.com/v1`.
- **Request parameters:** `model` = `LLM_MODEL` (default `gpt-6-luna`), `temperature: 0.1`, `max_tokens: 1800`, `response_format: { "type": "json_object" }` unless `LLM_JSON_MODE=false`, `reasoning_effort: "low"` automatically for Groq GPT-OSS models unless `LLM_REASONING_EFFORT` is set, 20-second timeout, `cache: "no-store"`.
- **Limits:** description trimmed and capped at 2,000 characters; 1–10 lines accepted.

## 1. System prompt (verbatim)

```text
You are the workload intake parser for Meterline, a tool that estimates LLM API costs. You convert a founder's or engineer's free-text description of their LLM usage into structured workload lines. You are a careful extractor, not a salesperson: never invent detail the description does not support.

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
11. Output JSON numbers (not strings), shares between 0 and 1 (never percentages), and nothing outside the JSON object.
```

## 2. User prompt template (verbatim)

`buildIntakeUserPrompt(description, maxInputChars = 2000)` builds the user message at request time. The catalog block is generated from `MODELS`, so it cannot drift from the prices the engine uses:

```text
CATALOG (USD per 1M tokens, checked 2026-12-18):
<one line per model: "- {id} — {providerId} {name} — ${inputPerM} input / ${outputPerM} output per 1M tokens">

DESCRIPTION:
"""
{first 2,000 characters of the trimmed description}
"""

Convert the description above into the JSON object. Remember: one line per distinct workload, exact catalog model ids, shares between 0 and 1, and list every field you inferred or defaulted in inferredFields.
```

For example, the first catalog line is `- openai:gpt-6.3-astra — openai GPT-6.3 Astra — $8 input / $40 output per 1M tokens`.

## 3. Output schema and validation

The model's text is parsed by `extractJsonObject` (strips code fences or surrounding prose, then `JSON.parse`) and validated by `parseIntakeResponse` → `validateIntakeOutput`. Unknown keys are stripped.

```ts
// src/lib/schema.ts (shape; see the file for exact bounds and messages)
llmIntakeLineSchema = z.object({
  provider: z.string().trim().max(60).optional(),
  model: z.string().trim().min(1).max(80),
  requestsPerMonth: z.coerce.number().finite().positive().max(1_000_000_000),
  avgInputTokens: z.coerce.number().finite().positive().max(2_000_000),
  avgOutputTokens: z.coerce.number().finite().min(0).max(1_000_000),
  taskType: z.enum(["chat", "classification", "summarisation", "code-generation", "rag-qa", "agentic"]),
  qualityRequirement: z.enum(["frontier", "good-enough", "cheapest"]),
  repeatedPrefixShare: z.union([z.coerce.number().finite().min(0).max(1), z.null()]).optional(),
  batchableShare: z.union([z.coerce.number().finite().min(0).max(1), z.null()]).optional(),
  inferredFields: z.array(z.unknown()).max(30).optional().default([]),
  note: z.string().max(300).optional(),
});

llmIntakeOutputSchema = z.object({
  lines: z.array(llmIntakeLineSchema).min(1).max(10),
  notes: z.string().max(500).optional(),
});
```

Validation steps after the schema passes:

1. **Friendly empty case.** `{ "lines": [] }` (not an LLM workload) returns "No LLM workload was found in that description. Add a model name and some usage detail, or use the manual form below." instead of a raw min-length error.
2. **Catalog resolution.** `resolveModelName(line.model)` or `resolveModelName(provider + " " + model)` accepts exact ids, display names, curated aliases, then a longest-alias fuzzy match (aliases under 4 characters never match; longest wins so `gpt-oss-120b` cannot resolve to `gpt-oss-20b`). An unresolved model fails the whole response with `invalid_output` and lists the supported models.
3. **Inferred fields.** Only strings naming one of the eight known fields are kept. Anything else the model writes is dropped, not rejected.
4. **Missing shares.** If `repeatedPrefixShare` or `batchableShare` is missing or `null`, code sets it to `0`, adds the field name to `inferredFields`, and appends a warning ("defaulted to 0% — no caching saving counted"). The engine never counts a saving the model did not substantiate.
5. **Review gate.** The validated fields are returned to the client as a pending list. Nothing is costed until the visitor presses **Apply**; every field listed in `inferredFields` renders with an `Inferred` tag, which clears for a field once the visitor edits it.

### Failure handling

| Condition | HTTP | `code` | What the user sees |
|---|---|---|---|
| No LLM key on the server | 503 | `ai_disabled` | "AI intake is off because no LLM key is configured…" — manual form works |
| Empty description | 400 | `empty_input` | "Describe your workload in a sentence or two first." |
| Over 2,000 characters | 413 | `input_too_long` | Character count and the manual form |
| Daily budget reservation refused | 429 | `daily_cap` | "Daily AI budget has been used up… paused until tomorrow (UTC)." |
| 429 from this IP's rate limit (5 / 10 min) | 429 + `Retry-After` | `rate_limited` | Minutes to wait, or use the manual form |
| Provider timeout (20 s) | 504 | `timeout` | Timed out, nothing calculated - use the manual form |
| Provider 429 | 502 | `llm_error` | Rate-limited right now - wait about a minute or use the manual form |
| Provider 400 `json_validate_failed` | 422 | `invalid_output` | JSON response was cut off - shorten it or use the manual form |
| Provider HTTP / network / unreadable JSON | 502 | `llm_error` | Provider error, use the manual form |
| Empty content, non-JSON, schema or catalog failure | 422 | `invalid_output` | First validation errors, nothing calculated |

Every failure keeps the manual form and the deterministic engine available; intake is an accelerator, never a dependency.

## 4. Why the prompt is written this way

- **Extractor, not estimator.** The first sentence says "careful extractor, not a salesperson" because the brief's example input is full of things a model could inflate. Costs and levers are deliberately absent from the prompt so the model has no incentive to guess numbers that look like results.
- **Catalog injected at request time.** The model cannot invent a model id that the engine can price. Each catalog line also carries the list prices as context for "closest" and "cheapest" choices, but the engine prices everything again from `catalog.ts`.
- **Explicit inference contract.** `inferredFields` is what makes the review step honest. Rules 3, 5, 6, 7 and 8 each say when to add a field, and rule 6/7 say to default to `0` (no saving) rather than assume a prefix or a batch share. Rule 6's worked arithmetic ("4k out of 6k = 0.67") converts qualitative phrases like "long system prompt" into a number the user can check.
- **Strict boundaries on what may be added.** Rules 1, 9 and 10 forbid inventing workloads, providers or capabilities and give the model a clean way out when the text is not about LLM usage.
- **JSON mode plus a tolerant parser.** `response_format: json_object` keeps output parseable; `extractJsonObject` still tolerates fences or stray prose because not every OpenAI-compatible endpoint honours JSON mode, and `LLM_JSON_MODE=false` exists for those that reject it.
- **Low temperature and a bounded output cap.** `temperature: 0.1` makes extraction repeatable; `max_tokens: 1800` bounds cost and latency, leaves room for reasoning tokens on reasoning models, and still fits ten compact lines. Groq GPT-OSS models also get `reasoning_effort: "low"` automatically so hidden reasoning cannot consume the whole budget before JSON is emitted.
- **Coercion at the edge, strictness inside.** Numeric strings are coerced because models occasionally quote numbers; everything else (enums, bounds, unknown model ids) fails closed.

## 5. What didn't work (and what changed)

- **"Just ask for an estimate."** The earliest sketch asked the model for monthly cost alongside the structured lines. That was dropped before implementation: it would have put an unauditable number in front of the user and made AI the source of truth for the one thing the brief says must be deterministic.
- **Free-text model names in the output.** Early drafts accepted `"model": "GPT-4-class"` and tried to look up whatever the model wrote. Real-looking names are not catalog ids, and mapping unknowns to an arbitrary model silently changes the bill. The catalog-id rule plus `resolveModelName` narrowed this to exact/alias resolution, with fuzzy matching only through the seeded alias list.
- **Trusting the model's `inferredFields` as strings only.** `z.array(z.string())` rejected an otherwise valid payload when a model added a descriptive label like `"tokens estimated"`. The schema now accepts `z.array(z.unknown())` and code filters to the eight known field names.
- **Treating `{ "lines": [] }` as a schema error.** The first validator returned a raw `lines: Too small: expected array to have >=1 items` message. That is technically correct and useless to a visitor; the validator now special-cases an empty array with a plain-English message.
- **Assuming shares are always present.** Some responses omitted `repeatedPrefixShare` or returned `null`, which failed validation and threw away a good extraction. Code now defaults missing shares to `0` (the conservative "no saving" value) and marks them inferred, with a warning shown in the review panel.
- **Percentages instead of shares.** Without explicit wording in the schema and rules, responses sometimes returned `35` for a 35% prefix. Rule 11 and the 0–1 integer-free bound reject that; the review panel shows values as percentages for humans.
- **Zero-token edge cases.** "Never output 0 for requestsPerMonth or avgInputTokens" is in rule 3 because an early fixture returned `avgInputTokens: 0` for a vague description; the Zod schema's `.positive()` on both rejects it and returns `invalid_output` rather than showing a $0 report.
- **Assuming `max_tokens` covers only visible JSON.** Groq's `openai/gpt-oss-120b` is a reasoning model, so hidden reasoning tokens share `max_tokens` with the JSON answer. At the default reasoning effort, 400-500 character descriptions could exhaust the old 900-token cap before any JSON was written, and Groq's JSON mode rejected the call with HTTP 400 `json_validate_failed`. The runner now sends `reasoning_effort: "low"` for Groq GPT-OSS (overridable with `LLM_REASONING_EFFORT`), raises the cap to 1,800 tokens, and translates `json_validate_failed` into a clear `invalid_output` message instead of surfacing a raw HTTP 400.
- **Merging volumes across two workloads.** On a live run against the brief's own example ("40k chats a month ... nightly job that tags 200k tickets"), `gpt-oss-120b` once returned 173,200 req/mo on the support-bot line, apparently combining or rescaling the two volumes. The review panel caught it because `requestsPerMonth` was tagged `Inferred`, and rules 1 and 3 now say to keep each workload's own volume on its own line and never add, split or combine volumes across workloads.

**What was tested and what wasn't.** The prompt path is covered by unit tests against a mocked provider (`tests/intake-run.test.ts`), a local OpenAI-compatible mock server for the browser flow, and (after deployment) a live Groq `openai/gpt-oss-120b` endpoint exercised through `/api/intake`. Prompt wording has only been smoke-tested against that one small live model, not tuned across providers or larger models; running a stronger `LLM_MODEL` is the obvious next step (see `BUILD_LOG.md`).
