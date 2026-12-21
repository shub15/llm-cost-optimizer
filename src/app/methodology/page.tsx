import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  EASY_ROUTING,
  MODELS,
  PRICES_CHECKED_DATE,
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  QUALITY_LABELS,
  TASK_LABELS,
  TASK_TYPES,
  TIER_LABELS,
  WORKS_FLOOR,
  getProvider,
  minTierForRequirement,
  type Tier,
} from "@/lib/catalog";
import { CACHE_HIT_SHARE, COMMITMENT_DISCOUNT, LEVER_META } from "@/lib/engine";
import { formatDate, formatPricePerM, formatShare } from "@/lib/format";

export const metadata: Metadata = {
  title: "Methodology",
  description:
    "How Meterline estimates LLM costs: five levers in order, model tiers, prices, AI intake limits and what is not modelled.",
  alternates: { canonical: "/methodology" },
};

const NAV = [
  { href: "#levers", label: "Levers" },
  { href: "#commitment", label: "Committed capacity" },
  { href: "#model-tiers", label: "Model tiers" },
  { href: "#pricing", label: "Prices" },
  { href: "#intake", label: "AI intake" },
  { href: "#privacy", label: "Privacy" },
  { href: "#limits", label: "Not modelled" },
];

const TIER_CHIP: Record<Tier, string> = {
  3: "chip chip-accent",
  2: "chip",
  1: "chip chip-quiet",
};

const TASK_SHORT: Record<string, string> = {
  chat: "Chat",
  classification: "Classify",
  summarisation: "Summary",
  "code-generation": "Code",
  "rag-qa": "RAG",
  agentic: "Agentic",
};

const INTAKE_POINTS = [
  {
    title: "Validated, not trusted",
    body: "Unknown models, missing fields or out-of-range values fail validation.",
  },
  {
    title: "Inferred fields tagged",
    body: "Guessed fields are marked. Nothing is priced until you apply.",
  },
  {
    title: "Manual fallback",
    body: "AI errors, timeouts or no key leave the manual form untouched.",
  },
  {
    title: "Rate limits",
    body: "Per IP: intake 5 per 10 min, share links 30 per hour, leads 5 per 10 min.",
  },
  {
    title: "Size caps",
    body: "2,000 characters in, 900 tokens out, 10 lines max.",
  },
  {
    title: "Spend cap",
    body: "Worst-case cost is reserved before each call against a $1/day default, hard-capped at $5, shared via Upstash when configured.",
  },
];

function SectionHeading({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="scroll-mt-24" id={id}>
      <h2 className="t-h2">{title}</h2>
      {children && (
        <div className="prose-method mt-3 max-w-3xl">{children}</div>
      )}
    </div>
  );
}

