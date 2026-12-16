// Error codes shared by all Edge Functions. The Web App maps each code to a
// message (for example AI_UNAVAILABLE -> "AI is temporarily unavailable, retry").
export type ErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "VALIDATION"
  | "METHOD_NOT_ALLOWED"
  | "TIMEOUT"
  | "AI_UNAVAILABLE"
  | "INTERNAL";

const STATUS: Record<ErrorCode, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  VALIDATION: 400,
  METHOD_NOT_ALLOWED: 405,
  TIMEOUT: 504,
  AI_UNAVAILABLE: 503,
  INTERNAL: 500,
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = STATUS[code];
  }
}

// ADR-005: timeouts, HTTP 429 / 5xx and unusable AI output all end here, so the
// Web App can show one fallback message with a retry button.
export class AIUnavailableError extends AppError {
  constructor(message: string, code: "AI_UNAVAILABLE" | "TIMEOUT" = "AI_UNAVAILABLE") {
    super(code, message);
    this.name = "AIUnavailableError";
  }
}
