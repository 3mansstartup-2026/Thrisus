import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_ACTIVITY_COOKIE_NAME,
  ADMIN_SESSION_TTL_SECONDS,
  isAdminIdleExpired,
  parseAdminActivityCookie,
} from "@/lib/admin/session-ttl";
import { buildSignInRedirectPath } from "@/lib/auth/redirects";
import { getPublicSupabaseEnv, hasPublicSupabaseEnv } from "@/lib/env.public";
import type { Database } from "@/types/database.types";

const PROTECTED_PREFIXES = ["/account", "/admin"] as const;

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

function isAdminRoute(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function isAdminPath(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/api/admin" ||
    pathname.startsWith("/api/admin/")
  );
}

function applyAdminHeaders(response: NextResponse, pathname: string): NextResponse {
  if (isAdminPath(pathname)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "no-store");
  }
  return response;
}

function hasSupabaseSessionCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token"));
}

/**
 * Edge middleware refreshes Supabase SSR cookies on page navigation and provides a
 * convenience redirect for protected paths when unauthenticated.
 * API routes authenticate inside their own handlers, avoiding duplicate getUser() round-trips
 * and refresh-token rotation races in proxy.ts.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request,
  });

  const pathname = request.nextUrl.pathname;

  // API routes enforce auth/RBAC inside their own handlers; avoid redundant getUser() here.
  if (isApiPath(pathname)) {
    return applyAdminHeaders(response, pathname);
  }

  if (!hasPublicSupabaseEnv() || !hasSupabaseSessionCookie(request)) {
    if (isProtectedPath(pathname)) {
      const target = buildSignInRedirectPath(pathname);
      return applyAdminHeaders(
        NextResponse.redirect(new URL(target, request.url)),
        pathname
      );
    }
    return applyAdminHeaders(response, pathname);
  }

  // Enforce 30-minute admin idle TTL on /admin page navigations when activity cookie is present.
  if (isAdminRoute(pathname)) {
    const lastActiveMs = parseAdminActivityCookie(
      request.cookies.get(ADMIN_ACTIVITY_COOKIE_NAME)?.value
    );
    if (isAdminIdleExpired(lastActiveMs)) {
      const target = buildSignInRedirectPath(pathname, "session_expired");
      const expiredRes = NextResponse.redirect(new URL(target, request.url));
      expiredRes.cookies.set(ADMIN_ACTIVITY_COOKIE_NAME, "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
      return applyAdminHeaders(expiredRes, pathname);
    }
  }

  const { supabaseUrl, supabasePublishableKey } = getPublicSupabaseEnv();

  const supabase = createServerClient<Database>(
    supabaseUrl,
    supabasePublishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({
            request,
          });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isProtectedPath(pathname)) {
    const reason = hasSupabaseSessionCookie(request)
      ? "session_expired"
      : undefined;
    const target = buildSignInRedirectPath(pathname, reason);
    return applyAdminHeaders(
      NextResponse.redirect(new URL(target, request.url)),
      pathname
    );
  }

  if (user && isAdminRoute(pathname)) {
    response.cookies.set(ADMIN_ACTIVITY_COOKIE_NAME, String(Date.now()), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: request.nextUrl.protocol === "https:",
      maxAge: ADMIN_SESSION_TTL_SECONDS,
    });
  }

  return applyAdminHeaders(response, pathname);
}

export const config = {
  matcher: [
    "/((?!_next/|favicon.ico|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff|woff2|ico)$).*)",
  ],
};
