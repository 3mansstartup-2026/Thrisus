import { NextResponse, type NextRequest } from "next/server";
import { getAdminCustomer360 } from "@/lib/admin/crm-service";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAccess("orders_read");
  if (!auth.ok) {
    return auth.response;
  }
  if (!canRoleAccessAdminOrders(auth.session.staffRole)) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Access denied." } },
      { status: 403, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const { id } = await context.params;
  const profile360 = await getAdminCustomer360(auth.session, id);
  if (!profile360) {
    return NextResponse.json(
      { ok: false, error: { code: "NOT_FOUND", message: "Customer not found." } },
      { status: 404, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  return NextResponse.json(
    { ok: true, profile360 },
    { status: 200, headers: ADMIN_RESPONSE_HEADERS }
  );
}
