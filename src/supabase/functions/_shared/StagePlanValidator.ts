// ADR-003 / R03: the AI's JSON is checked before the owner sees it. Anything
// malformed is treated as an AI failure (retry), never shown as a broken draft.
// The output matches the Web App's StageDraft type.
import { AIUnavailableError } from "./errors.ts";

export interface StageDraft {
  tempId: string;
  name: string;
  sequenceOrder: number;
  plannedStartDate: string;
  plannedEndDate: string;
  keyTasks: string[];
}

export const MAX_STAGES = 20;
export const STAGE_NAME_MAX = 120; // stages.name check constraint
const MAX_KEY_TASKS = 6;
const KEY_TASK_MAX = 200;

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

export class StagePlanValidator {
  validate(raw: unknown): StageDraft[] {
    const stages = (raw as { stages?: unknown })?.stages;
    if (!Array.isArray(stages) || stages.length === 0 || stages.length > MAX_STAGES) {
      throw this.invalid(`expected 1 to ${MAX_STAGES} stages`);
    }

    let previousStart = "";
    return stages.map((item, i) => {
      // deno-lint-ignore no-explicit-any
      const s = item as any;
      const name = typeof s?.name === "string" ? s.name.trim() : "";
      if (name.length < 1 || name.length > STAGE_NAME_MAX) {
        throw this.invalid(`stage ${i + 1} has no valid name`);
      }
      if (!isIsoDate(s.planned_start_date) || !isIsoDate(s.planned_end_date)) {
        throw this.invalid(`stage ${i + 1} has an invalid date`);
      }
      if (s.planned_end_date < s.planned_start_date) {
        throw this.invalid(`stage ${i + 1} ends before it starts`); // BR-07
      }
      // Stages may overlap (parallel work), but must be listed in start order.
      if (s.planned_start_date < previousStart) {
        throw this.invalid(`stage ${i + 1} starts before stage ${i}`);
      }
      previousStart = s.planned_start_date;
      const keyTasks = Array.isArray(s.key_tasks)
        ? s.key_tasks
          .filter((t: unknown): t is string => typeof t === "string" && t.trim().length > 0)
          .map((t: string) => t.trim().slice(0, KEY_TASK_MAX))
          .slice(0, MAX_KEY_TASKS)
        : [];
      return {
        tempId: `ai-${i + 1}`,
        name,
        sequenceOrder: i + 1,
        plannedStartDate: s.planned_start_date,
        plannedEndDate: s.planned_end_date,
        keyTasks,
      };
    });
  }

  private invalid(reason: string): AIUnavailableError {
    console.warn(`Rejected AI stage plan: ${reason}`);
    return new AIUnavailableError("The AI returned an invalid stage plan. Please retry.");
  }
}
