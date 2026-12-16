"use client";

import { useId, useState, type FormEvent } from "react";
import { SPEND_BANDS } from "@/lib/spend-bands";

export type LeadFormMode = "report" | "alerts" | "call";

interface LeadFormProps {
  mode: LeadFormMode;
  reportId?: string;
  /**
   * Called before submitting when no report has been saved yet, so "email me
   * this report" always links to a real /r/<id> page. Returns the new id (or
   * null if saving failed — the lead is still submitted without a link).
   */
  ensureReportId?: () => Promise<string | null>;
  className?: string;
}

const COPY: Record<
  LeadFormMode,
  { eyebrow: string; title: string; sub: string; button: string }
> = {
  report: {
    eyebrow: "Keep it",
    title: "Email me this report",
    sub: "We'll send the shareable link and tell you when prices drop for your stack. No spam, no login, unsubscribe any time.",
    button: "Email me the report",
  },
  alerts: {
    eyebrow: "Price alerts",
    title: "Tell me when prices drop for my stack",
    sub: "One email when a model you use gets cheaper or a better option appears. No call, no spam, unsubscribe any time.",
    button: "Notify me when prices drop",
  },
  call: {
    eyebrow: "Meterline",
    title: "Get the savings plan in writing",
    sub: "We'll email the shareable report link and the committed-capacity breakdown. Adding company, role and spend band is optional but helps us prepare.",
    button: "Send me the savings plan",
  },
};

interface ApiResponse {
  ok?: boolean;
  message?: string;
  emailSent?: boolean;
  errors?: string[];
}

export function LeadForm({
  mode,
  reportId,
  ensureReportId,
  className = "",
}: LeadFormProps) {
  const idPrefix = useId();
  const copy = COPY[mode];
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setErrors([]);
    setMessage("");
    try {
      let resolvedReportId = reportId ?? "";
      if (!resolvedReportId && ensureReportId) {
        try {
          resolvedReportId = (await ensureReportId()) ?? "";
        } catch {
          // The lead is still worth saving without a link.
        }
      }
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          company,
          role,
          spendBand,
          reportId: resolvedReportId,
          website,
        }),
      });
      const data = (await response.json().catch(() => null)) as ApiResponse | null;
      if (response.ok && data?.ok) {
        setStatus("success");
        setMessage(
          data.message ??
            "You're on the list — we'll be in touch when prices move for your stack.",
        );
        return;
      }
      setStatus("error");
      setMessage(data?.message ?? "Something went wrong. Please try again in a moment.");
      setErrors(Array.isArray(data?.errors) ? data.errors.slice(0, 4) : []);
    } catch {
      setStatus("error");
      setMessage("Couldn't reach the server. Check your connection and try again.");
    }
  }

  if (status === "success") {
    return (
      <section
        id="lead"
        className={`dark-panel rounded-[22px] p-6 sm:p-8 ${className}`}
        aria-live="polite"
      >
        <p className="eyebrow text-lime">{copy.eyebrow}</p>
        <h3 className="mt-1 text-2xl font-bold tracking-tight text-white">
          You&apos;re all set.
        </h3>
        <p className="mt-2 max-w-xl leading-relaxed text-paper/80">{message}</p>
        <button
          type="button"
          className="btn btn-outline-light btn-sm mt-5"
          onClick={() => {
            setStatus("idle");
            setMessage("");
          }}
        >
          Use a different email
        </button>
      </section>
    );
  }

  return (
    <section
      id="lead"
      className={`dark-panel rounded-[22px] p-6 sm:p-8 ${className}`}
      aria-labelledby={`${idPrefix}-title`}
    >
      <p className="eyebrow text-lime">{copy.eyebrow}</p>
      <h3
        id={`${idPrefix}-title`}
        className="mt-1 text-2xl font-bold tracking-tight text-white"
      >
        {copy.title}
      </h3>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-paper/75">
        {copy.sub}
      </p>

      <form onSubmit={handleSubmit} className="mt-5" noValidate>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor={`${idPrefix}-email`}
              className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-paper/75"
            >
              Email address <span aria-hidden="true">*</span>
            </label>
            <input
              id={`${idPrefix}-email`}
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-[0.95rem] text-white placeholder:text-paper/40 focus:border-lime focus:bg-white/15 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={`${idPrefix}-company`}
              className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-paper/75"
            >
              Company <span className="font-normal normal-case tracking-normal text-paper/50">(optional)</span>
            </label>
            <input
              id={`${idPrefix}-company`}
              name="company"
              type="text"
              autoComplete="organization"
              placeholder="Acme Inc."
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              className="w-full rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-[0.95rem] text-white placeholder:text-paper/40 focus:border-lime focus:bg-white/15 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={`${idPrefix}-role`}
              className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-paper/75"
            >
              Role <span className="font-normal normal-case tracking-normal text-paper/50">(optional)</span>
            </label>
            <input
              id={`${idPrefix}-role`}
              name="role"
              type="text"
              autoComplete="organization-title"
              placeholder="Head of Engineering"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className="w-full rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-[0.95rem] text-white placeholder:text-paper/40 focus:border-lime focus:bg-white/15 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor={`${idPrefix}-spend`}
              className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-paper/75"
            >
              Monthly LLM spend{" "}
              <span className="font-normal normal-case tracking-normal text-paper/50">(optional)</span>
            </label>
            <select
              id={`${idPrefix}-spend`}
              name="spendBand"
              value={spendBand}
              onChange={(event) => setSpendBand(event.target.value)}
              className="w-full rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-[0.95rem] text-white focus:border-lime focus:bg-white/15 focus:outline-none [&>option]:text-ink"
            >
              <option value="">Prefer not to say</option>
              {Object.entries(SPEND_BANDS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Honeypot: hidden from people and assistive tech, tempting to bots. */}
        <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
          <label htmlFor={`${idPrefix}-website`}>Website</label>
          <input
            id={`${idPrefix}-website`}
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="btn btn-lime"
            disabled={status === "loading"}
            aria-busy={status === "loading"}
          >
            {status === "loading" ? "Sending…" : copy.button}
          </button>
          <p className="text-xs text-paper/55">
            We never put your email, company or role in the public report.
          </p>
        </div>

        <div aria-live="polite" className="mt-3">
          {status === "error" && (
            <div className="rounded-xl border border-[#f0b9ad] bg-[#3a1f1a] px-3.5 py-3 text-sm text-[#ffd9d1]">
              <p className="font-semibold">{message}</p>
              {errors.length > 0 && (
                <ul className="mt-1 list-disc pl-5 text-xs">
                  {errors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </form>
    </section>
  );
}
