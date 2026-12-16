import { NextResponse } from "next/server";
import { resolveAppBaseUrl, sendLeadEmail } from "@/lib/email";
import { readJsonBody } from "@/lib/http";
import { getClientIp, hashIp, rateLimit } from "@/lib/limits";
import { describeZodError, leadSchema } from "@/lib/schema";
import { getReport, saveLead } from "@/lib/storage";
import type { EmailStatus } from "@/lib/stored-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LEADS_RATE_LIMIT = 5;
const LEADS_RATE_WINDOW_SECONDS = 10 * 60;

/**
 * Capture a lead (email + optional company, role, spend band), send the
 * report link by transactional email when Resend is configured, and store the
 * lead separately from the public report.
 */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  const ip = getClientIp(request.headers);
  const ipHash = hashIp(ip);

  const limit = await rateLimit(
    "leads",
    ipHash,
    LEADS_RATE_LIMIT,
    LEADS_RATE_WINDOW_SECONDS,
  );
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "rate_limited",
        message: `Too many sign-ups from this network. Try again in about ${Math.max(1, Math.ceil(limit.retryAfterSeconds / 60))} minutes.`,
        retryAfterSeconds: limit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { ...headers, "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  const body = await readJsonBody(request, 8_000);
  if (!body.ok) {
    return NextResponse.json(
      { ok: false, code: "bad_request", message: body.error },
      { status: body.tooLarge ? 413 : 400, headers },
    );
  }

  const parsed = leadSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        code: "invalid_input",
        message: "Please check the highlighted fields.",
        errors: describeZodError(parsed.error),
      },
      { status: 400, headers },
    );
  }
  const lead = parsed.data;

  // A lead can reference a report ("send me the report / alert me about this
  // stack") or stand alone ("tell me when prices drop"). Never trust the id:
  // only attach the link if the report actually exists.
  let report = null;
  if (lead.reportId) {
    try {
      report = await getReport(lead.reportId);
    } catch (error) {
      console.error("[api/leads] report lookup failed", error);
      report = null;
    }
  }
  const reportUrl = report ? `${resolveAppBaseUrl(request)}/r/${report.id}` : undefined;

  const email = await sendLeadEmail({
    to: lead.email,
    reportUrl,
    monthlySavings: report?.result.totals.monthlySavings,
    annualSavings: report?.result.totals.annualSavings,
  });

  const emailStatus: EmailStatus = email.sent
    ? "sent"
    : email.reason === "not_configured"
      ? "skipped_not_configured"
      : "failed";

  try {
    await saveLead({
      email: lead.email,
      company: lead.company,
      role: lead.role,
      spendBand: lead.spendBand,
      reportId: report?.id ?? "",
      emailStatus,
      ipHash,
      userAgent: request.headers.get("user-agent")?.slice(0, 200) ?? undefined,
    });
  } catch (error) {
    console.error("[api/leads] failed to store lead", error);
    return NextResponse.json(
      {
        ok: false,
        code: "storage_unavailable",
        message: "Could not save your email right now. Please try again in a moment.",
      },
      { status: 503, headers },
    );
  }

  let message: string;
  if (emailStatus === "sent") {
    message = reportUrl
      ? "You're all set — check your inbox for the report link, and we'll tell you when prices drop for your stack."
      : "You're on the list — we'll email you when prices drop for your stack.";
  } else if (emailStatus === "skipped_not_configured") {
    message =
      "Saved your email. Transactional email is not configured on this server yet, so no email was sent.";
  } else {
    message =
      "Saved your email, but the confirmation email could not be sent right now. Your report link on this page still works.";
  }

  return NextResponse.json(
    {
      ok: true,
      emailSent: email.sent,
      emailStatus,
      reportUrl: reportUrl ?? null,
      message,
    },
    { status: 200, headers },
  );
}
