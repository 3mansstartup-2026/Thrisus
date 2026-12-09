import "server-only";
import { recordAdminAuditEvent } from "@/lib/admin/audit";
import type { AuthorizedAdminSession } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import {
  getCloudinaryServerEnv,
  getRazorpayServerEnv,
  getRazorpayWebhookSecret,
  getShiprocketServerEnv,
  getShiprocketWebhookSecret,
} from "@/lib/env.server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  logStructuredEvent,
  resolveRuntimeEnvironment,
  type StructuredLogEntry,
} from "./logger";
import {
  AWAITING_DISPATCH_SLA_HOURS,
  buildMonitoringAlerts,
  LOW_STOCK_ALERT_THRESHOLD,
  maskAwbLast4,
  scopeMonitoringSnapshotForRole,
  simulateAlertPayloadSchema,
  STALE_PENDING_PAYMENT_MINUTES,
  STALE_SHIPMENT_HOURS,
  UNRESOLVED_MONITORING_BLOCKERS,
  type IntegrationReadinessDTO,
  type LowStockVariantAlertDTO,
  type MonitoringSnapshotDTO,
  type MonitoringSummaryCardsDTO,
  type ProviderWebhookFailureDTO,
  type ShipmentExceptionSummaryDTO,
  type StaleOrderReconciliationItemDTO,
} from "./monitoring";

export type MonitoringServiceErrorCode =
  | "VALIDATION_ERROR"
  | "FORBIDDEN"
  | "SIMULATION_DISABLED_IN_PRODUCTION"
  | "UNAVAILABLE";

export class MonitoringServiceError extends Error {
  constructor(
    public readonly code: MonitoringServiceErrorCode,
    message: string,
    public readonly status: number = 400
  ) {
    super(message);
    this.name = "MonitoringServiceError";
  }
}

function checkBoolSafe(fn: () => boolean): boolean {
  try {
    return fn();
  } catch {
    return false;
  }
}

export function getIntegrationReadiness(): IntegrationReadinessDTO {
  return {
    supabaseConfigured: checkBoolSafe(() => hasPublicSupabaseEnv()),
    cloudinaryConfigured: checkBoolSafe(() => Boolean(getCloudinaryServerEnv())),
    razorpayConfigured: checkBoolSafe(() => Boolean(getRazorpayServerEnv())),
    razorpayWebhookConfigured: checkBoolSafe(() =>
      Boolean(getRazorpayWebhookSecret())
    ),
    shiprocketConfigured: checkBoolSafe(() => Boolean(getShiprocketServerEnv())),
    shiprocketWebhookConfigured: checkBoolSafe(() =>
      Boolean(getShiprocketWebhookSecret())
    ),
    alertDestinationConfigured: false,
  };
}

function isStaleCourierTracking(params: {
  status: string;
  latestEventAt: string | null;
  updatedAt: string;
  nowMs: number;
}): boolean {
  if (
    params.status !== "label_created" &&
    params.status !== "pickup_scheduled" &&
    params.status !== "in_transit"
  ) {
    return false;
  }
  const refIso = params.latestEventAt ?? params.updatedAt;
  const refMs = Date.parse(refIso);
  if (!Number.isFinite(refMs)) return false;
  return params.nowMs - refMs > STALE_SHIPMENT_HOURS * 60 * 60 * 1000;
}

