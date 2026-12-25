export const ADMIN_SESSION_TTL_SECONDS = 7200;
export const ADMIN_SESSION_TTL_MS = ADMIN_SESSION_TTL_SECONDS * 1000;
export const ADMIN_ACTIVITY_COOKIE_NAME = "thrisus_admin_last_active";

export type SessionExpiredReason =
  | "clock_skew"
  | "missing_refresh_token"
  | "idle_timeout"
  | "jwt_expired"
  | "supabase_error"
  | "session_missing";

/**
 * Parses the admin last-active epoch-ms cookie value safely.
 */
export function parseAdminActivityCookie(raw: string | undefined): number | null {
  if (!raw) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

/**
 * Returns true only when a recorded last-active timestamp is older than 120 minutes.
 * Future timestamps (e.g. local clock skew) do not trigger false idle expiry.
 */
export function isAdminIdleExpired(
  lastActiveMs: number | null,
  nowMs: number = Date.now()
): boolean {
  if (lastActiveMs === null || !Number.isFinite(lastActiveMs)) {
    return false;
  }
  return nowMs - lastActiveMs > ADMIN_SESSION_TTL_MS;
}

/**
 * Classifies why an admin session check failed for safe structured diagnostics.
 */
export function classifySessionFailureReason(opts: {
  errorMessage?: string | null;
  hasAuthCookie: boolean;
  idleExpired?: boolean;
  nowMs?: number;
  jwtExpSec?: number | null;
}): SessionExpiredReason {
  if (opts.idleExpired) {
    return "idle_timeout";
  }

  const nowMs = opts.nowMs ?? Date.now();
  if (
    typeof opts.jwtExpSec === "number" &&
    Number.isFinite(opts.jwtExpSec) &&
    opts.jwtExpSec * 1000 < nowMs
  ) {
    // More than 24h past exp strongly indicates local machine clock skew.
    if (nowMs - opts.jwtExpSec * 1000 > 86_400_000) {
      return "clock_skew";
    }
    return "jwt_expired";
  }

  const msg = opts.errorMessage?.toLowerCase() ?? "";
  if (msg.includes("refresh") || msg.includes("token not found")) {
    return "missing_refresh_token";
  }
  if (msg.includes("expired") || msg.includes("jwt")) {
    return "jwt_expired";
  }
  if (msg.length > 0) {
    return "supabase_error";
  }

  return opts.hasAuthCookie ? "jwt_expired" : "session_missing";
}

/**
 * Determines whether the incoming request arrived over HTTPS so cookies
 * never set `Secure` over plain HTTP on localhost/127.0.0.1.
 */
export function isHttpsRequest(
  headerStore: { get(name: string): string | null },
  fallbackProtocol?: string
): boolean {
  const forwardedProto = headerStore
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto === "https") return true;
  if (forwardedProto === "http") return false;

  const origin = headerStore.get("origin")?.toLowerCase();
  if (origin?.startsWith("https://")) return true;
  if (origin?.startsWith("http://")) return false;

  return fallbackProtocol === "https:";
}

export function buildAdminActivityCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure,
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  };
}
