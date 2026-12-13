import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";
import { adminCouponPatchSchema } from "@/lib/offers/coupon-schemas";
import { updateAdminCoupon } from "@/lib/offers/coupon-service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAccess("catalog_write");
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_JSON", message: "Invalid JSON payload." } },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const parsed = adminCouponPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Invalid coupon update.",
        },
      },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  try {
    const coupon = await updateAdminCoupon({
      session: auth.session,
      couponId: id,
      input: parsed.data,
    });
    return NextResponse.json(
      { ok: true, coupon },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "COUPON_UPDATE_FAILED",
          message: err instanceof Error ? err.message : "Unable to update coupon.",
        },
      },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}
