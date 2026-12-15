import "server-only";
import { recordAdminAuditEvent } from "@/lib/admin/audit";
import type { AuthorizedAdminSession } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { redactAuditSummary } from "@/lib/admin/redaction";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { getShiprocketServerEnv } from "@/lib/env.server";
import type { OrderState, PaymentState } from "@/lib/orders/state-machine";
import { sendOrderLifecycleAlert } from "@/lib/notifications/order-alerts";
import { redactShiprocketDiagnostic } from "@/lib/shipping/shiprocket-schemas";
import type { ShipmentEventSource } from "@/lib/shipping/types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { OrderRow } from "@/types/database.types";
import {
  ADMIN_ORDER_UUID_REGEX,
  adminOrderActionRequestSchema,
  adminOrderListQuerySchema,
  canRoleAccessAdminOrders,
  canRolePerformAdminOrderAction,
  maskPhoneForSearchList,
  maskRecipientForSearchList,
  sanitizeOrderSearchToken,
  type AdminOrderDetailDTO,
  type AdminOrderListItemDTO,
  type AdminOrderListQueryInput,
  type AdminOrderListResultDTO,
} from "./order-operations-schemas";

export type AdminOrderOperationsErrorCode =
  | "VALIDATION_ERROR"
  | "FORBIDDEN"
  | "ORDER_NOT_FOUND"
  | "INVALID_STATE_TRANSITION"
  | "CANCELLATION_NOT_ALLOWED_IN_STATE"
  | "SHIPMENT_ALREADY_DISPATCHED"
  | "PAYMENT_NOT_CAPTURED"
  | "UNAVAILABLE";

export class AdminOrderOperationsError extends Error {
  constructor(
    public readonly code: AdminOrderOperationsErrorCode,
    message: string,
    public readonly status: number = 400
  ) {
    super(message);
    this.name = "AdminOrderOperationsError";
  }
}

function extractAddressFields(raw: unknown, fallbackPostalCode: string) {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    recipientName:
      typeof obj.recipientName === "string" ? obj.recipientName : "Customer",
    phone: typeof obj.phone === "string" ? obj.phone : "",
    line1: typeof obj.line1 === "string" ? obj.line1 : "",
    line2: typeof obj.line2 === "string" ? obj.line2 : null,
    city: typeof obj.city === "string" ? obj.city : "",
    state: typeof obj.state === "string" ? obj.state : "",
    postalCode:
      typeof obj.postalCode === "string" ? obj.postalCode : fallbackPostalCode,
    country: "IN" as const,
  };
}

function mapActionRpcError(message: string, code?: string): AdminOrderOperationsError {
  if (code === "42501" || message.includes("FORBIDDEN")) {
    return new AdminOrderOperationsError(
      "FORBIDDEN",
      "Your staff role does not permit this order operation.",
      403
    );
  }
  if (code === "P0002" || message.includes("ORDER_NOT_FOUND")) {
    return new AdminOrderOperationsError("ORDER_NOT_FOUND", "Order not found.", 404);
  }
  if (message.includes("INVALID_STATE_TRANSITION")) {
    return new AdminOrderOperationsError(
      "INVALID_STATE_TRANSITION",
      "Current order state cannot transition to the requested state.",
      409
    );
  }
  if (message.includes("CANCELLATION_NOT_ALLOWED_IN_STATE")) {
    return new AdminOrderOperationsError(
      "CANCELLATION_NOT_ALLOWED_IN_STATE",
      "Orders in shipped, delivered, cancelled, or refunded states cannot be cancelled directly.",
      409
    );
  }
  if (message.includes("SHIPMENT_ALREADY_DISPATCHED")) {
    return new AdminOrderOperationsError(
      "SHIPMENT_ALREADY_DISPATCHED",
      "Courier pickup or transit is already active; manage return through Shiprocket RTO instead of cancelling.",
      409
    );
  }
  if (message.includes("PAYMENT_NOT_CAPTURED")) {
    return new AdminOrderOperationsError(
      "PAYMENT_NOT_CAPTURED",
      "Prepaid payment must be captured before moving to fulfilment processing.",
      409
    );
  }
  if (message.includes("VALIDATION_ERROR")) {
    return new AdminOrderOperationsError(
      "VALIDATION_ERROR",
      redactShiprocketDiagnostic(
        message.replace(/^VALIDATION_ERROR:\s*/i, ""),
        "Validation error applying order action."
      ),
      400
    );
  }
  return new AdminOrderOperationsError(
    "UNAVAILABLE",
    "Unable to apply order operation right now.",
    503
  );
}

