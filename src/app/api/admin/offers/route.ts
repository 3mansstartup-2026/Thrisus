import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";
import { adminCouponInputSchema } from "@/lib/offers/coupon-schemas";
import {
  createAdminCoupon,
  listAdminCouponsAndStats,
} from "@/lib/offers/coupon-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApiAccess("catalog_read");
  if (!auth.ok) {
    return auth.response;
  }

  const data = await listAdminCouponsAndStats();
  return NextResponse.json(
    { ok: true, ...data },
    { status: 200, headers: ADMIN_RESPONSE_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAccess("catalog_write");
  if (!auth.ok) {
    return auth.response;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_JSON", message: "Invalid JSON payload." } },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const parsed = adminCouponInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Invalid coupon input.",
        },
      },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  try {
    const coupon = await createAdminCoupon({
      session: auth.session,
      input: parsed.data,
    });
    return NextResponse.json(
      { ok: true, coupon },
      { status: 201, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "COUPON_CREATE_FAILED",
          message: err instanceof Error ? err.message : "Unable to create coupon.",
        },
      },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}
