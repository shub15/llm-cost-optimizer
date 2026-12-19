# Go-to-market

## Who exactly

**Founding engineer or Head of Engineering at a seed-to-Series A B2B SaaS company (20–80 people) that has had an AI feature in production for 6–18 months.** They own the API budget, write or review the code that calls the model, and feel the invoice directly. There is no FinOps team; the same person ships features and explains gross margin to the CEO. Typical spend: **$2,000–$30,000 a month** across two to five models. Secondary user: the technical founder at pre-seed or seed (5–20 people) who still knows which model does what.

## The moment they need it

- The monthly OpenAI, Anthropic or Google invoice lands 20–40% higher than last month, or a budget alert fires mid-month.
- A provider cuts prices or ships a new generation, and they cannot tell which of their workloads should move and which must stay.
- A CFO asks what gross margin looks like if AI usage triples, and they need a defensible number before the next board meeting.

They search "reduce OpenAI API costs", "GPT vs Claude vs Gemini price comparison", "LLM cost calculator". In Slack they ask: "Has anyone actually cut their LLM bill? We're at $8k/mo and it keeps climbing."

## Where they spend time online

- **Hacker News** (Show HN, pricing threads, "we cut our LLM bill" write-ups) and **r/LocalLLaMA**, **r/ExperiencedDevs**, **r/SaaS** where self-promotion is allowed.
- **Discord and Slack:** Latent Space Discord, MLOps Community Slack, AI Engineer community, OpenAI and Anthropic developer forums.
- **X lists:** AI infrastructure and eval lists (swyx, Simon Willison, Hamel Husain, Latent Space, Artificial Analysis, the Vercel AI crowd).
- **Newsletters (free tiers):** TLDR AI, The Batch, Ben's Bites, Bytes.

## First 100 users in 30 days, no paid budget

A user is someone who completes at least one report.

**Week 1 — be useful in public (target: 30 reports).** Publish three worked teardowns on X and in Show HN / Reddit comments: the bundled Support RAG SaaS example, the AI coding agent example, and one anonymised real workload. Each shows the lever chart and share card. Answer five existing "LLM bill" threads with the actual arithmetic and a link to the matching pre-filled example.

**Week 2 — direct conversations (target: 55).** DM 40 founding engineers or heads of engineering who have posted publicly about LLM costs, model migrations or AI margins. Ask for 15 minutes to review their bill, not a demo; pre-fill a report from public information and send the link afterwards. Follow up with anyone who created a report but did not share.

**Week 3 — borrowed audiences (target: 80).** Offer five AI engineering newsletters a free data drop: "We priced 21 models across 7 providers — here are five surprises." Ask the two most engaged users to post their card.

**Week 4 — launch (target: 100+).** Product Hunt launch with the teardown, a 60-second video and a founder comment; Show HN "I built a free LLM cost estimator"; follow-ups on the best week-1 thread.

**Good week-1 numbers:** 200–300 unique visitors, 60+ completed reports (≥25% completion), 15+ share links, 8–12 emails captured (≥15% of reports), 3–5 calls booked, and two conversations with people spending over $2,000 a month. If completion is under 15%, or fewer than 5 of 60 reports show over $500 a month in savings, fix the audience or message first.

## The one channel only Meterline could use

**The Meterline invoice and routing gateway.** Meterline already bills committed-capacity spend and routes real requests for each customer. Every invoice and monthly usage email includes one click — "See what routing, caching and batch would save before you commit" — to a report pre-filled with that customer's model mix from gateway telemetry (aggregated, permissioned, no prompts). For sales prospects, the same report is the first-call asset. No newsletter or ad can see the real model mix of dozens of teams buying LLM capacity — that pre-filled report is distribution only Meterline owns, and every report is built to be shared.

The high-savings CTA (> $1,000/month) is a 30-minute call; the low-savings CTA is the price-drop alerts signup.
