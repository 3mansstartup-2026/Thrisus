import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { getRazorpayServerEnv } from "@/lib/env.server";
import {
  handleOrderApiError,
  ORDER_RESPONSE_HEADERS,
} from "@/lib/orders/api-helpers";
import { OrderServiceError, readPreviewOrdersState } from "@/lib/orders/service";
import { generatePreviewRazorpayTestSignature } from "@/lib/payments/razorpay";

export const dynamic = "force-dynamic";

const previewSignSchema = z
  .object({
    orderId: z.string().trim().min(6).max(100),
    razorpayOrderId: z.string().trim().min(6).max(100),
    razorpayPaymentId: z.string().trim().min(6).max(100),
  })
  .strict();

export async function POST(request: NextRequest) {
  const appEnv = (process.env.APP_ENV ?? process.env.NEXT_PUBLIC_SITE_ENV ?? "local").trim();
  if (hasPublicSupabaseEnv() || Boolean(getRazorpayServerEnv()) || appEnv !== "local") {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "FORBIDDEN",
          message: "Preview payment signing is disabled in live environments.",
        },
      },
      { status: 403, headers: ORDER_RESPONSE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: { code: "INVALID_BODY", message: "Invalid JSON payload." },
      },
      { status: 400, headers: ORDER_RESPONSE_HEADERS }
    );
  }

  try {
    const input = previewSignSchema.parse(body);
    const state = await readPreviewOrdersState();
    const order = state.orders.find((o) => o.id === input.orderId);
    if (!order) {
      throw new OrderServiceError("ORDER_NOT_FOUND", "Order not found.", 404);
    }
    const matchesAttempt = order.payments.some(
      (p) => p.providerOrderId === input.razorpayOrderId
    );
    if (!matchesAttempt) {
      throw new OrderServiceError(
        "PROVIDER_ORDER_MISMATCH",
        "Razorpay order ID does not match preview order.",
        400
      );
    }

    const signature = await generatePreviewRazorpayTestSignature(
      input.razorpayOrderId,
      input.razorpayPaymentId
    );
    return NextResponse.json(
      { ok: true, razorpaySignature: signature },
      { status: 200, headers: ORDER_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleOrderApiError(err);
  }
}
