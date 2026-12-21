import Link from "next/link";
import { Estimator } from "@/components/estimator";
import { Tabs } from "@/components/tabs";
import { MODELS, PRICES_CHECKED_DATE, PROVIDERS } from "@/lib/catalog";
import { LEVER_META, computeReport, type LeverKey } from "@/lib/engine";
import { EXAMPLE_WORKLOADS } from "@/lib/examples";
import { formatDate, formatUSD } from "@/lib/format";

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
      <section className="mx-auto grid max-w-6xl gap-12 px-4 pb-12 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-16 lg:pb-20">
        <div>
          <p className="t-eyebrow text-accent">Free LLM cost estimator</p>
          <h1 className="mt-4 t-display text-ink">
            See what your LLM stack should cost.
          </h1>
          <p className="mt-6 max-w-md t-lead">
            Paste your workload. Get monthly cost, cheaper eligible models, and
            five savings levers applied in fixed order.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href="#estimator" className="btn btn-primary">
              Estimate my spend
            </a>
            <Link href="/methodology" className="btn btn-ghost">
              Methodology
            </Link>
          </div>
          <p className="mt-8 t-meta tabular">
            {PROVIDERS.length} providers · {MODELS.length} models · List prices
            checked {formatDate(PRICES_CHECKED_DATE)}
          </p>
        </div>

        {/* Example report preview */}
        <aside
          className="surface p-6 sm:p-7"
          aria-label="Example estimate for the Support RAG SaaS workload"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="t-eyebrow">Example report</p>
            <span className="t-meta">{heroExample.name}</span>
          </div>

          <div className="mt-6">
            <p className="t-meta">Monthly savings</p>
            <p className="mt-2 t-metric text-accent">
              {formatUSD(heroTotals.monthlySavings)}
              <span className="ml-1 text-base font-medium text-ink-soft">
                /mo
              </span>
            </p>
            <p className="mt-2 t-meta tabular">
              {formatUSD(heroTotals.currentMonthly)} today →{" "}
              {formatUSD(heroTotals.optimizedMonthly)} after levers
            </p>
          </div>

          <ul
            className="mt-6 space-y-4 border-t border-line pt-6"
            aria-label="Savings by lever for the example"
          >
            {LEVER_META.map((lever) => {
              const amount = heroTotals.levers[lever.key];
              const negative = amount < 0;
              const width =
                Math.abs(amount) < 0.005
                  ? 0
                  : Math.max(2, (Math.abs(amount) / heroMaxLever) * 100);
              return (
                <li key={lever.key}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-ink">
                      <span className="mr-2 font-mono text-xs text-ink-soft tabular">
                        {lever.step}.
                      </span>
                      {lever.name}
                    </span>
                    <span
                      className={`shrink-0 font-medium tabular ${
                        negative ? "text-danger" : "text-ink"
                      }`}
                    >
                      {negative ? "−" : "+"}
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
        </aside>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Estimator />

        {/* Learn more */}
        <section aria-label="How it works" className="mt-20">
          <Tabs
            ariaLabel="How it works, honesty and FAQ"
            defaultValue="levers"
            items={[
              {
                id: "levers",
                label: "Five levers",
                content: (
                  <section aria-labelledby="levers-title">
                    <h2 id="levers-title" className="t-h2">
                      Five levers, in fixed order.
                    </h2>
                    <ol className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
                      {LEVER_META.map((lever) => (
                        <li
                          key={lever.key}
                          className="border-t border-line pt-4"
                        >
                          <span className="t-eyebrow tabular text-accent">
                            {lever.step}
                          </span>
                          <h3 className="mt-2 t-h3">{lever.name}</h3>
                          <p className="mt-2 t-body text-ink-soft">
                            {LEVER_SUMMARIES[lever.key]}
                          </p>
                        </li>
                      ))}
                    </ol>
                  </section>
                ),
              },
              {
                id: "honesty",
                label: "Honesty",
                content: (
                  <section aria-labelledby="honest-title">
                    <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
                      <h2 id="honest-title" className="t-h2">
                        Sometimes the answer is don&apos;t switch.
                      </h2>
                      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
                        {HONEST_POINTS.map((item) => (
                          <div
                            key={item.title}
                            className="border-t border-line pt-4"
                          >
                            <h3 className="text-sm font-semibold">
                              {item.title}
                            </h3>
                            <p className="mt-1.5 t-meta">{item.body}</p>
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
                    <h2 id="faq-title" className="t-h2">
                      FAQ
                    </h2>
                    <div className="mt-6 max-w-3xl border-y border-line">
                      {FAQS.map((faq) => (
                        <details
                          key={faq.question}
                          className="group border-b border-line last:border-b-0"
                        >
                          <summary className="flex items-center justify-between gap-4 py-4 text-base font-medium tracking-[-0.005em] transition-colors hover:text-accent marker:content-none [&::-webkit-details-marker]:hidden">
                            {faq.question}
                            <span
                              aria-hidden="true"
                              className="font-mono text-lg font-normal leading-none text-ink-soft transition-transform group-open:rotate-45"
                            >
                              +
                            </span>
                          </summary>
                          <p className="max-w-2xl pb-5 t-body text-ink-soft">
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
