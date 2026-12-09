export type StructuredLogLevel = "info" | "warn" | "error";

export interface StructuredLogInput {
  level: StructuredLogLevel;
  event: string;
  route: string;
  requestId?: string | null;
  environment?: string | null;
  provider?: "cloudflare" | "supabase" | "razorpay" | "shiprocket" | "cloudinary" | "internal" | null;
  orderId?: string | null;
  shipmentId?: string | null;
  providerEventId?: string | null;
  durationMs?: number | null;
  status?: number | string | null;
  safeErrorCode?: string | null;
  meta?: Record<string, unknown> | null;
}

export interface StructuredLogEntry {
  timestamp: string;
  level: StructuredLogLevel;
  service: "thrisus-storefront";
  environment: string;
  requestId: string;
  route: string;
  event: string;
  provider: string | null;
  orderId: string | null;
  shipmentId: string | null;
  providerEventId: string | null;
  durationMs: number | null;
  status: number | string | null;
  safeErrorCode: string | null;
  meta: Record<string, unknown>;
}

const REDACTED = "[REDACTED]";

const SENSITIVE_KEY_PATTERN =
  /email|phone|mobile|recipient|address|line1|line2|postal|pin_?code|password|passcode|token|secret|signature|authorization|cookie|raw_?body|session|service_?role|card|cvv|pan|api_?key|key_?secret|webhook_?secret|headers|body|private/i;

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_PATTERN = /\+?[0-9][0-9\s-]{8,14}[0-9]/g;
const BEARER_PATTERN = /(?:Bearer|Basic)\s+[A-Za-z0-9._+/=-]+/gi;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const KEY_PREFIX_SECRET_PATTERN = /\b(?:rzp_live|rzp_test|whsec|sk_live|sk_test)_[A-Za-z0-9]{6,}\b/gi;

export function sanitizeLogString(
  raw: string | null | undefined,
  maxLength = 200
): string | null {
  if (raw === null || raw === undefined) return null;
  const cleaned = raw
    .replace(BEARER_PATTERN, `Bearer ${REDACTED}`)
    .replace(JWT_PATTERN, REDACTED)
    .replace(KEY_PREFIX_SECRET_PATTERN, REDACTED)
    .replace(EMAIL_PATTERN, REDACTED)
    .replace(PHONE_PATTERN, REDACTED)
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return null;
  return cleaned.slice(0, maxLength);
}

export function sanitizeLogValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return REDACTED;
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") return sanitizeLogString(value, 200);
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeLogValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entryVal] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = REDACTED;
      } else {
        out[key] = sanitizeLogValue(entryVal, depth + 1);
      }
    }
    return out;
  }
  return REDACTED;
}

export function resolveRuntimeEnvironment(): string {
  const envVal =
    typeof process !== "undefined"
      ? (process.env.APP_ENV ?? process.env.NEXT_PUBLIC_SITE_ENV ?? "local")
      : "local";
  return envVal.trim() || "local";
}

export function buildStructuredLogEntry(
  input: StructuredLogInput
): StructuredLogEntry {
  const sanitizedMeta = sanitizeLogValue(input.meta ?? {}, 0);
  const safeMeta =
    sanitizedMeta &&
    typeof sanitizedMeta === "object" &&
    !Array.isArray(sanitizedMeta)
      ? (sanitizedMeta as Record<string, unknown>)
      : {};

  return {
    timestamp: new Date().toISOString(),
    level: input.level,
    service: "thrisus-storefront",
    environment:
      sanitizeLogString(input.environment, 40) ?? resolveRuntimeEnvironment(),
    requestId: sanitizeLogString(input.requestId, 100) ?? crypto.randomUUID(),
    route: sanitizeLogString(input.route, 160) ?? "unknown",
    event: sanitizeLogString(input.event, 120) ?? "unspecified",
    provider: input.provider ?? null,
    orderId: sanitizeLogString(input.orderId, 100),
    shipmentId: sanitizeLogString(input.shipmentId, 100),
    providerEventId: sanitizeLogString(input.providerEventId, 120),
    durationMs:
      typeof input.durationMs === "number" && Number.isFinite(input.durationMs)
        ? Math.max(0, Math.round(input.durationMs))
        : null,
    status:
      typeof input.status === "number" || typeof input.status === "string"
        ? typeof input.status === "string"
          ? sanitizeLogString(input.status, 60)
          : input.status
        : null,
    safeErrorCode: sanitizeLogString(input.safeErrorCode, 80),
    meta: safeMeta,
  };
}

export function logStructuredEvent(
  input: StructuredLogInput,
  sink?: (line: string, level: StructuredLogLevel) => void
): StructuredLogEntry {
  const entry = buildStructuredLogEntry(input);
  try {
    const line = JSON.stringify(entry);
    if (sink) {
      sink(line, entry.level);
    } else if (entry.level === "error") {
      console.error(line);
    } else if (entry.level === "warn") {
      console.warn(line);
    } else {
      console.info(line);
    }
  } catch {
    // Logging must never break application control flow.
  }
  return entry;
}
