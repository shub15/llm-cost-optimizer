"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import { LeadForm, type LeadFormMode } from "@/components/lead-form";
import { LineEditor } from "@/components/line-editor";
import { ResultsView } from "@/components/results-view";
import {
  QUALITY_LABELS,
  TASK_LABELS,
  getProvider,
} from "@/lib/catalog";
import {
  getDraftServerSnapshot,
  getDraftSnapshot,
  subscribeDraft,
  updateDraft,
} from "@/lib/draft-store";
import {
  blankEditableLine,
  clearInferredForPatch,
  intakeToEditable,
  validateEditableLine,
  workloadToEditable,
  type EditableLine,
} from "@/lib/editable";
import { computeReport } from "@/lib/engine";
import { EXAMPLE_WORKLOADS } from "@/lib/examples";
import {
  formatCompactNumber,
  formatNumber,
  formatShare,
  formatUSD,
} from "@/lib/format";
import type { InferredField, IntakeFields } from "@/lib/schema";

const MAX_LINES = 20;
const DEFAULT_MAX_AI_CHARS = 2000;

interface AiPublicStatus {
  configured: boolean;
  model: string | null;
  maxInputChars: number;
  dailyCapUsd: number;
  spentTodayUsd: number;
  remainingUsd: number;
  sharedSpendStore: boolean;
}

interface PendingIntake {
  lines: IntakeFields[];
  warnings: string[];
  notes?: string;
  meta?: {
    model: string;
    inputTokens: number | null;
    outputTokens: number | null;
    costUsd: number;
  };
}

type ShareState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; id: string; url: string; stale: boolean };

const AI_SAMPLES: Array<{ label: string; text: string }> = [
  {
    label: "Support RAG SaaS",
    text: "We run a support assistant on GPT-6.3 Astra: about 180k requests a month, each with a 6k-token input (roughly 45% is the same help-centre instructions and examples) and a 500-token answer. Quality must stay frontier. Separately, we tag about 420k tickets a month with GPT-6 Luna using 1.2k input tokens and a short 40-token label; half of that runs nightly and can wait. We also summarise 30k customer accounts a month with Claude Haiku 5.5, 8k tokens in and 600 out; cheapest that works is fine, and most of it is a weekly batch job.",
  },
  {
    label: "AI coding agent",
    text: "Our IDE extension generates code with Claude Sonnet 5.5: 90k requests per month, 12k tokens in (55% is a repeated repo context) and 900 tokens out. Good enough is fine. We also run an agentic planning loop on Claude Opus 5.5: 40k runs a month, 20k tokens in and 1.2k out, must stay frontier, and about 10% can wait. Lastly, a PR-summary bot on GPT-6.2 Sol: 60k requests, 1.5k in and 300 out, good enough, with roughly 70% running in a nightly batch.",
  },
  {
    label: "Small internal tool",
    text: "We built a small internal chat tool on GPT-6 Luna. It gets around 20k requests a month, about 800 tokens in and 200 out. Roughly a third of the input is a fixed system prompt. No batch work.",
  },
];