export async function listAdminOrdersForStaff(params: {
  session: AuthorizedAdminSession;
  rawQuery: Record<string, unknown>;
}): Promise<AdminOrderListResultDTO> {
  if (!canRoleAccessAdminOrders(params.session.staffRole)) {
    throw new AdminOrderOperationsError(
      "FORBIDDEN",
      "Your staff role cannot browse customer orders and delivery snapshots.",
      403
    );
  }

  const parsed = adminOrderListQuerySchema.safeParse(params.rawQuery);
  if (!parsed.success) {
    throw new AdminOrderOperationsError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid order search filters.",
      400
    );
  }
  const q: AdminOrderListQueryInput = parsed.data;

  if (!hasPublicSupabaseEnv()) {
    return {
      isPreviewMode: true,
      page: q.page,
      pageSize: q.pageSize,
      totalCount: 0,
      totalPages: 0,
      orders: [],
    };
  }

  const admin = createSupabaseAdminClient();

  // Optional shipmentStatus pre-filter without loading full database
  let matchedOrderIdsByShipment: string[] | null = null;
  let unassignedExcludedOrderIds: string[] = [];

  if (q.shipmentStatus === "unassigned") {
    const { data: allShipOrderIds, error: shipIdsErr } = await admin
      .from("shipments")
      .select("order_id")
      .limit(500);

    if (shipIdsErr) {
      throw new AdminOrderOperationsError(
        "UNAVAILABLE",
        "Unable to filter unassigned shipments.",
        503
      );
    }
    unassignedExcludedOrderIds = (allShipOrderIds ?? []).map((r) => r.order_id);
  } else if (q.shipmentStatus) {
    const { data: shipMatches, error: shipErr } = await admin
      .from("shipments")
      .select("order_id")
      .eq("status", q.shipmentStatus)
      .limit(500);

    if (shipErr) {
      throw new AdminOrderOperationsError(
        "UNAVAILABLE",
        "Unable to filter shipments by status.",
        503
      );
    }
    matchedOrderIdsByShipment = (shipMatches ?? []).map((r) => r.order_id);
    if (matchedOrderIdsByShipment.length === 0) {
      return {
        isPreviewMode: false,
        page: q.page,
        pageSize: q.pageSize,
        totalCount: 0,
        totalPages: 0,
        orders: [],
      };
    }
  }

  let query = admin
    .from("orders")
    .select(
      "id, order_number, created_at, updated_at, status, payment_method, payment_status, total_paise, currency, postal_code, address_snapshot, user_id, needs_reconciliation, reconciliation_reason",
      { count: "exact" }
    );

  if (q.orderStatus) {
    query = query.eq("status", q.orderStatus);
  }
  if (q.paymentStatus) {
    query = query.eq("payment_status", q.paymentStatus);
  }
  if (q.paymentMethod) {
    query = query.eq("payment_method", q.paymentMethod);
  }
  if (q.reconciliationOnly === "true") {
    query = query.eq("needs_reconciliation", true);
  }
  if (q.dateFrom) {
    query = query.gte("created_at", `${q.dateFrom}T00:00:00.000Z`);
  }
  if (q.dateTo) {
    query = query.lte("created_at", `${q.dateTo}T23:59:59.999Z`);
  }
  if (matchedOrderIdsByShipment) {
    query = query.in("id", matchedOrderIdsByShipment);
  } else if (
    q.shipmentStatus === "unassigned" &&
    unassignedExcludedOrderIds.length > 0
  ) {
    query = query.not("id", "in", `(${unassignedExcludedOrderIds.join(",")})`);
  }

  const safeToken = sanitizeOrderSearchToken(q.q);
  if (safeToken.length > 0) {
    const digitsOnly = safeToken.replace(/\D/g, "");
    if (q.searchField === "order_number") {
      query = query.ilike("order_number", `%${safeToken}%`);
    } else if (q.searchField === "postal_code") {
      query = query.eq("postal_code", safeToken);
    } else if (q.searchField === "phone_last4") {
      if (digitsOnly.length < 4) {
        throw new AdminOrderOperationsError(
          "VALIDATION_ERROR",
          "Enter at least 4 digits when looking up orders by phone number.",
          400
        );
      }
      query = query.or(`address_snapshot->>phone.ilike.%${digitsOnly}`);
    } else {
      // Auto search across order number, exact 6-digit PIN, or 4-10 digit phone suffix
      if (/^[1-9]\d{5}$/.test(safeToken)) {
        query = query.or(
          `order_number.ilike.%${safeToken}%,postal_code.eq.${safeToken}`
        );
      } else if (/^\d{4,10}$/.test(digitsOnly) && digitsOnly === safeToken) {
        query = query.or(
          `order_number.ilike.%${safeToken}%,address_snapshot->>phone.ilike.%${digitsOnly}`
        );
      } else {
        query = query.ilike("order_number", `%${safeToken}%`);
      }
    }
  }

  const offset = (q.page - 1) * q.pageSize;
  query = query
    .order(q.sortBy, { ascending: q.sortDir === "asc" })
    .range(offset, offset + q.pageSize - 1);

  const { data: orderRows, count, error } = await query;

  if (error) {
    throw new AdminOrderOperationsError(
      "UNAVAILABLE",
      "Unable to load admin orders list.",
      503
    );
  }

  const rows = (orderRows ?? []) as Array<
    Pick<
      OrderRow,
      | "id"
      | "order_number"
      | "created_at"
      | "updated_at"
      | "status"
      | "payment_method"
      | "payment_status"
      | "total_paise"
      | "currency"
      | "postal_code"
      | "address_snapshot"
      | "user_id"
      | "needs_reconciliation"
      | "reconciliation_reason"
    >
  >;

  const orderIds = rows.map((r) => r.id);
  const qtyByOrder = new Map<string, number>();
  const shipByOrder = new Map<
    string,
    {
      status: AdminOrderListItemDTO["shipmentStatus"];
      awbNumber: string | null;
      courierName: string | null;
      codReconciliationStatus: AdminOrderListItemDTO["codReconciliationStatus"];
    }
  >();

  if (orderIds.length > 0) {
    const [itemsRes, shipsRes] = await Promise.all([
      admin
        .from("order_items")
        .select("order_id, quantity")
        .in("order_id", orderIds),
      admin
        .from("shipments")
        .select(
          "order_id, status, awb_number, courier_name, cod_reconciliation_status"
        )
        .in("order_id", orderIds),
    ]);

    for (const item of itemsRes.data ?? []) {
      qtyByOrder.set(
        item.order_id,
        (qtyByOrder.get(item.order_id) ?? 0) + item.quantity
      );
    }

    for (const s of shipsRes.data ?? []) {
      shipByOrder.set(s.order_id, {
        status: s.status,
        awbNumber: s.awb_number,
        courierName: s.courier_name,
        codReconciliationStatus: s.cod_reconciliation_status,
      });
    }
  }

  const orders: AdminOrderListItemDTO[] = rows.map((row) => {
    const addr = extractAddressFields(row.address_snapshot, row.postal_code);
    const ship = shipByOrder.get(row.id);
    return {
      orderId: row.id,
      orderNumber: row.order_number,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      orderStatus: row.status as OrderState,
      paymentMethod: row.payment_method,
      paymentStatus: row.payment_status as PaymentState,
      totalPaise: row.total_paise,
      currency: "INR",
      postalCode: row.postal_code,
      city: addr.city,
      state: addr.state,
      maskedRecipient: maskRecipientForSearchList(addr.recipientName),
      maskedPhone: maskPhoneForSearchList(addr.phone),
      customerType: row.user_id ? "registered" : "guest",
      itemCount: qtyByOrder.get(row.id) ?? 0,
      needsReconciliation: row.needs_reconciliation,
      reconciliationReason: row.reconciliation_reason,
      shipmentStatus: ship?.status ?? null,
      awbNumber: ship?.awbNumber ?? null,
      courierName: ship?.courierName ?? null,
      codReconciliationStatus: ship?.codReconciliationStatus ?? null,
    };
  });

  const totalCount = count ?? orders.length;
  const totalPages = totalCount > 0 ? Math.ceil(totalCount / q.pageSize) : 0;

  return {
    isPreviewMode: false,
    page: q.page,
    pageSize: q.pageSize,
    totalCount,
    totalPages,
    orders,
  };
}

