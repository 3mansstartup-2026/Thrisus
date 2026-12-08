import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { CheckoutServiceError, type CookieMutation } from "./service";

export const CHECKOUT_RESPONSE_HEADERS = {
  "Cache-Control": "no-store",
} as const;

export function applyCartCookies(
  response: NextResponse,
  request: NextRequest,
  cookiesToSet: readonly CookieMutation[],
  cookiesToClear: readonly string[] = []
): NextResponse {
  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  for (const cookie of cookiesToSet) {
    response.cookies.set(cookie.name, cookie.value, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: cookie.maxAge,
      secure: isHttps,
    });
  }

  for (const cookieName of cookiesToClear) {
    response.cookies.set(cookieName, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
      secure: isHttps,
    });
  }

  return response;
}

export function handleCheckoutApiError(err: unknown): NextResponse {
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    const fieldPath = firstIssue?.path?.join(".") || undefined;
    const message =
      firstIssue?.code === "unrecognized_keys"
        ? "Client-supplied price, discount, shipping, or stock overrides are rejected."
        : firstIssue?.message ?? "Invalid checkout input.";

    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message,
          ...(fieldPath ? { field: fieldPath } : {}),
        },
      },
      { status: 400, headers: CHECKOUT_RESPONSE_HEADERS }
    );
  }

  if (err instanceof CheckoutServiceError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
          ...(err.field ? { field: err.field } : {}),
        },
      },
      { status: err.status, headers: CHECKOUT_RESPONSE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "CHECKOUT_UNAVAILABLE",
        message: "Unable to process cart or quote right now.",
      },
    },
    { status: 500, headers: CHECKOUT_RESPONSE_HEADERS }
  );
}
