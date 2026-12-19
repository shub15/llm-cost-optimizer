# Build log

Six days, one entry per day. Days 1–6 run from 2026-12-19 to 2026-12-24. Entries for days that have not happened yet are left at `Hours worked: 0` on purpose — they must be filled in after the day is actually worked, alongside the matching commit, screenshots, video or conversations.

## Day 1 — 2026-12-19
**Hours worked:** 2
**Shipped today:** Read the brief end to end and made the product calls before writing code: name (Meterline — LLM Cost Optimizer, with the estimator itself always called "the estimator"), 7 providers / 21 models with flagship + mid-tier + smallest each, prices checked 2026-12-18, and the tier matrix sourced to Artificial Analysis where a score exists and labelled as judgment where it does not. Built the full MVP in one AI-assisted session: `src/lib/catalog.ts` (prices, cache/batch rules, tiers, routing shares, alias resolution), `src/lib/engine.ts` (five levers in fixed order, top-3 options, reasons, advice states), `src/lib/schema.ts` (Zod schemas for workload payloads, leads and LLM output), plain-English intake with typed failures and a review-before-costing panel, localStorage drafts through `useSyncExternalStore`, line editor, results view with headline/KPI/lever chart/top-3 table, share links with server-side recompute, public `/r/[id]` page with dynamic OG and Twitter images, `/methodology`, lead capture with rate limits, honeypot, Resend email and Supabase-or-local storage, plus `.env.example` and a CI workflow. The code landed in two feature commits — `feat: scaffold Next.js app and add deterministic cost engine, catalog, intake schemas` and `feat: add estimator UI, public report pages, dynamic OG images and backend routes` — followed in the same session by `fix: align provider caching summaries with checked pricing sources`, `ci: add GitHub Actions workflow for lint, typecheck, tests and build`, `docs: add pricing sources, tier matrix, prompts and submission docs`, and `test: cover editable helpers, intake guards and documentation invariants`. Wrote the submission package: `PRICING_SOURCES.md` (every price with its official URL and check date), `MODEL_TIERS.md`, `PROMPTS.md`, `README.md`, `ARCHITECTURE.md`, `RETRO.md`, `TESTS.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, `METRICS.md`, an honest pending template for `CUSTOMER_CONVERSATIONS.md`, `.env.example` and `docs/screenshots/` (five local captures). Tests: 68 across 6 files (engine, intake schema, intake runner with a mocked provider, catalog invariants, editable helpers, and documentation invariants that fail if `PRICING_SOURCES.md`, `MODEL_TIERS.md` or the required formats drift from the code) all passing; `tsc --noEmit` and `eslint .` clean; `next build` succeeds. Local production smoke test checked `/`, `/methodology`, `/r/<id>`, OG/Twitter PNGs, 404, report creation, lead validation, email-not-configured honesty, honeypot and rate-limit 429s. Local Lighthouse (mobile, production build) scored 97/100/100/100 on `/`, 99/100/100/100 on a shared report and 97/100/100/100 on `/methodology`.
**Learned:** The hardest part was not the math but keeping three trust boundaries honest: the LLM's JSON is untrusted until Zod and catalog lookup pass; the browser can compute instantly but the server must recompute before anything gets a public URL; leads must never share a row or payload with a report. Next.js 16 specifics cost real time (async `params`, colocated `opengraph-image.tsx` being overridden if `generateMetadata` sets `openGraph.images`, the `react-hooks/set-state-in-effect` lint rule pushing the draft store to `useSyncExternalStore`). Assumptions made instead of asking questions: pricing date fixed at 2026-12-18; DeepSeek's non-thinking mode listed as a separate "smallest" row at the same price because the API only has two models; 90% cache-hit rate; Meterline's 20% applied last, flat, with no term or minimum; routing shares modest and shown on every report; daily LLM cap default $1, hard-clamped to $5. Also learned that the AI intake flow could only be exercised end to end through a local OpenAI-compatible mock, not a live provider key.
**Stuck on:** Nothing in the code. Blocked on things that need the candidate's own accounts and presence: no live LLM key, Resend, Supabase, Upstash or Vercel credentials in the build environment, so deployment, real email delivery, durable storage and the live-LLM smoke test are still to do. Three real customer conversations have not been conducted yet, so `CUSTOMER_CONVERSATIONS.md` is a clearly-labelled empty template, not invented notes. Git history currently has six commits, all on 2026-12-19, so the five-distinct-days rule is not met yet and cannot be met honestly without working on later days.
**Tomorrow:** Deploy to Vercel with `NEXT_PUBLIC_APP_URL` set; create the Supabase tables and Upstash database; add a real `LLM_API_KEY` and test intake against a real provider; send one real lead email through Resend; re-run Lighthouse on the deployed URL; replace the local screenshots and record the demo video; start booking the three customer conversations.

## Day 2 — 2026-12-20
**Hours worked:** 0
**Shipped today:** No work logged yet — this day has not happened at the time of writing. Planned: deployment, real env vars, deployed-URL Lighthouse run, 3+ deployed screenshots, demo video, first customer conversation, and the commits that go with them (expected `chore: deploy to Vercel with production env`, `docs: add deployed screenshots and demo video`).
**Learned:** To be filled in after the day.
**Stuck on:** Not started.
**Tomorrow:** To be planned after Day 2.

## Day 3 — 2026-12-21
**Hours worked:** 0
**Shipped today:** No work logged yet — this day has not happened at the time of writing. Planned: customer conversation 2, fixes that come out of the first two conversations, a real-LLM intake pass on five messy descriptions, and the matching commits.
**Learned:** To be filled in after the day.
**Stuck on:** Not started.
**Tomorrow:** To be planned after Day 3.

## Day 4 — 2026-12-22
**Hours worked:** 0
**Shipped today:** No work logged yet — this day has not happened at the time of writing. Planned: customer conversation 3, write the real `CUSTOMER_CONVERSATIONS.md` from notes, update GTM/UNIT_ECONOMICS assumptions with what was heard, and the matching commits.
**Learned:** To be filled in after the day.
**Stuck on:** Not started.
**Tomorrow:** To be planned after Day 4.

## Day 5 — 2026-12-23
**Hours worked:** 0
**Shipped today:** No work logged yet — this day has not happened at the time of writing. Planned: polish from the conversations, rerun tests and CI on `main`, check the deployed OG cards on X/Twitter and LinkedIn, accessibility pass with a screen reader and keyboard only.
**Learned:** To be filled in after the day.
**Stuck on:** Not started.
**Tomorrow:** To be planned after Day 5.

## Day 6 — 2026-12-24
**Hours worked:** 0
**Shipped today:** No work logged yet — this day has not happened at the time of writing. Planned: final read-through of every required root file, confirm the latest commit shows green CI, verify pricing links one last time, submit the Google Form before 11:59 PM IST.
**Learned:** To be filled in after the day.
**Stuck on:** Not started.
**Tomorrow:** Submission.

## Assumptions recorded during the week

1. **Pricing date and scope.** Prices are recorded as checked on 2026-12-18 (also `PRICES_CHECKED_DATE` in `src/lib/catalog.ts`) and printed on every report. Catalog is 7 providers × flagship / mid-tier / smallest = 21 models: OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq (open-weight on a hosted provider) and Together AI.
2. **DeepSeek's smallest row.** DeepSeek's API lists two models; V4.1 Flash has a thinking (default) and non-thinking mode at the same price. Non-thinking is listed as a separate "smallest" entry so DeepSeek has three size classes, with its lower tiers flagged as judgment.
3. **Tier rule.** Artificial Analysis Intelligence Index (checked 2026-12-18) drives placements: ≥55 Frontier everywhere; 50–54 Frontier except code and agentic, which need 55 by judgment; 37–49 Capable; 24–36 Capable on simple tasks and Economy on code/RAG/agentic. Models without an index get a documented, conservative judgment.
4. **Works-floor and routing.** "Cheapest that works" means Economy for chat, classification and summarisation, and Capable for RAG, code and agentic. Routing assumes the easy share is 25% / 40% / 30% / 30% / 15% / 10% for chat / classification / summarisation / RAG / code / agentic respectively.
5. **Cache hit rate.** 90% of repeated-prefix tokens hit the cache and 10% pay the cache-write or cache-miss price. Output tokens are never cached.
6. **Batch and off-peak stacking.** Stacking follows each provider's documentation; where stacking is undocumented or the discount is unavailable (Mistral, Groq, Together AI batch, Qwen3.5 9B caching, Groq Qwen preview), the engine counts nothing rather than guess.
7. **Meterline committed capacity.** Flat 20% off whatever spend remains after right-sizing, caching, batch and routing; applied last; no term length, minimum volume or usage commitment is modelled. It is the only non-list price in the engine and is labelled an assumption wherever it appears.
8. **LLM intake.** Any OpenAI-compatible endpoint; default model `gpt-6-luna`; max 2,000 input characters; `max_tokens: 900`; 20 s timeout; temperature 0.1; JSON mode on by default. A missing or failed call disables intake only — the deterministic estimator and manual form never depend on AI.
9. **Spend safety.** Daily LLM cap defaults to $1 and is clamped in code to at most $5, keyed by UTC day. Unknown intake models are charged at a conservative $0.50 / $2.00 per 1M tokens. A reservation is taken before each call and reconciled to reported usage afterwards (kept on timeout, refunded on HTTP/transport errors).
10. **Storage and limits.** Supabase REST for reports and leads (two separate tables) when configured; otherwise JSON files under `./.data` in development and per-instance memory in production. Upstash REST for shared rate limits and spend when configured; otherwise per-instance memory. Production is only durable and globally rate-limited with both configured — stated in README, `.env.example` and ARCHITECTURE.
11. **Email.** Resend when `RESEND_API_KEY` is set; otherwise leads are stored and the UI says plainly that no email was sent.
12. **Single-session build and local-only artifacts.** The code was written in one AI-assisted session on 2026-12-19. Local Lighthouse numbers in this log come from the production build on `http://localhost:3123`, not the deployed URL. Screenshots in `docs/screenshots/` are local captures and the AI extraction shown in them came from a local OpenAI-compatible mock through the real `/api/intake` path. The deployed URL, demo video and three real customer conversations are still to be added by the candidate; nothing is fabricated in their place.
