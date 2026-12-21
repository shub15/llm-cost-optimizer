import Link from "next/link";
import { Estimator } from "@/components/estimator";
import { Tabs } from "@/components/tabs";
import { MODELS, PRICES_CHECKED_DATE, PROVIDERS } from "@/lib/catalog";
import { LEVER_META, computeReport, type LeverKey } from "@/lib/engine";
import { EXAMPLE_WORKLOADS } from "@/lib/examples";
import { formatDate, formatUSD } from "@/lib/format";

const LEVER_BAR_COLORS: Record<LeverKey, string> = {
  downgrade: "#145c43",
  caching: "#1f8a5b",
  batch: "#3f9e73",
  routing: "#74b999",
  commitment: "#101413",
};

const LEVER_SUMMARIES: Record<LeverKey, string> = {
  downgrade: "Cheapest model that clears your quality bar.",
  caching: "Cache the repeated prefix on the model you keep.",
  batch: "Waitable traffic goes through batch or off-peak rates.",
  routing: "Easy requests move to a cheaper model that still works.",
  commitment: "Flat 20% off whatever spend remains.",
};

const FAQS: Array<{ question: string; answer: string }> = [
  {
    question: "Is it free?",
    answer:
      "Yes. No account or email required. Meterline only makes money if committed capacity fits your spend.",
  },
  {
    question: "Is my data stored?",
    answer:
      "Drafts stay in your browser. A share link saves the workload and report, never your email, company or role. A plain-English description is sent to the AI model only to extract lines and is not stored.",
  },
  {
    question: "How accurate is this?",
    answer: `It is a deterministic estimate from official list prices dated ${formatDate(PRICES_CHECKED_DATE)}, with five levers applied in a fixed order. It does not model retries, evals, long-context surcharges, cache storage or taxes, so treat it as directional.`,
  },
  {
    question: "Where does the 20% Meterline discount come from?",
    answer:
      "It is an assumption, not a quote: a flat 20% off whatever spend remains after the other four levers, with no term or minimum.",
  },
  {
    question: "What is not modelled?",
    answer:
      "Retries, failed calls, evals, long-context surcharges, cache storage fees, taxes, negotiated discounts and Together AI batch rates.",
  },
];

