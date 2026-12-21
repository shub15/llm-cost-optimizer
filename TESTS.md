# Tests

**71 automated tests in 6 files**, run with [Vitest](https://vitest.dev). No test needs a network connection, API key, database or browser: the LLM provider is mocked with `vi.stubGlobal("fetch", …)`, and the engine is pure TypeScript.

## How to run

```bash
npm install
npm test                 # all 71 tests, one pass (vitest run)
npm run test:watch       # watch mode while developing
npx vitest run tests/engine.test.ts          # one file
npx vitest run -t "no double counting"       # by name
npx vitest run --reporter=verbose            # every test name
```

CI (`.github/workflows/ci.yml`) runs `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` on every push to `main`.

## Requirement coverage at a glance

| Brief requirement | Where it is tested |
|---|---|
| ≥ 5 tests on the cost engine | **22** in `tests/engine.test.ts` |
| One test proving levers are not double-counted | 4 in `tests/engine.test.ts` → "no double counting" |
| ≥ 2 tests on validating LLM output | **10** in `tests/intake-schema.test.ts` + **13** in `tests/intake-run.test.ts` |
| Providers, sizes, prices, tiers, name resolution | **5** in `tests/catalog.test.ts` |
| Form helpers, examples, inferred tags, drafts | **8** in `tests/editable.test.ts` |
| Pricing sources, tier matrix, required docs and formats, CI workflow | **13** in `tests/docs.test.ts` |

---

## `tests/engine.test.ts` — 22 tests

**Covers:** the deterministic cost engine in `src/lib/engine.ts` against hand-computed figures from `src/lib/catalog.ts`.

**Run:** `npx vitest run tests/engine.test.ts`

### cost engine — base cost
1. `computes current monthly cost from published list prices` — 10k requests × (1,000 in + 500 out) on GPT-6.3 Astra ($8 / $40 per 1M) = $280/month.
2. `returns zero cost for zero requests`.

### cost engine — model right-sizing
3. `picks Sonnet 5.5 as the cheapest Frontier-tier model for chat from Astra` — also checks the chosen model beats the alternatives and explains itself.
4. `never recommends a model below a Frontier requirement for any task type`.
5. `respects the task works-floor for 'cheapest that works'` — chat can drop to Economy; RAG/code/agentic stay at Capable or above.
6. `keeps the current model when it is already the cheapest eligible option`.
7. `flags an upgrade (negative saving) when the current model sits below the requirement`.

### cost engine — prompt caching
8. `prices the repeated prefix with cache-read, cache-write and hit-rate assumptions` — 90% hit rate: `0.9 × read + 0.1 × write` on the prefix, list price on the rest, output never cached.
9. `charges the cache-write premium on OpenAI cache misses (30m cache = 1.25× input)`.

### cost engine — batch / off-peak
10. `applies the batch discount only to the waitable share`.
11. `does not stack batch with caching on Groq — batch wins only where it beats the cached sync path` — the conservative non-stacking rule for Groq/Mistral.
12. `models DeepSeek off-peak as 50% off and stacks it with cache-hit pricing`.

### cost engine — easy-request routing
13. `routes the assumed easy share to the cheapest model that still clears the works-floor`.
14. `counts no routing saving when the chosen model is already the cheapest works-floor model`.

### cost engine — no double counting
15. `lever savings add up exactly to current minus optimised on every line` — sums all five levers on diverse lines (cached, batchable, routable, flagship, Efficient) and checks `Σ levers === current − optimized`.
16. `report totals equal the sum of line levers, with 20% commitment only on remaining spend` — commitment equals exactly 20% of post-routing spend and `optimized === 0.8 × afterRouting`.
17. `computes the caching lever on the recommended model, not the model being replaced` — moving off an expensive model never also credits caching on that replaced model.
18. `never credits caching beyond the non-batch share when batch does not stack (Mistral)` — batch share is priced at 50% of standard, not 50% of cached.

### cost engine — commitment, totals and advice
19. `takes a flat 20% off remaining spend and leaves optimised cost at 80% of that spend`.
20. `surfaces Meterline prominently above $1,000/month and stays quiet under $50/month` — `high-value` has `prominentMeterline: true`; `under-50` has `showMeterline: false`.
21. `says so honestly when the workload is already efficient` — `already-efficient` advice when only the commitment lever saves money.
22. `keeps all 21 models 3 tiers and top-3 options sorted cheapest first` — catalog size and top-3 option ordering/eligibility.

---

## `tests/intake-schema.test.ts` — 10 tests

**Covers:** validating and normalising whatever the LLM returns (`src/lib/schema.ts`), before anything is costed.

**Run:** `npx vitest run tests/intake-schema.test.ts`

### accepting valid structured output
1. `accepts a well-formed LLM payload and resolves the model against the catalog` — "GPT-6.3 Astra" → `openai:gpt-6.3-astra`, inferred fields and notes preserved.
2. `parses JSON wrapped in code fences and prose, and coerces numeric strings` — `"120000"` → `120000`.
3. `resolves provider:model ids and short aliases the LLM may emit` — exact ids and aliases like `sonnet`.
4. `fills missing optional shares with conservative 0 defaults and marks them inferred` — missing shares become 0 with a warning and an `inferredFields` entry.

### rejecting bad structured output
5. `rejects an unknown model with a helpful error listing supported models`.
6. `rejects missing required fields and invalid enum values`.
7. `rejects out-of-range numbers and shares instead of clamping silently` — zero requests, share > 1, negative tokens.
8. `rejects empty line arrays, non-JSON text and JSON that is not an object` — includes the friendly "No LLM workload was found" message.
9. `ignores unknown extra keys the LLM adds but keeps known inferred fields only`.
10. `extractJsonObject finds the first complete object in noisy text`.

---

## `tests/intake-run.test.ts` — 13 tests

**Covers:** the server-side intake runner in `src/lib/llm-intake.ts` with `fetch` mocked and the budget functions (`reserveLlmBudget`, `adjustLlmSpend`, `getLlmBudgetStatus`) stubbed via `vi.mock`.

**Run:** `npx vitest run tests/intake-run.test.ts`

### guards before any LLM call
1. `returns ai_disabled without fetching when no key is configured`.
2. `rejects empty and over-long descriptions before spending anything` — 2,001 characters → `input_too_long` with no fetch and no reservation.
3. `pauses when the daily budget reservation is refused (daily_cap)`.

### bounded calls and validation
4. `sends a tightly bounded request and validates the returned JSON into catalog lines` — URL, `temperature: 0.1`, `max_tokens: 1800`, `response_format: json_object`, system + user messages, catalog injected, actual cost reconciled downward.
5. `sets low reasoning effort for Groq GPT-OSS and lets LLM_REASONING_EFFORT override it` - Groq endpoint + `openai/gpt-oss-120b` sends `reasoning_effort: "low"` and `max_tokens: 1800`; explicit env override wins.
6. `maps Groq json_validate_failed (400) to invalid_output and refunds the reservation` - no raw HTTP 400 shown to the user.
7. `maps a provider 429 to a clear rate-limit message and refunds the reservation`.
8. `rejects an unknown model in the LLM output (invalid_output) and still reconciles spend`.
9. `returns invalid_output for non-JSON prose from the model`.
10. `maps an HTTP error to llm_error and refunds the worst-case reservation`.
11. `maps a timeout to a typed error and keeps the reservation charged`.

### prompt and public status
12. `embeds every catalog model in the user prompt and caps the description length`.
13. `never exposes the API key in the public status payload`.

---

## `tests/catalog.test.ts` — 5 tests

**Covers:** catalog invariants in `src/lib/catalog.ts`.

**Run:** `npx vitest run tests/catalog.test.ts`

1. `has at least six providers and three size classes for each provider` — the seven expected providers, each with flagship, mid-tier and smallest.
2. `gives every model prices, a pricing URL checked on the same date, and all six tier cells`.
3. `never stacks caching with batch when the provider docs say it does not stack`.
4. `has a Frontier-tier model for every task type so 'must stay frontier' is always satisfiable`.
5. `resolves unambiguous model names and refuses unknown ones` — exact ids, display names and aliases (including `gpt-oss-120b` and `gpt-oss-20b` resolved distinctly); unknown or empty names return `null`.

---

## `tests/editable.test.ts` — 8 tests

**Covers:** browser form-state helpers in `src/lib/editable.ts` (no Zod in the client bundle) and the bundled examples.

**Run:** `npx vitest run tests/editable.test.ts`

### number parsing
1. `accepts plain numbers, commas and k/m shorthand` — `180k`, `18,000`, `1.2m`.
2. `rejects empty, negative and malformed input instead of guessing`.

### validation
3. `turns a valid editable line into a WorkloadLine with 0–1 shares` — percentage strings become 0–1 shares and the label is trimmed.
4. `reports field errors and returns no workload when a field is invalid`.
5. `allows zero output tokens for pure classification but not zero input tokens`.
6. `every bundled example converts cleanly and computes a report`.

### AI inference tags and draft checks
7. `marks AI-extracted lines and clears the Inferred tag only for the edited field`.
8. `accepts well-formed saved drafts and rejects corrupt ones` — corrupt localStorage entries fall back to a default instead of crashing the estimator.

---

## `tests/docs.test.ts` — 13 tests

**Covers:** consistency between the documentation and the code, plus the brief's required formats. These are plain file checks, so they also run in CI without extra setup.

**Run:** `npx vitest run tests/docs.test.ts`

### PRICING_SOURCES.md agrees with the catalog
1. `covers every model with exactly one price line and an official URL checked on the catalog date` — parses `- <model>: input $X / output $Y per 1M tokens — <URL> — checked YYYY-MM-DD` and compares with `MODELS`.
2. `covers caching with the exact write/read prices, or says plainly that caching is not offered` — parses the `Prompt caching: write $X / read $Y …` line and compares with each model's `cache` (or expects "not offered" when `cache` is null).
3. `documents batch / off-peak rules that match the catalog's stacking flags` — 50% off, stacking wording, source URL and date; "not modelled" where `batch` is null.
4. `lists every provider with its official pricing URL and the exact Anthropic heading format`.

### MODEL_TIERS.md covers every catalog model
5. `has a tier-matrix row for every model, with a dagger exactly on judgment placements`.
6. `links the public benchmark used for the placements`.

### required deliverables exist and meet the brief's format
7. `has every required root file` — README, ARCHITECTURE, BUILD_LOG, RETRO, TESTS, PRICING_SOURCES, MODEL_TIERS, PROMPTS, GTM, UNIT_ECONOMICS, CUSTOMER_CONVERSATIONS, LANDING_COPY, METRICS, CI workflow.
8. `BUILD_LOG.md has six consecutive dated entries in the exact field order` — `## Day N — YYYY-MM-DD`, then Hours worked, Shipped today, Learned, Stuck on, Tomorrow.
9. `RETRO.md answers all five questions inside 150–400 words each`.
10. `GTM.md, UNIT_ECONOMICS.md and METRICS.md stay inside their word limits` (300–700, 300–700, 200–500 by raw word count).
11. `LANDING_COPY.md has a short hero, a short subheadline and the two required FAQ questions` — headline ≤10 words, subheadline ≤25 words, mocked social proof labelled, 5 FAQ items including "Is my data stored?" and "How accurate is this?".
12. `PROMPTS.md embeds the real system prompt from the source` — every line of `INTAKE_SYSTEM_PROMPT` must appear verbatim.
13. `CI workflow runs lint, type-check and tests on pushes to main`.

---

## What is not covered by automated tests (and why)

- **Browser UI and API routes end to end.** No Playwright suite is included. Instead the production build was smoke-tested manually against a local server and against the deployed URL (`https://llmcostoptimizer-one.vercel.app/`): `GET /`, `/methodology`, `/r/<id>`, OG/Twitter PNGs, 404, `POST /api/reports`, `POST /api/leads` (valid, invalid email, honeypot, rate limit 429) and `GET/POST /api/intake` (disabled, local OpenAI-compatible mock, and the live Groq `openai/gpt-oss-120b` endpoint covering the review → Apply → share → lead flow).
- **Supabase, Upstash and Resend integrations.** These are thin `fetch` wrappers over REST APIs. Upstash is live on the deployment (the public `/api/intake` status reports `sharedSpendStore: true`); Supabase and Resend still need one real lead submission to confirm storage and email delivery end to end (see README "Deploy" step 7).
- **A live LLM provider.** The intake runner is tested against mocked responses and a local mock server, and the deployed app was exercised once against a real Groq `openai/gpt-oss-120b` key through `/api/intake` with the brief's example input. Prompt quality on larger or stronger models has not been measured.
- **Lighthouse.** Measured on the deployed URL (mobile, Lighthouse 12): **home 89 / 100 / 100**, **shared report 98 / 100 / 100** for Performance / Accessibility / Best Practices. Local production-build runs before the UI flattening scored 97/100/100/100 on `/`, 99/100/100/100 on a shared report and 97/100/100/100 on `/methodology`.
