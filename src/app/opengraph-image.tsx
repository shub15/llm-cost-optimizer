import { ImageResponse } from "next/og";
import { PRICES_CHECKED_DATE } from "@/lib/catalog";
import { formatDate } from "@/lib/format";

export const alt =
  "Meterline LLM Cost Optimizer — see what your LLM stack should cost, with five savings levers and no double counting";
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
          position: "relative",
          padding: "60px 72px",
          color: "#f4f1e8",
          backgroundImage:
            "linear-gradient(135deg, #0f1713 0%, #102019 52%, #184330 100%)",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: -100,
            top: -170,
            width: 560,
            height: 560,
            borderRadius: 9999,
            background: "rgba(205, 242, 122, 0.14)",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: -140,
            bottom: -260,
            width: 520,
            height: 520,
            borderRadius: 9999,
            background: "rgba(31, 138, 91, 0.22)",
            display: "flex",
          }}
        />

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
              LLM COST OPTIMIZER
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontSize: 88,
              fontWeight: 800,
              letterSpacing: "-0.045em",
              lineHeight: 1.02,
              color: "#ffffff",
            }}
          >
            See what your LLM stack should cost.
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 28,
              color: "rgba(244, 241, 232, 0.8)",
              marginTop: 22,
            }}
          >
            Top 3 cheaper models per workload · five lever-by-lever savings · no double counting
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              borderRadius: 9999,
              background: "#cdf27a",
              color: "#0f1713",
              padding: "12px 24px",
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            Free estimate · no login
          </div>
          <div style={{ display: "flex", fontSize: 20, color: "rgba(244, 241, 232, 0.7)" }}>
            {`Prices checked ${formatDate(PRICES_CHECKED_DATE)} · 7 providers · 21 models`}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
