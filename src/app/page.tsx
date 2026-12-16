import Link from "next/link";
import { Estimator } from "@/components/estimator";
import { MODELS, PRICES_CHECKED_DATE, PROVIDERS } from "@/lib/catalog";
import { LEVER_META, computeReport } from "@/lib/engine";
import { EXAMPLE_WORKLOADS } from "@/lib/examples";
import { formatDate, formatShare, formatUSD } from "@/lib/format";

const LEVER_BAR_COLORS: Record<string, string> = {
  downgrade: "#145c43",
  caching: "#1f8a5b",
  batch: "#3f9e73",
  routing: "#74b999",
  commitment: "#cdf27a",
};

const FAQS: Array<{ question: string; answer: string }> = [
  {
    question: "Is the estimator really free?",
    answer:
      "Yes. The cost engine runs entirely in your browser, needs no account, and the share link and email are optional. Meterline only makes money if the committed-capacity lever makes sense for your spend.",
  },
  {
    question: "Do you store my workload or my description?",
    answer:
      "Your draft stays in this browser's localStorage. The plain-English description is sent to the AI model only to extract workload lines and is not saved by us. If you create a share link, the workload lines and the computed report are stored under an unguessable URL — your email, company and role are never included.",
  },
  {
    question: "Where does the 20% Meterline discount come from?",
    answer:
      "It is an assumption, not a quote. Committed capacity is modelled as a flat 20% off whatever spend remains after model right-sizing, caching, batch and routing, with no term length or minimum. It is applied last so it never discounts spend that another lever already removed.",
  },
  {
    question: "How do you decide which model is cheaper after caching and batch?",
    answer:
      "Each line is priced on its own token mix using the provider's published input, output, cached-input and cache-write prices. The model swap picks the cheapest model that clears your quality bar for that task at list price, so a cheaper model with no caching or no batch discount is compared fairly.",
  },
  {
    question: "What is not modelled?",
    answer:
      "Retries, failed requests, evaluation costs, long-context surcharges, cache storage fees, taxes, negotiated enterprise discounts and Together AI's per-model batch rates. Estimates are directional — test any recommended model on your own evals before switching.",
  },
];

