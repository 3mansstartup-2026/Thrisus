import { NextResponse } from "next/server";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";
import { handleShippingApiError } from "@/lib/shipping/api-helpers";
import { listAdminShippingOverview } from "@/lib/shipping/service";

export const dynamic = "force-dynamic";

const ALLOWED_SHIPPING_VIEW_ROLES = new Set(["owner", "fulfillment", "support"]);

export async function GET() {
  const auth = await requireAdminApiAccess("orders_read");
  if (!auth.ok) {
    return auth.response;
  }

  if (!ALLOWED_SHIPPING_VIEW_ROLES.has(auth.session.staffRole)) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "FORBIDDEN",
          message: "Your role does not have access to shipment fulfilment exceptions.",
        },
      },
      { status: 403, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  try {
    const overview = await listAdminShippingOverview();
    return NextResponse.json(
      { ok: true, overview },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleShippingApiError(err, { adminHeaders: true });
  }
}
