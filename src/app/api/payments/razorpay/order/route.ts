import { NextResponse, type NextRequest } from "next/server";
import { applyCartCookies } from "@/lib/checkout/api-helpers";
import {
  handleOrderApiError,
  ORDER_RESPONSE_HEADERS,
} from "@/lib/orders/api-helpers";
import { createOrResumeRazorpayOrder } from "@/lib/payments/razorpay";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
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
    const { checkoutOrder, cookiesToSet } =
      await createOrResumeRazorpayOrder(body);
    const res = NextResponse.json(
      { ok: true, razorpayOrder: checkoutOrder },
      { status: 200, headers: ORDER_RESPONSE_HEADERS }
    );
    return applyCartCookies(res, request, cookiesToSet);
  } catch (err) {
    return handleOrderApiError(err);
  }
}
