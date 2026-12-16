import { NextResponse } from "next/server";
import { resolveAppBaseUrl } from "@/lib/email";
import { readJsonBody } from "@/lib/http";
import { getClientIp, hashIp, rateLimit } from "@/lib/limits";
import {
  describeZodError,
  linesPayloadSchema,
  toWorkloadLines,
} from "@/lib/schema";
import { saveNewReport } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REPORTS_RATE_LIMIT = 30;
const REPORTS_RATE_WINDOW_SECONDS = 60 * 60;

/**
 * Compute and store a shareable report. Savings are always recomputed on the
 * server from the validated workload lines.
 */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  const ip = getClientIp(request.headers);
  const limit = await rateLimit(
    "reports",
    hashIp(ip),
    REPORTS_RATE_LIMIT,
    REPORTS_RATE_WINDOW_SECONDS,
  );
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "rate_limited",
        message:
          "You're creating shareable reports very quickly. Wait a little while and try again.",
        retryAfterSeconds: limit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { ...headers, "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  const body = await readJsonBody(request, 60_000);
  if (!body.ok) {
    return NextResponse.json(
      { ok: false, code: "bad_request", message: body.error },
      { status: body.tooLarge ? 413 : 400, headers },
    );
  }

  const parsed = linesPayloadSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        code: "invalid_input",
        message: "Some workload lines are missing or out of range.",
        errors: describeZodError(parsed.error),
      },
      { status: 400, headers },
    );
  }

  try {
    const report = await saveNewReport(toWorkloadLines(parsed.data));
    const base = resolveAppBaseUrl(request);
    return NextResponse.json(
      {
        ok: true,
        id: report.id,
        path: `/r/${report.id}`,
        url: `${base}/r/${report.id}`,
      },
      { status: 201, headers },
    );
  } catch (error) {
    console.error("[api/reports] failed to store report", error);
    return NextResponse.json(
      {
        ok: false,
        code: "storage_unavailable",
        message:
          "Could not save the shareable report right now. Please try again in a moment.",
      },
      { status: 503, headers },
    );
  }
}
