import { StageStatus } from "../types/domain";
import { parseFlexibleDateToIso } from "./dates";

export const STAGE_NAME_MIN = 1;
export const STAGE_NAME_MAX = 120;
export const STAGE_NOTE_MAX = 2000;

export interface StageValidationInput {
  name: string;
  plannedStartDate?: string;
  plannedEndDate?: string;
  actualStartDate?: string;
  actualEndDate?: string;
  progressNote?: string;
}

export interface NormalizedStageFields {
  name: string;
  plannedStartDate?: string;
  plannedEndDate?: string;
  actualStartDate?: string;
  actualEndDate?: string;
  progressNote?: string;
}

export function validateStageFields(
  input: StageValidationInput
):
  | { ok: true; data: NormalizedStageFields }
  | { ok: false; error: string } {
  const trimmedName = input.name.trim();
  if (
    trimmedName.length < STAGE_NAME_MIN ||
    trimmedName.length > STAGE_NAME_MAX
  ) {
    return {
      ok: false,
      error: `Stage name must be between ${STAGE_NAME_MIN} and ${STAGE_NAME_MAX} characters (currently ${trimmedName.length}).`,
    };
  }

  const parseOptionalDate = (
    raw: string | undefined,
    label: string
  ): { ok: true; value?: string } | { ok: false; error: string } => {
    if (raw === undefined || raw.trim() === "") {
      return { ok: true, value: undefined };
    }
    const iso = parseFlexibleDateToIso(raw);
    if (!iso) {
      return {
        ok: false,
        error: `${label} must be a valid date (YYYY-MM-DD or DD/MM/YYYY).`,
      };
    }
    return { ok: true, value: iso };
  };

  const pStart = parseOptionalDate(input.plannedStartDate, "Planned start date");
  if (!pStart.ok) return pStart;

  const pEnd = parseOptionalDate(input.plannedEndDate, "Planned end date");
  if (!pEnd.ok) return pEnd;

  const aStart = parseOptionalDate(input.actualStartDate, "Actual start date");
  if (!aStart.ok) return aStart;

  const aEnd = parseOptionalDate(input.actualEndDate, "Actual end date");
  if (!aEnd.ok) return aEnd;

  // BR-07: planned end >= planned start
  if (pStart.value && pEnd.value && pEnd.value < pStart.value) {
    return {
      ok: false,
      error: "Planned end date cannot be earlier than planned start date.",
    };
  }

  // BR-07: actual end >= actual start
  if (aStart.value && aEnd.value && aEnd.value < aStart.value) {
    return {
      ok: false,
      error: "Actual end date cannot be earlier than actual start date.",
    };
  }

  const note = input.progressNote?.trim();
  if (note && note.length > STAGE_NOTE_MAX) {
    return {
      ok: false,
      error: `Progress note must be at most ${STAGE_NOTE_MAX} characters.`,
    };
  }

  return {
    ok: true,
    data: {
      name: trimmedName,
      plannedStartDate: pStart.value,
      plannedEndDate: pEnd.value,
      actualStartDate: aStart.value,
      actualEndDate: aEnd.value,
      progressNote: note || undefined,
    },
  };
}

/**
 * Table 3.2.3 & Figure 4.9 State Machine:
 * - Not Started -> In Progress (owner or assigned crew)
 * - In Progress -> Not Started (undo, owner or assigned crew)
 * - In Progress -> Completed (owner or assigned crew, actualEnd >= actualStart)
 * - Completed -> In Progress (reopen, owner ONLY)
 * - All other transitions (e.g., Not Started -> Completed, Completed -> Not Started) are forbidden.
 */
export function getAllowedNextStatuses(
  current: StageStatus,
  isOwner: boolean
): StageStatus[] {
  if (current === "not_started") {
    return ["in_progress"];
  }
  if (current === "in_progress") {
    return ["not_started", "completed"];
  }
  if (current === "completed") {
    return isOwner ? ["in_progress"] : [];
  }
  return [];
}

export function canTransitionStageStatus(
  current: StageStatus,
  target: StageStatus,
  isOwner: boolean
): { ok: true } | { ok: false; error: string } {
  if (current === target) {
    return { ok: true };
  }
  if (current === "completed" && target === "in_progress" && !isOwner) {
    return {
      ok: false,
      error: "Only the Household Owner can reopen a completed stage.",
    };
  }
  const allowed = getAllowedNextStatuses(current, isOwner);
  if (!allowed.includes(target)) {
    return {
      ok: false,
      error: "This stage status transition is not allowed.",
    };
  }
  return { ok: true };
}

export function formatStageStatusLabel(status: StageStatus): string {
  switch (status) {
    case "not_started":
      return "Not Started";
    case "in_progress":
      return "In Progress";
    case "completed":
      return "Completed";
  }
}