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
    "How Meterline estimates LLM costs: the five savings levers in order, model quality tiers, official pricing sources, the 20% committed-capacity assumption, AI intake limits and what is not modelled.",
  alternates: { canonical: "/methodology" },
};

const ORDERED_TASKS = TASK_TYPES;

const NAV = [
  { href: "#levers", label: "Lever order" },
  { href: "#commitment", label: "Committed capacity" },
  { href: "#model-tiers", label: "Model tiers" },
  { href: "#pricing", label: "Pricing sources" },
  { href: "#intake", label: "AI intake & limits" },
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

function SectionHeading({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="scroll-mt-24" id={id}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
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
        <p className="eyebrow">Methodology</p>
        <h1 className="mt-2 text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-5xl">
          How the estimate is calculated
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-soft">
          Every number on a Meterline report comes from one deterministic
          function — no random seeds, no black-box heuristics. This page is the
          long version of the assumptions printed under each report. Prices are
          official list prices checked {formatDate(PRICES_CHECKED_DATE)}.
        </p>
      </div>

      <nav
        aria-label="On this page"
        className="mt-7 flex flex-wrap gap-1.5"
      >
        {NAV.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="rounded-full border border-line-strong bg-card px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:border-ink"
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className="mt-10 space-y-14">
        {/* ───────────────────────────── Levers ──────────────────────────── */}
        <section aria-labelledby="levers">
          <SectionHeading id="levers" eyebrow="The engine" title="Five levers, applied in a fixed order">
            <p>
              A workload is a list of lines. Each line is one group of similar
              requests: a model you use today, monthly request volume, average
              input and output tokens per request, the task type, the quality
              bar, the share of input that repeats on every request, and the
              share of traffic that can wait up to 24 hours.
            </p>
            <p>
              The standard monthly cost of a line on a model is{" "}
              <code>
                R × (I × P_in + O × P_out) ÷ 1,000,000
              </code>
              , where R is requests per month, I and O are input and output
              tokens per request, and P_in / P_out are the model&apos;s list
              prices per million tokens.
            </p>
          </SectionHeading>

          <ol className="mt-6 space-y-3">
            {LEVER_META.map((lever) => (
              <li key={lever.key} className="card-flat p-5 sm:p-6">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-lime tabular">
                    {lever.step}
                  </span>
                  <h3 className="text-lg font-bold tracking-tight">{lever.name}</h3>
                </div>
                <div className="mt-3 grid gap-3 text-sm leading-relaxed text-ink-soft md:grid-cols-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.1em] text-ink-soft">
                      What it does
                    </p>
                    <p className="mt-1">{lever.blurb}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.1em] text-ink-soft">
                      Why it sits at step {lever.step}
                    </p>
                    <p className="mt-1">{lever.whyThisOrder}</p>
                  </div>
                </div>

                {lever.key === "downgrade" && (
                  <p className="mt-3 rounded-xl bg-paper-deep/60 px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink">
                    chosen = argmin cost_at_list(m, line) over models m with
                    tier(m, task) ≥ requiredTier · ties → higher tier → lower
                    output price → lower input price → id
                  </p>
                )}
                {lever.key === "caching" && (
                  <p className="mt-3 rounded-xl bg-paper-deep/60 px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink">
                    cached = I × prefixShare · cachedRate = {CACHE_HIT_SHARE} ×
                    P_cache_read + {1 - CACHE_HIT_SHARE} × P_cache_write ·
                    sync = (I − cached) × P_in + cached × cachedRate + O ×
                    P_out
                  </p>
                )}
                {lever.key === "batch" && (
                  <div className="mt-3 rounded-xl bg-paper-deep/60 px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink">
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
                  <p className="mt-3 rounded-xl bg-paper-deep/60 px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink">
                    router = cheapest model with tier(m, task) ≥ worksFloor(task),
                    priced with its own caching and batch · afterRouting = (1 −
                    r) × afterBatch + r × routerCost · applied only if
                    routerCost &lt; afterBatch
                  </p>
                )}
                {lever.key === "commitment" && (
                  <p className="mt-3 rounded-xl bg-paper-deep/60 px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink">
                    commitment = {COMMITMENT_DISCOUNT} × afterRouting ·
                    afterCommitment = afterRouting − commitment
                  </p>
                )}
              </li>
            ))}
          </ol>

          <div className="mt-5 rounded-2xl border border-ink bg-ink px-5 py-4 text-sm leading-relaxed text-paper/85">
            <p className="font-bold text-lime">The additivity identity</p>
            <p className="mt-1">
              Each lever is recorded as the difference between the subtotal
              before it and the subtotal after it. Therefore{" "}
              <span className="font-mono text-xs text-white">
                savings_downgrade + savings_caching + savings_batch +
                savings_routing + savings_commitment ≡ currentMonthly −
                optimizedMonthly
              </span>{" "}
              for every line and for the report total. If a lever does not
              apply — no published cache price, nothing waitable, already the
              cheapest eligible model — its saving is exactly $0.
            </p>
          </div>
        </section>

        {/* ──────────────────────── Committed capacity ──────────────────── */}
        <section aria-labelledby="commitment">
          <SectionHeading id="commitment" eyebrow="Assumption, not a quote" title="Meterline committed capacity: flat 20%, applied last">
            <p>
              Committed capacity is modelled as a flat{" "}
              <strong>{Math.round(COMMITMENT_DISCOUNT * 100)}% discount</strong>{" "}
              on whatever monthly spend remains after model right-sizing,
              caching, batch and routing. It is applied last so it never
              discounts spend that another lever already removed. No term
              length, minimum volume or usage commitment is modelled, and the
              discount is the only non-list price in the engine.
            </p>
          </SectionHeading>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="card-flat p-5">
              <p className="text-xs font-bold uppercase tracking-[0.1em] text-ink-soft">
                Under $50/month saved
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                The report says plainly that switching is probably not worth the
                engineering time. It does not push a Meterline call — it offers
                price alerts instead.
              </p>
            </div>
            <div className="card-flat p-5">
              <p className="text-xs font-bold uppercase tracking-[0.1em] text-ink-soft">
                Already efficient
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                When model, caching, batch and routing together save less than 5%
                of current spend, the report says your choices are already
                efficient and names the committed-capacity share as the
                remaining lever.
              </p>
            </div>
            <div className="card-flat p-5">
              <p className="text-xs font-bold uppercase tracking-[0.1em] text-ink-soft">
                Over $1,000/month saved
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Committed capacity becomes the headline: a dedicated panel shows
                the 20% amount on the remaining spend and invites a 30-minute
                conversation.
              </p>
            </div>
          </div>
          <div className="mt-3 rounded-2xl border border-amber-line bg-amber-bg px-4 py-3 text-sm leading-relaxed text-ink">
            <span className="font-bold">Quality check:</span> if the line you
            entered sits below the quality bar you asked for and the cheapest
            compliant setup costs more than today, the report says so and shows
            no savings claim at all.
          </div>
        </section>

        {/* ─────────────────────────── Model tiers ──────────────────────── */}
        <section aria-labelledby="model-tiers">
          <SectionHeading id="model-tiers" eyebrow="Quality" title="Model tiers: Frontier, Capable, Economy">
            <p>
              Every model gets a tier of <strong>3 (Frontier)</strong>,{" "}
              <strong>2 (Capable)</strong> or <strong>1 (Economy)</strong> for
              each of six task types. The leaderboard score is the Artificial
              Analysis Intelligence Index (checked {formatDate(PRICES_CHECKED_DATE)}),
              with a 55-point bar for Frontier on code and agentic work. Where no
              independent score exists, the placement is a documented judgment
              call and is labelled &ldquo;our judgment&rdquo; in the form.
            </p>
          </SectionHeading>

          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            <div className="card-flat p-5">
              <h3 className="text-base font-bold">What your quality bar requires</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                The minimum tier a model must have for a line, given its quality
                requirement and task. &ldquo;Cheapest that works&rdquo; and
                routing use the <em>works-floor</em> — the lowest tier that can
                still do the job.
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                  <thead className="bg-paper-deep/70 text-[0.65rem] uppercase tracking-[0.08em] text-ink-soft">
                    <tr>
                      <th scope="col" className="px-2.5 py-2 font-semibold">Task</th>
                      <th scope="col" className="px-2.5 py-2 font-semibold">Works-floor</th>
                      {QUALITY_REQUIREMENTS.map((requirement) => (
                        <th key={requirement} scope="col" className="px-2.5 py-2 font-semibold">
                          {QUALITY_LABELS[requirement]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {TASK_TYPES.map((task) => (
                      <tr key={task} className="border-t border-line">
                        <th scope="row" className="px-2.5 py-2 font-semibold">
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
              <h3 className="text-base font-bold">Easy-request routing shares</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                Judgment calls about how much traffic is simple enough to send
                to a cheaper model that still clears the works-floor. The hard
                share stays on your chosen model.
              </p>
              <ul className="mt-3 space-y-2.5">
                {ORDERED_TASKS.map((task) => (
                  <li key={task} className="flex items-baseline gap-3 text-sm">
                    <span className="w-10 shrink-0 text-right font-bold tabular">
                      {formatShare(EASY_ROUTING[task].share)}
                    </span>
                    <span className="text-ink-soft">
                      <span className="font-semibold text-ink">{TASK_LABELS[task]}:</span>{" "}
                      {EASY_ROUTING[task].rationale}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-3 card-flat p-5">
            <h3 className="text-base font-bold">The tier matrix</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              Tier per model per task. A dagger (†) marks a model where at least
              one cell is a judgment call rather than a measured benchmark.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead className="bg-paper-deep/70 text-[0.65rem] uppercase tracking-[0.08em] text-ink-soft">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">Model</th>
                    {TASK_TYPES.map((task) => (
                      <th key={task} scope="col" className="px-2 py-2 font-semibold">
                        {TASK_SHORT[task]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {MODELS.map((model) => (
                    <tr key={model.id} className="border-t border-line">
                      <th scope="row" className="px-3 py-2 font-semibold">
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
            <details className="mt-3 rounded-xl border border-line bg-white/60 px-4 py-3">
              <summary className="text-sm font-semibold">
                Judgment calls and their reasoning ({MODELS.filter((m) => m.tierUsesJudgment).length} models)
              </summary>
              <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-ink-soft">
                {MODELS.filter((model) => model.tierUsesJudgment).map((model) => (
                  <li key={model.id}>
                    <span className="font-semibold text-ink">
                      {model.name} ({getProvider(model.providerId).name}):
                    </span>{" "}
                    {model.tierSource}
                  </li>
                ))}
              </ul>
            </details>
            <p className="mt-3 text-xs text-ink-soft">
              Score source:{" "}
              <a
                href="https://artificialanalysis.ai/leaderboards/models"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-moss underline underline-offset-2"
              >
                Artificial Analysis — Intelligence Index
              </a>
              , checked {formatDate(PRICES_CHECKED_DATE)}.
            </p>
          </div>
        </section>

        {/* ─────────────────────────── Pricing ──────────────────────────── */}
        <section aria-labelledby="pricing">
          <SectionHeading id="pricing" eyebrow="Numbers" title="Pricing sources and the full price table">
            <p>
              All prices are USD per 1,000,000 tokens, read from each
              provider&apos;s official pricing page on{" "}
              {formatDate(PRICES_CHECKED_DATE)} and stored in{" "}
              <code>src/lib/catalog.ts</code>. If a provider changes a price,
              the dated report makes the staleness obvious.
            </p>
          </SectionHeading>

          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {PROVIDERS.map((provider) => (
              <div key={provider.id} className="card-flat p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold">{provider.name}</h3>
                  <a
                    href={provider.pricingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-moss underline underline-offset-2"
                  >
                    Official pricing page ↗
                  </a>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                  <span className="font-semibold text-ink">Caching:</span>{" "}
                  {provider.cacheSummary}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                  <span className="font-semibold text-ink">Batch:</span>{" "}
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
                <thead className="bg-paper-deep/70 text-[0.65rem] uppercase tracking-[0.08em] text-ink-soft">
                  <tr>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Model</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Provider</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">Input</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">Output</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">Cached in</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">Cache write / miss</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Batch / off-peak</th>
                  </tr>
                </thead>
                <tbody>
                  {MODELS.map((model) => (
                    <tr key={model.id} className="border-t border-line">
                      <th scope="row" className="px-3 py-2.5 font-semibold">
                        {model.name}
                        <span className="block text-[0.68rem] font-normal text-ink-soft">
                          {model.role}
                        </span>
                      </th>
                      <td className="px-3 py-2.5 text-ink-soft">
                        {getProvider(model.providerId).name}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular">
                        {formatPricePerM(model.inputPerM)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular">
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
          <p className="mt-2 text-xs leading-relaxed text-ink-soft">
            Cache write/miss is the price paid on the {(1 - CACHE_HIT_SHARE) * 100}% of
            cached prefix tokens assumed to miss the cache (or the cache-write
            price where the provider charges one). See each provider card above
            for the caching rules. Prices for Anthropic prompts above 100K
            tokens, OpenAI prompts above 272K tokens and Gemini prompts above
            200K tokens are not modelled.
          </p>
        </section>

        {/* ────────────────────────── AI intake ─────────────────────────── */}
        <section aria-labelledby="intake">
          <SectionHeading id="intake" eyebrow="Plain-English intake" title="AI extracts; code validates; you confirm">
            <p>
              The only place an LLM is used is turning a free-text description
              into workload lines. That request is sent to an OpenAI-compatible
              chat completions endpoint with JSON output mode, a low temperature
              (0.1) and a hard 900-token output cap. The response is parsed and
              validated against a Zod schema before anything reaches the cost
              engine.
            </p>
          </SectionHeading>
          <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: "Validated, not trusted",
                body: "Every line needs a catalog model, positive requests and input tokens, a valid task type and quality bar, and shares between 0 and 1. Unknown models or out-of-range values fail validation; nothing is silently clamped into a bogus estimate.",
              },
              {
                title: "Inferred fields are labelled",
                body: "The model must list every field it guessed or defaulted. Those lines appear in a review panel with amber Inferred tags, and nothing is costed until you click Apply. Missing shares default to 0% (no caching or batch saving) with a warning.",
              },
              {
                title: "Falls back to manual",
                body: "No key configured, timeout (20s), provider error, rate limit, daily budget exhausted or failed validation all return a typed error. The page shows it and keeps the manual form — the deterministic engine never needs AI.",
              },
              {
                title: "Per-IP rate limit",
                body: "Plain-English intake allows 5 requests per 10 minutes per IP. The share-link endpoint allows 30 per hour and lead capture 5 per 10 minutes. Buckets are fixed-window and reset automatically.",
              },
              {
                title: "Input length cap",
                body: "Descriptions are trimmed and rejected above 2,000 characters, and request bodies have a hard size limit. Output is capped at 900 tokens and a maximum of 10 lines.",
              },
              {
                title: "A visitor can't run up the LLM bill",
                body: `Before each call the worst-case cost is reserved against a daily cap (default $1, hard ceiling $5 even if misconfigured). The cap is shared through Upstash Redis when configured, and reconciled against actual token usage afterwards. When it is spent, AI intake pauses until 00:00 UTC.`,
              },
            ].map((card) => (
              <div key={card.title} className="card-flat p-5">
                <h3 className="text-base font-bold tracking-tight">{card.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                  {card.body}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink-soft">
            Provider keys, Supabase service-role keys and email keys are read
            only on the server from environment variables. Nothing secret is
            shipped to the browser and nothing secret is stored in this
            repository.
          </p>
        </section>

        {/* ──────────────────────────── Privacy ─────────────────────────── */}
        <section aria-labelledby="privacy">
          <SectionHeading id="privacy" eyebrow="Data" title="What is stored, and where">
            <p>
              Editing a workload sends nothing to a server — the draft lives in
              this browser&apos;s localStorage and you can clear it by loading an
              example or clearing site data. A network request happens only when
              you use plain-English intake, create a share link, or submit the
              email form.
            </p>
          </SectionHeading>
          <div className="mt-5 card-flat p-5 text-sm leading-relaxed text-ink-soft">
            <ul className="list-disc space-y-2 pl-5 marker:text-line-strong">
              <li>
                <span className="font-semibold text-ink">Share links:</span> the
                workload lines and computed report are stored under a random
                12-character id (72 bits) and shown publicly at{" "}
                <code>/r/&lt;id&gt;</code>. They never contain email, company,
                role or IP.
              </li>
              <li>
                <span className="font-semibold text-ink">Leads:</span> email,
                optional company, role and spend band, the linked report id
                (if any), email delivery status, a salted hash of the IP and a
                truncated user agent are stored in a separate leads store that
                is never rendered on a public page.
              </li>
              <li>
                <span className="font-semibold text-ink">Transactional email:</span>{" "}
                when configured, the report link and savings summary are sent
                through Resend. When email is not configured the lead is still
                saved and the page says honestly that no email was sent.
              </li>
            </ul>
          </div>
        </section>

        {/* ──────────────────────────── Limits ─────────────────────────── */}
        <section aria-labelledby="limits">
          <SectionHeading id="limits" eyebrow="Scope" title="What is deliberately not modelled">
            <p>
              An estimate is only honest if it is clear about its edges. The
              following are left out on purpose because they vary per account or
              cannot be verified from public pricing pages:
            </p>
          </SectionHeading>
          <div className="mt-5 card-flat p-5 text-sm leading-relaxed text-ink-soft">
            <ul className="list-disc space-y-2 pl-5 marker:text-line-strong">
              <li>Retries, failed requests, moderation calls and evaluation costs.</li>
              <li>Long-context price tiers and surcharges (Anthropic &gt;100K, OpenAI &gt;272K, Gemini &gt;200K prompts).</li>
              <li>Cache storage fees (Gemini explicit context caching, $1.00 per 1M tokens/hour) and future cache-write pricing changes (Gemini lists 1.25× writes from 2027-01-12).</li>
              <li>Together AI per-model batch rates, which were not verified — so no batch saving is counted for Together lines.</li>
              <li>Negotiated enterprise discounts, taxes, committed-use terms and minimum volumes.</li>
              <li>Free tiers (rate-limited, and some providers may train on free-tier traffic).</li>
            </ul>
            <p className="mt-3">
              Use the estimate to decide where to look; validate any switch on
              your own evaluations before migrating production traffic.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/#estimator" className="btn btn-primary">
              Run the estimator
            </Link>
            <span className="text-sm text-ink-soft">
              No login. No credit card. No spend data required.
            </span>
          </div>
        </section>
      </div>
    </main>
  );
}
