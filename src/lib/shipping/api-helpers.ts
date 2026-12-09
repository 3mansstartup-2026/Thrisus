import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ADMIN_RESPONSE_HEADERS } from "@/lib/admin/guards";
import { OrderServiceError } from "@/lib/orders/service";
import { ShippingServiceError } from "./service";

export const SHIPPING_PUBLIC_HEADERS = {
  "Cache-Control": "no-store",
} as const;

export function handleShippingApiError(
  err: unknown,
  options?: { adminHeaders?: boolean }
): NextResponse {
  const headers = options?.adminHeaders
    ? ADMIN_RESPONSE_HEADERS
    : SHIPPING_PUBLIC_HEADERS;

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: firstIssue?.message ?? "Invalid shipping request payload.",
        },
      },
      { status: 400, headers }
    );
  }

  if (err instanceof ShippingServiceError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
        },
      },
      { status: err.status, headers }
    );
  }

  if (err instanceof OrderServiceError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
        },
      },
      { status: err.status, headers }
    );
  }

  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "SHIPPING_PROCESSING_ERROR",
        message: "Unable to process shipping request right now.",
      },
    },
    { status: 500, headers }
  );
}
