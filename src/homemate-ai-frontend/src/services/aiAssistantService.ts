import {
  AiAskRequest,
  AiAskResponse,
  AiErrorCode,
  AiMockMode,
} from "../types/domain";
import {
  isStructuralOrLegalCertificationQuestion,
  MAX_CHAT_QUESTION_LENGTH,
  sanitizePiiText,
} from "../utils/aiContext";
import { formatVnd } from "../utils/currency";

export const AI_TIMEOUT_MS = 20_000; // NFR-02: 20 s timeout

export const AI_SAFETY_DISCLAIMER =
  "AI can make mistakes. Verify important construction details with your structural engineer."; // PA3 SCR-06 Control #4

export class AiServiceError extends Error {
  readonly code: AiErrorCode;

  constructor(code: AiErrorCode, message: string) {
    super(message);
    this.name = "AiServiceError";
    this.code = code;
  }
}

/**
 * Integration contract for H2 (ask-assistant Edge Function / AIAssistantService).
 * Swap MockAiAssistantAdapter with createHttpAiAssistantAdapter when backend is connected.
 */
export interface AiAssistantAdapter {
  ask(request: AiAskRequest, signal: AbortSignal): Promise<AiAskResponse>;
}

function waitWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new AiServiceError("TIMEOUT", "Request was aborted."));
      return;
    }

    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      reject(new AiServiceError("TIMEOUT", "Request timed out or cancelled."));
    };

    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export class MockAiAssistantAdapter implements AiAssistantAdapter {
  private mode: AiMockMode = "normal";

  setMode(mode: AiMockMode) {
    this.mode = mode;
  }

  async ask(
    request: AiAskRequest,
    signal: AbortSignal
  ): Promise<AiAskResponse> {
    if (this.mode === "service_error") {
      await waitWithAbort(350, signal);
      throw new AiServiceError(
        "SERVICE_ERROR",
        "AI service is temporarily unavailable (simulated 503/429). Please retry."
      );
    }

    const delayMs =
      this.mode === "slow_19s"
        ? 19_000
        : this.mode === "timeout_21s"
        ? 21_000
        : 650;

    await waitWithAbort(delayMs, signal);

    const cleanQuestion = sanitizePiiText(request.question).trim();
    const ctx = request.contextSummary;

    // UC-10 E1 / BR-12: Safe refusal for structural certification or legal approval
    if (isStructuralOrLegalCertificationQuestion(cleanQuestion)) {
      return {
        answer:
          "Removing or altering structural elements such as load-bearing columns, beams, or rebar can cause severe structural failure and is dangerous. HomeMate AI cannot approve structural changes or provide legal certification. Please consult a licensed structural engineer for an on-site assessment before making any modifications.",
        disclaimer: AI_SAFETY_DISCLAIMER,
        isRefusal: true,
      };
    }

    const q = cleanQuestion.toLowerCase();
    const totalStages = ctx.stages.length;
    const completedStages = ctx.stages.filter(
      (s) => s.status === "completed"
    ).length;
    const inProgressStages = ctx.stages.filter(
      (s) => s.status === "in_progress"
    );

    const lines: string[] = [];

    if (
      q.includes("budget") ||
      q.includes("cost") ||
      q.includes("money") ||
      q.includes("ngân sách") ||
      q.includes("chi phí")
    ) {
      lines.push(
        `For "${ctx.projectName}", your total planned budget is ${formatVnd(
          ctx.totalPlannedBudget
        )}.`
      );
      const nonZeroCats = ctx.categories.filter((c) => c.plannedAmount > 0);
      if (nonZeroCats.length > 0) {
        lines.push(
          `Category allocations: ${nonZeroCats
            .map((c) => `${c.name}: ${formatVnd(c.plannedAmount)}`)
            .join(" · ")}.`
        );
      }
    } else if (
      q.includes("stage") ||
      q.includes("schedule") ||
      q.includes("progress") ||
      q.includes("tiến độ") ||
      q.includes("giai đoạn")
    ) {
      if (totalStages === 0) {
        lines.push(
          `Project "${ctx.projectName}" currently has no confirmed construction stages.`
        );
      } else {
        lines.push(
          `Project "${ctx.projectName}" has ${completedStages}/${totalStages} stages completed.`
        );
        if (inProgressStages.length > 0) {
          lines.push(
            `Currently in progress: ${inProgressStages
              .map((s) => `#${s.sequenceOrder} ${s.name}`)
              .join(", ")}.`
          );
        } else {
          lines.push("No stage is currently marked as In Progress.");
        }
      }
    } else {
      lines.push(
        `Summary for "${ctx.projectName}" (${
          ctx.projectType === "new_build" ? "New Build" : "Renovation"
        }): Planned budget is ${formatVnd(
          ctx.totalPlannedBudget
        )}, with ${completedStages}/${totalStages} stages completed.`
      );
      if (inProgressStages.length > 0) {
        lines.push(
          `Active stage: #${inProgressStages[0].sequenceOrder} ${inProgressStages[0].name}.`
        );
      }
    }

    // UC-10 A1: Explicitly state which project records are missing
    if (ctx.missingRecords.length > 0) {
      lines.push(
        `Note on missing records: ${ctx.missingRecords.join(
          "; "
        )} are not yet entered in this workspace.`
      );
    }

    return {
      answer: lines.join("\n\n"),
      disclaimer: AI_SAFETY_DISCLAIMER,
      isRefusal: false,
      missingRecords: ctx.missingRecords,
    };
  }
}

