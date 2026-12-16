/**
 * Monthly LLM spend bands offered on the lead form. Kept in a tiny module with
 * no dependencies so the client form does not pull the Zod schemas into the
 * browser bundle.
 */
export const SPEND_BANDS = {
  "under-500": "Under $500 / month",
  "500-2000": "$500 – $2,000 / month",
  "2000-10000": "$2,000 – $10,000 / month",
  "10000-50000": "$10,000 – $50,000 / month",
  "50000-plus": "$50,000+ / month",
  "not-sure": "Not sure yet",
} as const;

export type SpendBand = keyof typeof SPEND_BANDS;
