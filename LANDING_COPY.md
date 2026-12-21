# Landing copy

Copy for the landing page (`/`). The hero, CTA and FAQ strings below match what is rendered in `src/app/page.tsx`.

## Hero kicker

**Free LLM cost estimator**

## Hero headline (7 words)

**See what your LLM stack should cost.**

## Subheadline (14 words)

Paste your workload. Get cost, cheaper models, and five savings levers in order.

## Primary CTA

**Estimate my spend** → jumps to the estimator on the same page. No signup, no email, no login.

Secondary link: **Methodology** → `/methodology`.

Post-report CTA, chosen by the advice state:

- Savings over $1,000/month: **Get my savings plan** and **How committed capacity works**.
- Savings of $50–$1,000/month: **Email me this plan** and **Create share link**.
- Savings under $50/month or already efficient: **Notify me when prices drop** or **Talk to Meterline about the 20%** — no call pitch.
- Current stack below the stated quality bar: **Notify me when prices drop** — no savings claim.

## Social proof block

> **MOCKED — placeholder only. Do not launch with this copy.** None of the quotes, names, companies or numbers below come from real users. Replace every card with a permissioned quote from a real conversation, or remove the block.

### Mocked social proof (3 cards)

**"We were about to switch our support bot to a cheaper model and blindly turning on caching on the one we already had saved more."**
— *Mocked persona: "Priya S., Head of Engineering, B2B SaaS, Series A"*

**"The thing I trusted was that it told me our ticket tagging was already on the cheapest sensible model instead of inventing savings."**
— *Mocked persona: "Daniel K., Founding Engineer, vertical AI startup, seed"*

**"I sent the report link to my CFO instead of writing a memo. The OG card did the work."**
— *Mocked persona: "Maya R., CTO, logistics platform, Series B"*

**Mocked aggregate strip:** "1,240 reports priced in the first month · $2.1M in modelled monthly spend · 7 providers · 21 models" — all mocked.

When real proof replaces this: use only numbers the product can count (e.g. "reports created", "pricing date") and quotes taken verbatim from `CUSTOMER_CONVERSATIONS.md` with initials and permission.

## FAQ (5 questions)

### 1. Is it free?

Yes. No account or email required. Meterline only makes money if committed capacity fits your spend.

### 2. Is my data stored?

Drafts stay in your browser. A share link saves the workload and report, never your email, company or role. A plain-English description is sent to the AI model only to extract lines and is not stored.

### 3. How accurate is this?

It is a deterministic estimate from official list prices dated 2026-12-18, with five levers applied in a fixed order. It does not model retries, evals, long-context surcharges, cache storage or taxes, so treat it as directional.

### 4. Where does the 20% Meterline discount come from?

It is an assumption, not a quote: a flat 20% off whatever spend remains after the other four levers, with no term or minimum.

### 5. What is not modelled?

Retries, failed calls, evals, long-context surcharges, cache storage fees, taxes, negotiated discounts and Together AI batch rates.
