import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { recordAdminAuditEvent } from "@/lib/admin/audit";
import { handleAdminCatalogError } from "@/lib/admin/api-errors";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";
import { getAdminOrderDetailForStaff } from "@/lib/admin/order-operations-service";
import { sendOrderLifecycleAlert } from "@/lib/notifications/order-alerts";

export const dynamic = "force-dynamic";

const notifyBodySchema = z
  .object({
    event: z
      .enum(["confirmed", "dispatched", "out_for_delivery"])
      .default("dispatched"),
  })
  .strict();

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
      { ok: false, error: { code: "FORBIDDEN", message: "Order access denied." } },
      { status: 403, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const { orderId } = await context.params;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = notifyBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_BODY", message: "Invalid alert event." } },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  try {
    const order = await getAdminOrderDetailForStaff({
      session: auth.session,
      orderId,
    });

    const alertResult = await sendOrderLifecycleAlert({
      event: parsed.data.event,
      orderNumber: order.orderNumber,
      phone: order.deliveryAddress.phone,
      customerName: order.deliveryAddress.recipientName,
      awbNumber: order.shipment?.awbNumber ?? null,
      courierName: order.shipment?.courierName ?? null,
      trackingUrl: order.shipment?.trackingUrl ?? null,
    });

    await recordAdminAuditEvent({
      session: auth.session,
      action: "order.sms_notified",
      targetType: "order",
      targetId: order.orderId,
      summary: {
        orderNumber: order.orderNumber,
        event: parsed.data.event,
        deliveryStatus: alertResult.status,
      },
    });

    return NextResponse.json(
      { ok: true, deliveryStatus: alertResult.status },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}
