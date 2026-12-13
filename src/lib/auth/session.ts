import "server-only";
import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ProfileRow, StaffRole } from "@/types/database.types";
import { isStaffRoleAuthorized, resolveActiveStaffRole } from "./rbac";
import { sanitizeRedirectPath } from "./redirects";

export interface SessionContext {
  user: User;
  profile: ProfileRow | null;
  staffRole: StaffRole | null;
}

/**
 * Reads the verified Supabase user (via auth.getUser(), never trusting unverified cookies)
 * along with the user's profile and server-managed staff_members role.
 * Memoized per-request with React.cache() and fast-pathed when no Supabase session cookie exists.
 */
export const getCurrentSessionContext = cache(
  async (): Promise<SessionContext | null> => {
    if (!hasPublicSupabaseEnv()) {
      return null;
    }

    const cookieStore = await cookies();
    const hasSessionCookie = cookieStore
      .getAll()
      .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token"));
    if (!hasSessionCookie) {
      return null;
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    const [{ data: profile }, { data: membership }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, display_name, phone, created_at, updated_at")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("staff_members")
        .select("role, active")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    return {
      user,
      profile: profile ?? null,
      staffRole: resolveActiveStaffRole(membership),
    };
  }
);

export async function requireUser(redirectPath = "/account"): Promise<SessionContext> {
  const session = await getCurrentSessionContext();
  if (!session) {
    const safeNext = sanitizeRedirectPath(redirectPath, "/account");
    redirect(`/auth/sign-in?next=${encodeURIComponent(safeNext)}`);
  }
  return session;
}

export async function requireStaffRole(
  allowedRoles?: readonly StaffRole[],
  redirectPath = "/admin"
): Promise<SessionContext & { staffRole: StaffRole }> {
  const session = await requireUser(redirectPath);
  const authorized = isStaffRoleAuthorized(
    session.staffRole ? { role: session.staffRole, active: true } : null,
    allowedRoles
  );

  if (!authorized || !session.staffRole) {
    redirect("/account?error=forbidden");
  }

  return {
    ...session,
    staffRole: session.staffRole,
  };
}
