/**
 * Editable form state ↔ engine workload lines.
 *
 * The estimator keeps every numeric field as a string while the user types
 * (so inputs can be empty or half-typed without fighting the cursor) and
 * converts to strict WorkloadLine objects only when a line is valid. This
 * module has no Zod dependency, so it is safe to bundle in the browser.
 */

import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  getModelById,
  type QualityRequirement,
  type TaskType,
} from "./catalog";
import type { WorkloadLine } from "./engine";
import type { InferredField, IntakeFields } from "./schema";

export interface EditableLine {
  key: string;
  label: string;
  modelId: string;
  requestsPerMonth: string;
  avgInputTokens: string;
  avgOutputTokens: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Repeated-prefix share as a percentage string, 0–100. */
  prefixPct: string;
  /** Waitable-traffic share as a percentage string, 0–100. */
  batchPct: string;
  /** Fields that were inferred (by the AI intake, or restored with a warning). */
  inferred: InferredField[];
  /** Short description from the AI intake, if any. */
  aiNote?: string;
  aiExtracted?: boolean;
}

export const LINE_FIELD_KEYS = [
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "prefixPct",
  "batchPct",
] as const;

export type LineFieldKey = (typeof LINE_FIELD_KEYS)[number];
export type LineFieldErrors = Partial<Record<LineFieldKey, string>>;

const MAX_REQUESTS = 1_000_000_000;
const MAX_TOKENS = 2_000_000;

/**
 * Parse a friendly number: "18,000", "18k", "1.5m", "450". Returns null for
 * anything else so validation can show a message instead of guessing.
 */
export function parseNumber(raw: string): number | null {
  const cleaned = (raw ?? "").trim().replace(/[,_\s]/g, "").toLowerCase();
  if (!cleaned) return null;
  const match = /^(\d+(?:\.\d+)?)(k|m)?$/.exec(cleaned);
  if (!match) return null;
  const base = Number(match[1]);
  const multiplier = match[2] === "k" ? 1_000 : match[2] === "m" ? 1_000_000 : 1;
  const value = base * multiplier;
  return Number.isFinite(value) ? value : null;
}

function pctString(share: number): string {
  return String(Math.round(Math.min(1, Math.max(0, share)) * 100));
}

export function workloadToEditable(line: WorkloadLine, key: string): EditableLine {
  return {
    key,
    label: line.label ?? "",
    modelId: line.modelId,
    requestsPerMonth: String(line.requestsPerMonth),
    avgInputTokens: String(line.avgInputTokens),
    avgOutputTokens: String(line.avgOutputTokens),
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    prefixPct: pctString(line.repeatedPrefixShare),
    batchPct: pctString(line.batchableShare),
    inferred: [],
  };
}

export function intakeToEditable(field: IntakeFields, key: string): EditableLine {
  return {
    key,
    label: "",
    modelId: field.modelId,
    requestsPerMonth: String(field.requestsPerMonth),
    avgInputTokens: String(field.avgInputTokens),
    avgOutputTokens: String(field.avgOutputTokens),
    taskType: field.taskType,
    qualityRequirement: field.qualityRequirement,
    prefixPct: pctString(field.repeatedPrefixShare),
    batchPct: pctString(field.batchableShare),
    inferred: [...field.inferredFields],
    aiNote: field.note,
    aiExtracted: true,
  };
}

/** A fresh, plausible starter line for "Add line". */
export function blankEditableLine(key: string): EditableLine {
  return {
    key,
    label: "",
    modelId: "openai:gpt-6.2-sol",
    requestsPerMonth: "50000",
    avgInputTokens: "2000",
    avgOutputTokens: "400",
    taskType: "chat",
    qualityRequirement: "good-enough",
    prefixPct: "0",
    batchPct: "0",
    inferred: [],
  };
}

export interface ValidatedEditableLine {
  editable: EditableLine;
  fieldErrors: LineFieldErrors;
  errors: string[];
  workload: WorkloadLine | null;
}

