# Architecture

Meterline's LLM Cost Optimizer is a single Next.js 16 application. A deterministic TypeScript cost engine is bundled into the browser for instant feedback and reused unchanged on the server to recompute and freeze any report that gets a public URL. The only LLM call in the product turns a plain-English description into draft workload lines; every number the user sees comes from code and a dated price catalog.

## 1. System diagram

```mermaid
flowchart TB
  subgraph Browser["Browser — no secrets, no keys"]
    V[Visitor] --> EST["Estimator island (client component)"]
    EST <--> DRAFT[("localStorage draft<br/>meterline:draft:v1")]
    EST -->|"POST /api/intake {description}"| INTAKE
    INTAKE -->|"ok: lines + warnings + inferredFields"| REVIEW["Pending review panel<br/>Apply / Discard, Inferred tags"]
    REVIEW --> FORM["Editable workload lines"]
    EST --> FORM
    FORM --> LIVE["computeReport() in browser<br/>results, lever chart, top-3 options"]
    LIVE -->|"POST /api/reports {lines}"| REPORTS
    LIVE -->|"POST /api/leads"| LEADS_API
  end

  subgraph Server["Next.js server — Node runtime"]
    INTAKE["/api/intake<br/>rate limit 5 / 10 min per IP hash<br/>budget reserve -> call -> reconcile"]
    INTAKE --> LLM["OpenAI-compatible<br/>/chat/completions<br/>JSON mode, 1800 max tokens, 20 s timeout"]
    LLM --> VALIDATE["Zod schema + catalog model resolution"]
    VALIDATE --> INTAKE
    REPORTS["/api/reports<br/>rate limit 30 / hour"] --> RECOMPUTE["Zod-validated lines<br/>computeReport() again on the server"]
    LEADS_API["/api/leads<br/>rate limit 5 / 10 min<br/>honeypot + Zod"] --> MAIL["Resend transactional email"]
  end

  subgraph Storage["Persistence (server-side only)"]
    SUPA[("Supabase Postgres<br/>reports | leads — separate tables")]
    UPSTASH[("Upstash Redis<br/>rate-limit buckets, daily LLM spend")]
    LOCAL[("Dev only: ./.data/*.json<br/>Prod fallback: process memory")]
  end

  RECOMPUTE --> SUPA
  RECOMPUTE -.-> LOCAL
  LEADS_API --> SUPA
  LEADS_API -.-> LOCAL
  INTAKE <--> UPSTASH
  INTAKE -.-> LOCAL

  SUPA --> PUBLIC["/r/[id] public report<br/>models, volumes, savings only"]
  PUBLIC --> OG["opengraph-image + twitter-image<br/>1200x630 PNG rendered on request"]
```

## 2. Stack and why

| Choice | Why it fits this product |
|---|---|
| **Next.js 16.5 (App Router) + React 19.3 + TypeScript** | One codebase for a statically renderable landing/methodology page, a client-side calculator, server routes holding every secret, and `next/og` image generation for the growth loop. React Server Components keep the landing page's marketing copy out of the client bundle; only the `Estimator` island, lead form and line editor ship JavaScript. |
| **Tailwind CSS v4 (via `@tailwindcss/turbopack`) with a small design-token layer in `globals.css`** | No component library to fight. Custom semantics (`card`, `chip`, `field-inferred`, `tabular`, `rise`, `bar-grow`) keep the UI consistent and let the results page look like something people screenshot rather than a default dashboard. |
| **Zod 4** | One schema source of truth for three trust boundaries: the LLM's JSON, the API payloads, and the lead form. Zod 4's issue paths give readable field-level errors without a validation framework. |
| **Vitest 5** | Fast, zero-config TypeScript tests over pure modules (`engine`, `catalog`, `schema`, `editable`, intake runner). No browser or database needed for the important logic. |
| **Plain `fetch` against Supabase PostgREST, Upstash REST and Resend REST** | No SDK weight, no dependency on Node-specific clients, easy to mock, and only three small wrappers (`storage.ts`, `limits.ts`, `email.ts`). Each integration degrades to an honest "not configured" state. |
| **Vercel** | Zero-config Next.js hosting with serverless functions, CDN, and `VERCEL_URL` fallbacks. Nothing in the code binds deployment to Vercel; any Node host running `next start` works. |

