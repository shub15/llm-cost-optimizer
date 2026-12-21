"use client";

import { useId, useState, type ReactNode } from "react";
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
        <p id={`${id}-error`} className="mt-1 text-xs font-medium text-rust">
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
  const [expanded, setExpanded] = useState(false);
  const hasErrors = Object.values(fieldErrors).some(Boolean);
  const open = expanded || hasErrors;
  const panelId = `${baseId}-fields`;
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
      {currentModel.role} ·{" "}
      {currentModel.cache
        ? `cache ${formatPricePerM(currentModel.cache.readPerM)}/1M`
        : "no cache pricing"}
      {" · "}
      {currentModel.batch ? currentModel.batch.label : "no batch discount"}
      {" · "}
      {TIER_LABELS[currentModel.tiers[line.taskType]]} tier for{" "}
      {taskLabel.toLowerCase()}
      {currentModel.tierUsesJudgment ? " (judgment)" : ""}.
    </>
  ) : (
    "Pick a model."
  );

  return (
    <article
      className="rounded-[10px] border border-line bg-card p-4 sm:p-5"
      aria-label={`Workload line ${index + 1}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-ink text-xs font-semibold text-white tabular">
            {index + 1}
          </span>
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <h3 className="truncate text-base font-semibold tracking-tight">
                {line.label.trim() || `Workload line ${index + 1}`}
              </h3>
              {line.aiExtracted && <span className="chip chip-moss">From AI</span>}
            </div>
            {!open && (
              <p className="mt-0.5 truncate text-xs text-ink-soft">
                {currentModel?.name ?? "No model"} ·{" "}
                {line.requestsPerMonth.trim() || "0"} req/mo · {taskLabel}
              </p>
            )}
          </div>
        </div>
        {hasErrors ? (
          <span className="chip chip-amber">Fix errors</span>
        ) : (
          <button
            type="button"
            className="btn btn-soft btn-sm"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setExpanded((value) => !value)}
          >
            {open ? "Done" : "Edit"}
          </button>
        )}
      </header>

      <div
        id={panelId}
        hidden={!open}
        onFocusCapture={() => {
          if (!expanded) setExpanded(true);
        }}
        className="mt-4"
      >
        {line.aiNote && (
          <p className="mb-4 rounded-lg bg-paper px-3 py-2 text-sm text-ink-soft">
            <span className="font-medium text-ink">From your description:</span>{" "}
            “{line.aiNote}”
          </p>
        )}

        <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-6">
          <FieldShell
            id={ids.label}
            label="Label"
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
            label="Model"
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
            label="Requests / month"
            inferred={inferred.has("requestsPerMonth")}
            error={fieldErrors.requestsPerMonth}
            className="lg:col-span-2"
          >
            <input
              id={ids.requests}
              type="text"
              inputMode="decimal"
              className="input tabular"
              placeholder="180000 or 180k"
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
            label="Input tokens / request"
            inferred={inferred.has("avgInputTokens")}
            error={fieldErrors.avgInputTokens}
            className="lg:col-span-2"
          >
            <input
              id={ids.input}
              type="text"
              inputMode="decimal"
              className="input tabular"
              placeholder="6000"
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
            label="Output tokens / request"
            inferred={inferred.has("avgOutputTokens")}
            error={fieldErrors.avgOutputTokens}
            className="lg:col-span-2"
          >
            <input
              id={ids.output}
              type="text"
              inputMode="decimal"
              className="input tabular"
              placeholder="500"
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
            label="Task"
            inferred={inferred.has("taskType")}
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

          <FieldShell
            id={ids.quality}
            label="Quality bar"
            inferred={inferred.has("qualityRequirement")}
            hint={
              <>
                Needs a{" "}
                <span className="font-medium text-ink">{TIER_LABELS[minTier]} tier</span>{" "}
                model.
              </>
            }
            className="lg:col-span-3"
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

          <FieldShell
            id={ids.prefix}
            label="Repeated prefix"
            inferred={inferred.has("repeatedPrefixShare")}
            error={fieldErrors.prefixPct}
            hint="Share of input that repeats on every request."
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
                className="w-14 shrink-0 rounded-md border border-line bg-white px-2 py-1 text-center text-sm font-semibold tabular"
              >
                {prefixValue}%
              </output>
            </div>
          </FieldShell>

          <FieldShell
            id={ids.batch}
            label="Can wait 24h"
            inferred={inferred.has("batchableShare")}
            error={fieldErrors.batchPct}
            hint="Share of requests that can run in a batch or off-peak."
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
                className="w-14 shrink-0 rounded-md border border-line bg-white px-2 py-1 text-center text-sm font-semibold tabular"
              >
                {batchValue}%
              </output>
            </div>
          </FieldShell>
        </div>

        <div className="mt-4 flex items-center justify-end gap-1.5 border-t border-line pt-3">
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
      </div>
    </article>
  );
}