export async function getAdminOrderDetailForStaff(params: {
  session: AuthorizedAdminSession;
  orderId: string;
}): Promise<AdminOrderDetailDTO> {
  if (!canRoleAccessAdminOrders(params.session.staffRole)) {
    throw new AdminOrderOperationsError(
      "FORBIDDEN",
      "Your staff role does not have permission to inspect order details.",
      403
    );
  }

  if (!ADMIN_ORDER_UUID_REGEX.test(params.orderId)) {
    throw new AdminOrderOperationsError(
      "VALIDATION_ERROR",
      "Invalid order identifier.",
      400
    );
  }

  if (!hasPublicSupabaseEnv()) {
    throw new AdminOrderOperationsError(
      "ORDER_NOT_FOUND",
      "Live database order details are unavailable in Preview Storefront Mode.",
      404
    );
  }

  const admin = createSupabaseAdminClient();
  const [
    orderRes,
    itemsRes,
    paymentsRes,
    refundsRes,
    historyRes,
    shipmentRes,
    shipEventsRes,
  ] = await Promise.all([
    admin.from("orders").select("*").eq("id", params.orderId).maybeSingle(),
    admin
      .from("order_items")
      .select("*")
      .eq("order_id", params.orderId)
      .order("created_at", { ascending: true }),
    admin
      .from("payments")
      .select("*")
      .eq("order_id", params.orderId)
      .order("attempt_number", { ascending: false }),
    admin
      .from("refunds")
      .select("*")
      .eq("order_id", params.orderId)
      .order("created_at", { ascending: false }),
    admin
      .from("order_status_history")
      .select("*")
      .eq("order_id", params.orderId)
      .order("created_at", { ascending: true }),
    admin
      .from("shipments")
      .select("*")
      .eq("order_id", params.orderId)
      .maybeSingle(),
    admin
      .from("shipment_events")
      .select("*")
      .eq("order_id", params.orderId)
      .order("created_at", { ascending: true }),
  ]);

  if (orderRes.error || !orderRes.data) {
    throw new AdminOrderOperationsError("ORDER_NOT_FOUND", "Order not found.", 404);
  }

  const o = orderRes.data;
  const ship = shipmentRes.data ?? null;

  let customerEmail: string | null = null;
  if (o.user_id) {
    try {
      const userRes = await admin.auth.admin.getUserById(o.user_id);
      customerEmail = userRes.data?.user?.email ?? null;
    } catch {
      customerEmail = null;
    }
  }

  const targetIds = ship ? [o.id, ship.id] : [o.id];
  const { data: auditRows } = await admin
    .from("audit_log")
    .select(
      "id, actor_role, action, target_type, target_id, request_id, summary, created_at"
    )
    .in("target_id", targetIds)
    .order("created_at", { ascending: false })
    .limit(30);

  const addr = extractAddressFields(o.address_snapshot, o.postal_code);
  const shiprocketEnv = getShiprocketServerEnv();
  const role = params.session.staffRole;

  return {
    orderId: o.id,
    orderNumber: o.order_number,
    quoteId: o.quote_id,
    customerType: o.user_id ? "registered" : "guest",
    customerEmail,
    paymentMethod: o.payment_method,
    orderStatus: o.status as OrderState,
    paymentStatus: o.payment_status as PaymentState,
    currency: "INR",
    subtotalPaise: o.subtotal_paise,
    discountPaise: o.discount_paise,
    shippingPaise: o.shipping_paise,
    codFeePaise: o.cod_fee_paise,
    taxPaise: o.tax_paise,
    totalPaise: o.total_paise,
    promoCode: o.promo_code,
    needsReconciliation: o.needs_reconciliation,
    reconciliationReason: o.reconciliation_reason,
    codVerifiedAt: o.cod_verified_at,
    confirmedAt: o.confirmed_at,
    cancelledAt: o.cancelled_at,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    deliveryAddress: addr,
    items: (itemsRes.data ?? []).map((item) => ({
      id: item.id,
      productId: item.product_id,
      variantId: item.variant_id,
      sku: item.sku,
      productSlug: item.product_slug,
      productTitle: item.product_title,
      sizeLabel: item.size_label,
      colorLabel: item.color_label,
      unitPricePaise: item.unit_price_paise,
      mrpPaise: item.mrp_paise,
      quantity: item.quantity,
      lineTotalPaise: item.line_total_paise,
    })),
    payments: (paymentsRes.data ?? []).map((p) => ({
      id: p.id,
      provider: p.provider === "cod" ? "cod" : "razorpay",
      providerOrderId: p.provider_order_id,
      providerPaymentId: p.provider_payment_id,
      amountPaise: p.amount_paise,
      currency: "INR",
      status: p.status as PaymentState,
      attemptNumber: p.attempt_number,
      signatureVerified: p.signature_verified,
      paymentMethodType: p.payment_method_type,
      safeErrorCode: p.safe_error_code,
      safeErrorMessage: p.safe_error_message,
      authorizedAt: p.authorized_at,
      capturedAt: p.captured_at,
      failedAt: p.failed_at,
      createdAt: p.created_at,
    })),
    refunds: (refundsRes.data ?? []).map((r) => ({
      id: r.id,
      paymentId: r.payment_id,
      provider: r.provider === "manual_cod" ? "manual_cod" : "razorpay",
      providerRefundId: r.provider_refund_id,
      amountPaise: r.amount_paise,
      currency: "INR",
      status: r.status,
      reason: r.reason,
      processedAt: r.processed_at,
      createdAt: r.created_at,
    })),
    history: (historyRes.data ?? []).map((h) => ({
      id: h.id,
      fromStatus: h.from_status,
      toStatus: h.to_status,
      source: h.source,
      reasonCode: h.reason_code,
      note: h.note,
      isCustomerVisible: h.is_customer_visible,
      actorUserId: h.actor_user_id,
      createdAt: h.created_at,
    })),
    shipment: ship
      ? {
          shipmentId: ship.id,
          status: ship.status,
          providerOrderId: ship.provider_order_id,
          providerShipmentId: ship.provider_shipment_id,
          awbNumber: ship.awb_number,
          courierName: ship.courier_name,
          trackingUrl: ship.tracking_url,
          labelUrl: ship.label_url,
          providerStatusCode: ship.provider_status_code,
          providerStatusLabel: ship.provider_status_label,
          packageWeightGrams: ship.package_weight_grams,
          packageLengthCm: Number(ship.package_length_cm),
          packageBreadthCm: Number(ship.package_breadth_cm),
          packageHeightCm: Number(ship.package_height_cm),
          codExpectedPaise: ship.cod_expected_paise,
          codReportedPaise: ship.cod_reported_paise,
          codReconciliationStatus: ship.cod_reconciliation_status,
          attemptCount: ship.attempt_count,
          lastErrorCode: ship.last_error_code,
          lastErrorMessage: ship.last_error_message,
          needsReconciliation: ship.needs_reconciliation,
          reconciliationReason: ship.reconciliation_reason,
          latestEventAt: ship.latest_event_at,
          pickupScheduledAt: ship.pickup_scheduled_at,
          shippedAt: ship.shipped_at,
          deliveredAt: ship.delivered_at,
          updatedAt: ship.updated_at,
          events: (shipEventsRes.data ?? []).map((ev) => ({
            id: ev.id,
            source:
              ev.source === "dispatch" ||
              ev.source === "webhook" ||
              ev.source === "poll" ||
              ev.source === "admin_reconcile"
                ? (ev.source as ShipmentEventSource)
                : "webhook",
            providerStatusCode: ev.provider_status_code,
            providerStatusLabel: ev.provider_status_label,
            mappedStatus: ev.mapped_status,
            location: ev.location,
            activity: ev.activity,
            eventTimestamp: ev.event_timestamp,
            createdAt: ev.created_at,
          })),
        }
      : null,
    auditEvents: (auditRows ?? []).map((a) => ({
      id: a.id,
      actorRole: a.actor_role,
      action: a.action,
      targetType: a.target_type,
      targetId: a.target_id,
      requestId: a.request_id,
      summary:
        a.summary && typeof a.summary === "object" && !Array.isArray(a.summary)
          ? redactAuditSummary(a.summary as Record<string, unknown>)
          : {},
      createdAt: a.created_at,
    })),
    permissions: {
      canAdvanceProcessing: canRolePerformAdminOrderAction(
        role,
        "advance_processing"
      ),
      canDispatchShipment: hasAdminPermission(role, "orders_fulfill"),
      canAddNote: canRolePerformAdminOrderAction(role, "add_note"),
      canEscalateRefundOrCancel: canRolePerformAdminOrderAction(
        role,
        "escalate_refund_or_cancel"
      ),
      canCancelOrder: canRolePerformAdminOrderAction(role, "cancel_order"),
    },
    shiprocketConfigReady: Boolean(shiprocketEnv && shiprocketEnv.pickupLocation),
  };
}