Not used on purpose: no client-side state library (one `useSyncExternalStore` store and local component state are enough), no ORM (the report is one JSONB row), no analytics SDK, no CSS-in-JS runtime, no web fonts (system font stack avoids render-blocking font requests and third-party connections).

### Source map

| Path | Responsibility |
|---|---|
| `src/lib/catalog.ts` | Providers, 21 models, prices, cache/batch rules, quality tiers per task, `EASY_ROUTING`, `WORKS_FLOOR`, `PRICES_CHECKED_DATE`, name resolution |
| `src/lib/engine.ts` | Pure cost engine: `costForModel`, `computeLine`, `computeReport`, `LEVER_META`, advice thresholds |
| `src/lib/schema.ts` | Zod schemas for workload payloads, leads and LLM output; `validateIntakeOutput`, `parseIntakeResponse` |
| `src/lib/llm-intake.ts` | System/user prompts, budget reservation, LLM call, cost estimate, reconciliation, typed errors, public status |
| `src/lib/limits.ts` | IP hashing, fixed-window rate limits, daily LLM cap (default $1, hard ceiling $5) |
| `src/lib/storage.ts` | Reports and leads persistence: Supabase REST → dev JSON files → per-instance memory |
| `src/lib/email.ts` | Resend transactional email and base-URL resolution |
| `src/lib/editable.ts`, `draft-store.ts`, `examples.ts` | Browser form state ↔ `WorkloadLine`, localStorage drafts, bundled examples |
| `src/lib/format.ts`, `site.ts`, `spend-bands.ts` | Formatting helpers, canonical site URL, spend bands shared with the client |
| `src/components/*` | `Estimator` island, `LineEditor`, `ResultsView`, `LeadForm`, site chrome |
| `src/app/*` | Pages (`/`, `/methodology`, `/r/[id]`, 404), OG/Twitter images, three API routes |

## 3. Data flow: plain-English input → final report

