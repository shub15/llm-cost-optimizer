/**
 * Zod schemas and validation helpers.
 *
 * Two different jobs live here:
 *  - API input schemas (workload lines, leads) — used by route handlers.
 *  - The plain-English intake schema — validates whatever the LLM returns
 *    before any of it reaches the cost calculator. If validation fails the
 *    client falls back to the manual form; nothing is silently guessed.
 */

import { z } from "zod";
import {
  MODELS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  getModelById,
  resolveModelName,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
} from "./catalog";
import type { WorkloadLine } from "./engine";
import { formatUSD } from "./format";
import { SPEND_BANDS } from "./spend-bands";

export const MAX_LINES = 20;

// ─────────────────────────────── API inputs ────────────────────────────────

const modelIdSchema = z
  .string()
  .trim()
  .min(1, "Pick a model")
  .refine((id) => getModelById(id) !== undefined, {
    message: "Unknown model — pick one from the catalog",
  });

export const workloadLineInputSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  label: z.string().trim().max(80).optional(),
  modelId: modelIdSchema,
  requestsPerMonth: z.number().finite().positive().max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(0).max(1_000_000),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixShare: z.number().finite().min(0).max(1),
  batchableShare: z.number().finite().min(0).max(1),
});

export const linesPayloadSchema = z.object({
  lines: z.array(workloadLineInputSchema).min(1, "Add at least one workload line").max(MAX_LINES),
});

export type LinesPayload = z.infer<typeof linesPayloadSchema>;

export function toWorkloadLines(payload: LinesPayload): WorkloadLine[] {
  return payload.lines.map((line, index) => ({
    id: line.id ?? `line-${index + 1}`,
    label: line.label,
    modelId: line.modelId,
    requestsPerMonth: Math.round(line.requestsPerMonth),
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchableShare: line.batchableShare,
  }));
}

export { SPEND_BANDS, type SpendBand } from "./spend-bands";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const leadSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(5, "Enter your email address")
    .max(254, "That email address is too long")
    .regex(EMAIL_REGEX, "Enter a valid email address"),
  company: z.string().trim().max(120).optional().default(""),
  role: z.string().trim().max(120).optional().default(""),
  spendBand: z
    .string()
    .optional()
    .default("")
    .refine(
      (value) => value === "" || Object.prototype.hasOwnProperty.call(SPEND_BANDS, value),
      { message: "Pick a spend band from the list" },
    ),
  reportId: z
    .string()
    .trim()
    .max(64)
    .regex(/^[A-Za-z0-9_-]*$/, "Invalid report id")
    .optional()
    .default(""),
  /** Honeypot field: real users never fill this. */
  website: z.string().max(0, "Spam check failed").optional().default(""),
});

export type LeadInput = z.infer<typeof leadSchema>;

// ────────────────────── Plain-English intake (LLM) schema ──────────────────

const MODEL_LIST_FOR_ERRORS = MODELS.map((m) => m.name).join(", ");

/**
 * Shape we require from the LLM. Numbers may arrive as strings ("10000"), so
 * they are coerced; everything else is strict. Unknown keys are stripped.
 */
export const llmIntakeLineSchema = z.object({
  provider: z.string().trim().max(60).optional(),
  model: z.string().trim().min(1, "model is required").max(80),
  requestsPerMonth: z.coerce
    .number()
    .finite("requestsPerMonth must be a number")
    .positive("requestsPerMonth must be greater than 0")
    .max(1_000_000_000, "requestsPerMonth is unrealistically large"),
  avgInputTokens: z.coerce
    .number()
    .finite("avgInputTokens must be a number")
    .positive("avgInputTokens must be greater than 0")
    .max(2_000_000, "avgInputTokens is above 2M tokens per request"),
  avgOutputTokens: z.coerce
    .number()
    .finite("avgOutputTokens must be a number")
    .min(0, "avgOutputTokens cannot be negative")
    .max(1_000_000, "avgOutputTokens is above 1M tokens per request"),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixShare: z
    .union([
      z.coerce.number().finite().min(0).max(1),
      z.null(),
    ])
    .optional(),
  batchableShare: z
    .union([z.coerce.number().finite().min(0).max(1), z.null()])
    .optional(),
  // Accept anything, then keep only strings that name a known field.
  inferredFields: z.array(z.unknown()).max(30).optional().default([]),
  note: z.string().max(300).optional(),
});

export const llmIntakeOutputSchema = z.object({
  lines: z
    .array(llmIntakeLineSchema)
    .min(1, "The LLM returned no workload lines")
    .max(10, "The LLM returned more than 10 lines"),
  notes: z.string().max(500).optional(),
});

export type LlmIntakeOutput = z.infer<typeof llmIntakeOutputSchema>;

export const INFERRED_FIELDS = [
  "model",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchableShare",
] as const;

export type InferredField = (typeof INFERRED_FIELDS)[number];

const INFERRED_FIELD_SET = new Set<string>(INFERRED_FIELDS);

