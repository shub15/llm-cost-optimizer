# Customer conversations

> **STATUS: NOT YET COMPLETED — template only, nothing below is written.** As of 2026-12-19, no customer interviews had been conducted for this submission, and no conversation notes exist to report. These three blocks are deliberately left blank rather than invented: the brief says invented interviews are an instant rejection, so this file must not be submitted until each block is filled with real notes from a real 10–15 minute conversation with someone who pays for LLM APIs. Every field the brief asks for is listed below. Plan: one conversation on each of Days 2–4 (`BUILD_LOG.md`).

## Who to talk to (minimum bar)

Developers, founders or engineering leads who personally pay (or own the budget for) LLM API invoices — not colleagues, not people who only use ChatGPT, not other candidates. Minimum bar: they can name the models they use and roughly what they spend each month. Target three conversations with people at different spend levels (e.g. under $500, $1k–$5k, over $5k per month) so the answers test the "high-savings user" assumption, not just confirm it.

## Interview script (10–15 minutes)

1. "Walk me through what you use LLM APIs for and which models you're on today."
2. "What was your last monthly API bill, roughly, and when did you last look at it?"
3. "What made you look — invoice, budget alert, board/CFO question, a price change, something else?"
4. "What have you tried to bring it down: model swaps, prompt caching, batch, routing? What stopped you from doing more?"
5. "How do you know a cheaper model is good enough for a task? Have you been burned by a downgrade?"
6. "If a free tool gave you a number and a model recommendation, what would make you trust it — or not?"
7. "What's missing in how people usually estimate token counts and prompt lengths for their own workloads?"
8. Show the report (if time): "What would you do next after seeing this? Would you share it? With whom?"
9. "If a vendor could commit capacity for ~20% off the remaining spend, at what monthly spend does that become worth a call?"
10. Permission: "Can I quote you by initials and role in the submission notes?"

## Conversation 1 — `[initials]`

- **Name or initials:** `[ ]`
- **Role:** `[ ]`
- **Company stage (and team/product size):** `[ ]`
- **Approximate monthly LLM spend (and which models):** `[ ]`
- **Direct quotes (verbatim, at least 3):**
  - `"[ ]"`
  - `"[ ]"`
  - `"[ ]"`
- **Most surprising thing they said:** `[ ]`
- **What it changed in the product (a change actually made, or "nothing yet — here is why"):** `[ ]`

## Conversation 2 — `[initials]`

- **Name or initials:** `[ ]`
- **Role:** `[ ]`
- **Company stage (and team/product size):** `[ ]`
- **Approximate monthly LLM spend (and which models):** `[ ]`
- **Direct quotes (verbatim, at least 3):**
  - `"[ ]"`
  - `"[ ]"`
  - `"[ ]"`
- **Most surprising thing they said:** `[ ]`
- **What it changed in the product:** `[ ]`

## Conversation 3 — `[initials]`

- **Name or initials:** `[ ]`
- **Role:** `[ ]`
- **Company stage (and team/product size):** `[ ]`
- **Approximate monthly LLM spend (and which models):** `[ ]`
- **Direct quotes (verbatim, at least 3):**
  - `"[ ]"`
  - `"[ ]"`
  - `"[ ]"`
- **Most surprising thing they said:** `[ ]`
- **What it changed in the product:** `[ ]`

## Hypotheses these conversations must test

The product already makes specific assumptions that only real users can confirm or break. Write down which quote confirmed or contradicted each one:

| Assumption in the product | Where it lives | What to listen for |
|---|---|---|
| Users do not know their token counts and need plain-English intake with inferred values | `PROMPTS.md`, intake review panel | Whether they can answer "how many tokens in/out per request?" or guess wildly |
| The trigger is an invoice jump, a price change or a margin question | `GTM.md` | The actual story of when they last looked at their bill |
| Caching is the lever most teams have not touched | `ARCHITECTURE.md`, `src/lib/engine.ts` lever order | Whether they already cache, use batch or route |
| High-savings teams (> $1,000/month) will take a call about committed capacity | `UNIT_ECONOMICS.md`, advice thresholds | Their reaction to the 20% committed-capacity offer and contract size |
| People will share a public report that hides email/company | `/r/[id]`, OG card | Who they would send it to (CFO, CTO, team) and what would stop them |
| $8,000/month average contract is realistic for teams in the funnel | `UNIT_ECONOMICS.md` | Their current spend and whether they buy capacity today |

## How to record notes honestly

- Write notes within an hour of the call, while the wording is fresh; quote exact phrases, do not tidy them into marketing copy.
- Include at least one thing that contradicts the current product, and change the product if the evidence is strong — or record why you chose not to.
- Do not record audio without explicit consent. Ask before quoting by initials.
- If a conversation runs short or a person turns out not to pay for APIs, replace it; three conversations means three who meet the bar.
