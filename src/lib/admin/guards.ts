import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { buildSignInRedirectPath } from "@/lib/auth/redirects";
import { getCurrentSessionContext, type SessionContext } from "@/lib/auth/session";
import { logStructuredEvent } from "@/lib/observability/logger";
import type { StaffRole } from "@/types/database.types";
import { hasAdminPermission, type AdminPermission } from "./permissions";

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
  const session = await getCurrentSessionContext();
  if (!session) {
    let hasSessionCookie = false;
    try {
      const cookieStore = await cookies();
      hasSessionCookie = cookieStore
        .getAll()
        .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
    } catch {
      // Ignore outside request cookie context (e.g. unit checks)
    }
    logStructuredEvent({
      level: "warn",
      event: "admin.auth_denied",
      route: "/api/admin",
      provider: "internal",
      status: 401,
      safeErrorCode: hasSessionCookie ? "SESSION_EXPIRED" : "SESSION_REQUIRED",
      meta: { requiredPermission, hasSessionCookie },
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