/** A validated, review-ready line extracted from free text. */
export interface IntakeFields {
  providerId: ProviderId;
  modelId: string;
  modelName: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixShare: number;
  batchableShare: number;
  /** Fields the LLM inferred (or that code filled with a conservative default). */
  inferredFields: InferredField[];
  note?: string;
}

export type IntakeValidationResult =
  | {
      ok: true;
      lines: IntakeFields[];
      warnings: string[];
      notes?: string;
    }
  | { ok: false; errors: string[] };

/** Extract the JSON object from an LLM response (handles code fences / prose). */
export function extractJsonObject(raw: string): unknown {
  if (typeof raw !== "string") throw new Error("Response was not text");
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("Response did not contain a JSON object");
  }
  const candidate = text.slice(firstBrace, lastBrace + 1);
  return JSON.parse(candidate) as unknown;
}

/**
 * Validate an already-parsed LLM object against the schema, resolve model
 * names against the catalog, and fill optional shares with conservative
 * defaults (0) that are marked as inferred.
 */
export function validateIntakeOutput(value: unknown): IntakeValidationResult {
  const warnings: string[] = [];
  // Friendly message for the "not an LLM workload" case the prompt asks for.
  if (
    value &&
    typeof value === "object" &&
    Array.isArray((value as { lines?: unknown }).lines) &&
    (value as { lines: unknown[] }).lines.length === 0
  ) {
    return {
      ok: false,
      errors: [
        "No LLM workload was found in that description. Add a model name and some usage detail, or use the manual form below.",
      ],
    };
  }
  const parsed = llmIntakeOutputSchema.safeParse(value);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "output";
      return `${path}: ${issue.message}`;
    });
    return { ok: false, errors };
  }

  const lines: IntakeFields[] = [];
  const errors: string[] = [];

  parsed.data.lines.forEach((line, index) => {
    const label = `Line ${index + 1}`;
    const rawName = line.provider
      ? `${line.provider} ${line.model}`
      : line.model;
    const model = resolveModelName(line.model) ?? resolveModelName(rawName);
    if (!model) {
      errors.push(
        `${label}: unknown model "${line.model}". Supported models: ${MODEL_LIST_FOR_ERRORS}.`,
      );
      return;
    }

    const inferred = new Set<InferredField>();
    for (const field of line.inferredFields) {
      if (typeof field === "string" && INFERRED_FIELD_SET.has(field)) {
        inferred.add(field as InferredField);
      }
    }

    let repeatedPrefixShare = line.repeatedPrefixShare;
    if (repeatedPrefixShare === undefined || repeatedPrefixShare === null) {
      // Conservative default: no caching saving unless the model inferred one.
      repeatedPrefixShare = 0;
      inferred.add("repeatedPrefixShare");
      warnings.push(
        `${label}: repeated-prefix share was not provided; defaulted to 0% (no caching saving counted).`,
      );
    }

    let batchableShare = line.batchableShare;
    if (batchableShare === undefined || batchableShare === null) {
      batchableShare = 0;
      inferred.add("batchableShare");
      warnings.push(
        `${label}: waitable-traffic share was not provided; defaulted to 0% (no batch saving counted).`,
      );
    }

    lines.push({
      providerId: model.providerId,
      modelId: model.id,
      modelName: model.name,
      requestsPerMonth: Math.round(line.requestsPerMonth),
      avgInputTokens: Math.round(line.avgInputTokens),
      avgOutputTokens: Math.round(line.avgOutputTokens),
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      repeatedPrefixShare,
      batchableShare,
      inferredFields: Array.from(inferred),
      note: line.note,
    });
  });

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, lines, warnings, notes: parsed.data.notes };
}

/** Parse raw LLM text and validate it. */
export function parseIntakeResponse(raw: string): IntakeValidationResult {
  let value: unknown;
  try {
    value = extractJsonObject(raw);
  } catch (error) {
    return {
      ok: false,
      errors: [
        `Response was not valid JSON: ${error instanceof Error ? error.message : "parse error"}`,
      ],
    };
  }
  return validateIntakeOutput(value);
}

export function intakeFieldsToWorkloadLines(
  fields: IntakeFields[],
  idPrefix = "ai",
): WorkloadLine[] {
  return fields.map((field, index) => ({
    id: `${idPrefix}-line-${index + 1}`,
    modelId: field.modelId,
    requestsPerMonth: field.requestsPerMonth,
    avgInputTokens: field.avgInputTokens,
    avgOutputTokens: field.avgOutputTokens,
    taskType: field.taskType,
    qualityRequirement: field.qualityRequirement,
    repeatedPrefixShare: field.repeatedPrefixShare,
    batchableShare: field.batchableShare,
  }));
}

// ───────────────────────────── Error formatting ────────────────────────────

export function describeZodError(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "request";
    return `${path}: ${issue.message}`;
  });
}

/** Format a number as USD for UI messages (re-exported for convenience). */
export function formatMoney(value: number): string {
  return formatUSD(value);
}
