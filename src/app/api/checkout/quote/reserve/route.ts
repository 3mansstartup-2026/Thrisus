import { NextResponse, type NextRequest } from "next/server";
import {
  applyCartCookies,
  CHECKOUT_RESPONSE_HEADERS,
  handleCheckoutApiError,
} from "@/lib/checkout/api-helpers";
import { reserveCheckoutQuoteInventory } from "@/lib/checkout/service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_BODY", message: "Invalid JSON payload." } },
      { status: 400, headers: CHECKOUT_RESPONSE_HEADERS }
    );
  }

  try {
    const { reservation, cookiesToSet } = await reserveCheckoutQuoteInventory(body);
    const res = NextResponse.json(
      { ok: true, reservation },
      { status: reservation.duplicate ? 200 : 201, headers: CHECKOUT_RESPONSE_HEADERS }
    );
    return applyCartCookies(res, request, cookiesToSet);
  } catch (err) {
    return handleCheckoutApiError(err);
  }
}
