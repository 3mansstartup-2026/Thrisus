import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { buildSignInRedirectPath } from "@/lib/auth/redirects";
import { getPublicSupabaseEnv, hasPublicSupabaseEnv } from "@/lib/env.public";
import type { Database } from "@/types/database.types";

const PROTECTED_PREFIXES = ["/account", "/admin"] as const;

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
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
 * Edge middleware refreshes Supabase SSR cookies on navigation and provides a
 * convenience redirect for protected paths when unauthenticated.
 * Real authorization is always enforced inside Server Components, Route Handlers,
 * Server Actions, and Supabase RLS policies.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request,
  });

  const pathname = request.nextUrl.pathname;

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

  if (!user && isProtectedPath(request.nextUrl.pathname)) {
    const reason = hasSupabaseSessionCookie(request)
      ? "session_expired"
      : undefined;
    const target = buildSignInRedirectPath(request.nextUrl.pathname, reason);
    return applyAdminHeaders(
      NextResponse.redirect(new URL(target, request.url)),
      request.nextUrl.pathname
    );
  }

  return applyAdminHeaders(response, request.nextUrl.pathname);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff|woff2|ico)$).*)",
  ],
};
