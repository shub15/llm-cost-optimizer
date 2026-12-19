# Pricing sources

Every price used by the cost engine, with the official page it was read from and the date it was checked. All prices are **USD per 1,000,000 tokens**, standard (non-batch) list prices unless stated.

- **Checked:** 2026-12-18 (also stored as `PRICES_CHECKED_DATE` in `src/lib/catalog.ts`; every report prints the date).
- **Catalog:** 7 providers, 21 models. Each provider has a flagship, a mid-tier and a smallest model.
- **Verification:** `tests/docs.test.ts` parses the lines below and fails if any price, cache price or URL drifts from `src/lib/catalog.ts`. If you change a price in the catalog, change it here too.
- **What "write" means:** the price paid on the share of cached-prefix tokens that miss the cache (or the provider's explicit cache-write price where one exists). The engine assumes a 90% cache-hit rate, so the blended cached-input rate is `0.9 × read + 0.1 × write`.
- **Not modelled:** long-context price tiers (Anthropic prompts above 100K/200K tokens, OpenAI above 272K, Gemini above 200K), Gemini explicit cache storage ($1.00 per 1M tokens/hour), taxes, negotiated enterprise discounts and free tiers.

If a provider changes a price, update `src/lib/catalog.ts`, this file and `PRICES_CHECKED_DATE`, then run `npm test`.

## OpenAI

Official pricing page: https://platform.openai.com/docs/pricing

### GPT-6.3 Astra (flagship)
- GPT-6.3 Astra: input $8.00 / output $40.00 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-18
- Prompt caching: write $10.00 / read $0.40 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-18
- Batch / off-peak: 50% off input, output and cached input; stacks with prompt caching — https://platform.openai.com/docs/pricing — checked 2026-12-18

### GPT-6.2 Sol (mid-tier)
- GPT-6.2 Sol: input $2.00 / output $10.00 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-18
- Prompt caching: write $2.50 / read $0.10 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-18
- Batch / off-peak: 50% off input, output and cached input; stacks with prompt caching — https://platform.openai.com/docs/pricing — checked 2026-12-18

### GPT-6 Luna (smallest)
- GPT-6 Luna: input $0.10 / output $0.50 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-18
- Prompt caching: write $0.125 / read $0.01 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-18
- Batch / off-peak: 50% off input, output and cached input; stacks with prompt caching — https://platform.openai.com/docs/pricing — checked 2026-12-18

## Anthropic

Official pricing page: https://platform.claude.com/docs/en/about-claude/pricing

Cache-hit price is 5% of input; 5-minute cache writes cost 1.25× input. Prices shown are for prompts up to 100K tokens on Haiku 5.5 and within the standard context window otherwise.

### Claude Opus 5.5 (flagship)
- Claude Opus 5.5: input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Prompt caching: write $5.00 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Batch / off-peak: 50% off input and output; caching stacks (we also discount cache writes by 50% in batch, which the page does not spell out) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18

### Claude Sonnet 5.5 (mid-tier)
- Claude Sonnet 5.5: input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Prompt caching: write $2.50 / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Batch / off-peak: 50% off input and output; caching stacks (cache writes discounted 50% by us) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18

### Claude Haiku 5.5 (smallest)
- Claude Haiku 5.5: input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Prompt caching: write $0.125 / read $0.01 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Batch / off-peak: 50% off input and output; caching stacks (cache writes discounted 50% by us) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18

## Google Gemini

Official pricing page: https://ai.google.dev/gemini-api/docs/pricing

Implicit context caching: cached input is roughly 5–10% of the input price and there is no cache-write fee today (Google lists 1.25× writes from 2027-01-12; the engine charges the input price on the 10% of cached tokens assumed to miss). Explicit cache storage ($1.00 per 1M tokens/hour) is not modelled.

### Gemini 4 Carbon (flagship)
- Gemini 4 Carbon: input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Prompt caching: write $4.00 / read $0.20 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Batch / off-peak: 50% off input, output and cached input; stacks with context caching — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18

### Gemini 4 Neon (mid-tier)
- Gemini 4 Neon: input $3.00 / output $15.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Prompt caching: write $3.00 / read $0.15 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Batch / off-peak: 50% off input, output and cached input; stacks with context caching — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18

### Gemini 3.5 Flash-Lite (smallest)
- Gemini 3.5 Flash-Lite: input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Prompt caching: write $0.30 / read $0.03 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Batch / off-peak: 50% off input, output and cached input; stacks with context caching — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18

## Mistral

Official pricing page: https://docs.mistral.ai/inference/pricing
Prompt caching docs: https://docs.mistral.ai/inference/conversations/advanced/prompt-caching

Cached input is ~88–90% cheaper than input with no separate cache-write fee listed, so misses pay the input price. Batch processing is 50% off; Mistral does not document whether caching stacks with batch, so the engine does **not** stack them (the batch share is priced at 50% of standard input/output and is used only where that beats the cached sync price — a conservative choice).

### Mistral Large 4 (flagship)
- Mistral Large 4: input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-18
- Prompt caching: write $0.70 / read $0.07 per 1M tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-18
- Batch / off-peak: 50% off; does not stack with prompt caching in our model — https://docs.mistral.ai/inference/pricing — checked 2026-12-18

### Mistral 5 Flash (mid-tier)
- Mistral 5 Flash: input $0.21 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-18
- Prompt caching: write $0.21 / read $0.025 per 1M tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-18
- Batch / off-peak: 50% off; does not stack with prompt caching in our model — https://docs.mistral.ai/inference/pricing — checked 2026-12-18

### Mistral 5 Nano (smallest)
- Mistral 5 Nano: input $0.105 / output $0.30 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-18
- Prompt caching: write $0.105 / read $0.0125 per 1M tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-18
- Batch / off-peak: 50% off; does not stack with prompt caching in our model — https://docs.mistral.ai/inference/pricing — checked 2026-12-18

## DeepSeek

Official pricing page: https://api-docs.deepseek.com/quick_start/pricing

Prices below are peak prices. Off-peak hours (all hours outside 01:00–04:00 and 06:00–10:00 UTC Mon–Fri) are 50% off input, output and cache-hit prices; the engine models this as the batch/off-peak lever with caching stacked (cached tokens are charged at the cache-hit rate, then halved off-peak). DeepSeek has no batch API.

### DeepSeek V4 Pro (flagship)
- DeepSeek V4 Pro: input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Prompt caching: write $1.32 / read $0.044 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Batch / off-peak: 50% off-peak on input, output and cache-hit prices; stacks with caching; no batch API — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18

### DeepSeek V4.1 Flash (thinking) — mid-tier
- DeepSeek V4.1 Flash (thinking): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Prompt caching: write $0.30 / read $0.006 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Batch / off-peak: 50% off-peak on input, output and cache-hit prices; stacks with caching; no batch API — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18

### DeepSeek V4.1 Flash (non-thinking) — smallest
- DeepSeek V4.1 Flash (non-thinking): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Prompt caching: write $0.30 / read $0.006 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Batch / off-peak: 50% off-peak on input, output and cache-hit prices; stacks with caching; no batch API — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18

The pricing page lists V4.1 Flash as one model with thinking (default) and non-thinking modes at the same price. We list the non-thinking mode as a separate "smallest" entry so DeepSeek has a flagship, mid-tier and smallest catalog row; engine prices are identical for both.

## Groq

Official model pricing: https://console.groq.com/docs/models
Prompt caching docs: https://console.groq.com/docs/prompt-caching
Batch docs: https://console.groq.com/docs/batch

Automatic prompt caching is billed at 50% of the input price with no extra fees. Batch is 50% off with a 24-hour to 7-day window and explicitly does **not** stack with prompt caching; the engine prices the batchable share at 50% of standard input/output and uses it only where that beats the cached sync path. Together with Mistral, this is the second provider where the non-stacking rule matters in the math.

### gpt-oss-120b (flagship)
- gpt-oss-120b: input $0.33 / output $0.71 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-18
- Prompt caching: write $0.33 / read $0.165 per 1M tokens — https://console.groq.com/docs/prompt-caching — checked 2026-12-18
- Batch / off-peak: 50% off; does not stack with prompt caching — https://console.groq.com/docs/batch — checked 2026-12-18

### Qwen3.8-27B (preview) — mid-tier
- Qwen3.8-27B (preview): input $0.80 / output $4.00 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-18
- Prompt caching: not offered (no cached-input price listed for this preview model) — https://console.groq.com/docs/prompt-caching — checked 2026-12-18
- Batch / off-peak: not modelled (no verified batch or caching rate for this preview model) — https://console.groq.com/docs/models — checked 2026-12-18

### gpt-oss-20b (smallest)
- gpt-oss-20b: input $0.17 / output $0.36 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-18
- Prompt caching: write $0.17 / read $0.085 per 1M tokens — https://console.groq.com/docs/prompt-caching — checked 2026-12-18
- Batch / off-peak: 50% off; does not stack with prompt caching — https://console.groq.com/docs/batch — checked 2026-12-18

## Together AI

Official pricing page: https://www.together.ai/pricing

Serverless prompt caching is listed for selected models. Batch API discounts exist for selected models but per-model batch rates were not verified on the pricing page, so **no batch saving is counted for Together lines** (conservative). Qwen3.5 9B has no cached-input price listed, so no caching saving is counted for it.

### Kimi K3.1 Pro (flagship)
- Kimi K3.1 Pro: input $2.00 / output $10.00 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- Prompt caching: write $2.00 / read $0.20 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- Batch / off-peak: not modelled (per-model batch rates not verified) — https://www.together.ai/pricing — checked 2026-12-18

### GLM-5.3-Flash (mid-tier)
- GLM-5.3-Flash: input $0.15 / output $0.50 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- Prompt caching: write $0.15 / read $0.03 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- Batch / off-peak: not modelled (per-model batch rates not verified) — https://www.together.ai/pricing — checked 2026-12-18

### Qwen3.5 9B (smallest)
- Qwen3.5 9B: input $0.17 / output $0.25 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- Prompt caching: not offered (no cached-input price listed) — https://www.together.ai/pricing — checked 2026-12-18
- Batch / off-peak: not modelled (no batch or caching rate verified) — https://www.together.ai/pricing — checked 2026-12-18

## Meterline committed capacity (not a list price)

- **Assumption:** flat 20% off whatever spend remains after right-sizing, caching, batch/off-peak and routing — applied last, with no term length, minimum volume or usage commitment modelled. It is the only non-list price in the engine. Stated in `src/lib/engine.ts` (`COMMITMENT_DISCOUNT = 0.2`), on every report and on `/methodology#commitment`.
