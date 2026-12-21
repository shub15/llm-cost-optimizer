import Link from "next/link";
import type { ReactNode } from "react";
import { Tabs } from "@/components/tabs";
import {
  CACHE_HIT_SHARE,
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
  commitment: "#101413",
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
        <h3
          id="lever-chart-title"
          className="text-lg font-semibold tracking-tight"
        >
          Savings by lever
        </h3>
        <p className="text-sm text-ink-soft tabular">
          Total{" "}
          <span className="font-semibold text-ink">
            {formatUSD(result.totals.monthlySavings)}/mo
          </span>
        </p>
      </figcaption>

      <ul className="mt-5 space-y-4">
        {LEVER_META.map((lever) => {
          const amount = levers[lever.key];
          const negative = amount < 0;
          const width =
            Math.abs(amount) < 0.005
              ? 0
              : Math.max(2, (Math.abs(amount) / max) * 100);
          return (
            <li key={lever.key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-ink">
                  <span className="mr-1.5 tabular text-ink-soft">
                    {lever.step}.
                  </span>
                  {lever.name}
                </span>
                <span
                  className={`shrink-0 font-semibold tabular ${negative ? "text-rust" : "text-ink"}`}
                >
                  {negative ? "−" : amount > 0.005 ? "+" : ""}
                  {formatUSD(Math.abs(amount))}
                  <span className="font-normal text-ink-soft">/mo</span>
                </span>
              </div>
              <div
                className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-paper-deep"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-sm"
                  style={{
                    width: `${width}%`,
                    backgroundColor: negative ? "#a63d2a" : BAR_COLORS[lever.key],
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-4 text-xs text-ink-soft">
        Each lever applies only to what the previous one leaves.{" "}
        <Link
          href="/methodology#levers"
          className="font-medium text-moss underline underline-offset-2"
        >
          How the levers stack
        </Link>
      </p>
    </figure>
  );
}

function AdviceBanner({ result }: { result: ReportResult }) {
  const { advice, totals } = result;

  if (advice.kind === "high-value") {
    return (
      <section
        className="rounded-xl border border-moss/40 bg-card p-6 sm:p-8"
        aria-labelledby="advice-headline"
      >
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-center">
          <div>
            <h2
              id="advice-headline"
              className="text-2xl font-bold leading-tight tracking-tight sm:text-[2rem]"
            >
              {advice.headline}
            </h2>
            <p className="mt-2 max-w-xl text-ink-soft">{advice.body}</p>
            <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <div>
                <dt className="text-ink-soft">Monthly saving</dt>
                <dd className="tabular text-lg font-semibold text-moss">
                  {formatUSD(totals.monthlySavings)}
                </dd>
              </div>
              <div>
                <dt className="text-ink-soft">Annual saving</dt>
                <dd className="tabular text-lg font-semibold text-moss">
                  {formatUSD(totals.annualSavings)}
                </dd>
              </div>
              <div>
                <dt className="text-ink-soft">After levers</dt>
                <dd className="tabular text-lg font-semibold">
                  {formatUSD(totals.optimizedMonthly)}/mo
                </dd>
              </div>
            </dl>
          </div>
          <div className="flex flex-col gap-2.5">
            <a href="#lead" className="btn btn-primary w-full">
              Get my savings plan
            </a>
            <Link href="/methodology#levers" className="btn btn-ghost w-full">
              Methodology
            </Link>
            <p className="text-xs text-ink-soft">
              Includes {formatUSD(totals.levers.commitment)}/mo committed capacity.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (advice.kind === "already-efficient") {
    return (
      <section
        className="rounded-xl border border-line bg-card p-6 sm:p-7"
        aria-labelledby="advice-headline"
      >
        <h2
          id="advice-headline"
          className="text-2xl font-bold tracking-tight sm:text-[1.7rem]"
        >
          {advice.headline}
        </h2>
        <p className="mt-2 max-w-2xl leading-relaxed text-ink-soft">
          {advice.body}
        </p>
        <a href="#lead" className="btn btn-ghost btn-sm mt-4">
          Talk to Meterline about the 20%
        </a>
      </section>
    );
  }

  if (advice.kind === "under-50") {
    return (
      <section
        className="rounded-xl border border-line bg-paper-deep/60 p-6 sm:p-7"
        aria-labelledby="advice-headline"
      >
        <h2
          id="advice-headline"
          className="text-2xl font-bold tracking-tight sm:text-[1.7rem]"
        >
          {advice.headline}
        </h2>
        <p className="mt-2 max-w-2xl leading-relaxed text-ink-soft">
          {advice.body}
        </p>
        <a href="#lead" className="btn btn-primary btn-sm mt-4">
          Notify me when prices drop
        </a>
      </section>
    );
  }

  if (advice.kind === "upgrade-needed") {
    return (
      <section
        role="alert"
        className="rounded-xl border border-amber-line bg-amber-bg p-6 sm:p-7"
        aria-labelledby="advice-headline"
      >
        <h2
          id="advice-headline"
          className="text-2xl font-bold tracking-tight text-ink sm:text-[1.7rem]"
        >
          {advice.headline}
        </h2>
        <p className="mt-2 max-w-2xl leading-relaxed text-ink-soft">
          {advice.body}
        </p>
      </section>
    );
  }

  return (
    <section
      className="rounded-xl border border-line bg-card p-6 sm:p-7"
      aria-labelledby="advice-headline"
    >
      <h2
        id="advice-headline"
        className="text-2xl font-bold tracking-tight sm:text-[1.7rem]"
      >
        {advice.headline}
      </h2>
      <p className="mt-2 max-w-2xl leading-relaxed text-ink-soft">
        {advice.body}
      </p>
      <a href="#lead" className="btn btn-ghost btn-sm mt-4">
        Email me this plan
      </a>
    </section>
  );
}

function KpiCards({ result }: { result: ReportResult }) {
  const { totals } = result;
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="card-flat p-5">
        <p className="text-sm text-ink-soft">Current spend</p>
        <p className="mt-2 text-[1.85rem] font-bold leading-none tracking-tight tabular sm:text-[2.1rem]">
          {formatUSD(totals.currentMonthly)}
        </p>
        <p className="mt-2 text-sm text-ink-soft">per month, at list</p>
      </div>
      <div className="card-flat p-5">
        <p className="text-sm text-ink-soft">After levers</p>
        <p className="mt-2 text-[1.85rem] font-bold leading-none tracking-tight tabular sm:text-[2.1rem]">
          {formatUSD(totals.optimizedMonthly)}
        </p>
        <p className="mt-2 text-sm text-ink-soft">per month, all five applied</p>
      </div>
      <div className="card-flat p-5">
        <p className="text-sm text-ink-soft">Annual savings</p>
        <p className="mt-2 text-[1.85rem] font-bold leading-none tracking-tight text-moss tabular sm:text-[2.1rem]">
          {formatUSD(totals.annualSavings)}
        </p>
        <p className="mt-2 text-sm text-ink-soft tabular">
          {formatUSD(totals.monthlySavings)}/mo ·{" "}
          {totals.savingsPct >= 0 ? "" : "−"}
          {Math.abs(totals.savingsPct).toFixed(1)}% of current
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
    <article className="card-flat" aria-labelledby={headingId}>
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-start justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
          <div className="min-w-0">
            <p className="text-xs font-medium text-ink-soft">
              Line {index + 1}
              {line.label ? ` · ${line.label}` : ""}
            </p>
            <span
              id={headingId}
              className="mt-1 block text-lg font-semibold tracking-tight sm:text-xl"
            >
              {TASK_LABELS[input.taskType]}{" "}
              <span className="font-normal text-ink-soft">
                · {QUALITY_LABELS[input.qualityRequirement]}
              </span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {!line.currentMeetsRequirement && (
              <span className="chip chip-amber">Below quality bar</span>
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
            <span className="text-xs font-medium text-ink-soft group-open:hidden">
              Details +
            </span>
            <span className="hidden text-xs font-medium text-ink-soft group-open:inline">
              Hide −
            </span>
          </div>
        </summary>

        <div className="border-t border-line px-4 pb-5 pt-4 sm:px-5 sm:pb-6">
          <p className="text-sm text-ink-soft tabular">
            {formatNumber(input.requestsPerMonth)} req/mo ·{" "}
            {formatNumber(input.avgInputTokens)} in /{" "}
            {formatNumber(input.avgOutputTokens)} out ·{" "}
            {formatShare(input.repeatedPrefixShare)} repeated prefix ·{" "}
            {formatShare(input.batchableShare)} can wait
          </p>

          <div className="mt-4 grid items-stretch gap-3 md:grid-cols-[1fr_auto_1fr]">
        <div className="rounded-lg border border-line bg-paper p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-soft">
              Current
            </p>
            <span className={tierChipClass(line.currentModel.tierForTask)}>
              {line.currentModel.tierLabel}
            </span>
          </div>
          <p className="mt-1.5 text-base font-semibold leading-snug">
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
            <span className="text-ink-soft">at list</span>
          </p>
        </div>

        <div
          className="hidden items-center justify-center px-1 text-xl text-ink-soft md:flex"
          aria-hidden="true"
        >
          →
        </div>

        <div className="rounded-lg border border-moss/35 bg-[#f4faf6] p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-moss">
              Recommended
            </p>
            <span className={tierChipClass(line.chosenModel.tierForTask)}>
              {line.chosenModel.tierLabel}
            </span>
          </div>
          <p className="mt-1.5 text-base font-semibold leading-snug">
            {line.chosenModel.name}
          </p>
          <p className="text-xs text-ink-soft">
            {line.chosenModel.providerName} · ${line.chosenModel.inputPerM} in / $
            {line.chosenModel.outputPerM} out per 1M
            {line.chosenModel.cacheReadPerM !== null
              ? ` · cached $${line.chosenModel.cacheReadPerM}`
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
          <span className="chip">No lever moves the needle here</span>
        ) : (
          activeLevers.map((lever) => (
            <span key={lever.key} className="chip tabular">
              <span className="text-ink-soft">{lever.step}.</span> {lever.short}{" "}
              <SignedAmount
                value={line.levers[lever.key]}
                className="font-semibold"
              />
              /mo
            </span>
          ))
        )}
      </div>

      <div className="mt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-semibold">Top 3 options</p>
          <p className="text-xs text-ink-soft">with caching + batch</p>
        </div>
        <div className="mt-2 overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <caption className="sr-only">
              Top three eligible model options for line {index + 1}, cheapest
              first
            </caption>
            <thead className="bg-paper text-xs text-ink-soft">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Model
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Tier
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Est. $/mo
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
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
                      ? "border-t border-line bg-[#f4faf6]"
                      : "border-t border-line"
                  }
                >
                  <th scope="row" className="px-3 py-2.5 align-top font-semibold">
                    {option.name}
                    <span className="block text-xs font-normal text-ink-soft">
                      {option.providerName}
                      {option.isCurrent ? " · current" : ""}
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

      <details className="group/lever mt-4 rounded-lg border border-line bg-paper/60">
        <summary className="flex items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
          <span>Lever-by-lever math</span>
          <span className="text-xs font-normal text-ink-soft group-open/lever:hidden">
            Show
          </span>
          <span className="hidden text-xs font-normal text-ink-soft group-open/lever:inline">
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
                  className="font-semibold"
                />
              </div>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  {reasonByLever[lever.key]}
                </p>
              </li>
            ))}
          </ol>
        </details>
        </div>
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
      <h3 id="assumptions-title" className="text-lg font-semibold tracking-tight">
        Assumptions
      </h3>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-soft marker:text-line-strong">
        <li>
          Official list prices checked {formatDate(result.pricesCheckedDate)}.
          The only non-list discount is Meterline&apos;s 20%.{" "}
          <Link
            href="/methodology#pricing"
            className="font-medium text-moss underline underline-offset-2"
          >
            Pricing sources
          </Link>
          .
        </li>
        <li>
          Model: cheapest eligible at list; ties go to higher tier, then lower
          output price.
        </li>
        <li>
          Caching: {Math.round(CACHE_HIT_SHARE * 100)}% of repeated-prefix input
          hits the cache; {Math.round((1 - CACHE_HIT_SHARE) * 100)}% pays the
          write price. Output is never cached.
        </li>
        <li>
          Batch: waitable share at 50% off where it stacks with caching or beats
          the cached price.
        </li>
        <li>
          Committed capacity: flat 20% off remaining spend. No term or minimum.
        </li>
        <li>
          Not modelled: retries, evals, long-context surcharges, cache storage,
          taxes, negotiated discounts. Test before switching.
        </li>
      </ul>

      {result.routingAssumptions.length > 0 && (
        <details className="mt-4 border-t border-line pt-3">
          <summary className="text-sm font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
            Routing shares
          </summary>
          <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink-soft">
            {result.routingAssumptions.map((assumption) => (
              <li key={assumption.taskType}>
                <span className="font-medium text-ink">
                  {assumption.taskLabel} — {formatShare(assumption.share)}:
                </span>{" "}
                {assumption.rationale}
              </li>
            ))}
          </ul>
        </details>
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

  const overview = (
    <div className="space-y-5">
      <AdviceBanner result={result} />
      <KpiCards result={result} />
      <LeverChart result={result} />

      {advice.prominentMeterline && (
        <aside
          className="card p-6 sm:p-8"
          aria-labelledby="meterline-cta-title"
        >
          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-center">
            <div>
              <h3
                id="meterline-cta-title"
                className="text-2xl font-bold leading-tight tracking-tight sm:text-[1.8rem]"
              >
                {formatUSD(totals.monthlySavings)}/mo is worth a 30-minute call.
              </h3>
              <p className="mt-2 max-w-xl text-sm text-ink-soft">
                Includes {formatUSD(totals.levers.commitment)}/mo from Meterline
                committed capacity. We&apos;ll confirm the real number.
              </p>
            </div>
            <div className="flex flex-col gap-2.5">
              <a href="#lead" className="btn btn-primary w-full">
                Get my savings plan
              </a>
              <Link
                href="/methodology#commitment"
                className="btn btn-ghost w-full"
              >
                How committed capacity works
              </Link>
            </div>
          </div>
        </aside>
      )}

      {footer}
    </div>
  );

  const lineByLine = (
    <section aria-labelledby="lines-title" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="lines-title" className="text-lg font-semibold tracking-tight">
            Line-by-line
          </h2>
          {totals.levers.commitment > 0 && (
            <p className="mt-0.5 text-sm text-ink-soft tabular">
              Includes{" "}
              <span className="font-medium text-ink">
                {formatUSD(totals.levers.commitment)}/mo
              </span>{" "}
              committed capacity
            </p>
          )}
        </div>
      </div>
      {lines.map((line, index) => (
        <LineCard key={line.id} line={line} index={index} />
      ))}
    </section>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">
          {variant === "public" ? "Shared report" : "Your estimate"} · Prices
          checked {formatDate(result.pricesCheckedDate)}
        </p>
        {topActions}
      </div>

      <Tabs
        ariaLabel={variant === "public" ? "Report sections" : "Estimate sections"}
        defaultValue="overview"
        items={[
          { id: "overview", label: "Overview", content: overview },
          {
            id: "lines",
            label: "Line by line",
            badge: lines.length,
            content: lineByLine,
          },
          {
            id: "assumptions",
            label: "Assumptions",
            content: <Assumptions result={result} />,
          },
        ]}
      />
    </div>
  );
}