export default function Home() {
  const heroExample = EXAMPLE_WORKLOADS[0];
  const heroResult = computeReport(heroExample.lines, {
    computedAt: "2026-12-18T00:00:00.000Z",
  });
  const heroTotals = heroResult.totals;
  const heroMaxLever = Math.max(
    1e-9,
    ...LEVER_META.map((lever) => Math.abs(heroTotals.levers[lever.key])),
  );

  return (
    <main id="main">
      {/* ───────────────────────────── Hero ───────────────────────────── */}
      <section className="relative">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-10 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-12 lg:pb-16 lg:pt-20">
          <div>
            <p className="eyebrow">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-leaf" />
              Free LLM cost estimator
            </p>
            <h1 className="mt-3 text-[2.5rem] font-extrabold leading-[1.03] tracking-[-0.04em] text-ink sm:text-[3.6rem]">
              See what your LLM stack{" "}
              <span className="relative inline-block whitespace-nowrap">
                <span
                  aria-hidden="true"
                  className="absolute inset-x-[-0.08em] bottom-[0.08em] z-0 h-[0.36em] -rotate-1 rounded-sm bg-lime"
                />
                <span className="relative z-10">should</span>
              </span>{" "}
              cost.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">
              Describe your workload in plain English or enter it line by line.
              Get a dated, deterministic estimate, the top three cheaper options
              for every workload, and the right order to pull five savings
              levers — without double-counting a cent.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a href="#estimator" className="btn btn-primary">
                Estimate my spend
              </a>
              <Link href="/methodology" className="btn btn-ghost">
                How the math works
              </Link>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-ink-soft">
              <li>
                <span className="mr-1.5 text-leaf" aria-hidden="true">
                  ✓
                </span>
                {PROVIDERS.length} providers · {MODELS.length} models
              </li>
              <li>
                <span className="mr-1.5 text-leaf" aria-hidden="true">
                  ✓
                </span>
                Prices checked {formatDate(PRICES_CHECKED_DATE)}
              </li>
              <li>
                <span className="mr-1.5 text-leaf" aria-hidden="true">
                  ✓
                </span>
                No login · draft stays in your browser
              </li>
            </ul>
          </div>

          {/* Example report preview */}
          <aside
            className="dark-panel relative rounded-[26px] p-5 shadow-[0_30px_60px_-30px_rgba(15,23,19,0.65)] sm:p-7"
            aria-label="Example estimate for the Support RAG SaaS workload"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-lime">
                Example estimate
              </p>
              <span className="rounded-full border border-white/20 px-2.5 py-0.5 text-[0.68rem] font-semibold text-paper/80">
                {heroExample.name} · {heroExample.lines.length} lines
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-paper/55">
                  Estimated saving
                </p>
                <p className="mt-1 text-[2.6rem] font-extrabold leading-none tracking-[-0.04em] text-lime tabular sm:text-[3rem]">
                  {formatUSD(heroTotals.monthlySavings)}
                  <span className="ml-1 text-lg font-semibold text-paper/70">/mo</span>
                </p>
                <p className="mt-1.5 text-sm text-paper/70 tabular">
                  {formatUSD(heroTotals.annualSavings)} a year ·{" "}
                  {Math.round(heroTotals.savingsPct)}% less
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-right">
                <div>
                  <p className="text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-paper/50">
                    Today
                  </p>
                  <p className="mt-0.5 text-lg font-bold tabular">
                    {formatUSD(heroTotals.currentMonthly)}
                  </p>
                </div>
                <div>
                  <p className="text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-paper/50">
                    After levers
                  </p>
                  <p className="mt-0.5 text-lg font-bold tabular">
                    {formatUSD(heroTotals.optimizedMonthly)}
                  </p>
                </div>
              </div>
            </div>

            <ul className="mt-6 space-y-3" aria-label="Savings by lever for the example">
              {LEVER_META.map((lever) => {
                const amount = heroTotals.levers[lever.key];
                const width = Math.max(2, (Math.abs(amount) / heroMaxLever) * 100);
                return (
                  <li key={lever.key}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="text-paper/85">
                        <span className="mr-1.5 tabular text-paper/45">
                          {lever.step}.
                        </span>
                        {lever.name}
                      </span>
                      <span className="font-bold tabular text-white">
                        +{formatUSD(amount)}
                        <span className="font-medium text-paper/55">/mo</span>
                      </span>
                    </div>
                    <div
                      className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10"
                      aria-hidden="true"
                    >
                      <div
                        className="bar-grow h-full rounded-full"
                        style={{
                          width: `${width}%`,
                          backgroundColor: LEVER_BAR_COLORS[lever.key],
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs leading-relaxed text-paper/65">
              <p>
                Routing assumes {formatShare(heroResult.routingAssumptions[0]?.share ?? 0)}{" "}
                of RAG questions are easy. Prices dated {formatDate(PRICES_CHECKED_DATE)}.
              </p>
              <a
                href="#estimator"
                className="font-semibold text-lime underline underline-offset-2"
              >
                Run your own numbers ↑
              </a>
            </div>
          </aside>
        </div>
      </section>

      {/* ─────────────────────────── Estimator ────────────────────────── */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Estimator />

        {/* ────────────────────────── How it works ─────────────────────── */}
        <section aria-labelledby="levers-title" className="mt-16 sm:mt-20">
          <div className="max-w-3xl">
            <p className="eyebrow">How the math works</p>
            <h2
              id="levers-title"
              className="mt-1 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl"
            >
              Five levers. One order. No double counting.
            </h2>
            <p className="mt-2 leading-relaxed text-ink-soft">
              Each lever is measured on the spend the previous lever leaves
              behind, so the five savings always add up to exactly your current
              bill minus the optimised bill.
            </p>
          </div>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {LEVER_META.map((lever) => (
              <li key={lever.key} className="card-flat flex flex-col p-5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-sm font-bold text-lime tabular">
                  {lever.step}
                </span>
                <h3 className="mt-3 text-base font-bold tracking-tight">
                  {lever.name}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                  {lever.blurb}
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-ink-soft">
            The full rules — cache hit assumptions, routing shares, tier matrix
            and pricing sources — live in{" "}
            <Link
              href="/methodology"
              className="font-semibold text-moss underline underline-offset-2"
            >
              the methodology
            </Link>
            .
          </p>
        </section>

        {/* ────────────────────────── Honesty ──────────────────────────── */}
        <section aria-labelledby="honest-title" className="mt-16 sm:mt-20">
          <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <div>
              <p className="eyebrow">Built to be believed</p>
              <h2
                id="honest-title"
                className="mt-1 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl"
              >
                Sometimes the right answer is &ldquo;don&apos;t switch&rdquo;.
              </h2>
              <p className="mt-2 leading-relaxed text-ink-soft">
                A cost tool that always finds five figures of savings is a sales
                page, not a calculator. Meterline&apos;s estimator tells you when
                savings are too small to bother, when your models are already
                lean, or when your current stack sits below the quality bar you
                set.
              </p>
              <Link href="/methodology" className="btn btn-ghost btn-sm mt-5">
                Read the methodology
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  title: "Dated, official prices",
                  body: `Every model price is read from its provider's own pricing page, checked ${formatDate(PRICES_CHECKED_DATE)}, and linked on each report.`,
                },
                {
                  title: "No double counting",
                  body: "Caching only touches the model you keep; batch never stacks where the provider says it doesn't; the 20% commitment applies last.",
                },
                {
                  title: "AI you can check",
                  body: "Plain-English intake tags every inferred field and shows the extracted lines before a single dollar is calculated. If it fails, the manual form still works.",
                },
                {
                  title: "Contact details stay private",
                  body: "Your email, company and role are stored separately from the report and never appear on the public share link.",
                },
              ].map((item) => (
                <div key={item.title} className="card-flat p-5">
                  <h3 className="text-base font-bold tracking-tight">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ───────────────────────────── FAQ ───────────────────────────── */}
        <section aria-labelledby="faq-title" className="mt-16 sm:mt-20">
          <p className="eyebrow">Questions, answered plainly</p>
          <h2
            id="faq-title"
            className="mt-1 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl"
          >
            Before you trust the number
          </h2>
          <div className="mt-5 space-y-2.5">
            {FAQS.map((faq) => (
              <details
                key={faq.question}
                className="group rounded-2xl border border-line bg-card px-5 py-4"
              >
                <summary className="flex items-center justify-between gap-4 text-base font-bold tracking-tight marker:content-none [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <span
                    aria-hidden="true"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-strong text-sm font-bold text-ink-soft transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-ink-soft">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
