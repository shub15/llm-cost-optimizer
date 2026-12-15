export function formatUSD(value: number): string {
  const abs = Math.abs(value);
  const fractionDigits = abs >= 1000 ? 0 : 2;
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
  return formatted;
}

/** Format a monthly saving. Very small positive values render as "<$0.01". */
export function formatSavings(value: number): string {
  if (value > 0 && value < 0.005) return "<$0.01";
  if (value < 0 && value > -0.005) return "<$0.01";
  return formatUSD(value);
}

/** Price per 1M tokens, keeping up to 4–5 significant digits (e.g. $0.0125). */
export function formatPricePerM(value: number): string {
  if (value === 0) return "$0";
  if (value >= 1) {
    return `$${new Intl.NumberFormat("en-US", {
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(value)}`;
  }
  // Trim trailing zeros but keep at least two decimals.
  const fixed = value.toFixed(4).replace(/0+$/, "");
  const [whole, frac = ""] = fixed.split(".");
  const padded = frac.padEnd(2, "0");
  return `$${whole}.${padded}`;
}

export function formatPercent(value: number, fractionDigits = 1): string {
  const rounded =
    Math.abs(value - Math.round(value)) < 0.05
      ? Math.round(value).toString()
      : value.toFixed(fractionDigits);
  return `${rounded}%`;
}

/** Convert a 0–1 share to a friendly percentage. */
export function formatShare(share: number): string {
  return formatPercent(share * 100, 0);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}
