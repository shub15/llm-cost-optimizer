# Unit economics

Every number below is a stated assumption, not an observed result — replace each with data from real calls and invoices.

## What a converted customer is worth

Meterline sells committed-use API capacity at a discount; the optimizer's job is to start a conversation with teams whose spend is large enough to commit.

- **Contract:** average committed-capacity contract of **$8,000/month** in discounted spend (**$96,000/year**), 12-month term. Observed range assumed $2,500–$40,000/month.
- **Gross margin:** Meterline resells at 20% below list. Assume wholesale capacity costs 65% of list: a customer spending $10,000/month at list pays $8,000 and costs $6,500 → **$1,500/month gross profit**, 18.8% of revenue, or **$18,000 in year 1**.
- **Retention:** 75% of customers renew once → expected life of 3 years at flat spend → **LTV ≈ $54,000 gross profit**. All payback math uses only the conservative first-year **$18,000**.

## Customer acquisition cost by channel

| Channel (monthly cost) | Calls booked | Customers won | CAC |
|---|---|---|---|
| Content and communities: $150 cash + 25 hrs at $50/hr = $1,400 | 8 | 1.5 | **≈ $930** |
| Direct DMs and email: 50 hrs = $2,500 | 10 | 2.0 | **≈ $1,250** |
| Meterline invoice and gateway reports: CSM 1 hr/account = $300 | 6 | 3.0 | **≈ $100** |
| Paid search (reference only, not in the plan): $6,000 | 6 | 0.6 | **≈ $10,000** |

Blended CAC at 6.5 customers/month = ($1,400 + $2,500 + $300) ÷ 6.5 ≈ **$650**, so first-year LTV:CAC is about 28× and still over 14× on the worst organic channel. A ratio that generous is a signal to stress-test the margin and contract assumptions.

## Conversion rates needed: report → call → paying

Assume 1,000 completed reports a month:

- 15% show high savings (> $1,000/month) → **150 qualified reports**
- Report → call booked: **6%** overall (40 calls), or 27% of qualified reports
- Call → paying: **15%** → **6 new customers/month**
- Implied **report → paying ≈ 0.6%**

**Break-even:** $4,200 monthly GTM spend ÷ $18,000 first-year gross profit = **0.23 customers/month**, or **0.023% report → paying** at 1,000 reports. A 5× return needs about **1.2 customers/month** (0.12% report → paying, or 1.2% call → paying at a 10% report → call rate). If call → paying drops below 5%, you need 3% report → call. At a $2,500/month contract ($5,600 first-year gross profit), 6 customers return ~$33,600 against $4,200 of spend — healthy, but three times the customers are needed for the same revenue.

## What must be true for $1M ARR in 18 months

$1,000,000 ARR = **$83,333 MRR**. At $8,000/month per customer that is **11 active customers**; at $3,000/month it is **28**.

| Requirement | $8k/month contract | $3k/month contract |
|---|---|---|
| Active customers at month 18 | 11 | 28 |
| Gross adds needed (75% annual retention) | ~15 | ~36 |
| Reports per month (0.6% report → paying) | ~150 | ~330 |

So the $1M path requires all five at once: average contract **≥ $8,000/month** (or a self-serve motion that does not exist yet); gross margin **≥ 18%** after the 20% discount; annual retention **≥ 75%**; a stable **0.5–0.6% report → paying** rate; and one channel delivering **150–300 qualified reports a month for under ~$5,000**. Only the Meterline invoice channel plausibly hits that ratio cheaply, because it starts with teams already paying for capacity. At a $3,000 average contract the content-led plan cannot reach $1M without a far larger audience or inside sales; the response is to move upmarket or make the gateway self-serve.

## What would change the plan

Within 90 days, any of these falsifies the lead-gen thesis: fewer than 1 in 8 completed reports show over $1,000/month in savings; report → call stays below 2%; call → paying stays below 8%; or average contract closes below $3,000/month. Then shift to being the Meterline invoice-channel hook only, or a self-serve gateway entry point rather than a call-booking funnel.
