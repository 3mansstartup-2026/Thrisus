import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";
import {
  AdminOrderOperationsError,
  performAdminOrderAction,
} from "@/lib/admin/order-operations-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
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
          message: "Your role does not permit order management actions.",
        },
      },
      { status: 403, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const { orderId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Request body must be valid JSON.",
        },
      },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();

  try {
    const res = await performAdminOrderAction({
      session: auth.session,
      orderId,
      rawInput: body,
      requestId,
    });
    return NextResponse.json(
      {
        ok: true,
        applied: res.applied,
        disposition: res.disposition,
        order: res.order,
      },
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
          message: "Unable to process order operation.",
        },
      },
      { status: 500, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}
