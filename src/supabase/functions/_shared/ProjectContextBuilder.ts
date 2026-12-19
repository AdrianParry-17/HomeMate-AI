// ADR-004: turns the JSON snapshot from the RPC get_ai_project_context into a
// bounded context for the prompt. ADR-006: build() refuses to run unless
// sanitize() was called, so unsanitized text can never reach the AI.
import { PiiSanitizer } from "./PiiSanitizer.ts";

// Shape returned by get_ai_project_context (see the rls_policies migration and
// the expense-note migration).
export interface ProjectSnapshot {
  project: {
    type: string;
    floors: number | null;
    area_m2: number | null;
    target_start: string | null;
    target_end: string | null;
  } | null;
  budget: {
    total_planned_amount: number;
    total_actual_spent: number;
    remaining_balance: number;
    total_allocated: number;
  } | null;
  categories: {
    name: string;
    planned: number;
    spent: number;
    state: string;
    // Added by build(): computed in code so the AI never compares ratios itself.
    remaining?: number;
    used_percent?: number | null;
  }[];
  stages: {
    order: number;
    name: string;
    status: string;
    planned_start: string | null;
    planned_end: string | null;
  }[];
  recent_expenses: {
    item_name: string;
    category: string;
    line_total: number;
    transaction_date: string;
    note?: string | null;
  }[];
  labour_last_30_days: { worker: string; units: number; unit?: "days" | "hours"; estimated_wage: number }[];
  recent_chat: { role: "user" | "assistant"; content: string }[];
  // Added by build(): sums computed in code, so the AI never adds up numbers itself.
  totals?: LabourTotals & CategoryTotals;
}

export interface CategoryTotals {
  // Category with the highest share of its planned amount spent (null if none planned).
  category_closest_to_limit: string | null;
  categories_at_or_over_limit: string[];
}

export interface LabourTotals {
  labour_last_30_days_wage: number;
  labour_last_30_days_days: number;
  labour_last_30_days_hours: number;
  labour_last_30_days_workers: number;
}

export interface ProjectContext {
  snapshot: ProjectSnapshot; // sanitized and trimmed
  json: string; // what goes into the prompt
  missingRecords: string[]; // UC-10 A1
  estimatedTokens: number;
}

export const DEFAULT_MAX_TOKENS = 2000;

// About 4 characters per token for mixed English / Vietnamese JSON. An estimate
// is enough here: the goal is to keep the prompt small, not to count exactly.
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export class ProjectContextBuilder {
  private snapshot: ProjectSnapshot;
  private sanitized = false;
  private maxTokens = DEFAULT_MAX_TOKENS;

  private constructor(snapshot: ProjectSnapshot) {
    this.snapshot = snapshot;
  }

  static fromSnapshot(json: unknown): ProjectContextBuilder {
    const s = (json ?? {}) as Partial<ProjectSnapshot>;
    return new ProjectContextBuilder({
      project: s.project ?? null,
      budget: s.budget ?? null,
      categories: Array.isArray(s.categories) ? s.categories : [],
      stages: Array.isArray(s.stages) ? s.stages : [],
      recent_expenses: Array.isArray(s.recent_expenses) ? s.recent_expenses : [],
      labour_last_30_days: Array.isArray(s.labour_last_30_days) ? s.labour_last_30_days : [],
      recent_chat: Array.isArray(s.recent_chat) ? s.recent_chat : [],
    });
  }

  sanitize(sanitizer: PiiSanitizer): this {
    this.snapshot = sanitizer.sanitizeDeep(this.snapshot);
    this.sanitized = true;
    return this;
  }

  limitTokens(max: number): this {
    this.maxTokens = max;
    return this;
  }

  build(): ProjectContext {
    if (!this.sanitized) {
      throw new Error("ProjectContextBuilder.build() called before sanitize() (ADR-006).");
    }

    // Missing records are decided on the full snapshot, before trimming.
    const missingRecords = this.findMissingRecords();

    // Trim until the context fits: oldest chat turns first, then oldest expenses.
    const s: ProjectSnapshot = {
      ...this.snapshot,
      recent_chat: [...this.snapshot.recent_chat],
      recent_expenses: [...this.snapshot.recent_expenses],
      categories: this.snapshot.categories.map((c) => ({
        ...c,
        remaining: Number(c.planned) - Number(c.spent),
        used_percent: Number(c.planned) > 0
          ? Math.round((Number(c.spent) / Number(c.planned)) * 1000) / 10
          : null,
      })),
      totals: { ...this.labourTotals(), ...this.categoryTotals() },
    };
    let json = JSON.stringify(s);
    while (estimateTokens(json) > this.maxTokens) {
      if (s.recent_chat.length > 0) {
        s.recent_chat.shift(); // ordered oldest -> newest
      } else if (s.recent_expenses.length > 0) {
        s.recent_expenses.pop(); // ordered newest -> oldest
      } else {
        break; // nothing optional left; the rest is small and always needed
      }
      json = JSON.stringify(s);
    }

    return { snapshot: s, json, missingRecords, estimatedTokens: estimateTokens(json) };
  }

  // The model added 20 wages wrongly in testing, so totals are computed here.
  // Amounts are whole VND; days and hours are rounded to 2 decimals.
  private labourTotals(): LabourTotals {
    const rows = this.snapshot.labour_last_30_days;
    const sum = (unit: "days" | "hours") =>
      Math.round(
        rows.filter((r) => (r.unit ?? "days") === unit).reduce((t, r) => t + Number(r.units), 0) * 100,
      ) /
      100;
    return {
      labour_last_30_days_wage: rows.reduce((t, r) => t + Number(r.estimated_wage), 0),
      labour_last_30_days_days: sum("days"),
      labour_last_30_days_hours: sum("hours"),
      labour_last_30_days_workers: rows.length,
    };
  }

  // The model picked the wrong "closest to limit" category in testing, so the
  // comparison is done here.
  private categoryTotals(): CategoryTotals {
    const planned = this.snapshot.categories.filter((c) => Number(c.planned) > 0);
    let best: { name: string; ratio: number } | null = null;
    for (const c of planned) {
      const ratio = Number(c.spent) / Number(c.planned);
      if (!best || ratio > best.ratio) best = { name: c.name, ratio };
    }
    return {
      category_closest_to_limit: best?.name ?? null,
      categories_at_or_over_limit: planned.filter((c) => Number(c.spent) >= Number(c.planned)).map((c) =>
        c.name
      ),
    };
  }

  private findMissingRecords(): string[] {
    const s = this.snapshot;
    const missing: string[] = [];
    if (!s.budget) missing.push("Project budget");
    if (s.categories.length > 0 && s.categories.every((c) => !c.planned)) {
      missing.push("Category budget allocations");
    }
    if (s.stages.length === 0) missing.push("Construction stages");
    if (s.recent_expenses.length === 0) missing.push("Recorded expenses");
    if (s.labour_last_30_days.length === 0) missing.push("Worker attendance in the last 30 days");
    return missing;
  }
}
