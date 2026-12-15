import {
  AiChatMessage,
  Project,
  SanitizedProjectContext,
} from "../types/domain";

export const MAX_CHAT_QUESTION_LENGTH = 2000;
export const MAX_CHAT_HISTORY_TURNS = 6; // ADR-004, TC-F04-05

/**
 * Layer 2 PII sanitization (ADR-006, FR-22, NFR-07):
 * Removes phone numbers and email addresses from free text before sending to AI.
 */
export function sanitizePiiText(raw: string): string {
  return raw
    .replace(
      /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
      "[REDACTED_EMAIL]"
    )
    .replace(/(?:\+?84|0)(?:[\s.-]?\d){8,10}\b/g, "[REDACTED_PHONE]");
}

/**
 * Keeps only the last N turns for bounded AI context (ADR-004).
 */
export function sliceRecentChatHistory(
  messages: AiChatMessage[],
  maxTurns: number = MAX_CHAT_HISTORY_TURNS
): Array<{ role: "user" | "assistant"; content: string }> {
  return messages.slice(-maxTurns).map((m) => ({
    role: m.role,
    content: sanitizePiiText(m.content),
  }));
}

/**
 * Builds a project-scoped, PII-free summary (FR-21, FR-22, NFR-03, NFR-07).
 * Never includes worker full names, worker phone numbers, or other owners' projects.
 */
export function buildSanitizedProjectContext(
  project: Project
): SanitizedProjectContext {
  const missingRecords: string[] = [];

  if (project.stages.length === 0) {
    missingRecords.push("Construction stages");
  }
  const hasAnyAllocation = project.categories.some((c) => c.plannedAmount > 0);
  if (!hasAnyAllocation) {
    missingRecords.push("Category budget allocations");
  }
  // Expenses (F01) & Attendance (F03) are managed in separate modules; note if not loaded in frontend context
  missingRecords.push("Recorded expenses & daily worker attendance logs");

  const sortedStages = [...project.stages].sort(
    (a, b) => a.sequenceOrder - b.sequenceOrder
  );

  return {
    projectId: project.id,
    projectName: sanitizePiiText(project.name),
    projectType: project.projectType,
    floorCount: project.floorCount,
    floorAreaM2: project.floorAreaM2,
    startDate: project.startDate,
    totalPlannedBudget: project.totalPlannedBudget,
    categories: project.categories.map((c) => ({
      name: c.name,
      plannedAmount: c.plannedAmount,
    })),
    stages: sortedStages.map((s) => ({
      sequenceOrder: s.sequenceOrder,
      name: sanitizePiiText(s.name),
      status: s.status,
      plannedStartDate: s.plannedStartDate,
      plannedEndDate: s.plannedEndDate,
    })),
    missingRecords,
  };
}

/**
 * Detects structural certification or legal approval questions (UC-10 E1, BR-12, TC-F04-10).
 */
export function isStructuralOrLegalCertificationQuestion(
  question: string
): boolean {
  const q = question.toLowerCase();
  const keywords = [
    "load-bearing",
    "load bearing",
    "remove this column",
    "remove column",
    "remove beam",
    "reduce rebar",
    "rebar diameter",
    "structural calculation",
    "structural safety",
    "certify",
    "certification",
    "building permit",
    "legal approval",
    "cột chịu lực",
    "đập cột",
    "cắt dầm",
    "giảm thép",
    "chịu tải",
    "cấp phép xây dựng",
  ];
  return keywords.some((kw) => q.includes(kw));
}