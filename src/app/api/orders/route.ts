import { NextResponse, type NextRequest } from "next/server";
import { applyCartCookies } from "@/lib/checkout/api-helpers";
import {
  handleOrderApiError,
  ORDER_RESPONSE_HEADERS,
} from "@/lib/orders/api-helpers";
import {
  createOrderFromQuote,
  listAuthenticatedCustomerOrders,
} from "@/lib/orders/service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const orders = await listAuthenticatedCustomerOrders();
    return NextResponse.json(
      { ok: true, orders },
      { status: 200, headers: ORDER_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleOrderApiError(err);
  }
}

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
    const { order, duplicate, cookiesToSet, cookiesToClear } =
      await createOrderFromQuote(body);
    const res = NextResponse.json(
      { ok: true, order, duplicate },
      { status: duplicate ? 200 : 201, headers: ORDER_RESPONSE_HEADERS }
    );
    return applyCartCookies(res, request, cookiesToSet, cookiesToClear);
  } catch (err) {
    return handleOrderApiError(err);
  }
}
