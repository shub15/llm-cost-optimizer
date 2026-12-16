import { randomBytes, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { computeReport, type WorkloadLine } from "./engine";
import { getGlobalStores, withStoreLock } from "./store-global";
import type { StoredLead, StoredReport } from "./stored-types";

/**
 * Storage abstraction.
 *
 * - If SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set, reports and leads
 *   are written to Supabase Postgres through its REST API (PostgREST). The
 *   service-role key is only ever read on the server.
 * - Otherwise, local development uses JSON files in ./.data (gitignored).
 * - Production without Supabase falls back to process memory, which is not
 *   durable across cold starts. Deploy with Supabase for real persistence.
 *
 * Leads live in their own table/file and are NEVER stored inside a report, so
 * the public /r/<id> payload cannot contain email, company or role.
 */

const IS_PRODUCTION = process.env.NODE_ENV === "production";
const DATA_DIR = path.join(process.cwd(), ".data");
const REPORTS_FILE = path.join(DATA_DIR, "reports.json");
const LEADS_FILE = path.join(DATA_DIR, "leads.json");

export const REPORT_ID_REGEX = /^[A-Za-z0-9_-]{8,40}$/;

function supabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return supabaseConfig() !== null;
}

export function storageMode(): "supabase" | "local-file" | "memory" {
  if (isSupabaseConfigured()) return "supabase";
  return IS_PRODUCTION ? "memory" : "local-file";
}

function supabaseHeaders(key: string, extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export function newReportId(): string {
  // 12 URL-safe characters = 72 bits of randomness, unguessable enough for a
  // public share link while staying short enough to paste in chat.
  return randomBytes(9).toString("base64url");
}

// ──────────────────────────────── Reports ──────────────────────────────────

interface ReportRow {
  id: string;
  created_at: string;
  payload: { lines: WorkloadLine[]; result: StoredReport["result"] };
}

function rowToReport(row: ReportRow): StoredReport {
  return {
    id: row.id,
    createdAt: row.created_at,
    lines: row.payload.lines,
    result: row.payload.result,
  };
}

async function readLocalReports(): Promise<Record<string, StoredReport>> {
  try {
    const raw = await fs.readFile(REPORTS_FILE, "utf8");
    const parsed = JSON.parse(raw) as Record<string, StoredReport>;
    if (parsed && typeof parsed === "object") return parsed;
  } catch {
    // Missing or corrupt file — start fresh.
  }
  return {};
}

async function writeLocalReports(reports: Record<string, StoredReport>): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  // Keep the 500 most recent reports in the dev file.
  const entries = Object.values(reports)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 500);
  const next: Record<string, StoredReport> = {};
  for (const entry of entries) next[entry.id] = entry;
  await fs.writeFile(REPORTS_FILE, JSON.stringify(next, null, 2), "utf8");
}

export async function getReport(id: string): Promise<StoredReport | null> {
  if (!REPORT_ID_REGEX.test(id)) return null;

  const cfg = supabaseConfig();
  if (cfg) {
    const response = await fetch(
      `${cfg.url}/rest/v1/reports?id=eq.${encodeURIComponent(id)}&select=id,created_at,payload&limit=1`,
      {
        headers: supabaseHeaders(cfg.key),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok) {
      throw new Error(`Supabase select failed: HTTP ${response.status}`);
    }
    const rows = (await response.json()) as ReportRow[];
    return rows.length > 0 ? rowToReport(rows[0]) : null;
  }

  const stores = getGlobalStores();
  const inMemory = stores.reports.get(id);
  if (inMemory) return inMemory;

  if (!IS_PRODUCTION) {
    const reports = await readLocalReports();
    const found = reports[id];
    if (found) stores.reports.set(id, found);
    return found ?? null;
  }
  return null;
}

/**
 * Compute and store a new report from validated workload lines. The result is
 * always recomputed here on the server; the client never supplies savings.
 */
export async function saveNewReport(lines: WorkloadLine[]): Promise<StoredReport> {
  const result = computeReport(lines);
  const report: StoredReport = {
    id: newReportId(),
    createdAt: new Date().toISOString(),
    lines,
    result,
  };

  const cfg = supabaseConfig();
  if (cfg) {
    const response = await fetch(`${cfg.url}/rest/v1/reports`, {
      method: "POST",
      headers: supabaseHeaders(cfg.key, { Prefer: "return=minimal" }),
      body: JSON.stringify({
        id: report.id,
        created_at: report.createdAt,
        payload: { lines: report.lines, result: report.result },
      }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 200);
      throw new Error(`Supabase insert failed: HTTP ${response.status} ${detail}`);
    }
    return report;
  }

  const stores = getGlobalStores();
  stores.reports.set(report.id, report);
  if (!IS_PRODUCTION) {
    await withStoreLock(async () => {
      try {
        const reports = await readLocalReports();
        reports[report.id] = report;
        await writeLocalReports(reports);
      } catch {
        // File persistence is best-effort in dev; memory copy still works.
      }
    });
  }
  return report;
}

// ───────────────────────────────── Leads ───────────────────────────────────

interface LeadRow {
  id?: string;
  created_at?: string;
  email: string;
  company: string;
  role: string;
  spend_band: string;
  report_id: string;
  email_status: string;
  ip_hash: string;
  user_agent?: string;
}

async function readLocalLeads(): Promise<StoredLead[]> {
  try {
    const raw = await fs.readFile(LEADS_FILE, "utf8");
    const parsed = JSON.parse(raw) as StoredLead[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalLeads(leads: StoredLead[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(LEADS_FILE, JSON.stringify(leads.slice(-2000), null, 2), "utf8");
}

export interface NewLead {
  email: string;
  company: string;
  role: string;
  spendBand: string;
  reportId: string;
  emailStatus: StoredLead["emailStatus"];
  ipHash: string;
  userAgent?: string;
}

export async function saveLead(lead: NewLead): Promise<StoredLead> {
  const stored: StoredLead = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    ...lead,
  };

  const cfg = supabaseConfig();
  if (cfg) {
    const row: LeadRow = {
      id: stored.id,
      created_at: stored.createdAt,
      email: stored.email,
      company: stored.company,
      role: stored.role,
      spend_band: stored.spendBand,
      report_id: stored.reportId,
      email_status: stored.emailStatus,
      ip_hash: stored.ipHash,
      user_agent: stored.userAgent,
    };
    const response = await fetch(`${cfg.url}/rest/v1/leads`, {
      method: "POST",
      headers: supabaseHeaders(cfg.key, { Prefer: "return=minimal" }),
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 200);
      throw new Error(`Supabase lead insert failed: HTTP ${response.status} ${detail}`);
    }
    return stored;
  }

  const stores = getGlobalStores();
  stores.leads.push(stored);
  if (!IS_PRODUCTION) {
    await withStoreLock(async () => {
      try {
        const leads = await readLocalLeads();
        leads.push(stored);
        await writeLocalLeads(leads);
      } catch {
        // best-effort in dev
      }
    });
  }
  return stored;
}
