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
  3: "chip chip-moss",
  2: "chip",
  1: "chip chip-amber",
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
      <h2 className="text-2xl font-bold tracking-[-0.025em] sm:text-[1.75rem]">
        {title}
      </h2>
      {children && (
        <div className="prose-method mt-2 max-w-3xl">{children}</div>
      )}
    </div>
  );
}

export default function MethodologyPage() {
  return (
    <main id="main" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-5xl">
          Methodology
        </h1>
        <p className="mt-3 text-lg leading-relaxed text-ink-soft">
          Every number comes from one deterministic function. Prices are
          official list prices checked {formatDate(PRICES_CHECKED_DATE)}.
        </p>
      </div>

      <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-1.5">
        {NAV.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-ink"
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className="mt-10 space-y-14">
        {/* Levers */}
        <section aria-labelledby="levers">
          <SectionHeading id="levers" title="Five levers, in fixed order">
            <p>
              A workload is a list of lines. Each line is one group of similar
              requests: current model, monthly requests, input and output tokens,
              task, quality bar, repeated-prefix share and waitable share.
            </p>
            <p>
              List cost per line is{" "}
              <code>R × (I × P_in + O × P_out) ÷ 1,000,000</code>.
            </p>
          </SectionHeading>

          <ol className="mt-6 space-y-3">
            {LEVER_META.map((lever) => (
              <li key={lever.key} className="card-flat p-5 sm:p-6">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-ink text-xs font-semibold text-white tabular">
                    {lever.step}
                  </span>
                  <h3 className="text-lg font-semibold tracking-tight">
                    {lever.name}
                  </h3>
                </div>
                <div className="mt-3 grid gap-3 text-sm leading-relaxed text-ink-soft md:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-ink">What it does</p>
                    <p className="mt-1">{lever.blurb}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-ink">
                      Why step {lever.step}
                    </p>
                    <p className="mt-1">{lever.whyThisOrder}</p>
                  </div>
                </div>

                {lever.key === "downgrade" && (
                  <p className="mt-3 rounded-lg bg-paper px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink">
                    chosen = argmin cost_at_list(m, line) over models m with
                    tier(m, task) ≥ requiredTier · ties → higher tier → lower
                    output price → lower input price → id
                  </p>
                )}
                {lever.key === "caching" && (
                  <p className="mt-3 rounded-lg bg-paper px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink">
                    cached = I × prefixShare · cachedRate = {CACHE_HIT_SHARE} ×
                    P_cache_read + {(1 - CACHE_HIT_SHARE).toFixed(1)} × P_cache_write · sync =
                    (I − cached) × P_in + cached × cachedRate + O × P_out
                  </p>
                )}
                {lever.key === "batch" && (
                  <div className="mt-3 rounded-lg bg-paper px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink">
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
                  <p className="mt-3 rounded-lg bg-paper px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink">
                    router = cheapest model with tier(m, task) ≥ worksFloor(task),
                    priced with its own caching and batch · afterRouting = (1 −
                    r) × afterBatch + r × routerCost · applied only if routerCost
                    &lt; afterBatch
                  </p>
                )}
                {lever.key === "commitment" && (
                  <p className="mt-3 rounded-lg bg-paper px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink">
                    commitment = {COMMITMENT_DISCOUNT} × afterRouting ·
                    afterCommitment = afterRouting − commitment
                  </p>
                )}
              </li>
            ))}
          </ol>

          <div className="mt-5 rounded-lg border border-line bg-paper px-4 py-3 text-sm">
            <p className="font-medium text-ink">The five levers add up exactly</p>
            <p className="mt-1 text-ink-soft">
              Each lever is the drop from the subtotal before it to the subtotal
              after it, so they sum to current minus optimised. A lever that does
              not apply is $0.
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
              An assumption, not a quote. {Math.round(COMMITMENT_DISCOUNT * 100)}%
              off the spend remaining after right-sizing, caching, batch and
              routing. No term, minimum or usage commitment is modelled.
            </p>
          </SectionHeading>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="card-flat p-5">
              <p className="text-sm font-semibold">Under $50/month</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                No call pitch. Price alerts instead.
              </p>
            </div>
            <div className="card-flat p-5">
              <p className="text-sm font-semibold">Already efficient</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                Under 5% saved by the four levers. The report says so.
              </p>
            </div>
            <div className="card-flat p-5">
              <p className="text-sm font-semibold">Over $1,000/month</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                Committed capacity becomes the headline, with a 30-minute call.
              </p>
            </div>
          </div>
          <p className="mt-3 rounded-lg border border-amber-line bg-amber-bg px-4 py-3 text-sm text-ink">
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

          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            <div className="card-flat p-5">
              <h3 className="text-base font-semibold">
                Minimum tier by quality bar
              </h3>
              <p className="mt-1 text-sm text-ink-soft">
                &ldquo;Cheapest that works&rdquo; and routing use the
                works-floor.
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                  <thead className="bg-paper text-ink-soft">
                    <tr>
                      <th scope="col" className="px-2.5 py-2 font-medium">Task</th>
                      <th scope="col" className="px-2.5 py-2 font-medium">Works-floor</th>
                      {QUALITY_REQUIREMENTS.map((requirement) => (
                        <th key={requirement} scope="col" className="px-2.5 py-2 font-medium">
                          {QUALITY_LABELS[requirement]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {TASK_TYPES.map((task) => (
                      <tr key={task} className="border-t border-line">
                        <th scope="row" className="px-2.5 py-2 font-medium">
                          {TASK_LABELS[task]}
                        </th>
                        <td className="px-2.5 py-2">
                          <span className={TIER_CHIP[WORKS_FLOOR[task]]}>
                            {TIER_LABELS[WORKS_FLOOR[task]]}
                          </span>
                        </td>
                        {QUALITY_REQUIREMENTS.map((requirement) => {
                          const tier = minTierForRequirement(requirement, task);
                          return (
                            <td key={requirement} className="px-2.5 py-2">
                              <span className={TIER_CHIP[tier]}>{TIER_LABELS[tier]}</span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card-flat p-5">
              <h3 className="text-base font-semibold">
                Easy-request routing shares
              </h3>
              <p className="mt-1 text-sm text-ink-soft">
                Share of requests sent to a cheaper model that clears the
                works-floor.
              </p>
              <ul className="mt-3 space-y-2.5">
                {TASK_TYPES.map((task) => (
                  <li key={task} className="flex items-baseline gap-3 text-sm">
                    <span className="w-10 shrink-0 text-right font-semibold tabular">
                      {formatShare(EASY_ROUTING[task].share)}
                    </span>
                    <span className="text-ink-soft">
                      <span className="font-medium text-ink">{TASK_LABELS[task]}:</span>{" "}
                      {EASY_ROUTING[task].rationale}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-3 card-flat p-5">
            <h3 className="text-base font-semibold">Tier matrix</h3>
            <p className="mt-1 text-sm text-ink-soft">
              Tier per model per task. † marks a model with at least one judgment
              call.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead className="bg-paper text-ink-soft">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">Model</th>
                    {TASK_TYPES.map((task) => (
                      <th key={task} scope="col" className="px-2 py-2 font-medium">
                        {TASK_SHORT[task]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {MODELS.map((model) => (
                    <tr key={model.id} className="border-t border-line">
                      <th scope="row" className="px-3 py-2 font-medium">
                        {model.name}
                        {model.tierUsesJudgment && (
                          <span title="At least one tier is a judgment call"> †</span>
                        )}
                        <span className="block text-[0.68rem] font-normal text-ink-soft">
                          {getProvider(model.providerId).name}
                        </span>
                      </th>
                      {TASK_TYPES.map((task) => (
                        <td key={task} className="px-2 py-2">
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
            <details className="mt-3 rounded-lg border border-line bg-paper px-4 py-3">
              <summary className="text-sm font-medium marker:content-none [&::-webkit-details-marker]:hidden">
                Judgment calls ({MODELS.filter((m) => m.tierUsesJudgment).length} models)
              </summary>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-soft">
                {MODELS.filter((model) => model.tierUsesJudgment).map((model) => (
                  <li key={model.id}>
                    <span className="font-medium text-ink">
                      {model.name} ({getProvider(model.providerId).name}):
                    </span>{" "}
                    {model.tierSource}
                  </li>
                ))}
              </ul>
            </details>
            <p className="mt-3 text-xs text-ink-soft">
              Source:{" "}
              <a
                href="https://artificialanalysis.ai/leaderboards/models"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-moss underline underline-offset-2"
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
            <p>
              USD per 1M tokens, read from official pricing pages on{" "}
              {formatDate(PRICES_CHECKED_DATE)} and stored in{" "}
              <code>src/lib/catalog.ts</code>.
            </p>
          </SectionHeading>

          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {PROVIDERS.map((provider) => (
              <div key={provider.id} className="card-flat p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold">{provider.name}</h3>
                  <a
                    href={provider.pricingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-moss underline underline-offset-2"
                  >
                    Pricing page ↗
                  </a>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                  <span className="font-medium text-ink">Caching:</span>{" "}
                  {provider.cacheSummary}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                  <span className="font-medium text-ink">Batch:</span>{" "}
                  {provider.batchSummary}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-3 card-flat overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-left text-xs">
                <caption className="sr-only">
                  Model prices in USD per million tokens, checked{" "}
                  {formatDate(PRICES_CHECKED_DATE)}
                </caption>
                <thead className="bg-paper text-ink-soft">
                  <tr>
                    <th scope="col" className="px-3 py-2.5 font-medium">Model</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Provider</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Input</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Output</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Cached in</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Cache write</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Batch / off-peak</th>
                  </tr>
                </thead>
                <tbody>
                  {MODELS.map((model) => (
                    <tr key={model.id} className="border-t border-line">
                      <th scope="row" className="px-3 py-2.5 font-medium">
                        {model.name}
                        <span className="block text-[0.68rem] font-normal text-ink-soft">
                          {model.role}
                        </span>
                      </th>
                      <td className="px-3 py-2.5 text-ink-soft">
                        {getProvider(model.providerId).name}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium tabular">
                        {formatPricePerM(model.inputPerM)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium tabular">
                        {formatPricePerM(model.outputPerM)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular">
                        {model.cache ? formatPricePerM(model.cache.readPerM) : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular">
                        {model.cache ? formatPricePerM(model.cache.writePerM) : "—"}
                      </td>
                      <td className="px-3 py-2.5 leading-snug text-ink-soft">
                        {model.batch ? model.batch.label : "Not modelled"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="mt-2 text-xs text-ink-soft">
            Cache write is charged on the {(1 - CACHE_HIT_SHARE) * 100}% of cached
            prefix tokens assumed to miss. Not modelled: Anthropic prompts over
            100K, OpenAI over 272K, Gemini over 200K tokens.
          </p>
        </section>

        {/* AI intake */}
        <section aria-labelledby="intake">
          <SectionHeading id="intake" title="Plain-English intake">
            <p>
              Free text is sent to an OpenAI-compatible endpoint with JSON mode,
              temperature 0.1 and a 900-token cap. Zod validates the output
              before anything reaches the engine.
            </p>
          </SectionHeading>
          <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {INTAKE_POINTS.map((card) => (
              <div key={card.title} className="card-flat p-5">
                <h3 className="text-sm font-semibold">{card.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                  {card.body}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-soft">
            Keys are read only on the server. Nothing secret ships to the
            browser.
          </p>
        </section>

        {/* Privacy */}
        <section aria-labelledby="privacy">
          <SectionHeading id="privacy" title="What is stored">
            <p>
              Editing stays in your browser. A request happens only for
              plain-English intake, share links or email signup.
            </p>
          </SectionHeading>
          <div className="mt-5 card-flat p-5 text-sm leading-relaxed text-ink-soft">
            <ul className="list-disc space-y-2 pl-5 marker:text-line-strong">
              <li>
                <span className="font-medium text-ink">Share links:</span> lines
                and report under a random 12-character id at{" "}
                <code>/r/&lt;id&gt;</code>. No email, company, role or IP.
              </li>
              <li>
                <span className="font-medium text-ink">Leads:</span> email,
                optional company, role and spend band, report id, delivery
                status, salted IP hash and truncated user agent. Never shown on a
                public page.
              </li>
              <li>
                <span className="font-medium text-ink">Email:</span> sent through
                Resend when configured. Otherwise the lead is saved and the page
                says no email was sent.
              </li>
            </ul>
          </div>
        </section>

        {/* Limits */}
        <section aria-labelledby="limits">
          <SectionHeading id="limits" title="Not modelled">
            <p>
              Left out on purpose because they vary per account or cannot be
              verified from public pricing pages.
            </p>
          </SectionHeading>
          <div className="mt-5 card-flat p-5 text-sm leading-relaxed text-ink-soft">
            <ul className="list-disc space-y-1.5 pl-5 marker:text-line-strong">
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
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/#estimator" className="btn btn-primary">
              Run the estimator
            </Link>
            <span className="text-sm text-ink-soft">
              No login. No card.
            </span>
          </div>
        </section>
      </div>
    </main>
  );
}
