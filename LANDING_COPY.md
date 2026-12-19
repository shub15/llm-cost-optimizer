# Landing copy

Copy for the landing page (`/`). The hero and CTA strings below match what is currently rendered in `src/app/page.tsx`.

## Hero headline (7 words)

**See what your LLM stack should cost.**

## Subheadline (24 words)

Describe your workload in plain English. Get a dated, deterministic estimate, three cheaper options per line, and five savings levers in the right order.

## Primary CTA

**Estimate my spend** → jumps to the estimator on the same page. No signup, no email, no login.

Secondary link: **How the math works** → `/methodology`.

Post-report CTA, chosen by the advice state:

- Savings over $1,000/month: **Book a 30-minute Meterline call** (primary) and **Create a share link** (secondary).
- Savings of $50–$1,000/month: **Email me this report** and **Create a share link**.
- Savings under $50/month or already efficient: **Tell me when prices drop for my stack** — explicitly no call pitch.
- Current stack below the stated quality bar: **Try "Good enough is fine"** and re-run — no savings claim.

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

### 1. Is my data stored?

Your draft stays in this browser's `localStorage` until you clear it. The plain-English description is sent to the configured LLM provider only to extract workload lines and is not stored by us. If you create a share link, the workload lines and the computed report are saved under an unguessable public URL — the page shows models, volumes, levers and savings, never your email, company or role. If you enter your email, we store it separately from any public report, together with the optional company, role and spend band you provide, a delivery status and a salted hash of your IP address for abuse prevention.

### 2. How accurate is this?

It is a deterministic estimate from list prices read off official provider pricing pages, dated on every report (currently 2026-12-18). It models the five levers in one fixed order with no double counting: right-sizing at list price, prompt caching at a 90% hit rate on your repeated-prefix share, batch or off-peak on your waitable share (only where the provider documents stacking), routing of a task-specific easy share, then a flat 20% Meterline committed-capacity discount applied last. It does not model retries, failed calls, evals, long-context surcharges, cache-storage fees, taxes or negotiated discounts, and tiers are a coarse filter — not your evals. Treat the number as directional and test any recommended model on real traffic before switching.

### 3. Where does the 20% Meterline discount come from?

It is an assumption, not a quote. Committed capacity is modelled as a flat 20% off whatever spend remains after right-sizing, caching, batch and routing, with no term length or minimum. It is applied last so it never discounts spend another lever already removed, and it is shown as its own bar on every chart.

### 4. Is it really free, and what happens to my email?

Yes. The estimator runs without an account, and the share link is optional. Meterline only makes money if committed capacity makes sense for your spend, so calls are offered only when modelled savings are over $1,000 a month. Your email is used to send the report link or price-drop alerts for your stack, and nothing else.

### 5. How do you decide which model is cheaper — and safe — to switch to?

Each model has a quality tier for each of six task types (Frontier, Capable, Economy), placed from the public Artificial Analysis Intelligence Index where a score exists and documented, conservative judgment where it does not. The engine recommends the cheapest model whose tier clears the requirement you selected, compares the top three for every line with the trade-off spelled out, and refuses to count caching, batch or routing discounts the provider does not actually offer. Full rules, sources and limits are on `/methodology`.
