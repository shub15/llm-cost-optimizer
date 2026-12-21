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
  { title: string; description: string; button: string }
> = {
  report: {
    title: "Email me this report",
    description:
      "We'll send a link to this estimate and flag when a cheaper eligible model appears.",
    button: "Email me the report",
  },
  alerts: {
    title: "Notify me when prices drop",
    description:
      "One email when a model in your stack gets cheaper or a cheaper eligible option ships.",
    button: "Notify me",
  },
  call: {
    title: "Get the savings plan",
    description:
      "We'll review your lines with you and confirm the committed-capacity number.",
    button: "Send me the plan",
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
            "You're on the list. We'll be in touch when prices move for your stack.",
        );
        return;
      }
      setStatus("error");
      setMessage(
        data?.message ??
          "We couldn't save your request. Check the fields and try again.",
      );
      setErrors(Array.isArray(data?.errors) ? data.errors.slice(0, 4) : []);
    } catch {
      setStatus("error");
      setMessage(
        "Couldn't reach Meterline. Check your connection and try again.",
      );
    }
  }

  if (status === "success") {
    return (
      <section
        id="lead"
        className={`surface p-6 sm:p-8 ${className}`}
        aria-live="polite"
      >
        <p className="t-eyebrow text-accent">Request received</p>
        <h3 className="mt-2 text-xl font-semibold tracking-[-0.015em]">
          You&apos;re all set.
        </h3>
        <p className="mt-2 max-w-xl t-body text-ink-soft">{message}</p>
        <button
          type="button"
          className="btn btn-ghost btn-sm mt-5"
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
      className={`surface p-6 sm:p-8 ${className}`}
      aria-labelledby={`${idPrefix}-title`}
    >
      <h3
        id={`${idPrefix}-title`}
        className="text-xl font-semibold tracking-[-0.015em]"
      >
        {copy.title}
      </h3>
      <p className="mt-2 max-w-xl t-meta">{copy.description}</p>

      <form onSubmit={handleSubmit} className="mt-6" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor={`${idPrefix}-email`} className="label">
              Email <span aria-hidden="true">*</span>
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
              className="input"
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-company`} className="label">
              Company <span className="font-normal text-ink-soft">Optional</span>
            </label>
            <input
              id={`${idPrefix}-company`}
              name="company"
              type="text"
              autoComplete="organization"
              placeholder="Acme Inc."
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              className="input"
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-role`} className="label">
              Role <span className="font-normal text-ink-soft">Optional</span>
            </label>
            <input
              id={`${idPrefix}-role`}
              name="role"
              type="text"
              autoComplete="organization-title"
              placeholder="Head of Engineering"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className="input"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor={`${idPrefix}-spend`} className="label">
              Monthly LLM spend{" "}
              <span className="font-normal text-ink-soft">Optional</span>
            </label>
            <select
              id={`${idPrefix}-spend`}
              name="spendBand"
              value={spendBand}
              onChange={(event) => setSpendBand(event.target.value)}
              className="select"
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
        <div
          className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden"
          aria-hidden="true"
        >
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

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={status === "loading"}
            aria-busy={status === "loading"}
          >
            {status === "loading" ? "Sending…" : copy.button}
          </button>
          <p className="t-meta">Never shown on the public report.</p>
        </div>

        <div aria-live="polite" className="mt-4">
          {status === "error" && (
            <div className="notice notice-danger">
              <p className="font-medium">{message}</p>
              {errors.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-xs">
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