1. **Describe.** The visitor types into the plain-English box on `/`. The client counts characters against the 2,000-character limit and fetches `GET /api/intake` once for safe status (configured or not, model name, cap, remaining budget — never the key or prompt).
2. **Guard.** `POST /api/intake` checks, in order: key configured (`503 ai_disabled` before consuming a rate-limit slot), per-IP rate limit (`429` with `Retry-After`), body size (8,000 chars → `413`), description is a string, non-empty, ≤ 2,000 chars. Then it builds the prompt, estimates the worst-case call cost and asks `reserveLlmBudget` to set that amount aside atomically under a store lock. If the reservation would exceed the day's cap it returns `429 daily_cap` without calling the LLM.
3. **Extract.** The server calls `${LLM_BASE_URL}/chat/completions` with the system prompt, a user prompt containing the full 21-model catalog and the description, `temperature: 0.1`, `max_tokens: 1800`, JSON mode (unless disabled), and `reasoning_effort: "low"` automatically for Groq GPT-OSS models (unless `LLM_REASONING_EFFORT` overrides it), `cache: "no-store"`, and `AbortSignal.timeout(20_000)`. The API key exists only in this server module.
4. **Validate.** `parseIntakeResponse` extracts the JSON object (tolerating code fences or prose around it), checks it against `llmIntakeOutputSchema` (1–10 lines, bounded numbers, enum task/quality, 0–1 shares; numeric strings coerced), resolves each `model`/`provider` against the catalog through `resolveModelName` (exact ids, names, curated aliases, then a longest-alias fallback), keeps only known `inferredFields` names, and fills missing shares with `0` plus an explicit warning. Any failure becomes a typed outcome: `invalid_output` (422), `timeout` (504), `llm_error` (502). Spend is reconciled to actual token usage when the response arrives, and the reservation is refunded on transport/HTTP errors. On timeout the reservation stays charged because the provider may still bill it.
5. **Review before costing.** A successful response does not touch the cost engine. The client shows a pending-review panel listing each extracted line, every field tagged `Inferred` when the model (or a default) supplied it, the model's free-text notes, and any warnings. The user edits or discards; only **Apply** writes the lines into the editable form. If the call failed, the panel shows the typed message and the manual form below already works. Nothing is ever calculated from unvalidated model output.
6. **Compute.** Applied lines are converted to strict `WorkloadLine` objects (`src/lib/editable.ts` validates numbers, shares, model ids) and passed to `computeReport` in the browser. The draft (as editable strings) is persisted to `localStorage` under `meterline:draft:v1` through a debounced external store, so a reload restores the form — including inferred tags.
7. **Share.** "Create share link" posts `{ lines }` to `POST /api/reports` (rate limit 30/hour, 60,000-char body cap, `linesPayloadSchema` with `MAX_LINES = 20`). The server never accepts a savings figure: it recomputes `computeReport` from the validated lines and stores `{ id, created_at, payload: { lines, result } }`. The id is 9 random bytes as 12 base64url characters (72 bits). The response returns the path and absolute URL.
8. **Public report.** `/r/[id]` is `force-dynamic`, validates the id shape, loads the stored snapshot, and renders the same `ResultsView` in `public` variant plus a lead form. The page includes only models, volumes, assumptions and savings. It never reads the leads table. Its `generateMetadata` omits explicit images so the colocated `opengraph-image.tsx` (and the re-exported `twitter-image.tsx`) render a 1200×630 PNG showing the savings figure, current vs optimised spend, fuel-mix bars and the pricing date. No PII is accessible to the image route.
9. **Capture.** The lead form (copy and CTA depend on the advice kind: email the report, price-drop alerts, or a Meterline call) posts to `POST /api/leads`. The route rate-limits by IP hash, rejects over-size bodies, validates `leadSchema` (email, optional company/role/spend band, report id shape, hidden `website` honeypot that must stay empty), looks up the report only if the id exists, sends the transactional email through Resend (10 s timeout), and writes the lead to the separate `leads` store with the email delivery status. The response says exactly what happened: sent, saved-but-email-not-configured, or saved-but-email-failed.

### Deterministic engine summary

For each line, with `requests`, `in`, `out`, `prefix` (0–1) and `wait` (0–1):

- **Step 1 — right-size (downgrade).** Current cost at list prices. The chosen model is the cheapest catalog model whose tier for this task type meets the requirement (`frontier` → 3; `good-enough` → max(2, works-floor); `cheapest` → works-floor), compared at **list price** with a stable tie-break (cost within $1e-6 → higher tier → lower output price → lower input price → id). Saving is measured from the current model to the chosen model at list.
- **Step 2 — prompt caching** on the chosen model only: the repeated prefix pays `0.9 × cache-read + 0.1 × cache-write`, the rest of input stays at list; output is never cached. No published cache price → $0.
- **Step 3 — batch / off-peak** on the waitable share: the share is priced at `min(sync, batchPerRequest)` where `batchPerRequest = factor × sync` when the provider stacks caching and `factor × standard` when it does not (Groq, Mistral), so non-stacking providers are never over-credited. Together AI batch is not modelled.
- **Step 4 — easy-request routing:** a task-specific share (`EASY_ROUTING`: chat 25%, classification 40%, summarisation 30%, RAG 30%, code 15%, agentic 10%) goes to the cheapest model that clears the task's works-floor, priced with its own caching and batch rules; the rest stays on the chosen model at its post-caching, post-batch cost. Only applied if strictly cheaper.
- **Step 5 — Meterline committed capacity:** flat 20% off whatever remains after routing. Applied last so it never discounts spend already removed.

Because each lever's saving is the difference between two consecutive steps, `downgrade + caching + batch + routing + commitment = current − optimized` exactly (tested). Advice thresholds: `upgrade-needed` when optimized ≥ current, `under-50` when monthly savings < $50 (no Meterline push, alerts signup instead), `already-efficient` when the four non-Meterline levers save < 5% of the current bill (explains that the rest is the Meterline discount), `high-value` when monthly savings > $1,000 (Meterline surfaced prominently), otherwise `standard`.

## 4. Privacy and the public URL

