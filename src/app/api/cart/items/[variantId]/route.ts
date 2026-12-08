import { NextResponse, type NextRequest } from "next/server";
import {
  applyCartCookies,
  CHECKOUT_RESPONSE_HEADERS,
  handleCheckoutApiError,
} from "@/lib/checkout/api-helpers";
import { removeCartItem, updateCartItemQuantity } from "@/lib/checkout/service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ variantId: string }> }
) {
  const { variantId } = await context.params;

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
    const { cart, cookiesToSet, cookiesToClear } = await updateCartItemQuantity(
      variantId,
      body
    );
    const res = NextResponse.json(
      { ok: true, cart },
      { status: 200, headers: CHECKOUT_RESPONSE_HEADERS }
    );
    return applyCartCookies(res, request, cookiesToSet, cookiesToClear);
  } catch (err) {
    return handleCheckoutApiError(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ variantId: string }> }
) {
  const { variantId } = await context.params;

  try {
    const { cart, cookiesToSet, cookiesToClear } = await removeCartItem(variantId);
    const res = NextResponse.json(
      { ok: true, cart },
      { status: 200, headers: CHECKOUT_RESPONSE_HEADERS }
    );
    return applyCartCookies(res, request, cookiesToSet, cookiesToClear);
  } catch (err) {
    return handleCheckoutApiError(err);
  }
}
