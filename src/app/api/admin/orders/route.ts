import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";
import {
  AdminOrderOperationsError,
  listAdminOrdersForStaff,
} from "@/lib/admin/order-operations-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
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
          message: "Your role does not permit viewing customer orders.",
        },
      },
      { status: 403, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const sp = request.nextUrl.searchParams;
  const rawQuery: Record<string, unknown> = {};
  for (const [k, v] of sp.entries()) {
    if (v.trim() !== "") {
      rawQuery[k] = v;
    }
  }

  try {
    const result = await listAdminOrdersForStaff({
      session: auth.session,
      rawQuery,
    });
    return NextResponse.json(
      { ok: true, result },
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
          message: "Unable to load admin orders.",
        },
      },
      { status: 500, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}
