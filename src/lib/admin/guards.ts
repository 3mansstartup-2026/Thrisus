import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { buildSignInRedirectPath } from "@/lib/auth/redirects";
import { getCurrentSessionContext, type SessionContext } from "@/lib/auth/session";
import { logStructuredEvent } from "@/lib/observability/logger";
import type { StaffRole } from "@/types/database.types";
import { hasAdminPermission, type AdminPermission } from "./permissions";
import {
  ADMIN_ACTIVITY_COOKIE_NAME,
  buildAdminActivityCookieOptions,
  classifySessionFailureReason,
  isAdminIdleExpired,
  isHttpsRequest,
  parseAdminActivityCookie,
} from "./session-ttl";

export const ADMIN_RESPONSE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

export interface AuthorizedAdminSession extends SessionContext {
  staffRole: StaffRole;
}

export type AdminPageCheckResult =
  | { status: "authorized"; session: AuthorizedAdminSession; staffRole: StaffRole }
  | { status: "forbidden"; session: AuthorizedAdminSession; staffRole: StaffRole };

/**
 * Server-side role guard for /admin pages.
 * - Unauthenticated requests redirect to /auth/sign-in?next=...
 * - Authenticated non-staff customers receive 404 (notFound) so /admin stays hidden.
 * - Lower staff roles lacking `requiredPermission` receive an explicit `forbidden` state.
 */
export async function requireAdminPageAccess(
  requiredPermission: AdminPermission = "admin_access",
  redirectPath = "/admin"
): Promise<AdminPageCheckResult> {
  try {
    const cookieStore = await cookies();
    const lastActiveMs = parseAdminActivityCookie(
      cookieStore.get(ADMIN_ACTIVITY_COOKIE_NAME)?.value
    );
    if (isAdminIdleExpired(lastActiveMs)) {
      logStructuredEvent({
        level: "warn",
        event: "admin.auth_denied",
        route: redirectPath,
        provider: "internal",
        status: 401,
        safeErrorCode: "SESSION_EXPIRED",
        meta: { requiredPermission, reason: "idle_timeout" },
      });
      redirect(buildSignInRedirectPath(redirectPath, "session_expired"));
    }
  } catch (err) {
    // Re-throw Next.js redirect errors while ignoring missing cookie context in unit tests
    if (err && typeof err === "object" && "digest" in err) {
      throw err;
    }
  }

  const session = await getCurrentSessionContext();
  if (!session) {
    redirect(buildSignInRedirectPath(redirectPath));
  }

  if (!session.staffRole) {
    notFound();
  }

  const authorizedSession: AuthorizedAdminSession = {
    ...session,
    staffRole: session.staffRole,
  };

  if (!hasAdminPermission(authorizedSession.staffRole, requiredPermission)) {
    return {
      status: "forbidden",
      session: authorizedSession,
      staffRole: authorizedSession.staffRole,
    };
  }

  return {
    status: "authorized",
    session: authorizedSession,
    staffRole: authorizedSession.staffRole,
  };
}

export type AdminApiCheckResult =
  | { ok: true; session: AuthorizedAdminSession }
  | { ok: false; response: NextResponse };

/**
 * Server-side role guard for /api/admin/* route handlers and mutations.
 * Fails closed with JSON 401/403 and strict no-store/noindex headers.
 */
export async function requireAdminApiAccess(
  requiredPermission: AdminPermission = "admin_access"
): Promise<AdminApiCheckResult> {
  let hasSessionCookie = false;
  let idleExpired = false;
  try {
    const cookieStore = await cookies();
    hasSessionCookie = cookieStore
      .getAll()
      .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
    const lastActiveMs = parseAdminActivityCookie(
      cookieStore.get(ADMIN_ACTIVITY_COOKIE_NAME)?.value
    );
    idleExpired = isAdminIdleExpired(lastActiveMs);
  } catch {
    // Ignore outside request cookie context (e.g. unit checks)
  }

  if (idleExpired) {
    logStructuredEvent({
      level: "warn",
      event: "admin.auth_denied",
      route: "/api/admin",
      provider: "internal",
      status: 401,
      safeErrorCode: "SESSION_EXPIRED",
      meta: {
        requiredPermission,
        hasSessionCookie,
        reason: "idle_timeout",
      },
    });
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error: {
            code: "SESSION_EXPIRED",
            message: "Your admin session has expired. Please sign in again.",
          },
        },
        { status: 401, headers: ADMIN_RESPONSE_HEADERS }
      ),
    };
  }

  const session = await getCurrentSessionContext();
  if (!session) {
    const reason = classifySessionFailureReason({
      hasAuthCookie: hasSessionCookie,
      idleExpired: false,
    });
    logStructuredEvent({
      level: "warn",
      event: "admin.auth_denied",
      route: "/api/admin",
      provider: "internal",
      status: 401,
      safeErrorCode: hasSessionCookie ? "SESSION_EXPIRED" : "SESSION_REQUIRED",
      meta: { requiredPermission, hasSessionCookie, reason },
    });
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error: {
            code: hasSessionCookie ? "SESSION_EXPIRED" : "SESSION_REQUIRED",
            message: hasSessionCookie
              ? "Your admin session has expired. Please sign in again."
              : "Authentication required.",
          },
        },
        { status: 401, headers: ADMIN_RESPONSE_HEADERS }
      ),
    };
  }

  try {
    const [cookieStore, headerStore] = await Promise.all([
      cookies(),
      headers(),
    ]);
    cookieStore.set(
      ADMIN_ACTIVITY_COOKIE_NAME,
      String(Date.now()),
      buildAdminActivityCookieOptions(isHttpsRequest(headerStore))
    );
  } catch {
    // Ignore outside mutable cookie context (e.g. Server Components / unit tests)
  }

  if (
    !session.staffRole ||
    !hasAdminPermission(session.staffRole, requiredPermission)
  ) {
    logStructuredEvent({
      level: "warn",
      event: "admin.rbac_forbidden",
      route: "/api/admin",
      provider: "internal",
      status: 403,
      safeErrorCode: "FORBIDDEN",
      meta: {
        requiredPermission,
        actorRole: session.staffRole ?? "customer",
      },
    });
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error: {
            code: "FORBIDDEN",
            message: "You do not have permission for this administrative action.",
          },
        },
        { status: 403, headers: ADMIN_RESPONSE_HEADERS }
      ),
    };
  }

  return {
    ok: true,
    session: {
      ...session,
      staffRole: session.staffRole,
    },
  };
}
