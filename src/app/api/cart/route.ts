import { NextResponse, type NextRequest } from "next/server";
import {
  applyCartCookies,
  CHECKOUT_RESPONSE_HEADERS,
  handleCheckoutApiError,
} from "@/lib/checkout/api-helpers";
import { clearCart, getCartWithCookies } from "@/lib/checkout/service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { cart, cookiesToSet, cookiesToClear } = await getCartWithCookies();
    const res = NextResponse.json(
      { ok: true, cart },
      { status: 200, headers: CHECKOUT_RESPONSE_HEADERS }
    );
    return applyCartCookies(res, request, cookiesToSet, cookiesToClear);
  } catch (err) {
    return handleCheckoutApiError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { cart, cookiesToSet, cookiesToClear } = await clearCart();
    const res = NextResponse.json(
      { ok: true, cart },
      { status: 200, headers: CHECKOUT_RESPONSE_HEADERS }
    );
    return applyCartCookies(res, request, cookiesToSet, cookiesToClear);
  } catch (err) {
    return handleCheckoutApiError(err);
  }
}
