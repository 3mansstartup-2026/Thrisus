import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { PROMO_CODE_REGEX } from "@/lib/checkout/pricing";
import { getCartSnapshotForPage } from "@/lib/checkout/service";
import { validateCouponForCart } from "@/lib/offers/coupon-service";

export const dynamic = "force-dynamic";

const cartPromoRequestSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((val) => val.toUpperCase())
      .refine((val) => PROMO_CODE_REGEX.test(val), {
        message: "Enter a valid 3-32 character promo code.",
      }),
    paymentMethod: z.enum(["prepaid", "cod"]).optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_JSON", message: "Invalid JSON payload." } },
      { status: 400 }
    );
  }

  const parsed = cartPromoRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Invalid promo code.",
        },
      },
      { status: 400 }
    );
  }

  const [session, cart] = await Promise.all([
    getCurrentSessionContext().catch(() => null),
    getCartSnapshotForPage(),
  ]);

  if (cart.items.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: { code: "EMPTY_CART", message: "Add at least one piece to apply a promo." },
      },
      { status: 400 }
    );
  }

  const result = await validateCouponForCart({
    code: parsed.data.code,
    subtotalPaise: cart.subtotalPaise,
    paymentMethod: parsed.data.paymentMethod,
    userId: session?.user.id ?? null,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: { code: result.code, message: result.message } },
      { status: result.status }
    );
  }

  return NextResponse.json({ ok: true, coupon: result.coupon }, { status: 200 });
}
