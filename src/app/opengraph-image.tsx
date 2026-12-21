import { ImageResponse } from "next/og";
import { MODELS, PRICES_CHECKED_DATE, PROVIDERS } from "@/lib/catalog";
import { formatDate } from "@/lib/format";

export const alt =
  "Meterline LLM Cost Optimizer — see what your LLM stack should cost";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "60px 72px",
          background: "#151815",
          color: "#f5f5f2",
          fontFamily: "sans-serif",
        }}
      >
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
                borderRadius: 10,
                background: "#f5f5f2",
                padding: "9px 9px",
              }}
            >
              <div style={{ width: 6, height: 12, borderRadius: 1, background: "#151815", opacity: 0.45, display: "flex" }} />
              <div style={{ width: 6, height: 19, borderRadius: 1, background: "#1c5c45", display: "flex" }} />
              <div style={{ width: 6, height: 26, borderRadius: 1, background: "#151815", display: "flex" }} />
            </div>
            <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: "-0.02em" }}>
              Meterline
            </div>
          </div>
          <div style={{ fontSize: 18, color: "rgba(245, 245, 242, 0.55)" }}>
            LLM cost optimizer
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontSize: 84,
              fontWeight: 600,
              letterSpacing: "-0.035em",
              lineHeight: 1.05,
              color: "#f5f5f2",
              maxWidth: 980,
            }}
          >
            See what your LLM stack should cost.
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 28,
              color: "rgba(245, 245, 242, 0.68)",
              marginTop: 22,
            }}
          >
            Paste your workload. Cost, cheaper models, five levers.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 20,
          }}
        >
          <div style={{ display: "flex", color: "#9cc4b1", fontWeight: 500 }}>
            Free estimate · no login
          </div>
          <div style={{ display: "flex", color: "rgba(245, 245, 242, 0.6)" }}>
            {`Prices checked ${formatDate(PRICES_CHECKED_DATE)} · ${PROVIDERS.length} providers · ${MODELS.length} models`}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
