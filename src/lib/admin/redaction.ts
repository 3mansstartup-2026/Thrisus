import type { Json } from "@/types/database.types";

const REDACTED_MARKER = "[REDACTED]";

const SENSITIVE_KEY_PATTERN =
  /email|phone|mobile|address|line1|line2|postal|pin_?code|password|passcode|token|secret|signature|authorization|cookie|raw_?body|session|service_?role/i;

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_PATTERN = /\+?[0-9][0-9\s-]{8,14}[0-9]/g;

function sanitizeString(value: string): string {
  return value
    .replace(EMAIL_PATTERN, REDACTED_MARKER)
    .replace(PHONE_PATTERN, REDACTED_MARKER)
    .slice(0, 240);
}

export function redactAuditValue(value: unknown, depth = 0): Json {
  if (depth > 4) {
    return REDACTED_MARKER;
  }
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "boolean" || typeof value === "number") {
    return Number.isFinite(value) || typeof value === "boolean" ? value : null;
  }
  if (typeof value === "string") {
    return sanitizeString(value);
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => redactAuditValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, Json | undefined> = {};
    for (const [key, entryVal] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = REDACTED_MARKER;
      } else {
        out[key] = redactAuditValue(entryVal, depth + 1);
      }
    }
    return out;
  }
  return REDACTED_MARKER;
}

export function redactAuditSummary(
  summary: Record<string, unknown> | null | undefined
): Record<string, Json> {
  if (!summary) {
    return {};
  }
  const redacted = redactAuditValue(summary, 0);
  if (redacted && typeof redacted === "object" && !Array.isArray(redacted)) {
    const clean: Record<string, Json> = {};
    for (const [key, value] of Object.entries(redacted)) {
      if (value !== undefined) {
        clean[key] = value;
      }
    }
    return clean;
  }
  return {};
}