- **Structural separation.** Leads are written to `leads` only. Report payloads contain `lines` and `result` only (see `src/lib/stored-types.ts`). There is no code path that copies lead fields into a report, so the public page and OG image cannot leak them even by mistake.
- **What is public:** model ids, token/volume inputs you entered (minus any free-text label you choose to type — labels are included in the shared report, so the form warns against putting names in them), computed costs, levers, assumptions and pricing date.
- **Unguessable but not private.** 72 bits of randomness makes ids infeasible to enumerate, but anyone with the link can view the report. There is no login or revocation UI; treat a share link as public.
- **Drafts** never leave the browser unless the visitor creates a share link or submits a lead.
- **Descriptions** are sent to the configured LLM provider for extraction and are not stored by the app. `IP_HASH_SALT`-salted SHA-256 prefixes are stored on leads; raw IPs are never persisted.
- **Pricing consistency.** `tests/docs.test.ts` fails if `PRICING_SOURCES.md` and `src/lib/catalog.ts` disagree on any price, cache price, batch rule, URL or check date.

## 5. Keeping LLM cost and latency bounded

The design assumes the LLM key is the only thing a visitor can spend money on and treats it as hostile-input infrastructure.

| Control | Value | What it guarantees |
|---|---|---|
| Max input | 2,000 characters (checked client- and server-side) | Prompt size is bounded; user prompt is ~4,200 chars ≈ 1,200 tokens including the full catalog. |
| Max output | `max_tokens: 1800` | Output cost per call is bounded, while leaving room for hidden reasoning tokens on reasoning models and up to ten compact JSON lines. |
| Timeout | 20 s (`AbortSignal.timeout`) | A hung provider cannot pin a function or a budget reservation indefinitely. On timeout the error is `504 timeout`, the UI falls back to the manual form, and the reservation remains charged (conservative: the provider may bill it). |
| Worst-case reservation | `estimateTokens(system) + estimateTokens(user) + 64` input tokens × model price + 1800 output tokens × model price, written **before** the call | Concurrent requests cannot race past the cap: each one must reserve its worst case first. Actual usage from the response's `usage` field replaces the reservation; transport/HTTP errors refund it. |
| Daily cap | `LLM_DAILY_CAP_USD`, default **$1**, clamped in code to **[$0, $5]** and keyed by UTC day | Even with a leaked endpoint and unlimited IPs, the day's bill on gpt-6-luna is capped at $1 by default and can never exceed $5 regardless of environment configuration. |
| Per-IP rate limit | 5 intake calls / 10 minutes per salted IP hash (fixed window, Upstash or memory) | One network can make at most 30 calls/hour (~$0.03/hour at gpt-6-luna worst case). |
| Body size limits | intake 8,000 chars; leads 8,000; reports 60,000 | Oversized payloads are rejected with 413 before parsing. |
| Model spend accounting | catalog prices for known `LLM_MODEL`, conservative fallback **$0.50 in / $2.00 out per 1M** for unknown models | Misconfigured or brand-new model names are charged at a deliberately high rate so the cap errs toward stopping early. |
| When the cap is hit | `reserveLlmBudget` returns `allowed: false` → `429 { code: "daily_cap" }`; the UI shows "daily AI budget has been used up… manual form unaffected" | Plain-English intake pauses until 00:00 UTC; the estimator, share links, leads and reports keep working because they never call an LLM. |

**Worst-case arithmetic** (reservation = 1,209 system-prompt tokens + 1,206 user-prompt tokens for a 2,000-character description with the full catalog + 64 overhead = **2,479 input tokens**, plus 1,800 max output tokens):

| `LLM_MODEL` | Cost per worst-case call | Calls to hit $1 | Calls before the $5 hard cap |
|---|---|---|---|
| `gpt-6-luna` (default: $0.10 / $0.50 per 1M) | ≈ **$0.00115** | ≈ 872 | ≈ 4,356 |
| Unknown model (fallback $0.50 / $2.00) | ≈ **$0.00484** | ≈ 207 | ≈ 1,034 |
| `openai:gpt-6.3-astra` ($8 / $40, flagships are not meant for intake) | ≈ **$0.0918** | ≈ 11 | ≈ 55 |

