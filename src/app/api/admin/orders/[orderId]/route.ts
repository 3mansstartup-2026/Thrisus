import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";
import {
  AdminOrderOperationsError,
  getAdminOrderDetailForStaff,
} from "@/lib/admin/order-operations-service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  const auth = await requireAdminApiAccess("orders_read");
  if (!auth.ok) {
    return auth.response;
  }

  if (!canRoleAccessAdminOrders(auth.session.staffRole)) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "FORBIDDEN",
          message: "Your role does not permit viewing order details.",
        },
      },
      { status: 403, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const { orderId } = await context.params;

  try {
    const order = await getAdminOrderDetailForStaff({
      session: auth.session,
      orderId,
    });
    return NextResponse.json(
      { ok: true, order },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    if (err instanceof AdminOrderOperationsError) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: err.code, message: err.message },
        },
        { status: err.status, headers: ADMIN_RESPONSE_HEADERS }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "UNAVAILABLE",
          message: "Unable to load order details.",
        },
      },
      { status: 500, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}