export function validateEditableLine(line: EditableLine): ValidatedEditableLine {
  const fieldErrors: LineFieldErrors = {};
  const model = getModelById(line.modelId);
  if (!model) fieldErrors.modelId = "Pick a model from the catalog.";

  const requests = parseNumber(line.requestsPerMonth);
  if (requests === null || requests <= 0) {
    fieldErrors.requestsPerMonth = "Enter monthly requests greater than 0.";
  } else if (requests > MAX_REQUESTS) {
    fieldErrors.requestsPerMonth = "That is above the 1 billion requests/month limit.";
  }

  const input = parseNumber(line.avgInputTokens);
  if (input === null || input < 1) {
    fieldErrors.avgInputTokens = "Enter at least 1 input token per request.";
  } else if (input > MAX_TOKENS) {
    fieldErrors.avgInputTokens = "Maximum 2,000,000 input tokens per request.";
  }

  const output = parseNumber(line.avgOutputTokens);
  if (output === null || output < 0) {
    fieldErrors.avgOutputTokens = "Enter 0 or more output tokens per request.";
  } else if (output > 1_000_000) {
    fieldErrors.avgOutputTokens = "Maximum 1,000,000 output tokens per request.";
  }

  const prefix = parseNumber(line.prefixPct);
  if (prefix === null || prefix < 0 || prefix > 100) {
    fieldErrors.prefixPct = "Use a share between 0% and 100%.";
  }

  const batch = parseNumber(line.batchPct);
  if (batch === null || batch < 0 || batch > 100) {
    fieldErrors.batchPct = "Use a share between 0% and 100%.";
  }

  const errors = LINE_FIELD_KEYS.flatMap((key) => {
    const message = fieldErrors[key];
    return message ? [message] : [];
  });

  if (
    errors.length > 0 ||
    !model ||
    requests === null ||
    input === null ||
    output === null ||
    prefix === null ||
    batch === null
  ) {
    return { editable: line, fieldErrors, errors, workload: null };
  }

  const label = line.label.trim().slice(0, 80);
  return {
    editable: line,
    fieldErrors,
    errors: [],
    workload: {
      id: line.key,
      label: label || undefined,
      modelId: line.modelId,
      requestsPerMonth: Math.round(requests),
      avgInputTokens: Math.round(input),
      avgOutputTokens: Math.round(output),
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      repeatedPrefixShare: Math.min(1, Math.max(0, prefix / 100)),
      batchableShare: Math.min(1, Math.max(0, batch / 100)),
    },
  };
}

/**
 * Remove the "Inferred" tag from a field once the user edits it themselves.
 * (The value is no longer a guess — it is confirmed by the person.)
 */
export function clearInferredForPatch(line: EditableLine, patch: Partial<EditableLine>): EditableLine {
  const map: Partial<Record<keyof EditableLine, InferredField>> = {
    modelId: "model",
    requestsPerMonth: "requestsPerMonth",
    avgInputTokens: "avgInputTokens",
    avgOutputTokens: "avgOutputTokens",
    taskType: "taskType",
    qualityRequirement: "qualityRequirement",
    prefixPct: "repeatedPrefixShare",
    batchPct: "batchableShare",
  };
  const edited = Object.keys(patch).map((key) => map[key as keyof EditableLine]).filter(Boolean) as InferredField[];
  if (edited.length === 0 || line.inferred.length === 0) return { ...line, ...patch };
  return {
    ...line,
    ...patch,
    inferred: line.inferred.filter((field) => !edited.includes(field)),
  };
}

/** Loose runtime check for drafts restored from localStorage. */
export function isEditableLine(value: unknown): value is EditableLine {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if (typeof v.key !== "string" || v.key.length === 0 || v.key.length > 80) return false;
  if (typeof v.modelId !== "string" || !getModelById(v.modelId)) return false;
  for (const key of [
    "label",
    "requestsPerMonth",
    "avgInputTokens",
    "avgOutputTokens",
    "prefixPct",
    "batchPct",
  ] as const) {
    if (typeof v[key] !== "string" || (v[key] as string).length > 40) return false;
  }
  if (typeof v.taskType !== "string" || !(TASK_TYPES as readonly string[]).includes(v.taskType)) return false;
  if (
    typeof v.qualityRequirement !== "string" ||
    !(QUALITY_REQUIREMENTS as readonly string[]).includes(v.qualityRequirement)
  ) {
    return false;
  }
  if (!Array.isArray(v.inferred)) return false;
  return true;
}
