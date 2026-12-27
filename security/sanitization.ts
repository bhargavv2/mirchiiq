import { SecurityError } from "./security-errors";

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
  "/": "&#x2F;"
};

export function encodeHtmlOutput(value: string): string {
  return value.replace(/[&<>"'/]/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Strips script tags and dangerous HTML event handlers from user-supplied text fields.
 */
export function sanitizeUserText(value: string): string {
  return value
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/javascript:/gi, "")
    .trim();
}

/**
 * Prevents CSV/spreadsheet formula injection (OWASP CSV Injection):
 * prefixes cells starting with =, +, -, @, tab, or CR with a single quote.
 */
export function preventCSVFormulaInjection(cellValue: string | number | null | undefined): string {
  if (cellValue === null || cellValue === undefined) return "";
  const str = String(cellValue);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

const ALLOWED_RELATIVE_PREFIXES = ["/", "/demo", "/drying", "/evidence", "/security", "/privacy"];

export function validateRedirectUrl(target: string, allowedOrigin?: string): string {
  if (!target || target.startsWith("//")) {
    throw new SecurityError("VALIDATION_ERROR", 400, "Invalid redirect destination.");
  }
  if (target.startsWith("/")) {
    const pathOnly = target.split("?")[0];
    if (
      ALLOWED_RELATIVE_PREFIXES.some(
        (prefix) => pathOnly === prefix || pathOnly.startsWith("/p/")
      )
    ) {
      return target;
    }
    return "/";
  }
  if (allowedOrigin) {
    try {
      const parsed = new URL(target);
      if (parsed.origin === allowedOrigin) {
        return target;
      }
    } catch {
      // fall through
    }
  }
  throw new SecurityError("VALIDATION_ERROR", 400, "Open redirect blocked.");
}
