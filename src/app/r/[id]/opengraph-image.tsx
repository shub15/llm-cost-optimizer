import { ImageResponse } from "next/og";
import { formatDate, formatUSD } from "@/lib/format";
import { getReport } from "@/lib/storage";

export const alt =
  "Meterline LLM cost report — estimated monthly savings and optimised spend";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

interface OgImageProps {
  params: Promise<{ id: string }>;
}

/**
 * Dynamic Open Graph / Twitter card for a shared report (1200×630). Rendered
 * at request time from the stored report so the image always matches the
 * numbers on the page. Never includes lead PII (reports don't store any).
 */
export default async function OpengraphImage({ params }: OgImageProps) {
  const { id } = await params;
  let report = null;
  try {
    report = await getReport(id);
  } catch {
    report = null;
  }

  const totals = report?.result.totals;
  const lineCount = report?.result.lines.length ?? 0;
  const advice = report?.result.advice;
  const pricesDate = report?.result.pricesCheckedDate;

  const savingsLabel = totals ? `${formatUSD(totals.monthlySavings)}/mo` : "LLM cost report";
  const subLine = totals
    ? `Estimated saving · ${formatUSD(totals.annualSavings)} a year · ${Math.round(totals.savingsPct)}% less`
    : "This share link has expired or never existed.";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          position: "relative",
          padding: "56px 72px",
          color: "#f4f1e8",
          backgroundImage:
            "linear-gradient(135deg, #0f1713 0%, #102019 52%, #184330 100%)",
          fontFamily: "sans-serif",
        }}
      >
        {/* Decorative accent disc */}
        <div
          style={{
            position: "absolute",
            right: -110,
            top: -150,
            width: 520,
            height: 520,
            borderRadius: 9999,
            background: "rgba(205, 242, 122, 0.13)",
            display: "flex",
          }}
        />

        {/* Top row: brand + prices pill */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                gap: 5,
                width: 52,
                height: 52,
                borderRadius: 15,
                background: "#cdf27a",
                padding: "10px 11px",
              }}
            >
              <div style={{ width: 7, height: 14, borderRadius: 2, background: "#0f1713", display: "flex" }} />
              <div style={{ width: 7, height: 22, borderRadius: 2, background: "#145c43", display: "flex" }} />
              <div style={{ width: 7, height: 30, borderRadius: 2, background: "#0f1713", display: "flex" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.03em" }}>
                Meterline
              </div>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  letterSpacing: "0.18em",
                  color: "rgba(244, 241, 232, 0.62)",
                }}
              >
                LLM COST REPORT
              </div>
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: 9999,
              border: "1px solid rgba(244, 241, 232, 0.28)",
              padding: "10px 22px",
              fontSize: 18,
              fontWeight: 600,
              color: "rgba(244, 241, 232, 0.82)",
            }}
          >
            {pricesDate ? `Prices checked ${formatDate(pricesDate)}` : "Free LLM cost estimator"}
          </div>
        </div>

        {/* Middle: the headline number */}
        {totals ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: "0.16em",
                color: "rgba(244, 241, 232, 0.62)",
              }}
            >
              ESTIMATED SAVING
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 136,
                fontWeight: 800,
                letterSpacing: "-0.05em",
                lineHeight: 1,
                color: "#cdf27a",
                marginTop: 6,
              }}
            >
              {savingsLabel}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 26,
                color: "rgba(244, 241, 232, 0.8)",
                marginTop: 14,
              }}
            >
              {subLine}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ fontSize: 76, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1.05 }}>
              Report not found
            </div>
            <div style={{ fontSize: 28, color: "rgba(244, 241, 232, 0.75)" }}>
              {subLine}
            </div>
          </div>
        )}

        {/* Bottom row: three stats + footer */}
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 24 }}>
          {totals ? (
            <div style={{ display: "flex", gap: 14 }}>
              <Stat label="Today" value={`${formatUSD(totals.currentMonthly)}/mo`} />
              <Stat label="After levers" value={`${formatUSD(totals.optimizedMonthly)}/mo`} />
              <Stat
                label="Workload lines"
                value={`${lineCount} line${lineCount === 1 ? "" : "s"}`}
              />
            </div>
          ) : (
            <div style={{ display: "flex", fontSize: 24, color: "rgba(244, 241, 232, 0.75)" }}>
              Estimate your stack free at Meterline — no login.
            </div>
          )}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: 4,
              textAlign: "right",
            }}
          >
            <div style={{ fontSize: 19, fontWeight: 700, color: "#f4f1e8" }}>
              Right-size · Cache · Batch · Route · Commit
            </div>
            <div style={{ fontSize: 16, color: "rgba(244, 241, 232, 0.62)" }}>
              {totals
                ? advice?.prominentMeterline
                  ? `Includes ${formatUSD(totals.levers.commitment)}/mo Meterline committed capacity`
                  : `Levers add up exactly: ${formatUSD(totals.monthlySavings)}/mo saved, no double counting`
                : "Meterline LLM Cost Optimizer"}
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 4,
        padding: "14px 20px",
        borderRadius: 16,
        background: "rgba(244, 241, 232, 0.08)",
        border: "1px solid rgba(244, 241, 232, 0.14)",
      }}
    >
      <div
        style={{
          fontSize: 13,
          fontWeight: 700,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          color: "rgba(244, 241, 232, 0.55)",
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", color: "#ffffff" }}>
        {value}
      </div>
    </div>
  );
}
