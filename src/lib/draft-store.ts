/**
 * Tiny external store for the estimator draft.
 *
 * The draft lives in localStorage so a refresh does not lose work. It is
 * exposed through useSyncExternalStore so the server-rendered HTML always
 * starts from the example (no hydration mismatch) and React swaps in a saved
 * draft right after hydration.
 */

import { isEditableLine, workloadToEditable, type EditableLine } from "./editable";
import { EXAMPLE_WORKLOADS } from "./examples";

export interface DraftSnapshot {
  lines: EditableLine[];
  exampleId: string | null;
  /** True when the snapshot came from a saved draft rather than the example. */
  restored: boolean;
}

const STORAGE_KEY = "meterline:draft:v1";
const MAX_LINES = 20;

const DEFAULT_SNAPSHOT: DraftSnapshot = {
  lines: EXAMPLE_WORKLOADS[0].lines.map((line) => workloadToEditable(line, line.id)),
  exampleId: EXAMPLE_WORKLOADS[0].id,
  restored: false,
};

let currentSnapshot: DraftSnapshot | null = null;
const listeners = new Set<() => void>();

function loadFromStorage(): DraftSnapshot {
  if (typeof window === "undefined") return DEFAULT_SNAPSHOT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SNAPSHOT;
    const parsed = JSON.parse(raw) as { lines?: unknown; exampleId?: unknown };
    if (
      Array.isArray(parsed.lines) &&
      parsed.lines.length > 0 &&
      parsed.lines.length <= MAX_LINES &&
      parsed.lines.every(isEditableLine)
    ) {
      return {
        lines: parsed.lines,
        exampleId: typeof parsed.exampleId === "string" ? parsed.exampleId : null,
        restored: true,
      };
    }
  } catch {
    // Corrupt JSON or storage disabled — start from the example.
  }
  return DEFAULT_SNAPSHOT;
}

function emit() {
  for (const listener of listeners) listener();
}

export function subscribeDraft(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDraftSnapshot(): DraftSnapshot {
  if (currentSnapshot === null) currentSnapshot = loadFromStorage();
  return currentSnapshot;
}

export function getDraftServerSnapshot(): DraftSnapshot {
  return DEFAULT_SNAPSHOT;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function persist(snapshot: DraftSnapshot) {
  if (typeof window === "undefined") return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ lines: snapshot.lines, exampleId: snapshot.exampleId }),
      );
    } catch {
      // Private mode / full storage: drafts simply are not persisted.
    }
  }, 200);
}

/**
 * Apply a pure update. Return the previous snapshot unchanged to signal "no
 * change" (listeners are not notified and nothing is written).
 */
export function updateDraft(
  updater: (previous: DraftSnapshot) => DraftSnapshot,
): void {
  const previous = getDraftSnapshot();
  const next = updater(previous);
  if (next === previous) return;
  currentSnapshot = next;
  persist(next);
  emit();
}
