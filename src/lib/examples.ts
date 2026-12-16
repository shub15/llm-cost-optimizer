import type { WorkloadLine } from "./engine";

export interface ExampleWorkload {
  id: string;
  name: string;
  blurb: string;
  lines: WorkloadLine[];
}

/**
 * Example workloads used by the "Load an example" buttons. All figures are
 * illustrative and every line is fully editable.
 */
export const EXAMPLE_WORKLOADS: ExampleWorkload[] = [
  {
    id: "support-rag",
    name: "Support RAG SaaS",
    blurb: "Series B support assistant with triage and weekly summaries",
    lines: [
      {
        id: "ex-support-1",
        label: "Support assistant (RAG)",
        modelId: "openai:gpt-6.3-astra",
        requestsPerMonth: 180_000,
        avgInputTokens: 6_000,
        avgOutputTokens: 500,
        taskType: "rag-qa",
        qualityRequirement: "frontier",
        repeatedPrefixShare: 0.45,
        batchableShare: 0,
      },
      {
        id: "ex-support-2",
        label: "Ticket triage & tagging",
        modelId: "openai:gpt-6-luna",
        requestsPerMonth: 420_000,
        avgInputTokens: 1_200,
        avgOutputTokens: 40,
        taskType: "classification",
        qualityRequirement: "good-enough",
        repeatedPrefixShare: 0.3,
        batchableShare: 0.5,
      },
      {
        id: "ex-support-3",
        label: "Weekly account summaries",
        modelId: "anthropic:claude-haiku-5.5",
        requestsPerMonth: 30_000,
        avgInputTokens: 8_000,
        avgOutputTokens: 600,
        taskType: "summarisation",
        qualityRequirement: "cheapest",
        repeatedPrefixShare: 0.1,
        batchableShare: 0.8,
      },
    ],
  },
  {
    id: "coding-agent",
    name: "AI coding agent",
    blurb: "IDE code generation plus an agentic planning loop",
    lines: [
      {
        id: "ex-code-1",
        label: "IDE code generation",
        modelId: "anthropic:claude-sonnet-5.5",
        requestsPerMonth: 90_000,
        avgInputTokens: 12_000,
        avgOutputTokens: 900,
        taskType: "code-generation",
        qualityRequirement: "good-enough",
        repeatedPrefixShare: 0.55,
        batchableShare: 0.15,
      },
      {
        id: "ex-code-2",
        label: "Agent planning loop",
        modelId: "anthropic:claude-opus-5.5",
        requestsPerMonth: 40_000,
        avgInputTokens: 20_000,
        avgOutputTokens: 1_200,
        taskType: "agentic",
        qualityRequirement: "frontier",
        repeatedPrefixShare: 0.6,
        batchableShare: 0.1,
      },
      {
        id: "ex-code-3",
        label: "PR description summaries",
        modelId: "openai:gpt-6.2-sol",
        requestsPerMonth: 60_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 300,
        taskType: "summarisation",
        qualityRequirement: "good-enough",
        repeatedPrefixShare: 0.2,
        batchableShare: 0.7,
      },
    ],
  },
  {
    id: "already-lean",
    name: "Already lean",
    blurb: "High-volume cheap models, no prefix caching, nothing waitable",
    lines: [
      {
        id: "ex-lean-1",
        label: "Real-time support chat",
        modelId: "mistral:mistral-5-nano",
        requestsPerMonth: 1_800_000,
        avgInputTokens: 700,
        avgOutputTokens: 120,
        taskType: "chat",
        qualityRequirement: "cheapest",
        repeatedPrefixShare: 0,
        batchableShare: 0,
      },
      {
        id: "ex-lean-2",
        label: "High-volume tagging",
        modelId: "mistral:mistral-5-nano",
        requestsPerMonth: 3_000_000,
        avgInputTokens: 600,
        avgOutputTokens: 80,
        taskType: "classification",
        qualityRequirement: "cheapest",
        repeatedPrefixShare: 0,
        batchableShare: 0,
      },
      {
        id: "ex-lean-3",
        label: "Internal FAQ (RAG)",
        modelId: "mistral:mistral-5-flash",
        requestsPerMonth: 6_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 250,
        taskType: "rag-qa",
        qualityRequirement: "cheapest",
        repeatedPrefixShare: 0,
        batchableShare: 0,
      },
    ],
  },
];
