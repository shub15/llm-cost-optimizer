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
import { Tabs } from "@/components/tabs";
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

type EstimatorView = "describe" | "workload" | "results";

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
  const [view, setView] = useState<EstimatorView>("describe");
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
    setView("results");
  }

  // ──────────────────────────── AI intake ─────────────────────────────────

  async function handleAiSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (aiLoading) return;
    if (!description.trim()) {
      setAiError("Add a short description first.");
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
            "Couldn't extract lines. Use the form below.",
        );
        refreshAiStatus();
      }
    } catch {
      setAiError("Couldn't reach the server. Use the form below.");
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
    setView("results");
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

  const aiStatusLabel =
    aiInfo === null
      ? "Checking AI…"
      : aiDisabled
        ? "AI off"
        : aiBudgetExhausted
          ? "Daily AI limit reached"
          : aiInfo.configured
            ? `AI ready · ${aiInfo.model}`
            : "AI off";
  const aiStatusTone = aiBudgetExhausted
    ? "chip chip-warn"
    : aiInfo?.configured
      ? "chip chip-accent"
      : "chip";

  return (
    <section
      id="estimator"
      aria-labelledby="estimator-title"
      className="scroll-mt-24 space-y-8"
    >
      <div>
        <h2 id="estimator-title" className="t-h2">
          Estimate your LLM spend
        </h2>
        <p className="mt-2 max-w-2xl t-meta">
          Describe a workload in plain English or edit the lines by hand.
          Nothing is priced until a line is valid.
        </p>
      </div>

      {/* Examples */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="t-eyebrow">Examples</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Example workloads">
          {EXAMPLE_WORKLOADS.map((example) => {
            const active = example.id === exampleId;
            return (
              <button
                key={example.id}
                type="button"
                onClick={() => loadExample(example.id)}
                aria-pressed={active}
                className="btn-chip"
              >
                {example.name}
              </button>
            );
          })}
        </div>
        {restoredDraft && !activeExample && (
          <span className="chip chip-accent">Draft restored</span>
        )}
      </div>

      <Tabs
        ariaLabel="Estimator steps"
        value={view}
        onChange={(id) => setView(id as EstimatorView)}
        items={[
          {
            id: "describe",
            label: "Describe",
            content: (
              <div className="space-y-6">
      {/* Step 1 — plain-English intake */}
      <div className="surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="t-h3">Describe your stack</h3>
            <p className="mt-1 max-w-xl t-meta">
              Paste a paragraph about your models and volume. We&apos;ll
              extract editable lines for you to review.
            </p>
          </div>
          <span className={aiStatusTone}>{aiStatusLabel}</span>
        </div>

        <form onSubmit={handleAiSubmit} className="mt-5">
          <label htmlFor="ai-description" className="sr-only">
            Describe your LLM workload
          </label>
          <textarea
            id="ai-description"
            name="description"
            className="textarea"
            maxLength={maxAiChars}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="e.g. We run a support assistant on GPT-6.3 Astra: 180k requests/month, 6k tokens in, 500 out. 45% of input repeats."
            aria-describedby="ai-help"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 t-meta">
            <span id="ai-help">
              <span className="tabular">
                {description.length.toLocaleString("en-US")} /{" "}
                {maxAiChars.toLocaleString("en-US")}
              </span>{" "}
              · Not stored
            </span>
            {aiInfo?.configured && (
              <span className="tabular">
                AI budget:{" "}
                {aiInfo.spentTodayUsd > 0 && aiInfo.spentTodayUsd < 0.01
                  ? "<$0.01"
                  : formatUSD(aiInfo.spentTodayUsd)}{" "}
                / {formatUSD(aiInfo.dailyCapUsd)} today
              </span>
            )}
          </div>

          {aiDisabled && (
            <p className="notice mt-4">
              AI intake is off. Use the Workload tab to enter lines manually.
            </p>
          )}
          {aiBudgetExhausted && (
            <p className="notice notice-warn mt-4">
              Daily AI budget reached. Resets at 00:00 UTC — the manual form is
              still available.
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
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
              {aiLoading ? "Reading…" : "Extract lines"}
            </button>
            <span className="t-eyebrow">Or try</span>
            <div className="flex flex-wrap gap-2">
              {AI_SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  className="btn-chip"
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
            <div role="alert" className="notice notice-danger mt-5">
              <p>
                <span className="font-medium">Extraction failed. </span>
                {aiError}
              </p>
              <button
                type="button"
                onClick={() => setView("workload")}
                className="link mt-2"
              >
                Edit the lines manually
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Review step — nothing is costed until the user applies these lines */}
      {pending && (
        <div
          className="surface p-6 sm:p-7"
          role="region"
          aria-labelledby="pending-title"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="t-eyebrow text-accent">Review</p>
              <h3 id="pending-title" className="mt-1 t-h3">
                Check these lines
              </h3>
              <p className="mt-2 t-meta">
                <span className="inferred-tag">Inferred</span> means guessed.
                Nothing is priced until you apply.
              </p>
            </div>
            <span className="chip chip-quiet tabular">
              {pending.lines.length} line
              {pending.lines.length === 1 ? "" : "s"}
            </span>
          </div>

          {pending.notes && (
            <p className="notice mt-5 text-ink-soft">
              <span className="font-medium text-ink">Notes:</span>{" "}
              {pending.notes}
            </p>
          )}
          {pending.warnings.length > 0 && (
            <ul className="notice notice-warn mt-4 space-y-1">
              {pending.warnings.map((warning) => (
                <li key={warning}>• {warning}</li>
              ))}
            </ul>
          )}

          <div className="mt-5 divide-y divide-line border-y border-line">
            {pending.lines.map((line, index) => {
              const inferred = new Set<InferredField>(line.inferredFields);
              const providerName = getProvider(line.providerId).name;
              const tokenFieldsInferred =
                inferred.has("avgInputTokens") || inferred.has("avgOutputTokens");
              const shareFieldsInferred =
                inferred.has("repeatedPrefixShare") || inferred.has("batchableShare");
              return (
                <div key={`${line.modelId}-${index}`} className="py-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <p className="font-medium">
                      Line {index + 1}: {line.modelName}{" "}
                      <span className="font-normal text-ink-soft">
                        · {providerName}
                      </span>
                    </p>
                    <span className="chip tabular">
                      {formatCompactNumber(line.requestsPerMonth)} req/mo
                    </span>
                  </div>
                  {line.note && (
                    <p className="mt-2 t-meta">“{line.note}”</p>
                  )}
                  <dl className="mt-4 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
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
                        ? "None"
                        : `${line.inferredFields.length} of 8${shareFieldsInferred ? " (incl. shares)" : ""}`}
                    </PendingField>
                  </dl>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-primary" onClick={applyPending}>
              Apply {pending.lines.length === 1 ? "line" : "lines"}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setPending(null)}
            >
              Discard
            </button>
            {pending.meta && (
              <span className="t-meta tabular">
                Parsed by {pending.meta.model} ·{" "}
                {pending.meta.costUsd < 0.01
                  ? `$${pending.meta.costUsd.toFixed(4)}`
                  : formatUSD(pending.meta.costUsd)}
              </span>
            )}
          </div>
        </div>
      )}
              </div>
            ),
          },
          {
            id: "workload",
            label: "Workload",
            badge: lines.length,
            content: (
              <>
      {/* Step 2 — line-by-line editor */}
      <section
        id="workload"
        aria-labelledby="workload-title"
        className="scroll-mt-24 space-y-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="workload-title" className="t-h2">
            Your workload
          </h2>
          <span className="chip tabular">
            {lines.length} / {MAX_LINES} lines
          </span>
        </div>

        <div className="space-y-4">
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
            + Add line
          </button>
          <p className="t-meta">
            Up to {MAX_LINES} lines. Changes save in this browser.
          </p>
        </div>
      </section>
              </>
            ),
          },
          {
            id: "results",
            label: "Results",
            content: (
              <>
      {/* Results */}
      <div id="results" className="scroll-mt-24 space-y-6">
        {invalidLines.length > 0 && (
          <div role="status" className="notice notice-warn">
            <span className="font-medium">
              Line{invalidLines.length === 1 ? "" : "s"}{" "}
              {invalidLines.map((item) => item.index + 1).join(", ")}{" "}
              {invalidLines.length === 1 ? "is" : "are"} not priced:{" "}
            </span>
            {invalidLines[0].errors[0]}
          </div>
        )}

        {result ? (
          <>
            {/* Share link */}
            <div className="surface p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Share this estimate</p>
                  <p className="mt-1 max-w-xl t-meta">
                    Anyone with the link sees the numbers and lines — never your
                    email, company or role.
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
                      ? "Creating…"
                      : share.status === "error"
                        ? "Try again"
                        : "Create share link"}
                  </button>
                )}
              </div>

              {share.status === "error" && (
                <p role="alert" className="notice notice-danger mt-4">
                  {share.message}
                </p>
              )}

              {share.status === "success" && (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
                      className="btn btn-primary btn-sm w-full sm:w-auto"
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
                      className="btn btn-ghost btn-sm w-full sm:w-auto"
                    >
                      Open report ↗
                    </Link>
                  </div>
                  {copyFailed && (
                    <p className="text-xs font-medium text-danger">
                      Copy failed — select the link and copy it manually.
                    </p>
                  )}
                  {share.stale && (
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="t-meta text-warn">
                        Out of date — the lines changed after this link was
                        created.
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
          <div className="surface p-8 text-center">
            <p className="t-h3">No priced lines yet</p>
            <p className="mx-auto mt-2 max-w-md t-meta">
              Add at least one line with a model, request volume and token
              counts to see cost and savings.
            </p>
            <button
              type="button"
              className="btn btn-primary mt-5"
              onClick={() => setView("workload")}
            >
              Edit workload lines
            </button>
          </div>
        )}
      </div>
              </>
            ),
          },
        ]}
      />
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
      <dt className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-ink-soft">
        {label}
        {inferred && <span className="inferred-tag">Inferred</span>}
      </dt>
      <dd className="mt-1.5 text-sm font-medium text-ink">{children}</dd>
    </div>
  );
}