export async function performAdminOrderAction(params: {
  session: AuthorizedAdminSession;
  orderId: string;
  rawInput: unknown;
  requestId: string;
}): Promise<{
  applied: boolean;
  disposition: string;
  order: AdminOrderDetailDTO;
}> {
  if (!ADMIN_ORDER_UUID_REGEX.test(params.orderId)) {
    throw new AdminOrderOperationsError(
      "VALIDATION_ERROR",
      "Invalid order identifier.",
      400
    );
  }

  const parsed = adminOrderActionRequestSchema.safeParse(params.rawInput);
  if (!parsed.success) {
    throw new AdminOrderOperationsError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid order action payload.",
      400
    );
  }
  const input = parsed.data;

  if (!canRolePerformAdminOrderAction(params.session.staffRole, input.action)) {
    throw new AdminOrderOperationsError(
      "FORBIDDEN",
      "Your staff role does not have permission for this order action.",
      403
    );
  }

  if (!hasPublicSupabaseEnv()) {
    throw new AdminOrderOperationsError(
      "UNAVAILABLE",
      "Order mutations require live Supabase persistence.",
      503
    );
  }

  const cleanNote = input.note
    ? redactShiprocketDiagnostic(input.note, "")
    : null;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("apply_admin_order_action_atomic", {
    p_order_id: params.orderId,
    p_action: input.action,
    p_actor_user_id: params.session.user.id,
    p_actor_role: params.session.staffRole,
    p_note: cleanNote,
  });

  if (error) {
    throw mapActionRpcError(error.message ?? "", error.code);
  }

  const result = Array.isArray(data) ? data[0] : data;
  if (!result?.order_id) {
    throw new AdminOrderOperationsError(
      "UNAVAILABLE",
      "Order action returned an empty result.",
      503
    );
  }

  await recordAdminAuditEvent({
    session: params.session,
    action: `order_${input.action}`,
    targetType: "order",
    targetId: params.orderId,
    requestId: params.requestId,
    summary: {
      previousStatus: result.previous_status,
      newStatus: result.new_status,
      disposition: result.disposition,
      needsReconciliation: result.needs_reconciliation,
      applied: result.applied,
    },
  });

  const refreshed = await getAdminOrderDetailForStaff({
    session: params.session,
    orderId: params.orderId,
  });

  if (input.action === "advance_processing" && result.applied) {
    void sendOrderLifecycleAlert({
      event: "confirmed",
      orderNumber: refreshed.orderNumber,
      phone: refreshed.deliveryAddress.phone,
      customerName: refreshed.deliveryAddress.recipientName,
      trackingUrl: refreshed.shipment?.trackingUrl ?? null,
    }).catch(() => undefined);
  }

  return {
    applied: Boolean(result.applied),
    disposition: result.disposition,
    order: refreshed,
  };
}
