# Metrics

This is a lead-generation tool most people use a few times a year, usually after an unexpected invoice. Daily active users is the wrong lens: a visitor who prices their stack once and never returns may still be the best user Meterline ever gets. These metrics are cohort-based and tied to value created.

## North Star metric

**Qualified reports per month** — completed reports showing **at least $500/month in realistic savings**, counted once per report.

Meterline earns money only when a team with a large, inefficient workload commits capacity. A qualified report is the smallest unit that is both useful to the visitor and commercially meaningful to Meterline, and unlike traffic it cannot be inflated by a viral post full of hobbyists. It also forces honesty: a tool that invented savings would produce many "qualified" reports and zero customers, so it is paired with call → paying.

## Three input metrics

1. **Completion rate** = reports with at least one valid line ÷ estimator sessions. A low rate means the form is too heavy or the plain-English intake is failing or untrusted.
2. **High-savings share** = qualified reports (≥ $500/month) ÷ completed reports. Tells us whether we reach teams with real spend and inefficient defaults rather than tiny workloads.
3. **Capture rate** = completed reports that create a share link or leave an email ÷ completed reports. Both the growth loop and the lead pipeline depend on it; a report with neither is a dead end.

## What to instrument first

Server-side events in a Supabase `events` table, not a heavy third-party tag: `intake_attempt` → `intake_outcome` (ok, or the typed error code), `intake_applied` (review panel → Apply), `report_computed` (savings band and advice kind only, no workload content), `share_link_created`, `lead_submitted` (with or without a report id, plus `emailStatus`), `call_cta_clicked`, and `share_opened` via UTM parameters on `/r/<id>`. Keep it privacy-light: no raw IPs, no free-text labels, no description text. Measure Core Web Vitals on the deployed URL before adding any script that could cost the Performance threshold.

Report weekly by cohort on one screen: visitors → completed reports → high-savings reports → shares and emails → calls → paying customers.

## The number that would change direction

**If fewer than 1 in 10 completed reports show more than $1,000/month in savings after 300 completed reports, the cold-traffic lead-generation thesis is wrong** — the tool is attracting tiny workloads, or the lever model is not finding enough savings, and the content-led plan in `GTM.md` should stop. The fallback is to run the optimizer inside Meterline's invoice and gateway channel, where the audience is pre-qualified by spend, or reposition it as a self-serve gateway hook.

Two secondary tripwires: if `invalid_output` exceeds 10% of intake attempts, tighten the prompt and fallback copy before more traffic; if capture rate stays below 8%, the report is interesting but not worth saving, so rethink the share card and email offer first.