Actual spend is usually lower because the reservation assumes the full 1,800 output tokens and a full 2,000-character description; the provider's reported usage replaces it after the call.

Caveat: the in-memory fallback for rate limits and the spend cap is per serverless instance. With Upstash configured, every instance shares the same counter; the reservation is read-then-write under an in-process lock, so under true multi-instance concurrency a small overshoot is possible (bounded by the number of concurrent instances × one worst-case call). Moving the reservation to a single Redis Lua script is the first hardening step for real traffic (see §7).

## 6. What changes at 10,000 reports a day

10k reports/day is ~7 reports a minute on average with bursts — well within what Vercel functions and a small Postgres can serve, but the current single-table, per-instance design would show strain in five places.

1. **Database.** Keep Supabase Postgres, but store hot columns beside `payload` (`current_monthly`, `monthly_savings`, `pricing_date`, `line_count`, `created_at`) so internal dashboards never scan JSONB; add a `created_at` index and a retention job (e.g. delete or archive reports after 90–180 days unless they received a lead). Partition `leads` monthly once it passes a few hundred thousand rows. Reads remain one primary-key lookup; add a read replica only if reporting queries start competing with `/r/[id]`.
2. **Rate limits and the LLM cap.** Move the daily spend reservation to an atomic Upstash Lua script (`GET` + check + `INCRBYFLOAT` in one EVAL) so concurrent instances cannot overshoot; replace the fixed-window limiter with a sliding window or token bucket, and add a global per-minute LLM call ceiling (e.g. 60/min) independent of IP so rotating IPs cannot drain the $5 daily cap in the first ten minutes. Keep the hard cap in code.
3. **OG images and public reports.** A rendered report never changes, so set `Cache-Control: public, s-maxage=31536000, immutable` on `/r/[id]/opengraph-image` (and let the CDN cache the HTML with `revalidate` keyed by id) instead of regenerating PNGs on every crawler hit. Pre-warm the OG image when the report is created. Guard against crawler storms by keeping the image route free of database calls beyond the single row read, or by copying the few numbers needed (savings, spend, date) into the row or URL-safe memo at creation.
4. **Writes and email.** Persist the report, respond immediately, and queue the lead email (QStash, SQS or a Supabase Edge Function trigger) instead of awaiting Resend inside the request. Deliverability becomes the bottleneck long before compute does: verify the sending domain, add SPF/DKIM/DMARC, send alert emails in batches, and add double opt-in for the "tell me when prices drop" list.
5. **Observability and abuse.** Add structured event logging (`report_created`, `intake_attempt`, `intake_failure` by code, `lead_submitted`, `share_opened` via UTM) into an `events` table, error tracking (Sentry or equivalent), and an alert when `invalid_output` or `daily_cap` rates jump. Put Cloudflare/Vercel WAF rate rules in front of `/api/*`, cap report creation per IP per day, and add a simple admin view for leads. The static `/` and `/methodology` pages stay CDN-cached; the client bundle is already small.

If usage flattened into sustained traffic rather than bursts, the same repo can split `src/lib/engine.ts` + `catalog.ts` into a shared package used by a queue worker for bulk report generation and price-change re-runs, without touching the formulas.

## 7. Known limitations (honest list)

- Production without Supabase is not durable (per-instance memory); without Upstash the cap and rate limits are per-instance. Documented in README and `.env.example`.
- LLM input/output cost is estimated from list prices of `LLM_MODEL`; provider-side caching or batch on the intake call itself is not modelled.
- The cost engine models list prices, the documented cache-batch stacking rules, standard context windows and one flat 20% Meterline discount. It does not model retries, failed calls, evals, long-context surcharges, Gemini cache-storage fees, taxes or negotiated discounts (stated on every report and on `/methodology`).
- No authentication or revocation for share links; security relies on 72-bit unguessable ids.
- No automated end-to-end browser tests; coverage is unit tests over the engine, schema, catalog, intake runner and documentation invariants, plus a manual smoke test of every route against the local production build and the deployed URL.