let keyCounter = 0;
function nextKey(prefix = "line"): string {
  keyCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${keyCounter}`;
}

function markStale(share: ShareState): ShareState {
  return share.status === "success" ? { ...share, stale: true } : share;
}

export function Estimator() {
  const draft = useSyncExternalStore(
    subscribeDraft,
    getDraftSnapshot,
    getDraftServerSnapshot,
  );
  const { lines, exampleId, restored: restoredDraft } = draft;

  // Plain-English intake state
  const [aiInfo, setAiInfo] = useState<AiPublicStatus | null>(null);
  const [description, setDescription] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingIntake | null>(null);

  // Share + copy state
  const [share, setShare] = useState<ShareState>({ status: "idle" });
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const refreshAiStatus = useCallback(() => {
    fetch("/api/intake", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: unknown) => {
        if (data && typeof data === "object" && "configured" in data) {
          const status = data as AiPublicStatus;
          if (typeof status.configured === "boolean") setAiInfo(status);
        }
      })
      .catch(() => {
        // Status is informational; the manual form never depends on it.
      });
  }, []);

  useEffect(() => {
    // Plain-English intake availability is informational; the manual form
    // never depends on it.
    refreshAiStatus();
  }, [refreshAiStatus]);

  const { validated, workloadLines } = useMemo(() => {
    const checked = lines.map(validateEditableLine);
    return {
      validated: checked,
      workloadLines: checked.flatMap((item) => (item.workload ? [item.workload] : [])),
    };
  }, [lines]);

  const result = useMemo(
    () => (workloadLines.length > 0 ? computeReport(workloadLines) : null),
    [workloadLines],
  );

  const invalidLines = validated
    .map((item, index) => ({ index, errors: item.errors }))
    .filter((item) => item.errors.length > 0);

  const activeExample = EXAMPLE_WORKLOADS.find((example) => example.id === exampleId);
  const hasAiLines = lines.some((line) => line.aiExtracted);
  const maxAiChars = aiInfo?.maxInputChars ?? DEFAULT_MAX_AI_CHARS;
  const aiBudgetExhausted = aiInfo?.configured === true && aiInfo.remainingUsd <= 0.000001;
  const aiDisabled = aiInfo?.configured === false;

  // ───────────────────────────── Line editing ─────────────────────────────

  function updateLine(key: string, patch: Partial<EditableLine>) {
    updateDraft((previous) => ({
      ...previous,
      restored: false,
      exampleId: null,
      lines: previous.lines.map((line) =>
        line.key === key ? clearInferredForPatch(line, patch) : line,
      ),
    }));
    setShare(markStale);
  }

  function addLine() {
    updateDraft((previous) => {
      if (previous.lines.length >= MAX_LINES) return previous;
      return {
        ...previous,
        restored: false,
        exampleId: null,
        lines: [...previous.lines, blankEditableLine(nextKey())],
      };
    });
    setShare(markStale);
  }

  function duplicateLine(key: string) {
    updateDraft((previous) => {
      if (previous.lines.length >= MAX_LINES) return previous;
      const index = previous.lines.findIndex((line) => line.key === key);
      if (index === -1) return previous;
      const source = previous.lines[index];
      const copy: EditableLine = {
        ...source,
        key: nextKey(),
        label: source.label ? `${source.label} (copy)` : "",
        inferred: [],
      };
      return {
        ...previous,
        restored: false,
        exampleId: null,
        lines: [
          ...previous.lines.slice(0, index + 1),
          copy,
          ...previous.lines.slice(index + 1),
        ],
      };
    });
    setShare(markStale);
  }

  function removeLine(key: string) {
    updateDraft((previous) => {
      if (previous.lines.length <= 1) return previous;
      return {
        ...previous,
        restored: false,
        exampleId: null,
        lines: previous.lines.filter((line) => line.key !== key),
      };
    });
    setShare(markStale);
  }

  function loadExample(id: string) {
    const example = EXAMPLE_WORKLOADS.find((item) => item.id === id);
    if (!example) return;
    updateDraft(() => ({
      lines: example.lines.map((line) => workloadToEditable(line, line.id)),
      exampleId: example.id,
      restored: false,
    }));
    setPending(null);
    setAiError(null);
    setShare(markStale);
  }

  // ──────────────────────────── AI intake ─────────────────────────────────

  async function handleAiSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (aiLoading) return;
    if (!description.trim()) {
      setAiError("Describe your workload in a sentence or two first — or use the manual form below.");
      return;
    }
    setAiLoading(true);
    setAiError(null);
    setPending(null);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });
      const data = (await response.json().catch(() => null)) as
        | (Partial<PendingIntake> & { ok?: boolean; message?: string; errors?: string[] })
        | null;
      if (response.ok && data?.ok && Array.isArray(data.lines)) {
        setPending({
          lines: data.lines,
          warnings: Array.isArray(data.warnings) ? data.warnings : [],
          notes: typeof data.notes === "string" ? data.notes : undefined,
          meta: data.meta,
        });
        refreshAiStatus();
      } else {
        setAiError(
          data?.message ??
            "The AI intake could not turn that description into workload lines. Nothing was calculated — use the manual form below.",
        );
        refreshAiStatus();
      }
    } catch {
      setAiError(
        "Couldn't reach the AI intake service. Nothing was calculated — use the manual form below.",
      );
    } finally {
      setAiLoading(false);
    }
  }

  function applyPending() {
    if (!pending) return;
    const nextLines = pending.lines.map((field) => intakeToEditable(field, nextKey("ai")));
    updateDraft(() => ({ lines: nextLines, exampleId: null, restored: false }));
    setPending(null);
    setShare(markStale);
    window.setTimeout(() => {
      document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  // ──────────────────────────── Share + lead ──────────────────────────────

  async function createShareLink(): Promise<string | null> {
    if (workloadLines.length === 0) return null;
    setShare({ status: "loading" });
    setCopied(false);
    setCopyFailed(false);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: workloadLines }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; id?: string; url?: string; message?: string }
        | null;
      if (response.ok && data?.ok && typeof data.id === "string") {
        const url =
          typeof data.url === "string" && /^https?:\/\//.test(data.url)
            ? data.url
            : `${window.location.origin}/r/${data.id}`;
        setShare({ status: "success", id: data.id, url, stale: false });
        return data.id;
      }
      setShare({
        status: "error",
        message: data?.message ?? "Could not create the share link. Please try again.",
      });
      return null;
    } catch {
      setShare({
        status: "error",
        message: "Couldn't reach the server. Check your connection and try again.",
      });
      return null;
    }
  }

  async function ensureReportId(): Promise<string | null> {
    if (share.status === "success" && !share.stale) return share.id;
    return createShareLink();
  }

  async function copyShareUrl() {
    if (share.status !== "success") return;
    try {
      await navigator.clipboard.writeText(share.url);
      setCopied(true);
      setCopyFailed(false);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  }

  const leadMode: LeadFormMode =
    result?.advice.kind === "high-value"
      ? "call"
      : result?.advice.kind === "under-50" || result?.advice.kind === "upgrade-needed"
        ? "alerts"
        : "report";

  const leadReportId = share.status === "success" && !share.stale ? share.id : undefined;

  return (
    <section
      id="estimator"
      aria-labelledby="estimator-title"
      className="scroll-mt-20 space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">The estimator</p>
          <h2
            id="estimator-title"
            className="mt-1 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl"
          >
            What should this workload cost?
          </h2>
          <p className="mt-2 max-w-2xl leading-relaxed text-ink-soft">
            Start from an example, describe your stack in plain English, or fill
            in the lines yourself. Nothing leaves your browser until you ask for
            a share link or an email.
          </p>
        </div>
      </div>

      {/* Examples */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-[0.12em] text-ink-soft">
          Start from an example
        </span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Example workloads">
          {EXAMPLE_WORKLOADS.map((example) => {
            const active = example.id === exampleId;
            return (
              <button
                key={example.id}
                type="button"
                onClick={() => loadExample(example.id)}
                aria-pressed={active}
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
                  active
                    ? "border-ink bg-ink text-paper"
                    : "border-line-strong bg-card text-ink hover:border-ink"
                }`}
              >
                {example.name}
              </button>
            );
          })}
        </div>
        {activeExample && (
          <span className="text-xs text-ink-soft">
            {activeExample.blurb} — edit anything.
          </span>
        )}
        {restoredDraft && !activeExample && (
          <span className="chip chip-moss">Draft restored from this browser</span>
        )}
      </div>

      {/* Step 1 — plain-English intake */}
      <div className="card p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <p className="eyebrow">Step 1 · Plain English (optional)</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-[1.65rem]">
              Describe your LLM stack like you would to a teammate
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
              Mention the models, roughly how many requests you run a month,
              typical input and output tokens, and anything that repeats or can
              wait. The AI turns it into workload lines — you check and edit them
              before any cost is calculated.
            </p>
          </div>
          <span
            className={`chip ${
              aiDisabled
                ? "chip-amber"
                : aiBudgetExhausted
                  ? "chip-amber"
                  : aiInfo?.configured
                    ? "chip-moss"
                    : ""
            }`}
          >
            {aiInfo === null
              ? "Checking AI intake…"
              : aiDisabled
                ? "AI intake off on this server"
                : aiBudgetExhausted
                  ? "Daily AI budget used up"
                  : aiInfo.configured
                    ? `AI intake ready · ${aiInfo.model}`
                    : "AI intake off on this server"}
          </span>
        </div>

        <form onSubmit={handleAiSubmit} className="mt-4">
          <label htmlFor="ai-description" className="sr-only">
            Describe your LLM workload
          </label>
          <textarea
            id="ai-description"
            name="description"
            className="textarea min-h-[132px]"
            maxLength={maxAiChars}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="e.g. We run a support assistant on GPT-6.3 Astra: 180k requests a month, 6k tokens in (45% is the same help-centre instructions) and 500 tokens out. Quality must stay frontier…"
            aria-describedby="ai-help"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-ink-soft">
            <span id="ai-help">
              <span className="tabular">
                {description.length.toLocaleString("en-US")} /{" "}
                {maxAiChars.toLocaleString("en-US")}
              </span>{" "}
              characters. Sent to the AI model only to extract lines; we do not
              save your description.
            </span>
            {aiInfo?.configured && (
              <span className="tabular">
                Daily AI budget: {formatUSD(aiInfo.spentTodayUsd)} of{" "}
                {formatUSD(aiInfo.dailyCapUsd)} used
                {aiInfo.sharedSpendStore ? "" : " (this instance)"}
              </span>
            )}
          </div>

          {aiDisabled && (
            <p className="mt-3 rounded-xl border border-line bg-paper-deep/60 px-3.5 py-3 text-sm leading-relaxed text-ink-soft">
              <span className="font-semibold text-ink">
                Plain-English intake is switched off on this deployment
              </span>{" "}
              because no LLM key is configured on the server. The manual form
              below does everything the estimator needs — the cost engine never
              uses AI.
            </p>
          )}
          {aiBudgetExhausted && (
            <p className="mt-3 rounded-xl border border-amber-line bg-amber-bg px-3.5 py-3 text-sm leading-relaxed text-ink">
              <span className="font-semibold">
                Today&apos;s AI budget has been used up.
              </span>{" "}
              Plain-English intake pauses until tomorrow (UTC) so a visitor can
              never run up the LLM bill. The manual form below is unaffected.
            </p>
          )}

          <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={
                aiLoading ||
                description.trim().length === 0 ||
                aiDisabled ||
                aiBudgetExhausted
              }
              aria-busy={aiLoading}
            >
              {aiLoading ? "Reading your description…" : "Extract workload lines"}
            </button>
            <span className="text-xs text-ink-soft">or try:</span>
            <div className="flex flex-wrap gap-1.5">
              {AI_SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  className="rounded-full border border-line-strong bg-white px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-ink"
                  onClick={() => {
                    setDescription(sample.text);
                    setAiError(null);
                  }}
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          {aiError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-[#efc7be] bg-rust-bg px-4 py-3 text-sm leading-relaxed text-ink"
            >
              <p>
                <span className="font-bold">AI intake didn&apos;t work this time. </span>
                {aiError}
              </p>
              <a href="#workload" className="mt-2 inline-flex font-semibold text-moss underline underline-offset-2">
                Go to the manual form ↓
              </a>
            </div>
          )}
        </form>
      </div>

      {/* Review step — nothing is costed until the user applies these lines */}
      {pending && (
        <div
          className="card-flat border-2 border-moss/40 bg-[#f7fbf5] p-5 sm:p-6"
          role="region"
          aria-labelledby="pending-title"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Check before calculating</p>
              <h3 id="pending-title" className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
                Here is what the AI extracted — nothing has been costed yet
              </h3>
              <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-soft">
                Compare each line with what you meant. Anything tagged{" "}
                <span className="inferred-tag">Inferred</span> was estimated from
                your wording, not stated by you. Apply the lines to load them
                into the form, where you can edit every field before trusting
                the result.
              </p>
            </div>
            <span className="chip chip-lime">
              {pending.lines.length} line{pending.lines.length === 1 ? "" : "s"}
            </span>
          </div>

          {pending.notes && (
            <p className="mt-3 rounded-xl border border-line bg-white/70 px-3.5 py-2.5 text-sm leading-relaxed text-ink-soft">
              <span className="font-semibold text-ink">Parser notes:</span>{" "}
              {pending.notes}
            </p>
          )}
          {pending.warnings.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-xl border border-amber-line bg-amber-bg px-4 py-3 text-sm leading-relaxed text-ink">
              {pending.warnings.map((warning) => (
                <li key={warning}>• {warning}</li>
              ))}
            </ul>
          )}

          <div className="mt-4 space-y-3">
            {pending.lines.map((line, index) => {
              const inferred = new Set<InferredField>(line.inferredFields);
              const providerName = getProvider(line.providerId).name;
              const tokenFieldsInferred =
                inferred.has("avgInputTokens") || inferred.has("avgOutputTokens");
              const shareFieldsInferred =
                inferred.has("repeatedPrefixShare") || inferred.has("batchableShare");
              return (
                <div
                  key={`${line.modelId}-${index}`}
                  className="rounded-xl border border-line bg-white p-4"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-bold">
                      Line {index + 1}: {line.modelName}{" "}
                      <span className="font-medium text-ink-soft">· {providerName}</span>
                    </p>
                    <span className="chip tabular">
                      {formatCompactNumber(line.requestsPerMonth)} req/mo
                    </span>
                  </div>
                  {line.note && (
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                      “{line.note}”
                    </p>
                  )}
                  <dl className="mt-3 grid gap-x-5 gap-y-2.5 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <PendingField label="Model" inferred={inferred.has("model")}>
                      {line.modelName}
                    </PendingField>
                    <PendingField
                      label="Requests / month"
                      inferred={inferred.has("requestsPerMonth")}
                    >
                      <span className="tabular">{formatNumber(line.requestsPerMonth)}</span>
                    </PendingField>
                    <PendingField label="Tokens / request" inferred={tokenFieldsInferred}>
                      <span className="tabular">
                        {formatNumber(line.avgInputTokens)} in /{" "}
                        {formatNumber(line.avgOutputTokens)} out
                      </span>
                    </PendingField>
                    <PendingField label="Task" inferred={inferred.has("taskType")}>
                      {TASK_LABELS[line.taskType]}
                    </PendingField>
                    <PendingField
                      label="Quality bar"
                      inferred={inferred.has("qualityRequirement")}
                    >
                      {QUALITY_LABELS[line.qualityRequirement]}
                    </PendingField>
                    <PendingField
                      label="Repeated prefix"
                      inferred={inferred.has("repeatedPrefixShare")}
                    >
                      <span className="tabular">{formatShare(line.repeatedPrefixShare)}</span>
                    </PendingField>
                    <PendingField
                      label="Can wait up to 24h"
                      inferred={inferred.has("batchableShare")}
                    >
                      <span className="tabular">{formatShare(line.batchableShare)}</span>
                    </PendingField>
                    <PendingField label="Fields inferred" inferred={false}>
                      {line.inferredFields.length === 0
                        ? "None — everything was stated"
                        : `${line.inferredFields.length} of 8${shareFieldsInferred ? " (incl. shares)" : ""}`}
                    </PendingField>
                  </dl>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button type="button" className="btn btn-primary" onClick={applyPending}>
              Looks right — apply {pending.lines.length === 1 ? "this line" : "these lines"}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setPending(null)}
            >
              Discard
            </button>
            <span className="text-xs text-ink-soft">
              Applying replaces the lines currently in the form. You can still
              edit everything afterwards.
            </span>
          </div>
          {pending.meta && (
            <p className="mt-3 text-xs text-ink-soft tabular">
              Parsed by {pending.meta.model} · cost{" "}
              {pending.meta.costUsd < 0.01
                ? `$${pending.meta.costUsd.toFixed(4)}`
                : formatUSD(pending.meta.costUsd)}{" "}
              of the daily AI budget
            </p>
          )}
        </div>
      )}

      {/* Step 2 — line-by-line editor */}
      <section
        id="workload"
        aria-labelledby="workload-title"
        className="scroll-mt-24 space-y-4"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Step 2 · Line by line</p>
            <h2 id="workload-title" className="mt-1 text-2xl font-bold tracking-tight sm:text-[1.65rem]">
              Your workload
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-soft">
              One line per group of similar requests. Numbers accept shorthand
              like <span className="font-mono text-[0.8em]">180k</span> or{" "}
              <span className="font-mono text-[0.8em]">1.2m</span>. Your draft is
              saved in this browser only.
            </p>
          </div>
          <span className="chip tabular">
            {lines.length} / {MAX_LINES} lines
          </span>
        </div>

        {hasAiLines && (
          <p className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-line bg-amber-bg px-3.5 py-2.5 text-sm leading-relaxed text-ink">
            <span className="chip chip-amber">From AI</span>
            These lines came from your description. Fields tagged{" "}
            <span className="inferred-tag">Inferred</span> were estimated — check
            them against your real usage; the tag clears as soon as you edit the
            field.
          </p>
        )}

        <div className="space-y-3.5">
          {validated.map((item, index) => (
            <LineEditor
              key={item.editable.key}
              line={item.editable}
              index={index}
              count={lines.length}
              fieldErrors={item.fieldErrors}
              onChange={updateLine}
              onRemove={removeLine}
              onDuplicate={duplicateLine}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn btn-soft"
            onClick={addLine}
            disabled={lines.length >= MAX_LINES}
          >
            + Add another line
          </button>
          <span className="text-xs text-ink-soft tabular">
            {workloadLines.length} of {lines.length} line
            {lines.length === 1 ? "" : "s"} ready to price
          </span>
        </div>
      </section>

      {/* Results */}
      <div id="results" className="scroll-mt-24 space-y-5">
        {invalidLines.length > 0 && (
          <div
            role="status"
            className="rounded-2xl border border-amber-line bg-amber-bg px-4 py-3 text-sm leading-relaxed text-ink"
          >
            <span className="font-bold">
              Line{invalidLines.length === 1 ? "" : "s"}{" "}
              {invalidLines.map((item) => item.index + 1).join(", ")}{" "}
              {invalidLines.length === 1 ? "is" : "are"} not in the estimate yet:{" "}
            </span>
            {invalidLines[0].errors[0]} Fix the highlighted field
            {invalidLines.length === 1 && invalidLines[0].errors.length === 1 ? "" : "s"}{" "}
            above and {invalidLines.length === 1 ? "it" : "they"} will be priced
            automatically.
          </div>
        )}

        {result ? (
          <>
            {/* Share link */}
            <div className="card-flat p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-2xl">
                  <p className="text-sm font-bold">Share this estimate</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">
                    Creates a public link containing these workload lines and the
                    math. Your email, company and role are never added to it.
                  </p>
                </div>
                {share.status !== "success" && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      void createShareLink();
                    }}
                    disabled={share.status === "loading" || workloadLines.length === 0}
                    aria-busy={share.status === "loading"}
                  >
                    {share.status === "loading"
                      ? "Creating link…"
                      : share.status === "error"
                        ? "Try again"
                        : "Create share link"}
                  </button>
                )}
              </div>

              {share.status === "error" && (
                <p role="alert" className="mt-2 text-sm font-semibold text-rust">
                  {share.message}
                </p>
              )}

              {share.status === "success" && (
                <div className="mt-3 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="share-url" className="sr-only">
                      Shareable report URL
                    </label>
                    <input
                      id="share-url"
                      type="text"
                      readOnly
                      value={share.url}
                      onFocus={(event) => event.currentTarget.select()}
                      className="input min-w-0 flex-1 font-mono text-xs sm:text-sm"
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        void copyShareUrl();
                      }}
                    >
                      {copied ? "Copied ✓" : "Copy link"}
                    </button>
                    <Link
                      href={`/r/${share.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost btn-sm"
                    >
                      Open report ↗
                    </Link>
                  </div>
                  {copyFailed && (
                    <p className="text-xs font-semibold text-rust">
                      Copy failed — select the link and copy it manually.
                    </p>
                  )}
                  {share.stale ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold text-amber">
                        You have changed the workload since this link was made.
                        Create a new link before sharing so the numbers match.
                      </p>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => {
                          void createShareLink();
                        }}
                      >
                        Create new link
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-ink-soft">
                      The link is a snapshot: it only changes when you create a
                      new one. Anyone with the link can view the report.
                    </p>
                  )}
                </div>
              )}
            </div>

            <ResultsView result={result} variant="app" />

            <LeadForm
              mode={leadMode}
              reportId={leadReportId}
              ensureReportId={ensureReportId}
            />
          </>
        ) : (
          <div className="card-flat p-6 text-center">
            <p className="text-lg font-bold">Add a valid workload line to see your estimate</p>
            <p className="mx-auto mt-1 max-w-lg text-sm leading-relaxed text-ink-soft">
              Fix the highlighted fields above, or load one of the examples at
              the top of the page.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function PendingField({
  label,
  inferred,
  children,
}: {
  label: string;
  inferred: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="flex flex-wrap items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-ink-soft">
        {label}
        {inferred && <span className="inferred-tag">Inferred</span>}
      </dt>
      <dd className="mt-0.5 font-semibold text-ink">{children}</dd>
    </div>
  );
}
