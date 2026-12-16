import Link from "next/link";
import type { ReactNode } from "react";
import {
  COMMITMENT_DISCOUNT,
  LEVER_META,
  type LeverKey,
  type ReportResult,
} from "@/lib/engine";
import { QUALITY_LABELS, TASK_LABELS } from "@/lib/catalog";
import {
  formatDate,
  formatNumber,
  formatShare,
  formatUSD,
} from "@/lib/format";

const BAR_COLORS: Record<LeverKey, string> = {
  downgrade: "#145c43",
  caching: "#1f8a5b",
  batch: "#3f9e73",
  routing: "#74b999",
  commitment: "#0f1713",
};

function tierChipClass(tier: number): string {
  if (tier === 3) return "chip chip-moss";
  if (tier === 2) return "chip";
  return "chip chip-amber";
}

function SignedAmount({
  value,
  className = "",
}: {
  value: number;
  className?: string;
}) {
  const negative = value < 0;
  const rounded = Math.abs(value) < 0.005 ? 0 : value;
  return (
    <span className={`tabular ${negative ? "text-rust" : ""} ${className}`}>
      {rounded < 0 ? "−" : rounded > 0 ? "+" : ""}
      {formatUSD(Math.abs(rounded))}
    </span>
  );
}

function LeverChart({ result }: { result: ReportResult }) {
  const levers = result.totals.levers;
  const max = Math.max(
    1e-9,
    ...LEVER_META.map((lever) => Math.abs(levers[lever.key])),
  );
  return (
    <figure
      className="card-flat p-5 sm:p-6"
      aria-labelledby="lever-chart-title"
    >
      <figcaption className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3
            id="lever-chart-title"
            className="text-lg font-bold tracking-tight"
          >
            Where the savings come from
          </h3>
          <p className="mt-0.5 text-sm text-ink-soft">
            Monthly savings by lever, applied in this order.
          </p>
        </div>
        <p className="text-sm text-ink-soft tabular">
          Total{" "}
          <span className="font-bold text-ink">
            {formatUSD(result.totals.monthlySavings)}/mo
          </span>
        </p>
      </figcaption>

      <ul className="mt-5 space-y-4">
        {LEVER_META.map((lever, index) => {
          const amount = levers[lever.key];
          const negative = amount < 0;
          const width =
            Math.abs(amount) < 0.005
              ? 0
              : Math.max(2, (Math.abs(amount) / max) * 100);
          return (
            <li key={lever.key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold text-ink">
                  <span className="mr-1.5 tabular text-ink-soft">
                    {lever.step}.
                  </span>
                  {lever.name}
                </span>
                <span
                  className={`shrink-0 font-bold tabular ${negative ? "text-rust" : "text-ink"}`}
                >
                  {negative ? "−" : amount > 0.005 ? "+" : ""}
                  {formatUSD(Math.abs(amount))}
                  <span className="font-medium text-ink-soft">/mo</span>
                </span>
              </div>
              <div
                className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-paper-deep"
                aria-hidden="true"
              >
                <div
                  className="bar-grow h-full rounded-full"
                  style={{
                    width: `${width}%`,
                    backgroundColor: negative ? "#a63d2a" : BAR_COLORS[lever.key],
                    animationDelay: `${index * 70}ms`,
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-5 text-xs leading-relaxed text-ink-soft">
        Each lever is measured on the spend the previous lever leaves behind.
        The five bars therefore add up to exactly the monthly saving — and
        caching is never counted on a model the engine just replaced.{" "}
        <Link
          href="/methodology#levers"
          className="font-semibold text-moss underline underline-offset-2"
        >
          Read the lever order
        </Link>
      </p>
    </figure>
  );
}

function AdviceBanner({ result }: { result: ReportResult }) {
  const { advice, totals } = result;
  const lines = result.lines.length;

  if (advice.kind === "high-value") {
    return (
      <section
        className="dark-panel rise rounded-[22px] p-6 sm:p-8"
        aria-labelledby="advice-headline"
      >
        <p className="eyebrow text-lime">Biggest opportunity</p>
        <div className="mt-2 grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-end">
          <div>
            <h2
              id="advice-headline"
              className="text-2xl font-bold leading-tight tracking-tight text-white sm:text-[2rem]"
            >
              {advice.headline}
            </h2>
            <p className="mt-3 max-w-2xl leading-relaxed text-paper/80">
              {advice.body}
            </p>
            <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <div>
                <dt className="text-paper/60">Est. monthly saving</dt>
                <dd className="tabular text-lg font-bold text-lime">
                  {formatUSD(totals.monthlySavings)}
                </dd>
              </div>
              <div>
                <dt className="text-paper/60">Est. annual saving</dt>
                <dd className="tabular text-lg font-bold text-lime">
                  {formatUSD(totals.annualSavings)}
                </dd>
              </div>
              <div>
                <dt className="text-paper/60">Spend after all levers</dt>
                <dd className="tabular text-lg font-bold text-white">
                  {formatUSD(totals.optimizedMonthly)}/mo
                </dd>
              </div>
            </dl>
          </div>
          <div className="flex flex-col gap-2.5">
            <a href="#lead" className="btn btn-lime w-full">
              Get my savings plan
            </a>
            <Link
              href="/methodology#levers"
              className="btn btn-outline-light w-full"
            >
              How the math works
            </Link>
            <p className="text-xs leading-relaxed text-paper/60">
              This estimate already includes Meterline&apos;s flat 20%{" "}
              committed-capacity discount ({formatUSD(totals.levers.commitment)}
              /mo) on the spend that remains.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (advice.kind === "already-efficient") {
    return (
      <section
        className="rise rounded-[22px] border border-[#bcdccb] bg-[#f1f8f3] p-6 sm:p-7"
        aria-labelledby="advice-headline"
      >
        <p className="eyebrow">Honest answer</p>
        <h2
          id="advice-headline"
          className="mt-1 text-2xl font-bold tracking-tight sm:text-[1.7rem]"
        >
          {advice.headline}
        </h2>
        <p className="mt-2 max-w-3xl leading-relaxed text-ink-soft">
          {advice.body}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a href="#lead" className="btn btn-ghost btn-sm">
            Talk to Meterline about the 20%
          </a>
          <span className="text-xs text-ink-soft">
            No call needed if you&apos;d rather not — the report above is yours
            to keep.
          </span>
        </div>
      </section>
    );
  }

  if (advice.kind === "under-50") {
    return (
      <section
        className="rise rounded-[22px] border border-line bg-paper-deep/60 p-6 sm:p-7"
        aria-labelledby="advice-headline"
      >
        <p className="eyebrow">Honest answer</p>
        <h2
          id="advice-headline"
          className="mt-1 text-2xl font-bold tracking-tight sm:text-[1.7rem]"
        >
          {advice.headline}
        </h2>
        <p className="mt-2 max-w-3xl leading-relaxed text-ink-soft">
          {advice.body}
        </p>
        <div className="mt-4">
          <a href="#lead" className="btn btn-primary btn-sm">
            Tell me when prices drop for my stack
          </a>
        </div>
      </section>
    );
  }

  if (advice.kind === "upgrade-needed") {
    return (
      <section
        role="alert"
        className="rise rounded-[22px] border border-amber-line bg-amber-bg p-6 sm:p-7"
        aria-labelledby="advice-headline"
      >
        <p className="eyebrow text-amber">Quality check</p>
        <h2
          id="advice-headline"
          className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-[1.7rem]"
        >
          {advice.headline}
        </h2>
        <p className="mt-2 max-w-3xl leading-relaxed text-ink-soft">
          {advice.body}
        </p>
      </section>
    );
  }

  return (
    <section
      className="rise rounded-[22px] border border-line bg-card p-6 sm:p-7"
      aria-labelledby="advice-headline"
    >
      <p className="eyebrow">
        {lines} workload line{lines === 1 ? "" : "s"} modelled
      </p>
      <h2
        id="advice-headline"
        className="mt-1 text-2xl font-bold tracking-tight sm:text-[1.7rem]"
      >
        {advice.headline}
      </h2>
      <p className="mt-2 max-w-3xl leading-relaxed text-ink-soft">
        {advice.body}
      </p>
      <a href="#lead" className="btn btn-ghost btn-sm mt-4">
        Get this plan by email
      </a>
    </section>
  );
}

function KpiCards({ result }: { result: ReportResult }) {
  const { totals } = result;
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="card-flat p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-soft">
          Current monthly spend
        </p>
        <p className="mt-2 text-[1.85rem] font-bold leading-none tracking-tight tabular sm:text-[2.1rem]">
          {formatUSD(totals.currentMonthly)}
        </p>
        <p className="mt-2 text-sm text-ink-soft">
          at list prices across {result.lines.length} line
          {result.lines.length === 1 ? "" : "s"}
        </p>
      </div>
      <div className="card-flat p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-soft">
          Optimised monthly spend
        </p>
        <p className="mt-2 text-[1.85rem] font-bold leading-none tracking-tight tabular sm:text-[2.1rem]">
          {formatUSD(totals.optimizedMonthly)}
        </p>
        <p className="mt-2 text-sm text-ink-soft">
          after all five levers, including committed capacity
        </p>
      </div>
      <div className="rounded-2xl border border-ink bg-ink p-5 text-paper">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-paper/65">
          Annual savings
        </p>
        <p className="mt-2 text-[1.85rem] font-bold leading-none tracking-tight text-lime tabular sm:text-[2.1rem]">
          {formatUSD(totals.annualSavings)}
        </p>
        <p className="mt-2 text-sm text-paper/75 tabular">
          {formatUSD(totals.monthlySavings)}/mo ·{" "}
          {totals.savingsPct >= 0 ? "" : "−"}
          {Math.abs(totals.savingsPct).toFixed(1)}% of current spend
        </p>
      </div>
    </div>
  );
}

function LineCard({
  line,
  index,
}: {
  line: ReportResult["lines"][number];
  index: number;
}) {
  const input = line.input;
  const headingId = `line-${line.id}-title`;
  const activeLevers = LEVER_META.filter(
    (lever) => Math.abs(line.levers[lever.key]) > 0.005,
  );
  const reasonByLever: Record<LeverKey, string> = {
    downgrade: line.modelChange.reason,
    caching: line.reasons.caching,
    batch: line.reasons.batch,
    routing: line.reasons.routing,
    commitment: line.reasons.commitment,
  };

  return (
    <article className="card-flat p-5 sm:p-6" aria-labelledby={headingId}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-soft">
            Line {index + 1}
            {line.label ? ` · ${line.label}` : ""}
          </p>
          <h3
            id={headingId}
            className="mt-1 text-lg font-bold tracking-tight sm:text-xl"
          >
            {TASK_LABELS[input.taskType]}{" "}
            <span className="font-medium text-ink-soft">
              · {QUALITY_LABELS[input.qualityRequirement]}
            </span>
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {!line.currentMeetsRequirement && (
            <span className="chip chip-amber">Below your quality bar</span>
          )}
          {line.modelChange.changed ? (
            <span className="chip chip-moss tabular">
              Model swap · saves {formatUSD(Math.max(0, line.levers.downgrade))}/mo
            </span>
          ) : (
            <span className="chip">Model kept</span>
          )}
          <span className="chip chip-lime tabular">
            Total {formatUSD(line.monthlySavings)}/mo
          </span>
        </div>
      </header>

      <p className="mt-2 text-sm leading-relaxed text-ink-soft tabular">
        {formatNumber(input.requestsPerMonth)} requests/mo ·{" "}
        {formatNumber(input.avgInputTokens)} in /{" "}
        {formatNumber(input.avgOutputTokens)} out tokens per request ·{" "}
        {formatShare(input.repeatedPrefixShare)} repeated prefix ·{" "}
        {formatShare(input.batchableShare)} can wait up to 24h
      </p>

      <div className="mt-4 grid items-stretch gap-3 md:grid-cols-[1fr_auto_1fr]">
        <div className="rounded-xl border border-line bg-white/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-soft">
              Current model
            </p>
            <span className={tierChipClass(line.currentModel.tierForTask)}>
              {line.currentModel.tierLabel} tier
            </span>
          </div>
          <p className="mt-1.5 text-base font-bold leading-snug">
            {line.currentModel.name}
          </p>
          <p className="text-xs text-ink-soft">
            {line.currentModel.providerName} · ${line.currentModel.inputPerM} in
            / ${line.currentModel.outputPerM} out per 1M
          </p>
          <p className="mt-2 text-sm tabular">
            <span className="font-semibold">
              {formatUSD(line.currentMonthly)}/mo
            </span>{" "}
            <span className="text-ink-soft">at list price</span>
          </p>
        </div>

        <div
          className="hidden items-center justify-center px-1 text-2xl text-ink-soft md:flex"
          aria-hidden="true"
        >
          →
        </div>

        <div className="rounded-xl border-2 border-moss/35 bg-[#f1f8f3] p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-moss">
              Recommended
            </p>
            <span className={tierChipClass(line.chosenModel.tierForTask)}>
              {line.chosenModel.tierLabel} tier
            </span>
          </div>
          <p className="mt-1.5 text-base font-bold leading-snug">
            {line.chosenModel.name}
          </p>
          <p className="text-xs text-ink-soft">
            {line.chosenModel.providerName} · ${line.chosenModel.inputPerM} in / $
            {line.chosenModel.outputPerM} out per 1M
            {line.chosenModel.cacheReadPerM !== null
              ? ` · cached input $${line.chosenModel.cacheReadPerM}`
              : ""}
          </p>
          <p className="mt-2 text-sm tabular">
            <span className="font-semibold">
              {formatUSD(line.optimizedMonthly)}/mo
            </span>{" "}
            <span className="text-ink-soft">after all levers</span>
          </p>
        </div>
      </div>

      <p className="mt-3.5 text-sm leading-relaxed text-ink">
        <span className="font-semibold">Why: </span>
        {line.modelChange.reason}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Levers used on this line">
        {activeLevers.length === 0 ? (
          <span className="chip">No lever moves the needle on this line</span>
        ) : (
          activeLevers.map((lever) => (
            <span key={lever.key} className="chip tabular">
              <span className="text-ink-soft">{lever.step}.</span> {lever.short}{" "}
              <SignedAmount
                value={line.levers[lever.key]}
                className="font-bold"
              />
              /mo
            </span>
          ))
        )}
      </div>

      <div className="mt-5">
        <p className="label">
          Top 3 model options for this line{" "}
          <span className="font-normal normal-case text-ink-soft">
            · est. monthly cost with caching + batch
          </span>
        </p>
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[620px] border-collapse text-left text-sm">
            <caption className="sr-only">
              Top three eligible model options for line {index + 1}, cheapest
              first
            </caption>
            <thead className="bg-paper-deep/70 text-[0.68rem] uppercase tracking-[0.1em] text-ink-soft">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Model
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Quality tier
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Est. $/mo
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Trade-off
                </th>
              </tr>
            </thead>
            <tbody>
              {line.topOptions.map((option) => (
                <tr
                  key={option.modelId}
                  className={
                    option.isRecommended
                      ? "border-t border-line bg-[#f1f8f3]"
                      : "border-t border-line"
                  }
                >
                  <th scope="row" className="px-3 py-2.5 align-top font-semibold">
                    {option.name}
                    <span className="block text-xs font-normal text-ink-soft">
                      {option.providerName}
                      {option.isCurrent ? " · your current model" : ""}
                    </span>
                  </th>
                  <td className="px-3 py-2.5 align-top">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className={tierChipClass(option.tier)}>
                        {option.tierLabel}
                      </span>
                      {option.isRecommended && (
                        <span className="chip chip-moss">Recommended</span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right align-top font-semibold tabular">
                    {formatUSD(option.monthlyCost)}
                  </td>
                  <td className="px-3 py-2.5 align-top text-ink-soft">
                    {option.tradeoff}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <details className="group mt-4 rounded-xl border border-line bg-white/50">
        <summary className="flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-semibold">
          <span>Lever-by-lever math for this line</span>
          <span className="text-xs font-medium text-ink-soft group-open:hidden">
            Show 5 steps
          </span>
          <span className="hidden text-xs font-medium text-ink-soft group-open:inline">
            Hide
          </span>
        </summary>
        <ol className="space-y-3.5 border-t border-line px-4 py-4">
          {LEVER_META.map((lever) => (
            <li key={lever.key}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-semibold">
                <span>
                  <span className="mr-1.5 tabular text-ink-soft">
                    {lever.step}.
                  </span>
                  {lever.name}
                </span>
                <SignedAmount
                  value={line.levers[lever.key]}
                  className="font-bold"
                />
              </div>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                {reasonByLever[lever.key]}
              </p>
            </li>
          ))}
        </ol>
      </details>
    </article>
  );
}

function Assumptions({ result }: { result: ReportResult }) {
  return (
    <section
      className="card-flat p-5 sm:p-6"
      aria-labelledby="assumptions-title"
    >
      <h3 id="assumptions-title" className="text-lg font-bold tracking-tight">
        Assumptions behind these numbers
      </h3>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-soft marker:text-line-strong">
        <li>
          Prices are official provider list prices checked on{" "}
          {formatDate(result.pricesCheckedDate)}. The only non-list discount is
          the 20% committed-capacity assumption.{" "}
          <Link
            href="/methodology#pricing"
            className="font-semibold text-moss underline underline-offset-2"
          >
            Pricing sources
          </Link>
          .
        </li>
        <li>
          Model choice: the cheapest eligible model by list price for this
          line&apos;s token mix; ties go to the higher quality tier, then the
          lower output price.
        </li>
        <li>
          Prompt caching: only the repeated-prefix share of input. 90% of those
          tokens hit the cache at the provider&apos;s cached-input price and 10%
          pay its cache-write or cache-miss price. Output tokens are never
          cached.
        </li>
        <li>
          Batch / off-peak: only the share of traffic that can wait up to 24
          hours, at the provider&apos;s 50% discount. DeepSeek&apos;s discount is
          off-peak scheduling. Groq and Mistral do not stack batch with caching,
          so batch is applied only where it beats the cached sync price.
        </li>
        <li>
          Meterline committed capacity: flat 20% off the spend remaining after
          every other lever. No term length, minimum or usage commitment is
          modelled.
        </li>
        <li>
          Not modelled: retries, failed requests, evaluation costs,
          long-context surcharges, cache storage fees, taxes and negotiated
          discounts. Estimates are directional — test recommended models on
          your own evals before switching.
        </li>
      </ul>

      {result.routingAssumptions.length > 0 && (
        <div className="mt-4 rounded-xl bg-paper-deep/50 p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-soft">
            Easy-request split used for routing
          </p>
          <ul className="mt-2 space-y-2 text-sm leading-relaxed text-ink-soft">
            {result.routingAssumptions.map((assumption) => (
              <li key={assumption.taskType}>
                <span className="font-semibold text-ink">
                  {assumption.taskLabel} — {formatShare(assumption.share)}:
                </span>{" "}
                {assumption.rationale}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export interface ResultsViewProps {
  result: ReportResult;
  variant?: "app" | "public";
  topActions?: ReactNode;
  footer?: ReactNode;
}

/**
 * The full results experience, shared by the estimator and the public
 * /r/<id> report page. Purely presentational: it renders the ReportResult it
 * is given and never sees lead PII.
 */
export function ResultsView({
  result,
  variant = "app",
  topActions,
  footer,
}: ResultsViewProps) {
  const lines = result.lines;
  const { totals, advice } = result;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">
            {variant === "public" ? "Shared report" : "Your estimate"} · prices
            checked {formatDate(result.pricesCheckedDate)}
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            {lines.length} workload line{lines.length === 1 ? "" : "s"} ·
            deterministic math, no login
          </p>
        </div>
        {topActions}
      </div>

      <AdviceBanner result={result} />
      <KpiCards result={result} />

      <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <LeverChart result={result} />
        <div className="card-flat p-5 sm:p-6">
          <h3 className="text-lg font-bold tracking-tight">
            How to read this
          </h3>
          <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-ink-soft">
            <li>
              <span className="font-semibold text-ink">1. Swap first.</span>{" "}
              Each line moves to the cheapest model that clears its quality bar
              for that task, priced at list.
            </li>
            <li>
              <span className="font-semibold text-ink">2. Then cache.</span>{" "}
              Only the repeated prefix on the model you keep, using that
              provider&apos;s cached-input and cache-write prices.
            </li>
            <li>
              <span className="font-semibold text-ink">3. Batch or go
              off-peak.</span>{" "}
              Only the waitable traffic, and only where the provider allows it
              to stack with caching or where it beats the cached sync price.
            </li>
            <li>
              <span className="font-semibold text-ink">4. Route the easy
              share.</span>{" "}
              Easy requests go to the cheapest model that still works for the
              task; hard requests stay put.
            </li>
            <li>
              <span className="font-semibold text-ink">5. Commit last.</span>{" "}
              Meterline&apos;s flat 20% applies only to the spend the other four
              levers leave behind.
            </li>
          </ol>
          <p className="mt-3 text-xs leading-relaxed text-ink-soft">
            Everything above is computed in your browser by{" "}
            <span className="font-mono text-[0.72rem]">src/lib/engine.ts</span>{" "}
            and re-computed on the server before a share link is saved.
          </p>
        </div>
      </div>

      <section aria-labelledby="lines-title" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="lines-title" className="text-xl font-bold tracking-tight">
              Line-by-line breakdown
            </h2>
            <p className="text-sm text-ink-soft">
              Current model → recommended change, the saving, and the top three
              options we compared.
            </p>
          </div>
          {totals.levers.commitment > 0 && (
            <p className="text-sm text-ink-soft tabular">
              Includes{" "}
              <span className="font-semibold text-ink">
                {formatUSD(totals.levers.commitment)}/mo
              </span>{" "}
              Meterline committed capacity
            </p>
          )}
        </div>
        {lines.map((line, index) => (
          <LineCard key={line.id} line={line} index={index} />
        ))}
      </section>

      <Assumptions result={result} />

      {advice.prominentMeterline && (
        <aside
          className="dark-panel rounded-[22px] p-6 sm:p-8"
          aria-labelledby="meterline-cta-title"
        >
          <p className="eyebrow text-lime">Meterline committed capacity</p>
          <div className="mt-2 grid gap-5 lg:grid-cols-[1.5fr_1fr] lg:items-end">
            <div>
              <h3
                id="meterline-cta-title"
                className="text-2xl font-bold leading-tight tracking-tight text-white sm:text-[1.8rem]"
              >
                {formatUSD(totals.monthlySavings)}/mo is worth a 30-minute
                conversation.
              </h3>
              <p className="mt-2 max-w-2xl leading-relaxed text-paper/80">
                The plan above already includes a flat 20% off the{" "}
                {formatUSD(totals.optimizedMonthly / (1 - COMMITMENT_DISCOUNT))}/mo that
                remains after model, caching, batch and routing changes — that
                is {formatUSD(totals.levers.commitment)}/mo through Meterline
                committed capacity. We&apos;ll confirm the real number on a
                call and send the plan in writing.
              </p>
            </div>
            <div className="flex flex-col gap-2.5">
              <a href="#lead" className="btn btn-lime w-full">
                Get my savings plan
              </a>
              <Link
                href="/methodology#commitment"
                className="btn btn-outline-light w-full"
              >
                What committed capacity means
              </Link>
            </div>
          </div>
        </aside>
      )}

      {footer}
    </div>
  );
}
