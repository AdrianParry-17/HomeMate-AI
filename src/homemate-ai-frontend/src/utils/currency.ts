export function parseVndInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return null;

  // Reject negative signs or non-numeric characters other than '.' and ','
  if (!/^[0-9.,]+$/.test(cleaned)) return null;

  // If separators exist, validate standard 3-digit grouping or strip valid thousand separators
  const hasDot = cleaned.includes(".");
  const hasComma = cleaned.includes(",");

  if (hasDot && hasComma) {
    // Mixed separators are ambiguous
    return null;
  }

  if (hasDot || hasComma) {
    const sep = hasDot ? "." : ",";
    const parts = cleaned.split(sep);
    // First group: 1..3 digits (no leading zero unless single '0'); subsequent groups: strictly 3 digits
    const validGrouping =
      parts.length >= 2 &&
      /^[1-9][0-9]{0,2}$/.test(parts[0]) &&
      parts.slice(1).every((p) => /^[0-9]{3}$/.test(p));

    if (!validGrouping) {
      return null;
    }
    const numeric = Number(parts.join(""));
    return Number.isSafeInteger(numeric) ? numeric : null;
  }

  // Plain digits
  if (!/^[0-9]+$/.test(cleaned)) return null;
  const numeric = Number(cleaned);
  return Number.isSafeInteger(numeric) ? numeric : null;
}

/**
 * Formats a numeric VND integer for display (e.g., 500,000,000 VND).
 */
export function formatVnd(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  return `${safe.toLocaleString("en-US")} VND`;
}

/**
 * Live-formats user input while preserving natural typing with dots or commas.
 */
export function formatLiveVndInput(raw: string): string {
  const digitsOnly = raw.replace(/[^0-9]/g, "");
  if (!digitsOnly) return "";
  const trimmed = digitsOnly.replace(/^0+(?=\d)/, "");
  return trimmed.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}