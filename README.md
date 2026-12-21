# Meterline — LLM Cost Optimizer

Meterline's LLM Cost Optimizer is a free web app for founders and engineers who pay for LLM APIs and suspect their bill is higher than it needs to be. A visitor describes a workload in plain English (or enters it line by line), gets an instant, dated, deterministic cost breakdown across 7 providers and 21 models, and sees the top three cheaper options plus a lever-by-lever savings plan that never double-counts. Reports get a public share URL with a dynamic Open Graph card, large workloads are offered a call with Meterline, and small or already-lean ones are told honestly that switching is not worth it.

**Deployed URL:** _TODO — paste the live Vercel URL here after deploying (see [Deploy](#deploy))._
**Demo video:** _TODO — paste the 60–90 second walkthrough link here after recording._

## Screenshots

All five were captured from the local production build on 2026-12-20. Replace them with fresh captures from the deployed URL before submitting — the brief does not accept localhost screenshots.

| | |
|---|---|
| ![AI intake review: extracted lines, Inferred tags and warnings before anything is costed](docs/screenshots/ai-intake-review-1.jpg) | ![AI intake review: inferred fields listed per line](docs/screenshots/ai-intake-review-2.jpg) |
| AI intake → review before anything is costed | Every inferred field is tagged and editable |
| ![Results view: headline savings, KPI cards and the five-lever chart](docs/screenshots/results-view.jpg) | ![Lead capture form after a successful signup](docs/screenshots/lead-capture.jpg) |
| Results view: headline, KPIs and lever chart | Lead capture with honest email status |
| ![Public shared report page with savings and top three options](docs/screenshots/public-share-report.jpg) | |
| Public `/r/<id>` report — no email, company or role | |

> **AI intake in the screenshots:** the extraction shown was produced by a local OpenAI-compatible mock server through the real `/api/intake` code path (schema validation, budget reservation and reconciliation included), because no live LLM key was available in the build environment. No production key was used.

## Quick start

Requirements: Node.js 20.9+ (developed on Node 26.14) and npm.

```bash
npm install
cp .env.example .env.local   # optional — the app runs with no keys at all
npm run dev                  # http://localhost:3000
```

With nothing configured:

- The manual form, live results, examples and browser-persisted drafts all work.
- Plain-English intake shows as off and returns a typed `ai_disabled` message; the manual form keeps working.
- Share links are stored in `./.data/reports.json` (development only, gitignored).
- Lead signups are stored in `./.data/leads.json` and the UI says plainly that no email was sent.

Other scripts:

```bash
npm run lint         # ESLint 10 + eslint-config-next
npm run typecheck    # tsc --noEmit
npm test             # Vitest, 6 files / 71 tests
npm run build        # production build
npm run start        # serve the production build
```

## Environment variables

Every variable is optional in local development. Copy `.env.example` to `.env.local` and fill in only what you need. Nothing secret is prefixed with `NEXT_PUBLIC_`, and no key is ever sent to the browser.

| Variable | Needed for | Notes |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Production metadata, OG image URLs, share/email links | Set to the deployed origin (e.g. `https://your-app.vercel.app`) **before** building; on Vercel it falls back to `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL`, and locally to `http://localhost:3000`. |
| `LLM_API_KEY` (or `OPENAI_API_KEY`) | Plain-English intake | Any OpenAI-compatible `/chat/completions` endpoint. Leave empty to switch AI intake off. |
| `LLM_BASE_URL` | Plain-English intake | Default `https://api.openai.com/v1`. |
| `LLM_MODEL` | Plain-English intake | Default `gpt-6-luna`. Use a catalog model id/name so spend is accounted at its real price; unknown models are charged at the conservative fallback of $0.50 in / $2.00 out per 1M. |
| `LLM_JSON_MODE` | Plain-English intake | Default `true` (`response_format: { type: "json_object" }`). Set `false` only for providers that reject it. |
| `LLM_REASONING_EFFORT` | Plain-English intake (optional) | Optional `low`, `medium` or `high` for reasoning models. When unset, Groq GPT-OSS models automatically use `low` so reasoning tokens cannot exhaust `max_tokens` before JSON is emitted. |
| `LLM_DAILY_CAP_USD` | LLM spend cap | Default `1`. Hard-clamped to `[0, 5]` in code - an env value of `100` still gives a $5/day ceiling. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Durable reports + leads in production | Server-side only. Without them, production falls back to per-instance memory, so a share link can 404 after a cold start. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Shared rate limits + shared daily LLM spend across instances | Without them both use process memory (plus `.data/llm-spend.json` in dev). |
| `RESEND_API_KEY`, `EMAIL_FROM` | Transactional email | Without them leads are still stored and the UI says no email was sent. `EMAIL_FROM` defaults to `Meterline <onboarding@resend.dev>`. |
| `IP_HASH_SALT` | Privacy | Salt for the SHA-256 hash of IPs stored on leads and used as the rate-limit key. Set a random value in production. |

## Deploy

The app is a standard Next.js 16 App Router project with no custom build step, so Vercel needs no configuration beyond environment variables.

1. Push this repository to GitHub (the CI workflow in `.github/workflows/ci.yml` runs lint, type-check, tests and a production build on every push to `main`).
2. Import the repo into Vercel. Framework preset: Next.js. Build command `npm run build`.
3. Add environment variables: `NEXT_PUBLIC_APP_URL` (your production URL), `LLM_API_KEY`, `LLM_MODEL`, `LLM_DAILY_CAP_USD`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `RESEND_API_KEY`, `EMAIL_FROM`, `IP_HASH_SALT`. Redeploy after adding `NEXT_PUBLIC_APP_URL` so OG image URLs bake in the right origin.
4. Create the two Supabase tables (Table Editor or SQL editor). They are intentionally separate so a public report can never contain lead details:

```sql
create table if not exists reports (
  id text primary key,
  created_at timestamptz not null default now(),
  payload jsonb not null
);

create table if not exists leads (
  id uuid primary key,
  created_at timestamptz not null default now(),
  email text not null,
  company text not null default '',
  role text not null default '',
  spend_band text not null default '',
  report_id text not null default '',
  email_status text not null default '',
  ip_hash text not null default '',
  user_agent text
);

-- The app talks to Supabase only from the server with the service-role key,
-- so keep Row Level Security on with no public policies.
alter table reports enable row level security;
alter table leads enable row level security;
```

5. Resend: verify a sending domain (or use the onboarding sender for a quick test) and set `EMAIL_FROM`.
6. Upstash: create a Redis database and copy the REST URL and token. This makes the per-IP limits and the daily LLM cap shared across serverless instances.
7. Verify the deployment: open `/`, run a report, create a share link, check `/r/<id>` returns `og:image` and `twitter:image` pointing at your real domain, submit a lead, and check the row appears in Supabase.

> **Without Supabase, production is not durable.** Reports and leads then live in process memory on each serverless instance. The code does this deliberately so the app boots with zero configuration, but a real deployment must set the Supabase variables. Rate limits and the LLM cap are also only truly global when Upstash is configured.

## Decisions

Six trade-offs, why they were made, and what they cost.

1. **The LLM only parses text; all arithmetic is deterministic code.** The model extracts workload lines from a description, and a Zod schema plus catalog lookup validates every field before the user sees it. Cost, recommended models, lever order and savings come from pure TypeScript with no network or model call (`src/lib/engine.ts`). This is slower to build than asking a model for an estimate, but it makes every number reproducible, testable and defensible in front of an engineer, and it lets the tool work with AI completely off.
2. **Right-size at list price first, then apply caching, batch and routing on the model that stays, and Meterline's 20% last.** Choosing the replacement model at list price stops a cheaper model with weak caching from losing to a dearer model with generous caching; it also makes the recommendation explainable ("cheapest Capable-tier model that clears your bar"). Each later lever is computed on the spend the previous one leaves, so the five lever amounts add up exactly to current minus optimised — proven by a test that sums them. The cost is that the swap ignores cache/batch interactions; for a model with no cache pricing, caching is honestly shown as $0.
3. **A single report row stores the workload lines and the frozen result as JSONB, in a table separate from leads.** A report is an immutable snapshot stamped with the pricing date, so there is nothing to join at read time and `/r/[id]` is one indexed lookup. Leads live in their own table with only an optional report id, which makes "email and company never appear on the public page" a structural guarantee rather than a filtering step. The cost is that a price update does not retroactively recompute old reports — on purpose — and reporting over report contents needs JSONB queries.
4. **The browser computes instantly; the server recomputes on share.** Typing in the form re-runs the deterministic engine locally, so results feel live and cost no API calls. When a visitor asks for a share link, the server validates the lines with Zod and calls `computeReport` again before storing; the client never supplies savings. That duplicates an entry point but keeps the calculator free and fast while keeping public reports trustworthy.
5. **Graceful degradation with zero required configuration.** Every integration (LLM, Supabase, Upstash, Resend) is optional and each says honestly what it did or did not do (typed error codes, `emailSent: false`, "not configured" copy). This made local development and review trivial and keeps the estimator usable no matter what breaks upstream. The cost is that production without Supabase or Upstash is weaker than it looks, so both are documented as required for a real deployment rather than hidden behind a crash.
6. **Conservatively refuse to stack discounts where a provider does not document it.** Groq says its batch discount does not stack with prompt caching and Mistral does not document stacking, so batch is only used where it beats the cached sync price; Together AI per-model batch rates and Qwen3.5 9B caching are not verified, so neither is counted. This understates savings on purpose: a tool that over-promises savings loses trust the first time an invoice arrives.

## What's in the repository

| File | What it is |
|---|---|
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | System diagram, data flow, stack rationale, LLM cost/latency bounds, scaling to 10k reports/day |
| [`BUILD_LOG.md`](BUILD_LOG.md) | Six dated entries, assumptions and open items |
| [`RETRO.md`](RETRO.md) | Hardest bug, reversed decision, prompt evolution, AI tool use, self-ratings |
| [`TESTS.md`](TESTS.md) | Every test file and test case, how to run them |
| [`PRICING_SOURCES.md`](PRICING_SOURCES.md) | Every catalog price with official URL and check date |
| [`MODEL_TIERS.md`](MODEL_TIERS.md) | Quality tier per model per task, with sources and judgment notes |
| [`PROMPTS.md`](PROMPTS.md) | Full intake prompt, output schema, rationale, what did not work |
| [`GTM.md`](GTM.md) · [`UNIT_ECONOMICS.md`](UNIT_ECONOMICS.md) · [`METRICS.md`](METRICS.md) | Go-to-market, unit math, North Star and input metrics |
| [`LANDING_COPY.md`](LANDING_COPY.md) | Hero copy, CTA, mocked social proof, FAQ |
| [`CUSTOMER_CONVERSATIONS.md`](CUSTOMER_CONVERSATIONS.md) | Interview notes — **must be completed from three real conversations before submitting** |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Lint, type-check, test and build on pushes to `main` |
