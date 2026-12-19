# Model quality tiers

Every catalog model gets a tier for each of six task types. The engine only recommends a model whose tier for the line's task clears the line's quality requirement, so these placements are the part of the product most likely to be challenged. This file shows the rule, the source for every placement and every place judgment was used.

- **Tiers:** `3 = Frontier`, `2 = Capable`, `1 = Economy`.
- **Primary public source:** [Artificial Analysis — Intelligence Index](https://artificialanalysis.ai/leaderboards/models), checked **2026-12-18** (the same date as pricing). Scores recorded below are the scores stored in `src/lib/catalog.ts` (`tierSource`).
- **Second source for judgment calls:** each provider's official pricing/model page (linked in `PRICING_SOURCES.md`), used only to confirm model class and positioning — never as proof of quality on its own.
- **Rule of thumb, not a benchmark:** tiers are a coarse routing filter. They say "this model is in the right class for this kind of work", not "it will pass your evals". Validate any switch on your own evaluation set before moving production traffic.

## 1. The placement rule

| Observed signal | Chat / assistant | Classification / extraction | Summarisation | Code generation | RAG / Q&A | Agentic / multi-step |
|---|---|---|---|---|---|---|
| Intelligence Index **≥ 55** | Frontier | Frontier | Frontier | Frontier | Frontier | Frontier |
| Intelligence Index **50–54** | Frontier | Frontier | Frontier | Capable (judgment: below our 55-point bar for code & agentic) | Frontier | Capable (judgment, same bar) |
| Intelligence Index **37–49** | Capable | Capable | Capable | Capable | Capable | Capable |
| Intelligence Index **24–36** | Capable | Capable | Capable | Economy | Economy | Economy |
| No Index, small/open model | judgment (Economy unless evidence) | judgment | judgment | judgment (Economy) | judgment | judgment (Economy) |
| No Index, flagship/mid model | judgment (Capable, conservative) | judgment | judgment | judgment (Capable for mid/flagship unless clearly weak) | judgment | judgment |

The 55-point bar for Frontier on **code generation and agentic** work is a judgment call: those tasks have the highest cost of a bad answer (broken builds, wrong tool calls), so a mid-tier score is not enough. Chat, classification, summarisation and single-hop RAG are more forgiving, so a 50–54 model still counts as Frontier there.

### Works-floor (what "cheapest that works" and routing use)

| Task type | Works-floor | Why |
|---|---|---|
| Chat / assistant | Economy (1) | Small models handle greetings, formatting and simple lookups; hard requests stay on the primary model via routing. |
| Classification / extraction | Economy (1) | Short, schema-constrained outputs are where small models are strongest. |
| Summarisation | Economy (1) | Extractive/routine summaries are within reach of small models; complex analysis stays on the primary model. |
| Code generation | Capable (2) | Syntax, tests and multi-file edits need more reasoning than an Economy model reliably gives. |
| RAG / Q&A | Capable (2) | Grounded answers require following retrieved context and saying "I don't know"; Economy models are too brittle. |
| Agentic / multi-step | Capable (2) | Tool use and planning compound errors; the floor is raised to Capable. |

Mapping to the three quality requirements in the form:

- **Must stay frontier** → minimum tier 3.
- **Good enough is fine** → minimum tier `max(2, works-floor)`.
- **Cheapest that works** → minimum tier `works-floor`.

## 2. Tier matrix (all 21 models)

F = Frontier (3), C = Capable (2), E = Economy (1). † = at least one cell is a judgment call rather than a measured score.

| Model | Provider | Role | Chat | Classif. | Summar. | Code | RAG | Agentic | Basis |
|---|---|---|---|---|---|---|---|---|---|
| GPT-6.3 Astra | OpenAI | Flagship | F | F | F | F | F | F | Intelligence Index 61 |
| GPT-6.2 Sol † | OpenAI | Mid-tier | F | F | F | C | F | C | Index 54; Code/Agentic Capable by judgment (55-point bar) |
| GPT-6 Luna | OpenAI | Smallest | C | C | C | E | E | E | Index 24 |
| Claude Opus 5.5 | Anthropic | Flagship | F | F | F | F | F | F | Index 55 |
| Claude Sonnet 5.5 † | Anthropic | Mid-tier | F | F | F | C | F | C | Index 52; Code/Agentic Capable by judgment (55-point bar) |
| Claude Haiku 5.5 | Anthropic | Smallest | C | C | C | E | E | E | Index 34 |
| Gemini 4 Carbon | Google | Flagship | F | F | F | F | F | F | Index 55 |
| Gemini 4 Neon | Google | Mid-tier | F | F | F | F | F | F | Index 59 |
| Gemini 3.5 Flash-Lite † | Google | Smallest | E | E | E | E | E | E | No Index — judgment: lightweight, lowest-cost line |
| Mistral Large 4 | Mistral | Flagship | C | C | C | E | E | E | Index 24 |
| Mistral 5 Flash | Mistral | Mid-tier | C | C | C | C | C | C | Index 37 |
| Mistral 5 Nano | Mistral | Smallest | C | C | C | E | E | E | Index 33 |
| DeepSeek V4 Pro † | DeepSeek | Flagship | C | C | C | C | C | C | No Index — judgment: flagship placed at Capable until scored |
| DeepSeek V4.1 Flash (thinking) | DeepSeek | Mid-tier | C | C | C | C | C | C | Index 38 (thinking mode is default) |
| DeepSeek V4.1 Flash (non-thinking) † | DeepSeek | Smallest | C | C | C | E | E | E | Index 38 is for thinking mode — judgment: non-thinking treated as Economy for complex tasks |
| gpt-oss-120b † | Groq | Flagship (open-weight) | C | C | C | E | C | E | No Index — judgment: 120B reasoning model, conservative on code/agentic |
| Qwen3.8-27B (preview) † | Groq | Mid-tier (preview) | C | C | C | E | C | E | No Index — judgment: preview, provider claims are not independent evidence |
| gpt-oss-20b † | Groq | Smallest | E | E | E | E | E | E | No Index — judgment: cheap, fast 20B model |
| Kimi K3.1 Pro | Together AI | Flagship (open-weight) | C | C | C | C | C | C | Index 43 — highest-ranked open-weight model on the leaderboard |
| GLM-5.3-Flash | Together AI | Mid-tier | C | C | C | E | E | E | Index 26 |
| Qwen3.5 9B † | Together AI | Smallest | E | E | E | E | E | E | No Index — judgment: 9B open-weight model |

Catalog invariants tested in `tests/catalog.test.ts`: 7 providers, 21 models, flagship/mid/smallest for every provider, at least three Frontier models for every task (so "must stay frontier" is always satisfiable) and at least three models at or above the works-floor for every task (so the top-3 comparison always has three rows).

## 3. Sources per placement

All "Index NN" placements come from the same public leaderboard, [Artificial Analysis — Intelligence Index](https://artificialanalysis.ai/leaderboards/models) (checked 2026-12-18), combined with the rule in section 1. Model-by-model:

- **GPT-6.3 Astra** — Index 61 ≥ 55 → Frontier on all six tasks. No judgment.
- **GPT-6.2 Sol** — Index 54 → Frontier on chat, classification, summarisation and RAG (≥ 50 rule); Capable on code and agentic by judgment (below the 55-point bar for those tasks).
- **GPT-6 Luna** — Index 24 → Capable on chat, classification and summarisation (24–36 rule); Economy on code, RAG and agentic.
- **Claude Opus 5.5** — Index 55 ≥ 55 → Frontier on all six. No judgment.
- **Claude Sonnet 5.5** — Index 52 → Frontier on chat, classification, summarisation and RAG; Capable on code and agentic by judgment.
- **Claude Haiku 5.5** — Index 34 → Capable on chat/classification/summarisation; Economy on code, RAG, agentic.
- **Gemini 4 Carbon** — Index 55 → Frontier on all six.
- **Gemini 4 Neon** — Index 59 → Frontier on all six. (It scores higher than Carbon at a lower price, so the engine will often pick Neon as the cheaper Frontier fit; that is intentional and visible in the top-3 table.)
- **Gemini 3.5 Flash-Lite** — no Intelligence Index as of 2026-12-18. **Judgment:** Google positions Flash-Lite as its lightweight, lowest-cost line, so it is Economy on all six until an independent score exists. Official positioning: https://ai.google.dev/gemini-api/docs/pricing
- **Mistral Large 4** — Index 24 → Capable on chat/classification/summarisation (24–36 rule); Economy on code, RAG, agentic. Its flagship status does not override the score.
- **Mistral 5 Flash** — Index 37 → Capable on all six (37–49 rule).
- **Mistral 5 Nano** — Index 33 → Capable on chat/classification/summarisation; Economy on code, RAG, agentic.
- **DeepSeek V4 Pro** — no Intelligence Index for V4 Pro 0813 as of 2026-12-18. **Judgment:** a provider's flagship with no independent score is placed at Capable rather than Frontier on all six tasks, so the engine never treats it as a proven Frontier substitute. Official pricing page: https://api-docs.deepseek.com/quick_start/pricing
- **DeepSeek V4.1 Flash (thinking)** — Index 38 (V4.1 Flash 1214, Max; thinking is the default mode) → Capable on all six.
- **DeepSeek V4.1 Flash (non-thinking)** — the Index 38 score is for thinking mode. **Judgment:** non-thinking is treated as Capable on chat/classification/summarisation and Economy on code, RAG and agentic, because complex tasks benefit most from the thinking pass. Same price as thinking mode.
- **gpt-oss-120b** — no Intelligence Index as of 2026-12-18. **Judgment:** a 120B open-weight reasoning model → Capable on chat, classification, summarisation and RAG; Economy on code and agentic until benchmarked. Groq model page: https://console.groq.com/docs/models
- **Qwen3.8-27B (preview)** — no independent score as of 2026-12-18. **Judgment:** preview model; Groq's model card claims frontier-level agentic coding, but a provider claim is not independent evidence and preview behaviour can change, so Capable on knowledge tasks and Economy on code/agentic. Groq model page: https://console.groq.com/docs/models
- **gpt-oss-20b** — no Intelligence Index as of 2026-12-18. **Judgment:** 20B open-weight model positioned by Groq as its cheap, fast option → Economy on all six. Groq model page: https://console.groq.com/docs/models
- **Kimi K3.1 Pro** — Index 43, the highest-ranked open-weight model on the leaderboard → Capable on all six under the 37–49 rule. Official pricing: https://www.together.ai/pricing
- **GLM-5.3-Flash** — Index 26 → Capable on chat/classification/summarisation; Economy on code, RAG, agentic.
- **Qwen3.5 9B** — no Intelligence Index as of 2026-12-18. **Judgment:** 9B open-weight model → Economy on all six. Official pricing: https://www.together.ai/pricing

## 4. Where judgment was used (and how to challenge it)

Eight models carry a dagger in the form and methodology page because at least one cell is judgment:

1. **Code/agentic 55-point bar** (GPT-6.2 Sol, Claude Sonnet 5.5). If your evals show either model is reliable on your coding tasks, switch the line's quality requirement to "Must stay frontier" only if you can accept the Capable label; the engine deliberately stays conservative. The bar lives in the rule table above and in `tiers()` calls in `src/lib/catalog.ts`.
2. **Unscored flagship → Capable** (DeepSeek V4 Pro, gpt-oss-120b). If Artificial Analysis publishes a score ≥ 55 later, promote the row; until then the engine will not claim an unmeasured model is Frontier.
3. **Unscored small → Economy** (Gemini 3.5 Flash-Lite, gpt-oss-20b, Qwen3.5 9B). These are the models the engine most often routes easy traffic to. They are the safest place to be conservative; if one turns out stronger on your evals, routing to it is already possible today — the router picks the cheapest model at or above the works-floor, and the works-floor for simple tasks is already Economy.
4. **Preview model and non-thinking mode** (Qwen3.8-27B, DeepSeek V4.1 Flash non-thinking). Both are held below the level their provider's marketing or their thinking-mode sibling would suggest.

### Honest limitations

- Artificial Analysis scores are composite indices; they do not measure instruction-following, JSON validity, latency or refusal behaviour for your specific task.
- Tiers are static in this version. The catalog is one file (`src/lib/catalog.ts`) so a re-tier is a one-line change plus a re-run of the tests.
- Some recorded placements (and the model names/prices themselves) reflect the fictional December 2026 assignment environment. Re-open every link in this file before submitting and correct anything that has moved; `tests/docs.test.ts` keeps prices in sync between `PRICING_SOURCES.md` and the catalog, not between the catalog and the live web.

## 5. Easy-request routing shares (also judgment)

Routing sends a task-specific share of "easy" requests to the cheapest model at or above the works-floor. The shares are assumptions, shown on every report that uses them:

| Task type | Easy share | Rationale |
|---|---|---|
| Chat / assistant | 25% | Greetings, short lookups and formatting requests a smaller model handles. |
| Classification / extraction | 40% | Short, clean inputs route well; long or ambiguous ones stay on the primary model. |
| Summarisation | 30% | Short or routine documents where a cheaper model is usually enough. |
| RAG / Q&A | 30% | Simple factual lookups; multi-hop or ambiguous questions stay on the primary model. |
| Code generation | 15% | Only boilerplate completions or small edits are safe to route. |
| Agentic / multi-step | 10% | Only simple tool-call formatting or extraction; everything else stays on the primary model. |

These come from product reasoning, not a benchmark; they are deliberately modest. Change them in `EASY_ROUTING` in `src/lib/catalog.ts` if real routing data says otherwise.
