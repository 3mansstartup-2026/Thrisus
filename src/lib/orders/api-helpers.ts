import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { logStructuredEvent } from "@/lib/observability/logger";
import { OrderServiceError } from "./service";

export const ORDER_RESPONSE_HEADERS = {
  "Cache-Control": "no-store",
} as const;

export function handleOrderApiError(err: unknown): NextResponse {
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    const fieldPath = firstIssue?.path?.join(".") || undefined;
    const message =
      firstIssue?.code === "unrecognized_keys"
        ? "Client-supplied totals, fees, discounts, or state overrides are rejected."
        : firstIssue?.message ?? "Invalid order or payment payload.";

    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message,
          ...(fieldPath ? { field: fieldPath } : {}),
        },
      },
      { status: 400, headers: ORDER_RESPONSE_HEADERS }
    );
  }

  if (err instanceof OrderServiceError) {
    if (err.status >= 500 || err.code === "PAYMENT_GATEWAY_ERROR") {
      logStructuredEvent({
        level: "error",
        event: "order.service_error",
        route: "/api/orders",
        provider: err.code.includes("PAYMENT") ? "razorpay" : "internal",
        status: err.status,
        safeErrorCode: err.code,
      });
    }
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
        },
      },
      { status: err.status, headers: ORDER_RESPONSE_HEADERS }
    );
  }

  logStructuredEvent({
    level: "error",
    event: "order.unhandled_error",
    route: "/api/orders",
    provider: "internal",
    status: 500,
    safeErrorCode: "ORDER_PROCESSING_ERROR",
  });

  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "ORDER_PROCESSING_ERROR",
        message: "Unable to process order or payment request right now.",
      },
    },
    { status: 500, headers: ORDER_RESPONSE_HEADERS }
  );
}
