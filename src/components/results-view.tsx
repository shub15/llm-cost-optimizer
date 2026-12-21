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

function tierChipClass(tier: number): string {
  if (tier === 3) return "chip chip-accent";
  if (tier === 2) return "chip";
  return "chip chip-quiet";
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
    <span className={`tabular ${negative ? "text-danger" : ""} ${className}`}>
      {rounded < 0 ? "−" : rounded > 0 ? "+" : ""}
      {formatUSD(Math.abs(rounded))}
    </span>
  );
}

function SummaryPanel({ result }: { result: ReportResult }) {
  const { totals } = result;
  const levers = totals.levers;
  const max = Math.max(
    1e-9,
    ...LEVER_META.map((lever) => Math.abs(levers[lever.key])),
  );
  const savingsPct =
    totals.currentMonthly > 0
      ? Math.round((totals.monthlySavings / totals.currentMonthly) * 100)
      : 0;

  return (
    <section className="surface overflow-hidden" aria-labelledby="summary-title">
      <h2 id="summary-title" className="sr-only">
        Monthly cost summary
      </h2>
      <dl className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-6">
          <dt className="t-eyebrow">Current spend</dt>
          <dd className="mt-3 t-metric">
            {formatUSD(totals.currentMonthly)}
            <span className="mt-2 block text-xs font-normal tracking-normal text-ink-soft">
              per month at list
            </span>
          </dd>
        </div>
        <div className="p-6">
          <dt className="t-eyebrow">After five levers</dt>
          <dd className="mt-3 t-metric text-accent">
            {formatUSD(totals.optimizedMonthly)}
            <span className="mt-2 block text-xs font-normal tracking-normal text-ink-soft">
              per month
            </span>
          </dd>
        </div>
        <div className="p-6">
          <dt className="t-eyebrow">Monthly savings</dt>
          <dd className="mt-3 t-metric">
            {formatUSD(totals.monthlySavings)}
            <span className="mt-2 block text-xs font-normal tracking-normal text-ink-soft tabular">
              {savingsPct}% lower
            </span>
          </dd>
        </div>
      </dl>

      <div className="border-t border-line p-6">
        <figure aria-labelledby="lever-chart-title">
          <figcaption id="lever-chart-title" className="t-h3">
            Savings by lever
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
                      <span className="mr-2 font-mono text-xs font-normal text-ink-soft tabular">
                        {lever.step}.
                      </span>
                      {lever.name}
                    </span>
                    <span
                      className={`shrink-0 font-medium tabular ${
                        negative ? "text-danger" : "text-ink"
                      }`}
                    >
                      {negative ? "−" : amount > 0.005 ? "+" : ""}
                      {formatUSD(Math.abs(amount))}
                      <span className="font-normal text-ink-soft">/mo</span>
                    </span>
                  </div>
                  <div
                    className="mt-2 h-1.5 w-full overflow-hidden rounded-[2px] bg-paper-deep"
                    aria-hidden="true"
                  >
                    <div
                      className={`h-full rounded-[2px] ${
                        negative ? "bg-danger" : "bg-accent"
                      }`}
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </figure>
      </div>
    </section>
  );
}