export async function getAdminMonitoringSnapshot(
  session: AuthorizedAdminSession
): Promise<MonitoringSnapshotDTO> {
  if (!hasAdminPermission(session.staffRole, "admin_access")) {
    throw new MonitoringServiceError(
      "FORBIDDEN",
      "You do not have permission to view administrative monitoring.",
      403
    );
  }

  const nowMs = Date.now();
  const environment = resolveRuntimeEnvironment();
  const integrations = getIntegrationReadiness();

  const emptyCards: MonitoringSummaryCardsDTO = {
    ordersTodayCount: 0,
    paidOrdersTodayCount: 0,
    codOrdersTodayCount: 0,
    pendingPaymentsCount: 0,
    failedPaymentsCount: 0,
    stalePendingOrdersCount: 0,
    awaitingDispatchCount: 0,
    delayedDispatchSlaCount: 0,
    delayedShipmentsCount: 0,
    exceptionOrRtoShipmentsCount: 0,
    shipmentReconciliationCount: 0,
    failedWebhooksCount: 0,
    refundsAwaitingActionCount: 0,
    lowStockVariantsCount: 0,
    zeroStockVariantsCount: 0,
  };

  if (!integrations.supabaseConfigured) {
    const previewSnapshot: MonitoringSnapshotDTO = {
      generatedAt: new Date(nowMs).toISOString(),
      environment,
      isPreviewMode: true,
      role: session.staffRole,
      integrations,
      cards: emptyCards,
      alerts: buildMonitoringAlerts({ cards: emptyCards, integrations }),
      staleOrders: [],
      failedWebhooks: [],
      shipmentExceptions: [],
      lowStockVariants: [],
      pendingBlockers: UNRESOLVED_MONITORING_BLOCKERS,
    };
    return scopeMonitoringSnapshotForRole(previewSnapshot, session.staffRole);
  }

  const admin = createSupabaseAdminClient();

  // Always load catalog low/zero stock variants safely (permitted for all staff roles)
  const { data: invRows, error: invErr } = await admin
    .from("product_inventory")
    .select(
      "variant_id, stock_quantity, reserved_quantity, product_variants!inner(sku, active, products!inner(slug, title, status))"
    )
    .lte("stock_quantity", LOW_STOCK_ALERT_THRESHOLD)
    .order("stock_quantity", { ascending: true })
    .limit(40);

  if (invErr) {
    logStructuredEvent({
      level: "error",
      event: "monitoring.inventory_query_failed",
      route: "/api/admin/monitoring",
      provider: "supabase",
      safeErrorCode: "INVENTORY_MONITORING_UNAVAILABLE",
    });
  }

  const lowStockVariants: LowStockVariantAlertDTO[] = (invRows ?? []).map((row) => {
    const variantRel = row.product_variants as unknown as {
      sku?: string;
      products?: { slug?: string; title?: string };
    } | null;
    return {
      variantId: row.variant_id,
      sku: variantRel?.sku ?? "UNKNOWN",
      productSlug: variantRel?.products?.slug ?? "unknown",
      productTitle: variantRel?.products?.title ?? "Unnamed piece",
      stockQuantity: row.stock_quantity,
      reservedQuantity: row.reserved_quantity,
      availableQuantity: Math.max(0, row.stock_quantity - row.reserved_quantity),
    };
  });

  const zeroStockVariantsCount = lowStockVariants.filter(
    (v) => v.stockQuantity === 0
  ).length;
  const lowStockVariantsCount = lowStockVariants.filter(
    (v) => v.stockQuantity > 0 && v.stockQuantity <= LOW_STOCK_ALERT_THRESHOLD
  ).length;

  // Enforce T3.4/T4.1 strict data isolation: catalog_manager queries ONLY inventory
  if (session.staffRole === "catalog_manager") {
    const catCards: MonitoringSummaryCardsDTO = {
      ...emptyCards,
      lowStockVariantsCount,
      zeroStockVariantsCount,
    };
    const catSnapshot: MonitoringSnapshotDTO = {
      generatedAt: new Date(nowMs).toISOString(),
      environment,
      isPreviewMode: false,
      role: session.staffRole,
      integrations,
      cards: catCards,
      alerts: buildMonitoringAlerts({ cards: catCards, integrations }),
      staleOrders: [],
      failedWebhooks: [],
      shipmentExceptions: [],
      lowStockVariants,
      pendingBlockers: UNRESOLVED_MONITORING_BLOCKERS,
    };
    return scopeMonitoringSnapshotForRole(catSnapshot, session.staffRole);
  }

  const todayStartIso = new Date(
    Date.UTC(
      new Date(nowMs).getUTCFullYear(),
      new Date(nowMs).getUTCMonth(),
      new Date(nowMs).getUTCDate()
    )
  ).toISOString();

  const isFulfillment = session.staffRole === "fulfillment";

  const [ordersRes, shipmentsRes, webhooksRes, refundsRes] = await Promise.all([
    admin
      .from("orders")
      .select(
        "id, order_number, status, payment_method, payment_status, total_paise, needs_reconciliation, reconciliation_reason, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(200),
    admin
      .from("shipments")
      .select(
        "id, order_id, status, awb_number, needs_reconciliation, reconciliation_reason, cod_reconciliation_status, latest_event_at, updated_at"
      )
      .order("updated_at", { ascending: false })
      .limit(120),
    isFulfillment
      ? admin
          .from("webhook_events")
          .select(
            "id, provider, provider_event_id, event_type, processing_status, order_id, shipment_id, safe_error_code, attempt_count, received_at, processed_at"
          )
          .eq("provider", "shiprocket")
          .in("processing_status", [
            "failed",
            "reconciliation_required",
            "ignored_out_of_order",
          ])
          .order("received_at", { ascending: false })
          .limit(40)
      : admin
          .from("webhook_events")
          .select(
            "id, provider, provider_event_id, event_type, processing_status, order_id, shipment_id, safe_error_code, attempt_count, received_at, processed_at"
          )
          .in("processing_status", [
            "failed",
            "reconciliation_required",
            "ignored_out_of_order",
          ])
          .order("received_at", { ascending: false })
          .limit(40),
    isFulfillment
      ? Promise.resolve({ data: [], error: null })
      : admin
          .from("refunds")
          .select("id, order_id, status")
          .eq("status", "pending")
          .limit(50),
  ]);

  const orderRows = ordersRes.data ?? [];
  const shipmentRows = shipmentsRes.data ?? [];
  const webhookRows = webhooksRes.data ?? [];
  const pendingRefundRows = refundsRes.data ?? [];

  const orderById = new Map(orderRows.map((o) => [o.id, o]));
  const shipmentByOrderId = new Map(shipmentRows.map((s) => [s.order_id, s]));

  const ordersToday = orderRows.filter((o) => o.created_at >= todayStartIso);
  const ordersTodayCount = ordersToday.length;
  const paidOrdersTodayCount = ordersToday.filter(
    (o) => o.payment_method === "prepaid" && o.payment_status === "captured"
  ).length;
  const codOrdersTodayCount = ordersToday.filter(
    (o) => o.payment_method === "cod"
  ).length;

  const pendingPaymentsCount = orderRows.filter(
    (o) => o.status === "pending_payment"
  ).length;
  const failedPaymentsCount = orderRows.filter(
    (o) => o.status === "payment_failed"
  ).length;

  const staleOrders: StaleOrderReconciliationItemDTO[] = [];
  for (const o of orderRows) {
    const ageMs = Math.max(0, nowMs - Date.parse(o.created_at));
    const ageMinutes = Math.floor(ageMs / 60_000);
    const isStalePending =
      o.status === "pending_payment" &&
      ageMinutes >= STALE_PENDING_PAYMENT_MINUTES;
    if (isStalePending || o.needs_reconciliation) {
      staleOrders.push({
        orderId: o.id,
        orderNumber: o.order_number,
        status: o.status,
        paymentMethod: o.payment_method,
        paymentStatus: o.payment_status,
        totalPaise: o.total_paise,
        ageMinutes,
        needsReconciliation: o.needs_reconciliation,
        reconciliationReason: o.reconciliation_reason,
        createdAt: o.created_at,
      });
    }
  }

  let awaitingDispatchCount = 0;
  let delayedDispatchSlaCount = 0;
  for (const o of orderRows) {
    if (
      (o.status === "confirmed" || o.status === "processing") &&
      (o.payment_method === "cod" || o.payment_status === "captured")
    ) {
      const ship = shipmentByOrderId.get(o.id);
      if (!ship || ship.status === "not_created") {
        awaitingDispatchCount += 1;
        const ageHours = (nowMs - Date.parse(o.created_at)) / 3_600_000;
        if (Number.isFinite(ageHours) && ageHours >= AWAITING_DISPATCH_SLA_HOURS) {
          delayedDispatchSlaCount += 1;
        }
      }
    }
  }

  let delayedShipmentsCount = 0;
  let exceptionOrRtoShipmentsCount = 0;
  let shipmentReconciliationCount = 0;
  const shipmentExceptions: ShipmentExceptionSummaryDTO[] = [];

  for (const s of shipmentRows) {
    const stale = isStaleCourierTracking({
      status: s.status,
      latestEventAt: s.latest_event_at,
      updatedAt: s.updated_at,
      nowMs,
    });
    const isExceptionOrRto = s.status === "exception" || s.status === "rto";
    const isReconOrCod =
      s.needs_reconciliation ||
      s.cod_reconciliation_status === "mismatch" ||
      s.cod_reconciliation_status === "missing_collection";

    if (stale) delayedShipmentsCount += 1;
    if (isExceptionOrRto) exceptionOrRtoShipmentsCount += 1;
    if (isReconOrCod) shipmentReconciliationCount += 1;

    if (stale || isExceptionOrRto || isReconOrCod) {
      shipmentExceptions.push({
        shipmentId: s.id,
        orderId: s.order_id,
        orderNumber: orderById.get(s.order_id)?.order_number ?? "UNKNOWN",
        status: s.status,
        awbLast4: maskAwbLast4(s.awb_number),
        needsReconciliation: s.needs_reconciliation,
        reconciliationReason: s.reconciliation_reason,
        codReconciliationStatus: s.cod_reconciliation_status,
        staleTracking: stale,
        updatedAt: s.updated_at,
      });
    }
  }

  const failedWebhooks: ProviderWebhookFailureDTO[] = webhookRows.map((w) => ({
    id: w.id,
    provider: w.provider,
    providerEventId: w.provider_event_id,
    eventType: w.event_type,
    processingStatus: w.processing_status,
    orderId: w.order_id,
    shipmentId: w.shipment_id,
    safeErrorCode: w.safe_error_code,
    attemptCount: w.attempt_count,
    receivedAt: w.received_at,
    processedAt: w.processed_at,
  }));

  const cancelledRefundPendingOrderCount = orderRows.filter(
    (o) =>
      o.status === "cancelled" &&
      o.payment_method === "prepaid" &&
      o.payment_status === "captured"
  ).length;
  const refundsAwaitingActionCount = Math.max(
    pendingRefundRows.length,
    cancelledRefundPendingOrderCount
  );

  const cards: MonitoringSummaryCardsDTO = {
    ordersTodayCount,
    paidOrdersTodayCount,
    codOrdersTodayCount,
    pendingPaymentsCount,
    failedPaymentsCount,
    stalePendingOrdersCount: staleOrders.length,
    awaitingDispatchCount,
    delayedDispatchSlaCount,
    delayedShipmentsCount,
    exceptionOrRtoShipmentsCount,
    shipmentReconciliationCount,
    failedWebhooksCount: failedWebhooks.length,
    refundsAwaitingActionCount,
    lowStockVariantsCount,
    zeroStockVariantsCount,
  };

  const fullSnapshot: MonitoringSnapshotDTO = {
    generatedAt: new Date(nowMs).toISOString(),
    environment,
    isPreviewMode: false,
    role: session.staffRole,
    integrations,
    cards,
    alerts: buildMonitoringAlerts({ cards, integrations }),
    staleOrders: staleOrders.slice(0, 25),
    failedWebhooks: failedWebhooks.slice(0, 25),
    shipmentExceptions: shipmentExceptions.slice(0, 25),
    lowStockVariants,
    pendingBlockers: UNRESOLVED_MONITORING_BLOCKERS,
  };

  return scopeMonitoringSnapshotForRole(fullSnapshot, session.staffRole);
}

export async function simulateStagingMonitoringEvent(params: {
  session: AuthorizedAdminSession;
  rawInput: unknown;
  requestId: string;
}): Promise<{
  scenario: string;
  environment: string;
  emittedLog: StructuredLogEntry;
  canaryRedacted: boolean;
  auditRecorded: boolean;
}> {
  if (!hasAdminPermission(params.session.staffRole, "manage_staff")) {
    throw new MonitoringServiceError(
      "FORBIDDEN",
      "Only Owner staff may trigger staging monitoring simulations.",
      403
    );
  }

  const envName = resolveRuntimeEnvironment();
  if (envName === "production") {
    throw new MonitoringServiceError(
      "SIMULATION_DISABLED_IN_PRODUCTION",
      "Synthetic monitoring simulation is disabled in production.",
      403
    );
  }

  const parsed = simulateAlertPayloadSchema.parse(params.rawInput);

  // Synthetic PII/secret canary strings to verify scrubber defense on emitted log output
  const syntheticCanaryEmail = "canary-shopper@example.com";
  const syntheticCanaryPhone = "+919876543210";
  const syntheticCanaryToken = "rzp_test_canarySecret123456";

  const emittedLog = logStructuredEvent({
    level: parsed.scenario === "staging_error" ? "error" : "warn",
    event: `monitoring.synthetic_${parsed.scenario}`,
    route: "/api/admin/monitoring/simulate",
    requestId: params.requestId,
    environment: envName,
    provider:
      parsed.scenario === "duplicate_webhook"
        ? "razorpay"
        : parsed.scenario === "provider_timeout"
        ? "shiprocket"
        : "cloudflare",
    status: parsed.scenario === "provider_timeout" ? 504 : 500,
    safeErrorCode: `SYNTHETIC_${parsed.scenario.toUpperCase()}`,
    meta: {
      note: parsed.note ?? "Approved staging observability verification",
      canaryText: `Notify ${syntheticCanaryEmail} or ${syntheticCanaryPhone} token ${syntheticCanaryToken}`,
      email: syntheticCanaryEmail,
      phone: syntheticCanaryPhone,
      secret: syntheticCanaryToken,
    },
  });

  const serialized = JSON.stringify(emittedLog);
  const canaryRedacted =
    !serialized.includes(syntheticCanaryEmail) &&
    !serialized.includes("9876543210") &&
    !serialized.includes(syntheticCanaryToken);

  let auditRecorded = false;
  if (hasPublicSupabaseEnv()) {
    await recordAdminAuditEvent({
      session: params.session,
      action: "monitoring_staging_simulation",
      targetType: "monitoring",
      targetId: parsed.scenario,
      requestId: params.requestId,
      summary: {
        scenario: parsed.scenario,
        environment: envName,
        canaryRedacted,
      },
    });
    auditRecorded = true;
  }

  return {
    scenario: parsed.scenario,
    environment: envName,
    emittedLog,
    canaryRedacted,
    auditRecorded,
  };
}
