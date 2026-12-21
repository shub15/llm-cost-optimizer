import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LeadForm, type LeadFormMode } from "@/components/lead-form";
import { ResultsView } from "@/components/results-view";
import { formatDate, formatUSD } from "@/lib/format";
import { SITE_NAME } from "@/lib/site";
import { getReport } from "@/lib/storage";
import type { StoredReport } from "@/lib/stored-types";

export const dynamic = "force-dynamic";

interface ReportPageProps {
  params: Promise<{ id: string }>;
}

async function loadReport(id: string): Promise<StoredReport | null> {
  try {
    return await getReport(id);
  } catch (error) {
    console.error("[r/[id]] failed to load report", error);
    return null;
  }
}

export async function generateMetadata({
  params,
}: ReportPageProps): Promise<Metadata> {
  const { id } = await params;
  const report = await loadReport(id);
  if (!report) {
    return {
      title: "Report not found",
      robots: { index: false, follow: false },
    };
  }

  const { totals, lines } = report.result;
  const lineWord = lines.length === 1 ? "workload" : "workloads";
  const title = `Save ${formatUSD(totals.monthlySavings)}/mo on ${lines.length} LLM ${lineWord}`;
  const description = `${formatUSD(totals.currentMonthly)}/mo today → ${formatUSD(totals.optimizedMonthly)}/mo after five levers. Prices checked ${formatDate(report.result.pricesCheckedDate)}.`;
  const socialTitle = `${title} · ${SITE_NAME}`;

  return {
    title,
    description,
    alternates: { canonical: `/r/${report.id}` },
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      url: `/r/${report.id}`,
      title: socialTitle,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
    },
  };
}

export default async function ReportPage({ params }: ReportPageProps) {
  const { id } = await params;
  const report = await loadReport(id);
  if (!report) notFound();

  const { result } = report;
  const leadMode: LeadFormMode =
    result.advice.kind === "high-value"
      ? "call"
      : result.advice.kind === "under-50" || result.advice.kind === "upgrade-needed"
        ? "alerts"
        : "report";

  return (
    <main id="main" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="t-eyebrow">Shared report</p>
          <h1 className="mt-2 t-h1">LLM cost report</h1>
          <p className="mt-2 t-meta">
            Shared {formatDate(report.createdAt)} · {report.lines.length} line
            {report.lines.length === 1 ? "" : "s"} · list prices checked{" "}
            {formatDate(result.pricesCheckedDate)}
          </p>
        </div>
        <Link href="/#estimator" className="btn btn-primary btn-sm">
          Estimate your own stack
        </Link>
      </div>

      <ResultsView
        result={result}
        variant="public"
        footer={
          <div className="space-y-6">
            <LeadForm mode={leadMode} reportId={report.id} />
            <p className="text-center t-meta">
              Want different inputs?{" "}
              <Link href="/#estimator" className="link">
                Run your own estimate
              </Link>
              .
            </p>
          </div>
        }
      />
    </main>
  );
}
