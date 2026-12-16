"use client";

import { useId, type ReactNode } from "react";
import {
  MODELS,
  PROVIDERS,
  QUALITY_LABELS,
  QUALITY_REQUIREMENTS,
  SIZE_LABELS,
  TASK_LABELS,
  TASK_TYPES,
  TIER_LABELS,
  getModelById,
  minTierForRequirement,
} from "@/lib/catalog";
import type { EditableLine, LineFieldErrors } from "@/lib/editable";
import { formatPricePerM } from "@/lib/format";

const PROVIDER_GROUPS = PROVIDERS.map((provider) => ({
  provider,
  models: MODELS.filter((model) => model.providerId === provider.id),
}));

function clampPct(raw: string): number {
  const value = Number(raw);
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

interface FieldShellProps {
  id: string;
  label: string;
  inferred?: boolean;
  error?: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}

function FieldShell({
  id,
  label,
  inferred = false,
  error,
  hint,
  className = "",
  children,
}: FieldShellProps) {
  return (
    <div className={`${inferred ? "field-inferred" : ""} ${className}`}>
      <label htmlFor={id} className="label">
        <span>{label}</span>
        {inferred && <span className="inferred-tag">Inferred</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs font-semibold text-rust">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs leading-relaxed text-ink-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface LineEditorProps {
  line: EditableLine;
  index: number;
  count: number;
  fieldErrors: LineFieldErrors;
  onChange: (key: string, patch: Partial<EditableLine>) => void;
  onRemove: (key: string) => void;
  onDuplicate: (key: string) => void;
}

export function LineEditor({
  line,
  index,
  count,
  fieldErrors,
  onChange,
  onRemove,
  onDuplicate,
}: LineEditorProps) {
  const baseId = useId();
  const ids = {
    label: `${baseId}-label`,
    model: `${baseId}-model`,
    requests: `${baseId}-requests`,
    input: `${baseId}-input`,
    output: `${baseId}-output`,
    task: `${baseId}-task`,
    quality: `${baseId}-quality`,
    prefix: `${baseId}-prefix`,
    batch: `${baseId}-batch`,
  };

  const inferred = new Set(line.inferred);
  const currentModel = getModelById(line.modelId);
  const taskLabel = TASK_LABELS[line.taskType];
  const minTier = minTierForRequirement(line.qualityRequirement, line.taskType);
  const prefixValue = clampPct(line.prefixPct);
  const batchValue = clampPct(line.batchPct);

  const modelHint = currentModel ? (
    <>
      <span className="font-semibold text-ink">{currentModel.role}.</span>{" "}
      {currentModel.cache
        ? `Cached input ${formatPricePerM(currentModel.cache.readPerM)}/1M`
        : "No prompt-caching price published"}
      {" · "}
      {currentModel.batch ? currentModel.batch.label : "No batch/off-peak discount modelled"}
      {" · "}
      <span className="font-semibold text-ink">
        {TIER_LABELS[currentModel.tiers[line.taskType]]} tier
      </span>{" "}
      for {taskLabel.toLowerCase()}
      {currentModel.tierUsesJudgment ? " (judgment call — see methodology)" : ""}.
    </>
  ) : (
    "Pick a model from the catalog."
  );

  return (
    <article
      className="rounded-2xl border border-line bg-card p-4 shadow-[0_10px_30px_-24px_rgba(15,23,19,0.35)] sm:p-5"
      aria-label={`Workload line ${index + 1}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-paper tabular">
            {index + 1}
          </span>
          <h3 className="truncate text-base font-bold tracking-tight">
            {line.label.trim() || `Workload line ${index + 1}`}
          </h3>
          {line.aiExtracted && <span className="chip chip-moss">From AI</span>}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => onDuplicate(line.key)}
            aria-label={`Duplicate workload line ${index + 1}`}
          >
            Duplicate
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onRemove(line.key)}
            disabled={count <= 1}
            title={count <= 1 ? "Keep at least one workload line" : "Remove this line"}
            aria-label={`Remove workload line ${index + 1}`}
          >
            Remove
          </button>
        </div>
      </header>

      {line.aiNote && (
        <p className="mt-3 rounded-xl bg-paper-deep/60 px-3 py-2 text-sm leading-relaxed text-ink-soft">
          <span className="font-semibold text-ink">From your description:</span>{" "}
          “{line.aiNote}”
        </p>
      )}

      <div className="mt-4 grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-6">
        <FieldShell
          id={ids.label}
          label="Label (optional)"
          className="sm:col-span-2 lg:col-span-2"
        >
          <input
            id={ids.label}
            type="text"
            className="input"
            placeholder="e.g. Support assistant"
            maxLength={80}
            autoComplete="off"
            value={line.label}
            onChange={(event) => onChange(line.key, { label: event.target.value })}
          />
        </FieldShell>

        <FieldShell
          id={ids.model}
          label="Model you use today"
          inferred={inferred.has("model")}
          error={fieldErrors.modelId}
          hint={modelHint}
          className="sm:col-span-2 lg:col-span-4"
        >
          <select
            id={ids.model}
            className="select"
            value={line.modelId}
            aria-invalid={Boolean(fieldErrors.modelId)}
            aria-describedby={
              fieldErrors.modelId ? `${ids.model}-error` : `${ids.model}-hint`
            }
            onChange={(event) => onChange(line.key, { modelId: event.target.value })}
          >
            {PROVIDER_GROUPS.map(({ provider, models }) => (
              <optgroup key={provider.id} label={provider.name}>
                {models.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name} — {SIZE_LABELS[model.size]} · ${model.inputPerM} in / $
                    {model.outputPerM} out per 1M
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </FieldShell>

        <FieldShell
          id={ids.requests}
          label="Requests per month"
          inferred={inferred.has("requestsPerMonth")}
          error={fieldErrors.requestsPerMonth}
          className="lg:col-span-2"
        >
          <input
            id={ids.requests}
            type="text"
            inputMode="decimal"
            className="input tabular"
            placeholder="e.g. 180000 or 180k"
            autoComplete="off"
            value={line.requestsPerMonth}
            aria-invalid={Boolean(fieldErrors.requestsPerMonth)}
            aria-describedby={
              fieldErrors.requestsPerMonth ? `${ids.requests}-error` : undefined
            }
            onChange={(event) =>
              onChange(line.key, { requestsPerMonth: event.target.value })
            }
          />
        </FieldShell>

        <FieldShell
          id={ids.input}
          label="Avg input tokens / request"
          inferred={inferred.has("avgInputTokens")}
          error={fieldErrors.avgInputTokens}
          className="lg:col-span-2"
        >
          <input
            id={ids.input}
            type="text"
            inputMode="decimal"
            className="input tabular"
            placeholder="e.g. 6000"
            autoComplete="off"
            value={line.avgInputTokens}
            aria-invalid={Boolean(fieldErrors.avgInputTokens)}
            aria-describedby={
              fieldErrors.avgInputTokens ? `${ids.input}-error` : undefined
            }
            onChange={(event) =>
              onChange(line.key, { avgInputTokens: event.target.value })
            }
          />
        </FieldShell>

        <FieldShell
          id={ids.output}
          label="Avg output tokens / request"
          inferred={inferred.has("avgOutputTokens")}
          error={fieldErrors.avgOutputTokens}
          className="lg:col-span-2"
        >
          <input
            id={ids.output}
            type="text"
            inputMode="decimal"
            className="input tabular"
            placeholder="e.g. 500"
            autoComplete="off"
            value={line.avgOutputTokens}
            aria-invalid={Boolean(fieldErrors.avgOutputTokens)}
            aria-describedby={
              fieldErrors.avgOutputTokens ? `${ids.output}-error` : undefined
            }
            onChange={(event) =>
              onChange(line.key, { avgOutputTokens: event.target.value })
            }
          />
        </FieldShell>

        <FieldShell
          id={ids.task}
          label="What is the model doing?"
          inferred={inferred.has("taskType")}
          hint={
            <>
              Different tasks have different quality bars and different amounts
              of &ldquo;easy&rdquo; traffic worth routing.
            </>
          }
          className="lg:col-span-3"
        >
          <select
            id={ids.task}
            className="select"
            value={line.taskType}
            onChange={(event) =>
              onChange(line.key, { taskType: event.target.value as EditableLine["taskType"] })
            }
          >
            {TASK_TYPES.map((task) => (
              <option key={task} value={task}>
                {TASK_LABELS[task]}
              </option>
            ))}
          </select>
        </FieldShell>

        <div className="lg:col-span-2">
          <FieldShell
            id={ids.quality}
            label="Quality bar"
            inferred={inferred.has("qualityRequirement")}
            hint={
              <>
                Needs a{" "}
                <span className="font-semibold text-ink">{TIER_LABELS[minTier]} tier</span>{" "}
                model for {taskLabel.toLowerCase()}.
              </>
            }
          >
            <select
              id={ids.quality}
              className="select"
              value={line.qualityRequirement}
              onChange={(event) =>
                onChange(line.key, {
                  qualityRequirement: event.target
                    .value as EditableLine["qualityRequirement"],
                })
              }
            >
              {QUALITY_REQUIREMENTS.map((requirement) => (
                <option key={requirement} value={requirement}>
                  {QUALITY_LABELS[requirement]}
                </option>
              ))}
            </select>
          </FieldShell>
        </div>

        {/* Compact quality explainer fills the remaining column on wide screens. */}
        <div className="hidden lg:col-span-1 lg:flex lg:items-end">
          <p className="w-full rounded-xl border border-line bg-paper-deep/50 px-3 py-2.5 text-xs leading-relaxed text-ink-soft">
            Right-sizing picks the cheapest model that clears this bar for this
            task.
          </p>
        </div>

        <FieldShell
          id={ids.prefix}
          label="Repeated prefix"
          inferred={inferred.has("repeatedPrefixShare")}
          error={fieldErrors.prefixPct}
          hint="Share of input tokens that are identical on every request (system prompt, examples, fixed document). 0% counts no caching saving."
          className="sm:col-span-2 lg:col-span-3"
        >
          <div className="flex items-center gap-3">
            <input
              id={ids.prefix}
              type="range"
              min={0}
              max={100}
              step={5}
              value={prefixValue}
              aria-valuetext={`${prefixValue}% repeated prefix`}
              onChange={(event) =>
                onChange(line.key, { prefixPct: event.target.value })
              }
              className="h-2 w-full cursor-pointer"
            />
            <output
              htmlFor={ids.prefix}
              className="w-14 shrink-0 rounded-lg border border-line bg-white px-2 py-1 text-center text-sm font-bold tabular"
            >
              {prefixValue}%
            </output>
          </div>
        </FieldShell>

        <FieldShell
          id={ids.batch}
          label="Can wait up to 24h"
          inferred={inferred.has("batchableShare")}
          error={fieldErrors.batchPct}
          hint="Share of requests that can run through a batch API or off-peak window (nightly jobs, backfills, async digests). Live chat must stay 0%."
          className="sm:col-span-2 lg:col-span-3"
        >
          <div className="flex items-center gap-3">
            <input
              id={ids.batch}
              type="range"
              min={0}
              max={100}
              step={5}
              value={batchValue}
              aria-valuetext={`${batchValue}% waitable traffic`}
              onChange={(event) =>
                onChange(line.key, { batchPct: event.target.value })
              }
              className="h-2 w-full cursor-pointer"
            />
            <output
              htmlFor={ids.batch}
              className="w-14 shrink-0 rounded-lg border border-line bg-white px-2 py-1 text-center text-sm font-bold tabular"
            >
              {batchValue}%
            </output>
          </div>
        </FieldShell>
      </div>
    </article>
  );
}
