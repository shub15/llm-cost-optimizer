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
    : "This share link does not exist.";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 72px",
          background: "#101413",
          color: "#f7f7f4",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                gap: 4,
                width: 44,
                height: 44,
                borderRadius: 9,
                background: "#d8f29a",
                padding: "9px 9px",
              }}
            >
              <div style={{ width: 6, height: 12, borderRadius: 1, background: "#101413", display: "flex" }} />
              <div style={{ width: 6, height: 19, borderRadius: 1, background: "#145c43", display: "flex" }} />
              <div style={{ width: 6, height: 26, borderRadius: 1, background: "#101413", display: "flex" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.02em" }}>
                Meterline
              </div>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  letterSpacing: "0.12em",
                  color: "rgba(247, 247, 244, 0.5)",
                }}
              >
                LLM COST REPORT
              </div>
            </div>
          </div>
          <div style={{ fontSize: 19, color: "rgba(247, 247, 244, 0.6)" }}>
            {pricesDate ? `Prices checked ${formatDate(pricesDate)}` : "Free LLM cost estimator"}
          </div>
        </div>

        {/* Middle: headline number */}
        {totals ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                fontSize: 20,
                fontWeight: 600,
                letterSpacing: "0.1em",
                color: "rgba(247, 247, 244, 0.55)",
              }}
            >
              ESTIMATED SAVING
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 132,
                fontWeight: 800,
                letterSpacing: "-0.045em",
                lineHeight: 1,
                color: "#d8f29a",
                marginTop: 8,
              }}
            >
              {savingsLabel}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 26,
                color: "rgba(247, 247, 244, 0.68)",
                marginTop: 16,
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
            <div style={{ fontSize: 26, color: "rgba(247, 247, 244, 0.65)" }}>
              {subLine}
            </div>
          </div>
        )}

        {/* Bottom row */}
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 24 }}>
          {totals ? (
            <div style={{ display: "flex", gap: 12 }}>
              <Stat label="Today" value={`${formatUSD(totals.currentMonthly)}/mo`} />
              <Stat label="After levers" value={`${formatUSD(totals.optimizedMonthly)}/mo`} />
              <Stat
                label="Lines"
                value={`${lineCount}`}
              />
            </div>
          ) : (
            <div style={{ display: "flex", fontSize: 22, color: "rgba(247, 247, 244, 0.65)" }}>
              Estimate your stack free — no login.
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
            <div style={{ fontSize: 18, fontWeight: 600, color: "#f7f7f4" }}>
              Right-size · Cache · Batch · Route · Commit
            </div>
            <div style={{ fontSize: 15, color: "rgba(247, 247, 244, 0.55)" }}>
              {totals
                ? advice?.prominentMeterline
                  ? `Includes ${formatUSD(totals.levers.commitment)}/mo committed capacity`
                  : "Levers add up exactly, no double counting"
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
        padding: "12px 18px",
        borderRadius: 8,
        background: "rgba(247, 247, 244, 0.06)",
        border: "1px solid rgba(247, 247, 244, 0.12)",
      }}
    >
      <div
        style={{
          fontSize: 13,
          fontWeight: 500,
          color: "rgba(247, 247, 244, 0.55)",
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em", color: "#ffffff" }}>
        {value}
      </div>
    </div>
  );
}