const HONEST_POINTS: Array<{ title: string; body: string }> = [
  {
    title: "Official list prices",
    body: `Checked ${formatDate(PRICES_CHECKED_DATE)} and linked on every report.`,
  },
  {
    title: "No double counting",
    body: "Caching only touches the model you keep. The 20% commitment applies last.",
  },
  {
    title: "AI you can check",
    body: "Inferred fields are tagged. Nothing is priced until you apply the lines.",
  },
  {
    title: "Private by default",
    body: "Email, company and role never appear on a public share link.",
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
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl gap-10 px-4 pb-10 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-12 lg:pb-16">
        <div>
          <p className="text-sm font-semibold text-moss">
            Free LLM cost estimator
          </p>
          <h1 className="mt-3 text-[2.5rem] font-bold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[3.5rem]">
            See what your LLM stack should cost.
          </h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft">
            Paste your workload. Get cost, cheaper models, and five savings
            levers in order.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a href="#estimator" className="btn btn-primary">
              Estimate my spend
            </a>
            <Link href="/methodology" className="btn btn-ghost">
              Methodology
            </Link>
          </div>
          <p className="mt-6 text-sm text-ink-soft">
            {PROVIDERS.length} providers · {MODELS.length} models · Prices
            checked {formatDate(PRICES_CHECKED_DATE)}
          </p>
        </div>

        {/* Example report preview */}
        <aside
          className="card p-5 sm:p-6"
          aria-label="Example estimate for the Support RAG SaaS workload"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">Example</p>
            <span className="text-xs text-ink-soft">
              {heroExample.name} · {heroExample.lines.length} lines
            </span>
          </div>

          <div className="mt-5">
            <p className="text-xs font-medium text-ink-soft">
              Estimated saving
            </p>
            <p className="mt-1 text-[2.5rem] font-bold leading-none tracking-[-0.03em] text-ink tabular sm:text-[2.9rem]">
              {formatUSD(heroTotals.monthlySavings)}
              <span className="ml-1 text-base font-medium text-ink-soft">
                /mo
              </span>
            </p>
            <p className="mt-2 text-sm text-ink-soft tabular">
              {formatUSD(heroTotals.annualSavings)}/yr ·{" "}
              {Math.round(heroTotals.savingsPct)}% less
            </p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 border-y border-line py-3 text-sm">
            <div>
              <p className="text-xs text-ink-soft">Today</p>
              <p className="mt-0.5 font-semibold tabular">
                {formatUSD(heroTotals.currentMonthly)}/mo
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-soft">After levers</p>
              <p className="mt-0.5 font-semibold tabular">
                {formatUSD(heroTotals.optimizedMonthly)}/mo
              </p>
            </div>
          </div>

          <ul className="mt-4 space-y-3" aria-label="Savings by lever for the example">
            {LEVER_META.map((lever) => {
              const amount = heroTotals.levers[lever.key];
              const width = Math.max(2, (Math.abs(amount) / heroMaxLever) * 100);
              return (
                <li key={lever.key}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-ink">
                      <span className="mr-1.5 tabular text-ink-soft">
                        {lever.step}.
                      </span>
                      {lever.name}
                    </span>
                    <span className="font-semibold tabular">
                      +{formatUSD(amount)}
                      <span className="font-normal text-ink-soft">/mo</span>
                    </span>
                  </div>
                  <div
                    className="mt-1.5 h-1.5 w-full overflow-hidden rounded-sm bg-paper-deep"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-sm"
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
        </aside>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Estimator />

        {/* Learn more */}
        <section aria-label="How it works" className="mt-16">
          <Tabs
            ariaLabel="How it works, honesty and FAQ"
            defaultValue="levers"
            items={[
              {
                id: "levers",
                label: "Five levers",
                content: (
                  <section aria-labelledby="levers-title">
                    <h2
                      id="levers-title"
                      className="text-2xl font-bold tracking-[-0.025em] sm:text-3xl"
                    >
                      Five levers, in order.
                    </h2>
                    <p className="mt-2 text-ink-soft">
                      Each one only touches what the last lever leaves behind.
                    </p>
                    <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                      {LEVER_META.map((lever) => (
                        <li key={lever.key} className="card-flat p-4">
                          <span className="text-sm font-semibold text-moss tabular">
                            {lever.step}
                          </span>
                          <h3 className="mt-1.5 text-base font-semibold tracking-tight">
                            {lever.name}
                          </h3>
                          <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                            {LEVER_SUMMARIES[lever.key]}
                          </p>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-3 text-sm text-ink-soft">
                      Cache assumptions, routing shares and prices are in{" "}
                      <Link
                        href="/methodology"
                        className="font-medium text-moss underline underline-offset-2"
                      >
                        the methodology
                      </Link>
                      .
                    </p>
                  </section>
                ),
              },
              {
                id: "honesty",
                label: "Honesty",
                content: (
                  <section aria-labelledby="honest-title">
                    <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
                      <div>
                        <h2
                          id="honest-title"
                          className="text-2xl font-bold tracking-[-0.025em] sm:text-3xl"
                        >
                          Sometimes the answer is don&apos;t switch.
                        </h2>
                        <p className="mt-2 text-ink-soft">
                          Small savings, lean stacks or a quality gap: the report
                          says so.
                        </p>
                      </div>
                      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                        {HONEST_POINTS.map((item) => (
                          <div key={item.title} className="border-t border-line pt-3">
                            <h3 className="text-sm font-semibold">{item.title}</h3>
                            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                              {item.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                ),
              },
              {
                id: "faq",
                label: "FAQ",
                content: (
                  <section aria-labelledby="faq-title">
                    <h2
                      id="faq-title"
                      className="text-2xl font-bold tracking-[-0.025em] sm:text-3xl"
                    >
                      FAQ
                    </h2>
                    <div className="mt-5 max-w-3xl border-y border-line">
                      {FAQS.map((faq) => (
                        <details
                          key={faq.question}
                          className="group border-b border-line last:border-b-0"
                        >
                          <summary className="flex items-center justify-between gap-4 py-4 text-base font-semibold tracking-tight marker:content-none [&::-webkit-details-marker]:hidden">
                            {faq.question}
                            <span
                              aria-hidden="true"
                              className="text-lg font-normal leading-none text-ink-soft transition-transform group-open:rotate-45"
                            >
                              +
                            </span>
                          </summary>
                          <p className="max-w-2xl pb-4 text-sm leading-relaxed text-ink-soft">
                            {faq.answer}
                          </p>
                        </details>
                      ))}
                    </div>
                  </section>
                ),
              },
            ]}
          />
        </section>
      </div>
    </main>
  );
}
