import type { WorkloadLine, ReportResult } from "./engine";

/** A computed report as stored for public sharing. Contains no lead PII. */
export interface StoredReport {
  id: string;
  createdAt: string;
  lines: WorkloadLine[];
  result: ReportResult;
}

export type EmailStatus = "sent" | "failed" | "skipped_not_configured";

/** A captured lead. Stored separately from reports and never shown publicly. */
export interface StoredLead {
  id: string;
  createdAt: string;
  email: string;
  company: string;
  role: string;
  spendBand: string;
  reportId: string;
  emailStatus: EmailStatus;
  ipHash: string;
  userAgent?: string;
}
