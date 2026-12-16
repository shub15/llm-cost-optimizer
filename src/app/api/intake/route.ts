import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/http";
import { getClientIp, hashIp, rateLimit } from "@/lib/limits";
import {
  getLlmPublicStatus,
  isLlmConfigured,
  runLlmIntake,
  type IntakeErrorCode,
} from "@/lib/llm-intake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INTAKE_RATE_LIMIT = 5;
const INTAKE_RATE_WINDOW_SECONDS = 10 * 60;

/** Safe-to-expose AI intake status for the UI. */
export async function GET() {
  return NextResponse.json(await getLlmPublicStatus(), {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  // If AI is off, say so before consuming a rate-limit slot.
  if (!isLlmConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        code: "ai_disabled",
        message:
          "AI intake is off because no LLM key is configured on the server. Fill in the workload form below — the cost engine works fully without AI.",
      } satisfies { ok: false; code: IntakeErrorCode; message: string },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const ip = getClientIp(request.headers);
  const limit = await rateLimit(
    "intake",
    hashIp(ip),
    INTAKE_RATE_LIMIT,
    INTAKE_RATE_WINDOW_SECONDS,
  );
  if (!limit.allowed) {
    const minutes = Math.max(1, Math.ceil(limit.retryAfterSeconds / 60));
    return NextResponse.json(
      {
        ok: false,
        code: "rate_limited",
        message: `Too many plain-English intake requests from this network. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}, or use the manual form below.`,
        retryAfterSeconds: limit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const body = await readJsonBody(request, 8000);
  if (!body.ok) {
    return NextResponse.json(
      { ok: false, code: "bad_request", message: body.error },
      { status: body.tooLarge ? 413 : 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const description = (body.data as { description?: unknown } | null)?.description;
  if (typeof description !== "string") {
    return NextResponse.json(
      {
        ok: false,
        code: "bad_request",
        message: 'Send JSON like { "description": "..." }.',
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const outcome = await runLlmIntake(description);
  const headers = { "Cache-Control": "no-store" };
  if (outcome.ok) {
    return NextResponse.json(outcome, { status: 200, headers });
  }

  const statusByCode: Record<string, number> = {
    ai_disabled: 503,
    empty_input: 400,
    input_too_long: 413,
    daily_cap: 429,
    timeout: 504,
    llm_error: 502,
    invalid_output: 422,
  };
  return NextResponse.json(outcome, {
    status: statusByCode[outcome.code] ?? 500,
    headers,
  });
}
