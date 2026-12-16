// ADR-006 layer 2: removes phone numbers and e-mail addresses from free text
// before anything is sent to the AI. Layer 1 is the SQL in
// get_ai_project_context, which never selects worker names or phones.
// The patterns match the Web App's sanitizePiiText so both sides agree.
const EMAIL = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
// Vietnamese numbers: 0 or +84 / 84, then 8-10 digits, with optional spaces,
// dots or dashes between digits (0912 345 678, +84.912.345.678, 0283-8123-456).
const PHONE = /(?:\+?84|0)(?:[\s.-]?\d){8,10}\b/g;

export const EMAIL_PLACEHOLDER = "[REDACTED_EMAIL]";
export const PHONE_PLACEHOLDER = "[REDACTED_PHONE]";

export class PiiSanitizer {
  sanitize(text: string): string {
    return text.replace(EMAIL, EMAIL_PLACEHOLDER).replace(PHONE, PHONE_PLACEHOLDER);
  }

  // Sanitizes every string inside a JSON value; numbers, booleans and null are
  // kept, so amounts and dates are not touched.
  sanitizeDeep<T>(value: T): T {
    if (typeof value === "string") return this.sanitize(value) as T;
    if (Array.isArray(value)) return value.map((v) => this.sanitizeDeep(v)) as T;
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        out[k] = this.sanitizeDeep(v);
      }
      return out as T;
    }
    return value;
  }
}