export default function MethodologyPage() {
  return (
    <main id="main" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="max-w-3xl">
        <p className="t-eyebrow text-accent">Reference</p>
        <h1 className="mt-3 t-h1">Methodology</h1>
        <p className="mt-4 t-lead">
          How Meterline turns a workload into a monthly estimate, and what it
          deliberately leaves out.
        </p>
        <p className="mt-3 t-meta">
          List prices checked {formatDate(PRICES_CHECKED_DATE)}.
        </p>
      </div>

      <nav
        aria-label="On this page"
        className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-y border-line py-3"
      >
        {NAV.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="text-sm font-medium text-ink-soft transition-colors hover:text-ink"
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className="mt-14 space-y-16">
        {/* Levers */}
        <section aria-labelledby="levers">
          <SectionHeading id="levers" title="Five levers, in fixed order">
            <p>
              List cost per line is{" "}
              <code>R × (I × P_in + O × P_out) ÷ 1,000,000</code>.
            </p>
          </SectionHeading>

          <ol className="mt-8 border-t border-line">
            {LEVER_META.map((lever) => (
              <li key={lever.key} className="border-b border-line py-8">
                <div className="flex flex-wrap items-baseline gap-4">
                  <span className="t-eyebrow tabular text-accent">
                    {lever.step}
                  </span>
                  <h3 className="t-h3">{lever.name}</h3>
                </div>
                <div className="mt-4 grid gap-6 text-sm leading-relaxed text-ink-soft md:grid-cols-2">
                  <div>
                    <p className="font-medium text-ink">What it does</p>
                    <p className="mt-1.5">{lever.blurb}</p>
                  </div>
                  <div>
                    <p className="font-medium text-ink">
                      Why step {lever.step}
                    </p>
                    <p className="mt-1.5">{lever.whyThisOrder}</p>
                  </div>
                </div>

                {lever.key === "downgrade" && (
                  <p className="code-block mt-5">
                    chosen = argmin cost_at_list(m, line) over models m with
                    tier(m, task) ≥ requiredTier · ties → higher tier → lower
                    output price → lower input price → id
                  </p>
                )}
                {lever.key === "caching" && (
                  <p className="code-block mt-5">
                    cached = I × prefixShare · cachedRate = {CACHE_HIT_SHARE} ×
                    P_cache_read + {(1 - CACHE_HIT_SHARE).toFixed(1)} ×
                    P_cache_write · sync = (I − cached) × P_in + cached ×
                    cachedRate + O × P_out
                  </p>
                )}
                {lever.key === "batch" && (
                  <div className="code-block mt-5">
                    <p>
                      batch = factor × sync if the provider stacks caching with
                      batch, else factor × standard
                    </p>
                    <p className="mt-1">
                      effective = (1 − w) × sync + w × min(sync, batch) · w =
                      waitable share · factor = 0.5
                    </p>
                  </div>
                )}
                {lever.key === "routing" && (
                  <p className="code-block mt-5">
                    router = cheapest model with tier(m, task) ≥
                    worksFloor(task), priced with its own caching and batch ·
                    afterRouting = (1 − r) × afterBatch + r × routerCost ·
                    applied only if routerCost &lt; afterBatch
                  </p>
                )}
                {lever.key === "commitment" && (
                  <p className="code-block mt-5">
                    commitment = {COMMITMENT_DISCOUNT} × afterRouting ·
                    afterCommitment = afterRouting − commitment
                  </p>
                )}
              </li>
            ))}
          </ol>

          <div className="mt-8 border-l-2 border-accent pl-5">
            <p className="font-medium text-ink">
              The five levers add up exactly
            </p>
            <p className="mt-1 t-body text-ink-soft">
              They sum to current minus optimised. Inactive levers are $0.
            </p>
          </div>
        </section>

        {/* Committed capacity */}
        <section aria-labelledby="commitment">
          <SectionHeading
            id="commitment"
            title="Committed capacity: flat 20%, applied last"
          >
            <p>
              An assumption, not a quote.{" "}
              {Math.round(COMMITMENT_DISCOUNT * 100)}% off the spend remaining
              after right-sizing, caching, batch and routing. No term, minimum
              or usage commitment is modelled.
            </p>
          </SectionHeading>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            <div className="border-t border-line pt-4">
              <p className="text-sm font-medium">Under $50/month</p>
              <p className="mt-1.5 t-meta">Alerts only.</p>
            </div>
            <div className="border-t border-line pt-4">
              <p className="text-sm font-medium">Already efficient</p>
              <p className="mt-1.5 t-meta">Under 5% saved.</p>
            </div>
            <div className="border-t border-line pt-4">
              <p className="text-sm font-medium">Over $1,000/month</p>
              <p className="mt-1.5 t-meta">
                30-minute call + savings plan.
              </p>
            </div>
          </div>
          <p className="notice notice-warn mt-8">
            If your current model sits below your quality bar and the compliant
            setup costs more, the report claims no savings.
          </p>
        </section>

        {/* Model tiers */}
        <section aria-labelledby="model-tiers">
          <SectionHeading id="model-tiers" title="Model tiers">
            <p>
              Each model gets a tier — <strong>Frontier</strong>,{" "}
              <strong>Capable</strong> or <strong>Economy</strong> — per task.
              Placements use the Artificial Analysis Intelligence Index (checked{" "}
              {formatDate(PRICES_CHECKED_DATE)}), with a 55-point Frontier bar
              for code and agentic. Gaps are documented judgment calls.
            </p>
          </SectionHeading>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="surface overflow-hidden">
              <h3 className="border-b border-line px-5 py-4 text-base font-semibold tracking-[-0.01em]">
                Minimum tier by quality bar
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                  <thead className="bg-paper text-ink-soft">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 font-medium">
                        Task
                      </th>
                      <th scope="col" className="px-4 py-2.5 font-medium">
                        Works-floor
                      </th>
                      {QUALITY_REQUIREMENTS.map((requirement) => (
                        <th
                          key={requirement}
                          scope="col"
                          className="px-4 py-2.5 font-medium"
                        >
                          {QUALITY_LABELS[requirement]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {TASK_TYPES.map((task) => (
                      <tr key={task} className="border-t border-line">
                        <th
                          scope="row"
                          className="px-4 py-2.5 font-medium"
                        >
                          {TASK_LABELS[task]}
                        </th>
                        <td className="px-4 py-2.5">
                          <span className={TIER_CHIP[WORKS_FLOOR[task]]}>
                            {TIER_LABELS[WORKS_FLOOR[task]]}
                          </span>
                        </td>
                        {QUALITY_REQUIREMENTS.map((requirement) => {
                          const tier = minTierForRequirement(requirement, task);
                          return (
                            <td key={requirement} className="px-4 py-2.5">
                              <span className={TIER_CHIP[tier]}>
                                {TIER_LABELS[tier]}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="surface p-5 sm:p-6">
              <h3 className="text-base font-semibold tracking-[-0.01em]">
                Easy-request routing shares
              </h3>
              <ul className="mt-4 space-y-3">
                {TASK_TYPES.map((task) => (
                  <li key={task} className="flex items-baseline gap-4 text-sm">
                    <span className="w-10 shrink-0 text-right font-medium tabular">
                      {formatShare(EASY_ROUTING[task].share)}
                    </span>
                    <span className="text-ink-soft">
                      <span className="font-medium text-ink">
                        {TASK_LABELS[task]}:
                      </span>{" "}
                      {EASY_ROUTING[task].rationale}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="surface mt-6 p-5 sm:p-6">
            <h3 className="text-base font-semibold tracking-[-0.01em]">
              Tier matrix{" "}
              <span className="font-normal text-ink-soft">
                († judgment call)
              </span>
            </h3>
            <div className="table-wrap mt-4">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead className="bg-paper text-ink-soft">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Model
                    </th>
                    {TASK_TYPES.map((task) => (
                      <th
                        key={task}
                        scope="col"
                        className="px-3 py-2.5 font-medium"
                      >
                        {TASK_SHORT[task]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {MODELS.map((model) => (
                    <tr key={model.id} className="border-t border-line">
                      <th scope="row" className="px-4 py-2.5 font-medium">
                        {model.name}
                        {model.tierUsesJudgment && (
                          <span title="At least one tier is a judgment call">
                            {" "}
                            †
                          </span>
                        )}
                        <span className="mt-0.5 block text-[0.6875rem] font-normal text-ink-soft">
                          {getProvider(model.providerId).name}
                        </span>
                      </th>
                      {TASK_TYPES.map((task) => (
                        <td key={task} className="px-3 py-2.5">
                          <span className={TIER_CHIP[model.tiers[task]]}>
                            {TIER_LABELS[model.tiers[task]]}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <details className="mt-5 border-t border-line pt-4">
              <summary className="text-sm font-medium marker:content-none [&::-webkit-details-marker]:hidden">
                Judgment calls (
                {MODELS.filter((m) => m.tierUsesJudgment).length} models)
              </summary>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-soft">
                {MODELS.filter((model) => model.tierUsesJudgment).map(
                  (model) => (
                    <li key={model.id}>
                      <span className="font-medium text-ink">
                        {model.name} (
                        {getProvider(model.providerId).name}):
                      </span>{" "}
                      {model.tierSource}
                    </li>
                  ),
                )}
              </ul>
            </details>
            <p className="mt-4 t-meta">
              Source:{" "}
              <a
                href="https://artificialanalysis.ai/leaderboards/models"
                target="_blank"
                rel="noreferrer"
                className="link"
              >
                Artificial Analysis — Intelligence Index
              </a>
              , checked {formatDate(PRICES_CHECKED_DATE)}.
            </p>
          </div>
        </section>

        {/* Pricing */}
        <section aria-labelledby="pricing">
          <SectionHeading id="pricing" title="Prices">
            <p>USD per 1M tokens · checked {formatDate(PRICES_CHECKED_DATE)}</p>
          </SectionHeading>

          <div className="mt-8 grid gap-x-8 gap-y-8 md:grid-cols-2">
            {PROVIDERS.map((provider) => (
              <div key={provider.id} className="border-t border-line pt-4">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3 className="t-h3">{provider.name}</h3>
                  <a
                    href={provider.pricingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="link text-xs"
                  >
                    Pricing page ↗
                  </a>
                </div>
                <p className="mt-2.5 t-meta">
                  <span className="font-medium text-ink">Caching:</span>{" "}
                  {provider.cacheSummary}
                </p>
                <p className="mt-1.5 t-meta">
                  <span className="font-medium text-ink">Batch:</span>{" "}
                  {provider.batchSummary}
                </p>
              </div>
            ))}
          </div>

          <div className="table-wrap mt-8">
            <table className="w-full min-w-[860px] border-collapse text-left text-xs">
              <caption className="sr-only">
                Model prices in USD per million tokens, checked{" "}
                {formatDate(PRICES_CHECKED_DATE)}
              </caption>
              <thead className="bg-paper text-ink-soft">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Model
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Provider
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-right font-medium"
                  >
                    Input
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-right font-medium"
                  >
                    Output
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-right font-medium"
                  >
                    Cached in
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-right font-medium"
                  >
                    Cache write
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Batch / off-peak
                  </th>
                </tr>
              </thead>
              <tbody>
                {MODELS.map((model) => (
                  <tr key={model.id} className="border-t border-line">
                    <th scope="row" className="px-4 py-3 font-medium">
                      {model.name}
                      <span className="mt-0.5 block text-[0.6875rem] font-normal text-ink-soft">
                        {model.role}
                      </span>
                    </th>
                    <td className="px-4 py-3 text-ink-soft">
                      {getProvider(model.providerId).name}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular">
                      {formatPricePerM(model.inputPerM)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular">
                      {formatPricePerM(model.outputPerM)}
                    </td>
                    <td className="px-4 py-3 text-right tabular">
                      {model.cache ? formatPricePerM(model.cache.readPerM) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right tabular">
                      {model.cache
                        ? formatPricePerM(model.cache.writePerM)
                        : "—"}
                    </td>
                    <td className="px-4 py-3 leading-snug text-ink-soft">
                      {model.batch ? model.batch.label : "Not modelled"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 t-meta">
            Cache write is charged on the {(1 - CACHE_HIT_SHARE) * 100}% of
            cached prefix tokens assumed to miss. Not modelled: Anthropic
            prompts over 100K, OpenAI over 272K, Gemini over 200K tokens.
          </p>
        </section>

        {/* AI intake */}
        <section aria-labelledby="intake">
          <SectionHeading id="intake" title="Plain-English intake">
            <p>
              Zod validates the model output before anything reaches the engine.
            </p>
          </SectionHeading>
          <div className="mt-8 grid gap-x-8 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
            {INTAKE_POINTS.map((point) => (
              <div key={point.title} className="border-t border-line pt-4">
                <h3 className="text-sm font-semibold">{point.title}</h3>
                <p className="mt-1.5 t-meta">{point.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Privacy */}
        <section aria-labelledby="privacy">
          <SectionHeading id="privacy" title="What is stored" />
          <div className="surface mt-6 p-6 t-body text-ink-soft sm:p-7">
            <ul className="list-disc space-y-2.5 pl-5 marker:text-line-strong">
              <li>
                <span className="font-medium text-ink">Share links:</span> lines
                and report under a random 12-character id at{" "}
                <code className="rounded bg-paper-deep px-1.5 py-0.5 font-mono text-xs text-ink">
                  /r/&lt;id&gt;
                </code>
                . No email, company, role or IP.
              </li>
              <li>
                <span className="font-medium text-ink">Leads:</span> email,
                optional company, role and spend band, report id, delivery
                status, salted IP hash and truncated user agent. Never shown on
                a public page.
              </li>
              <li>
                <span className="font-medium text-ink">Email:</span> sent
                through Resend when configured. Otherwise the lead is saved and
                the page says no email was sent.
              </li>
            </ul>
          </div>
        </section>

        {/* Limits */}
        <section aria-labelledby="limits">
          <SectionHeading id="limits" title="Not modelled" />
          <div className="surface mt-6 p-6 t-body text-ink-soft sm:p-7">
            <ul className="list-disc space-y-2 pl-5 marker:text-line-strong">
              <li>Retries, failed requests, moderation calls and evals.</li>
              <li>
                Long-context surcharges: Anthropic &gt;100K, OpenAI &gt;272K,
                Gemini &gt;200K prompts.
              </li>
              <li>
                Cache storage fees and future cache-write changes (Gemini lists
                1.25× writes from 2027-01-12).
              </li>
              <li>
                Together AI per-model batch rates, which were not verified.
              </li>
              <li>
                Negotiated discounts, taxes, committed-use terms and minimum
                volumes.
              </li>
              <li>Free tiers.</li>
            </ul>
          </div>
          <div className="mt-8">
            <Link href="/#estimator" className="btn btn-primary">
              Run the estimator
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