function AdviceBanner({ result }: { result: ReportResult }) {
  const { advice } = result;

  const tone =
    advice.kind === "upgrade-needed"
      ? "border-warn-line bg-warn-bg"
      : advice.kind === "high-value"
        ? "border-accent"
        : "";

  let cta: ReactNode = null;
  if (advice.kind === "already-efficient") {
    cta = (
      <a href="#lead" className="btn btn-ghost btn-sm mt-5">
        Talk to Meterline about the 20%
      </a>
    );
  } else if (advice.kind === "under-50") {
    cta = (
      <a href="#lead" className="btn btn-primary btn-sm mt-5">
        Notify me when prices drop
      </a>
    );
  } else if (advice.kind === "standard") {
    cta = (
      <a href="#lead" className="btn btn-ghost btn-sm mt-5">
        Email me this plan
      </a>
    );
  }

  return (
    <section
      className={`surface p-6 sm:p-8 ${tone}`}
      aria-labelledby="advice-headline"
      role={advice.kind === "upgrade-needed" ? "alert" : undefined}
    >
      <h2 id="advice-headline" className="t-h2 text-ink">
        {advice.headline}
      </h2>
      <p className="mt-3 max-w-2xl t-body text-ink-soft">{advice.body}</p>
      {cta}
    </section>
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
  const reasonByLever: Record<LeverKey, string> = {
    downgrade: line.modelChange.reason,
    caching: line.reasons.caching,
    batch: line.reasons.batch,
    routing: line.reasons.routing,
    commitment: line.reasons.commitment,
  };

  return (
    <article className="surface" aria-labelledby={headingId}>
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-start justify-between gap-4 p-5 transition-colors hover:bg-paper sm:p-6 [&::-webkit-details-marker]:hidden">
          <div className="min-w-0">
            <p className="t-eyebrow">
              Line {index + 1}
              {line.label ? ` · ${line.label}` : ""}
            </p>
            <span
              id={headingId}
              className="mt-2 block text-lg font-semibold tracking-[-0.015em] sm:text-xl"
            >
              {TASK_LABELS[input.taskType]}{" "}
              <span className="font-normal text-ink-soft">
                · {QUALITY_LABELS[input.qualityRequirement]}
              </span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!line.currentMeetsRequirement && (
              <span className="chip chip-warn">Below quality bar</span>
            )}
            <span className="chip chip-accent tabular">
              Total {formatUSD(line.monthlySavings)}/mo
            </span>
            <span className="ml-1 text-sm font-medium text-ink-soft group-open:hidden">
              Details +
            </span>
            <span className="ml-1 hidden text-sm font-medium text-ink-soft group-open:inline">
              Hide −
            </span>
          </div>
        </summary>

        <div className="border-t border-line px-5 pb-6 pt-5 sm:px-6">
          <p className="t-meta tabular">
            {formatNumber(input.requestsPerMonth)} req/mo ·{" "}
            {formatNumber(input.avgInputTokens)} in /{" "}
            {formatNumber(input.avgOutputTokens)} out ·{" "}
            {formatShare(input.repeatedPrefixShare)} repeated prefix ·{" "}
            {formatShare(input.batchableShare)} can wait
          </p>

          <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-8">
            <div className="border-t border-line pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="t-eyebrow">Current</p>
                <span className={tierChipClass(line.currentModel.tierForTask)}>
                  {line.currentModel.tierLabel}
                </span>
              </div>
              <p className="mt-3 text-base font-semibold leading-snug">
                {line.currentModel.name}
              </p>
              <p className="mt-1 t-meta">
                {line.currentModel.providerName} · $
                {line.currentModel.inputPerM} in / $
                {line.currentModel.outputPerM} out per 1M
              </p>
              <p className="mt-3 text-sm tabular">
                <span className="font-semibold">
                  {formatUSD(line.currentMonthly)}/mo
                </span>{" "}
                <span className="text-ink-soft">at list</span>
              </p>
            </div>

            <div
              className="hidden items-start justify-center pt-10 text-xl text-ink-faint md:flex"
              aria-hidden="true"
            >
              →
            </div>

            <div className="border-t border-accent pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="t-eyebrow text-accent">Recommended</p>
                <span className={tierChipClass(line.chosenModel.tierForTask)}>
                  {line.chosenModel.tierLabel}
                </span>
              </div>
              <p className="mt-3 text-base font-semibold leading-snug">
                {line.chosenModel.name}
              </p>
              <p className="mt-1 t-meta">
                {line.chosenModel.providerName} · $
                {line.chosenModel.inputPerM} in / $
                {line.chosenModel.outputPerM} out per 1M
                {line.chosenModel.cacheReadPerM !== null
                  ? ` · cached $${line.chosenModel.cacheReadPerM}`
                  : ""}
              </p>
              <p className="mt-3 text-sm tabular">
                <span className="font-semibold">
                  {formatUSD(line.optimizedMonthly)}/mo
                </span>{" "}
                <span className="text-ink-soft">after all levers</span>
              </p>
            </div>
          </div>

          <div className="mt-8">
            <p className="text-sm font-semibold">Top 3 options</p>
            <div className="table-wrap mt-3">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <caption className="sr-only">
                  Top three eligible model options for line {index + 1},
                  cheapest first
                </caption>
                <thead className="bg-paper text-xs text-ink-soft">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Model
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Tier
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2.5 text-right font-medium"
                    >
                      Est. $/mo
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Trade-off
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {line.topOptions.map((option) => (
                    <tr key={option.modelId} className="border-t border-line">
                      <th
                        scope="row"
                        className="px-4 py-3 align-top font-medium"
                      >
                        {option.name}
                        <span className="mt-0.5 block text-xs font-normal text-ink-soft">
                          {option.providerName}
                          {option.isCurrent ? " · current" : ""}
                        </span>
                      </th>
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={tierChipClass(option.tier)}>
                            {option.tierLabel}
                          </span>
                          {option.isRecommended && (
                            <span className="chip chip-accent">
                              Recommended
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right align-top font-semibold tabular">
                        {formatUSD(option.monthlyCost)}
                      </td>
                      <td className="px-4 py-3 align-top text-ink-soft">
                        {option.tradeoff}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <details className="group/lever mt-6 border-t border-line pt-4">
            <summary className="flex items-center justify-between gap-3 text-sm font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
              <span>Lever-by-lever math</span>
              <span className="text-xs font-normal text-ink-soft group-open/lever:hidden">
                Show
              </span>
              <span className="hidden text-xs font-normal text-ink-soft group-open/lever:inline">
                Hide
              </span>
            </summary>
            <ol className="mt-4 space-y-4">
              {LEVER_META.map((lever) => (
                <li key={lever.key}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-medium">
                    <span>
                      <span className="mr-2 font-mono text-xs font-normal text-ink-soft tabular">
                        {lever.step}.
                      </span>
                      {lever.name}
                    </span>
                    <SignedAmount
                      value={line.levers[lever.key]}
                      className="font-medium"
                    />
                  </div>
                  <p className="mt-1 t-meta">{reasonByLever[lever.key]}</p>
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
      className="surface p-6 sm:p-7"
      aria-labelledby="assumptions-title"
    >
      <h3 id="assumptions-title" className="t-h3">
        Assumptions
      </h3>
      <ul className="mt-4 list-disc space-y-2 pl-5 t-body text-ink-soft marker:text-line-strong">
        <li>
          Official list prices checked {formatDate(result.pricesCheckedDate)}.
          The only non-list discount is Meterline&apos;s 20%.{" "}
          <Link href="/methodology#pricing" className="link">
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
        <details className="mt-6 border-t border-line pt-4">
          <summary className="text-sm font-medium marker:content-none [&::-webkit-details-marker]:hidden">
            Routing shares
          </summary>
          <ul className="mt-3 space-y-2 t-meta">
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
  const { advice } = result;

  const overview = (
    <div className="space-y-6">
      <AdviceBanner result={result} />
      <SummaryPanel result={result} />

      {advice.prominentMeterline && (
        <aside
          className="surface p-6 sm:p-8"
          aria-labelledby="meterline-cta-title"
        >
          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-center">
            <div>
              <p className="t-eyebrow">Committed capacity</p>
              <h3 id="meterline-cta-title" className="mt-2 t-h2">
                Meterline committed capacity
              </h3>
              <p className="mt-2 max-w-xl t-body text-ink-soft">
                Flat 20% off remaining spend. We&apos;ll confirm the real
                number.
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
                How it works
              </Link>
            </div>
          </div>
        </aside>
      )}

      {footer}
    </div>
  );

  const lineByLine = (
    <section aria-labelledby="lines-title" className="space-y-4">
      <h2 id="lines-title" className="t-h2">
        Line-by-line
      </h2>
      {lines.map((line, index) => (
        <LineCard key={line.id} line={line} index={index} />
      ))}
    </section>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="t-meta">
          List prices checked {formatDate(result.pricesCheckedDate)}
        </p>
        {topActions}
      </div>

      <Tabs
        ariaLabel={
          variant === "public" ? "Report sections" : "Estimate sections"
        }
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