/**
 * Ready-to-connect HTTP adapter for H2's `ask-assistant` Edge Function.
 * Uses standard fetch + AbortSignal (works on Android, iOS, and Web).
 */
export function createHttpAiAssistantAdapter(config: {
  endpointUrl: string;
  getAccessToken: () => string | null;
}): AiAssistantAdapter {
  return {
    async ask(
      request: AiAskRequest,
      signal: AbortSignal
    ): Promise<AiAskResponse> {
      const token = config.getAccessToken();
      if (!token) {
        throw new AiServiceError(
          "UNAUTHORIZED",
          "Your session has expired. Please sign in again."
        );
      }

      const res = await fetch(config.endpointUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(request),
        signal,
      });

      if (res.status === 401 || res.status === 403) {
        throw new AiServiceError(
          "UNAUTHORIZED",
          "You do not have permission to use AI Assistant on this project."
        );
      }

      if (!res.ok) {
        throw new AiServiceError(
          "SERVICE_ERROR",
          `AI service error (HTTP ${res.status}). Please retry.`
        );
      }

      const json = (await res.json()) as Partial<AiAskResponse>;
      if (!json || typeof json.answer !== "string") {
        throw new AiServiceError(
          "SERVICE_ERROR",
          "Unexpected response format from AI service."
        );
      }

      return {
        answer: json.answer,
        disclaimer:
          typeof json.disclaimer === "string" && json.disclaimer.trim()
            ? json.disclaimer
            : AI_SAFETY_DISCLAIMER,
        isRefusal: Boolean(json.isRefusal),
        missingRecords: Array.isArray(json.missingRecords)
          ? json.missingRecords
          : undefined,
      };
    },
  };
}

export const defaultMockAiAdapter = new MockAiAssistantAdapter();

/**
 * Executes an AI assistant request with a strict 20-second timeout (NFR-02)
 * and external abort support (e.g., when user switches project or unmounts).
 */
export async function askProjectAssistantWithTimeout(
  request: AiAskRequest,
  options?: {
    adapter?: AiAssistantAdapter;
    timeoutMs?: number;
    externalSignal?: AbortSignal;
  }
): Promise<AiAskResponse> {
  const trimmed = request.question.trim();
  if (!trimmed) {
    throw new AiServiceError(
      "VALIDATION",
      "Please enter a question before sending."
    );
  }
  if (trimmed.length > MAX_CHAT_QUESTION_LENGTH) {
    throw new AiServiceError(
      "VALIDATION",
      `Question is too long (maximum ${MAX_CHAT_QUESTION_LENGTH} characters; currently ${trimmed.length}).`
    );
  }

  const adapter = options?.adapter ?? defaultMockAiAdapter;
  const timeoutMs = options?.timeoutMs ?? AI_TIMEOUT_MS;
  const controller = new AbortController();

  let timedOut = false;
  let externallyAborted = false;

  const onExternalAbort = () => {
    externallyAborted = true;
    controller.abort();
  };

  if (options?.externalSignal) {
    if (options.externalSignal.aborted) {
      throw new AiServiceError("TIMEOUT", "Request cancelled.");
    }
    options.externalSignal.addEventListener("abort", onExternalAbort, {
      once: true,
    });
  }

  const timeoutHandle = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await adapter.ask(
      { ...request, question: trimmed },
      controller.signal
    );
    return response;
  } catch (err) {
    if (externallyAborted) {
      throw new AiServiceError("TIMEOUT", "Request cancelled.");
    }
    if (timedOut) {
      throw new AiServiceError(
        "TIMEOUT",
        "AI Assistant did not respond within 20 seconds and is currently unavailable."
      );
    }
    if (err instanceof AiServiceError) {
      throw err;
    }
    throw new AiServiceError(
      "SERVICE_ERROR",
      "AI Assistant is currently unavailable. Please retry."
    );
  } finally {
    clearTimeout(timeoutHandle);
    options?.externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}