import { formatUSD } from "./format";

export type EmailResult =
  | { sent: true; id: string | null }
  | { sent: false; reason: "not_configured" | "provider_error"; detail?: string };

interface LeadEmailInput {
  to: string;
  reportUrl?: string;
  monthlySavings?: number;
  annualSavings?: number;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildEmail(input: LeadEmailInput): { subject: string; html: string; text: string } {
  const hasReport = Boolean(input.reportUrl);
  const subject = hasReport
    ? "Your LLM cost report from Meterline"
    : "We'll tell you when LLM prices drop for your stack";

  const link = input.reportUrl ?? "";
  const savingsLine =
    hasReport &&
    typeof input.monthlySavings === "number" &&
    typeof input.annualSavings === "number"
      ? `Estimated saving: ${formatUSD(input.monthlySavings)}/month (${formatUSD(input.annualSavings)}/year).`
      : "";

  const text = [
    "Hi,",
    "",
    hasReport
      ? "Here is the shareable version of your LLM cost report. It shows your models, volumes and estimated savings — we never include your email, company or role in the public link."
      : "Thanks for asking us to watch prices for your stack. We'll email you when a model you use gets cheaper or a new option beats it.",
    "",
    savingsLine,
    link ? `Report: ${link}` : "",
    "",
    "A few things worth knowing:",
    "- Prices are checked against official provider pricing pages and dated on the report.",
    "- Savings are estimates, not a quote. Test any recommended model on your own evals before switching.",
    "- The Meterline committed-capacity discount is a flat 20% off the remaining spend, modelled with no term or minimum.",
    "",
    "— Meterline",
  ]
    .filter((line) => line !== "")
    .join("\n");

  const html = `
  <div style="font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif; color:#101613; line-height:1.55; max-width:560px; margin:0 auto;">
    <div style="font-weight:700; letter-spacing:-0.02em; font-size:18px; margin-bottom:20px;">Meterline</div>
    <p>Hi,</p>
    <p>${
      hasReport
        ? "Here is the shareable version of your LLM cost report. It shows your models, volumes and estimated savings — we never include your email, company or role in the public link."
        : "Thanks for asking us to watch prices for your stack. We'll email you when a model you use gets cheaper or a new option beats it."
    }</p>
    ${savingsLine ? `<p style="font-size:18px;font-weight:600;margin:18px 0;">${escapeHtml(savingsLine)}</p>` : ""}
    ${
      link
        ? `<p style="margin:22px 0;"><a href="${escapeHtml(link)}" style="background:#101613;color:#ffffff;padding:12px 18px;border-radius:999px;text-decoration:none;font-weight:600;">Open your report →</a></p>
           <p style="font-size:13px;color:#5b6660;word-break:break-all;">${escapeHtml(link)}</p>`
        : ""
    }
    <p style="font-size:13px;color:#5b6660;margin-top:24px;">Prices are checked against official provider pricing pages and dated on the report. Savings are estimates, not a quote — test any recommended model on your own evals before switching. The Meterline committed-capacity discount is a flat 20% off the remaining spend, modelled with no term or minimum.</p>
    <p>— Meterline</p>
  </div>`;

  return { subject, html, text };
}

/**
 * Send a transactional email through Resend's REST API. If RESEND_API_KEY is
 * not configured the lead is still stored and we report "not_configured" so
 * the UI can be honest about delivery.
 */
export async function sendLeadEmail(input: LeadEmailInput): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { sent: false, reason: "not_configured" };

  const from = process.env.EMAIL_FROM || "Meterline <onboarding@resend.dev>";
  const { subject, html, text } = buildEmail(input);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [input.to], subject, html, text }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 300);
      return { sent: false, reason: "provider_error", detail: `HTTP ${response.status}: ${detail}` };
    }
    const data = (await response.json().catch(() => ({}))) as { id?: string };
    return { sent: true, id: data.id ?? null };
  } catch (error) {
    return {
      sent: false,
      reason: "provider_error",
      detail: error instanceof Error ? error.message : "Email request failed",
    };
  }
}

/** Absolute base URL for links in emails. Prefers an explicit env var. */
export function resolveAppBaseUrl(request?: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  if (configured) return configured;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  if (request) {
    try {
      const url = new URL(request.url);
      return url.origin;
    } catch {
      // ignore and fall through
    }
  }
  return "http://localhost:3000";
}
