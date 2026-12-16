/**
 * Canonical site URL used for metadataBase, Open Graph URLs and links in
 * emails. Set NEXT_PUBLIC_APP_URL in production; on Vercel the project's
 * production URL is used automatically as a fallback.
 */
export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (explicit) return explicit;
  const vercel =
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercel) {
    return `https://${vercel.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  }
  return "http://localhost:3000";
}

export const SITE_NAME = "Meterline";
export const SITE_TITLE = "Meterline — LLM Cost Optimizer";
export const SITE_DESCRIPTION =
  "Estimate your LLM API bill, see the top three cheaper models for every workload, and get a lever-by-lever savings plan: right-sizing, prompt caching, batch, routing and Meterline committed capacity.";
