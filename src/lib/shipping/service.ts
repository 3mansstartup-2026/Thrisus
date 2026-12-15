import "server-only";
import { recordAdminAuditEvent } from "@/lib/admin/audit";
import type { AuthorizedAdminSession } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import {
  getShiprocketServerEnv,
  getShiprocketWebhookSecret,
  type ShiprocketServerEnv,
} from "@/lib/env.server";
import { logStructuredEvent } from "@/lib/observability/logger";
import { sendOrderLifecycleAlert } from "@/lib/notifications/order-alerts";
import {
  assertCallerOwnsDbOrder,
  readPreviewOrdersState,
} from "@/lib/orders/service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Json, OrderRow, ShipmentRow } from "@/types/database.types";
import {
  defaultShiprocketHttpAdapter,
  executeWithShiprocketToken,
  ShiprocketAdapterError,
  type ShiprocketHttpAdapter,
} from "./shiprocket";
import {
  buildShiprocketAdhocOrderPayload,
  computeShipmentEventFingerprint,
  extractCodReportedPaise,
  maskAwbForSummary,
  normalizeEventTimestamp,
  parseShiprocketStatusCode,
  redactShiprocketDiagnostic,
  shiprocketWebhookPayloadSchema,
  verifyShiprocketWebhookKey,
} from "./shiprocket-schemas";
import {
  buildCustomerShipmentTrackingDTO,
  dispatchShipmentRequestSchema,
  getShipmentStatusMeta,
  isShipmentTrackingStale,
  mapShiprocketStatusToInternal,
  resolvePackageDimensionsAndWeight,
  SHIPMENT_ID_REGEX,
  syncShipmentRequestSchema,
} from "./state-machine";
import type {
  AdminDispatchEligibleOrderDTO,
  AdminFailedWebhookDTO,
  AdminShipmentRecordDTO,
  AdminShippingOverviewDTO,
  CustomerShipmentTrackingDTO,
} from "./types";

export type ShippingErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "ORDER_NOT_FOUND"
  | "SHIPMENT_NOT_FOUND"
  | "SHIPROCKET_UNCONFIGURED"
  | "MISSING_PACKAGE_WEIGHT"
  | "MISSING_PACKAGE_DIMENSIONS"
  | "MISSING_CUSTOMER_EMAIL"
  | "ORDER_NOT_ELIGIBLE"
  | "PAYMENT_NOT_CAPTURED"
  | "COD_NOT_ELIGIBLE"
  | "INVALID_SHIPPING_PIN"
  | "DISPATCH_IN_PROGRESS"
  | "RECONCILIATION_REQUIRED"
  | "IDEMPOTENCY_CONFLICT"
  | "MISSING_AWB"
  | "INVALID_WEBHOOK_AUTH"
  | "INVALID_WEBHOOK_PAYLOAD"
  | "PROVIDER_ERROR"
  | "UNAVAILABLE";

export class ShippingServiceError extends Error {
  constructor(
    public readonly code: ShippingErrorCode,
    message: string,
    public readonly status: number = 400
  ) {
    super(message);
    this.name = "ShippingServiceError";
  }
}

export interface ShippingServiceDeps {
  adapter?: ShiprocketHttpAdapter;
  envOverride?: ShiprocketServerEnv | null;
  webhookSecretOverride?: string | null;
}

function mapDispatchLockRpcError(message: string, code?: string): ShippingServiceError {
  if (message.includes("MISSING_PACKAGE_WEIGHT")) {
    return new ShippingServiceError(
      "MISSING_PACKAGE_WEIGHT",
      "Package weight in grams is required before dispatch.",
      400
    );
  }
  if (message.includes("MISSING_PACKAGE_DIMENSIONS")) {
    return new ShippingServiceError(
      "MISSING_PACKAGE_DIMENSIONS",
      "Package length, breadth, and height in cm are required before dispatch.",
      400
    );
  }
  if (message.includes("IDEMPOTENCY_KEY_CONFLICT")) {
    return new ShippingServiceError(
      "IDEMPOTENCY_CONFLICT",
      "This dispatch idempotency key was already used for a different order.",
      409
    );
  }
  if (message.includes("DISPATCH_IN_PROGRESS")) {
    return new ShippingServiceError(
      "DISPATCH_IN_PROGRESS",
      "Shipment creation for this order is already in progress. Refresh in a moment.",
      409
    );
  }
  if (message.includes("ORDER_NOT_ELIGIBLE_FOR_FULFILMENT")) {
    return new ShippingServiceError(
      "ORDER_NOT_ELIGIBLE",
      "Order must be in confirmed or processing state before shipment creation.",
      409
    );
  }
  if (message.includes("PAYMENT_NOT_CAPTURED")) {
    return new ShippingServiceError(
      "PAYMENT_NOT_CAPTURED",
      "Prepaid payment must be captured before creating a shipment.",
      409
    );
  }
  if (message.includes("COD_NOT_ELIGIBLE")) {
    return new ShippingServiceError(
      "COD_NOT_ELIGIBLE",
      "COD eligibility could not be verified on the order.",
      409
    );
  }
  if (message.includes("INVALID_SHIPPING_PIN")) {
    return new ShippingServiceError(
      "INVALID_SHIPPING_PIN",
      "Shipping PIN code is not eligible for courier dispatch.",
      400
    );
  }
  if (message.includes("RECONCILIATION_REQUIRED_BEFORE_RETRY")) {
    return new ShippingServiceError(
      "RECONCILIATION_REQUIRED",
      "Previous create attempt timed out with uncertain outcome. Verify in Shiprocket and tick reconcile before retrying.",
      409
    );
  }
  if (code === "P0002" || message.includes("ORDER_NOT_FOUND")) {
    return new ShippingServiceError("ORDER_NOT_FOUND", "Order not found.", 404);
  }
  return new ShippingServiceError(
    "UNAVAILABLE",
    "Unable to acquire shipment dispatch lock.",
    503
  );
}

function mapAdminShipmentRow(
  row: ShipmentRow,
  order: Pick<
    OrderRow,
    "order_number" | "status" | "payment_method" | "payment_status" | "total_paise"
  >
): AdminShipmentRecordDTO {
  const meta = getShipmentStatusMeta(row.status);
  return {
    shipmentId: row.id,
    orderId: row.order_id,
    orderNumber: order.order_number,
    orderStatus: order.status,
    paymentMethod: order.payment_method,
    paymentStatus: order.payment_status,
    totalPaise: order.total_paise,
    status: row.status,
    statusLabel: meta.label,
    statusTone: meta.tone,
    awbNumber: row.awb_number,
    providerOrderId: row.provider_order_id,
    providerShipmentId: row.provider_shipment_id,
    courierName: row.courier_name,
    trackingUrl: row.tracking_url,
    labelUrl: row.label_url,
    packageWeightGrams: row.package_weight_grams,
    packageLengthCm: Number(row.package_length_cm),
    packageBreadthCm: Number(row.package_breadth_cm),
    packageHeightCm: Number(row.package_height_cm),
    codExpectedPaise: row.cod_expected_paise,
    codReportedPaise: row.cod_reported_paise,
    codReconciliationStatus: row.cod_reconciliation_status,
    attemptCount: row.attempt_count,
    lastAttemptAt: row.last_attempt_at,
    nextRetryAt: row.next_retry_at,
    lastErrorCode: row.last_error_code,
    lastErrorMessage: row.last_error_message,
    needsReconciliation: row.needs_reconciliation,
    reconciliationReason: row.reconciliation_reason,
    latestEventAt: row.latest_event_at,
    staleTracking: isShipmentTrackingStale({
      status: row.status,
      latestEventAt: row.latest_event_at,
      updatedAt: row.updated_at,
    }),
    updatedAt: row.updated_at,
  };
}

function extractAddressSnapshotFields(raw: unknown, fallbackPostalCode: string) {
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
  };
}

export async function dispatchOrderShipment(params: {
  rawInput: unknown;
  session: AuthorizedAdminSession;
  requestId: string;
  deps?: ShippingServiceDeps;
}): Promise<{
  duplicate: boolean;
  shipment: AdminShipmentRecordDTO;
}> {
  if (!hasAdminPermission(params.session.staffRole, "orders_fulfill")) {
    throw new ShippingServiceError(
      "FORBIDDEN",
      "Your staff role cannot dispatch Shiprocket shipments.",
      403
    );
  }
  const parsedInput = dispatchShipmentRequestSchema.safeParse(params.rawInput);
  if (!parsedInput.success) {
    throw new ShippingServiceError(
      "VALIDATION_ERROR",
      parsedInput.error.issues[0]?.message ?? "Invalid dispatch request payload.",
      400
    );
  }
  const input = parsedInput.data;

  if (!hasPublicSupabaseEnv()) {
    throw new ShippingServiceError(
      "SHIPROCKET_UNCONFIGURED",
      "Shipment creation requires live Supabase persistence and Shiprocket staging credentials.",
      503
    );
  }

  const shiprocketEnv =
    params.deps?.envOverride !== undefined
      ? params.deps.envOverride
      : getShiprocketServerEnv();

  if (!shiprocketEnv || !shiprocketEnv.pickupLocation) {
    throw new ShippingServiceError(
      "SHIPROCKET_UNCONFIGURED",
      "Shiprocket staging credentials and approved pickup location must be configured on the server before dispatch.",
      503
    );
  }

  const pkgSpecResult = resolvePackageDimensionsAndWeight({
    override: input.packageSpec,
    serverDefault: shiprocketEnv.defaultPackage,
  });
  if (!pkgSpecResult.ok) {
    throw new ShippingServiceError(
      pkgSpecResult.code as ShippingErrorCode,
      pkgSpecResult.message,
      400
    );
  }
  const pkgSpec = pkgSpecResult.value;

  const admin = createSupabaseAdminClient();
  const lockToken = crypto.randomUUID();

  const { data: lockRows, error: lockErr } = await admin.rpc(
    "acquire_shipment_dispatch_lock_atomic",
    {
      p_order_id: input.orderId,
      p_idempotency_key: input.idempotencyKey,
      p_lock_token: lockToken,
      p_weight_grams: pkgSpec.weightGrams,
      p_length_cm: pkgSpec.lengthCm,
      p_breadth_cm: pkgSpec.breadthCm,
      p_height_cm: pkgSpec.heightCm,
      p_allow_reconcile: input.allowReconcile,
    }
  );

  if (lockErr) {
    throw mapDispatchLockRpcError(lockErr.message ?? "", lockErr.code);
  }

  const lockRow = Array.isArray(lockRows) ? lockRows[0] : lockRows;
  if (!lockRow?.shipment_id) {
    throw new ShippingServiceError(
      "UNAVAILABLE",
      "Dispatch lock returned an empty result.",
      503
    );
  }

  const { data: orderRow } = await admin
    .from("orders")
    .select("*")
    .eq("id", input.orderId)
    .single();

  if (!orderRow) {
    throw new ShippingServiceError("ORDER_NOT_FOUND", "Order not found.", 404);
  }

  // Already dispatched idempotent short-circuit
  if (lockRow.already_dispatched) {
    const { data: existingShip } = await admin
      .from("shipments")
      .select("*")
      .eq("id", lockRow.shipment_id)
      .single();

    if (!existingShip) {
      throw new ShippingServiceError("SHIPMENT_NOT_FOUND", "Shipment not found.", 404);
    }

    return {
      duplicate: true,
      shipment: mapAdminShipmentRow(existingShip, orderRow),
    };
  }

  let providerOrderId = lockRow.provider_order_id;
  let providerShipmentId = lockRow.provider_shipment_id;
  let awbNumber = lockRow.awb_number;
  let courierCompanyId: number | null = null;
  let courierName: string | null = null;
  let labelUrl: string | null = null;
  let trackingUrl: string | null = null;
  let pickupScheduled = false;
  let providerStatusCode: number | null = null;
  let providerStatusLabel: string | null = null;
  let nextStatus: ShipmentRow["status"] = lockRow.status;

  let succeeded = false;
  let needsReconciliation = false;
  let reconciliationReason: string | null = null;
  let lastErrorCode: string | null = null;
  let lastErrorMessage: string | null = null;
  let recipientPhone: string | null = null;
  let recipientName: string | null = null;

  try {
    const { data: orderItems } = await admin
      .from("order_items")
      .select("product_title, sku, quantity, unit_price_paise")
      .eq("order_id", orderRow.id)
      .order("created_at", { ascending: true });

    let customerEmail: string | null = null;
    if (orderRow.user_id) {
      const userRes = await admin.auth.admin.getUserById(orderRow.user_id);
      customerEmail = userRes.data?.user?.email ?? null;
    }

    if (!customerEmail) {
      throw new ShippingServiceError(
        "MISSING_CUSTOMER_EMAIL",
        "Customer contact email could not be resolved for courier manifest.",
        400
      );
    }

    const address = extractAddressSnapshotFields(
      orderRow.address_snapshot,
      orderRow.postal_code
    );
    recipientPhone = address.phone;
    recipientName = address.recipientName;
    const adapter = params.deps?.adapter ?? defaultShiprocketHttpAdapter;

    // Step A: Create order/shipment on Shiprocket ONLY if not already created
    if (!providerShipmentId) {
      const createPayload = buildShiprocketAdhocOrderPayload({
        orderNumber: orderRow.order_number,
        createdAtIso: orderRow.created_at,
        pickupLocation: shiprocketEnv.pickupLocation,
        paymentMethod: orderRow.payment_method,
        subtotalPaise: orderRow.subtotal_paise,
        discountPaise: orderRow.discount_paise,
        shippingPaise: orderRow.shipping_paise,
        codFeePaise: orderRow.cod_fee_paise,
        taxPaise: orderRow.tax_paise,
        totalPaise: orderRow.total_paise,
        recipientName: address.recipientName,
        phone: address.phone,
        line1: address.line1,
        line2: address.line2,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        customerEmail,
        weightGrams: pkgSpec.weightGrams,
        lengthCm: pkgSpec.lengthCm,
        breadthCm: pkgSpec.breadthCm,
        heightCm: pkgSpec.heightCm,
        items: (orderItems ?? []).map((item) => ({
          title: item.product_title,
          sku: item.sku,
          quantity: item.quantity,
          unitPricePaise: item.unit_price_paise,
        })),
      });

      const created = await executeWithShiprocketToken({
        env: shiprocketEnv,
        adapter,
        run: (token, client) =>
          client.createAdhocOrder({
            apiBaseUrl: shiprocketEnv.apiBaseUrl,
            token,
            payload: createPayload,
          }),
      });

      providerOrderId = created.providerOrderId;
      providerShipmentId = created.providerShipmentId;
      awbNumber = created.awbCode ?? awbNumber;
      courierCompanyId = created.courierCompanyId;
      courierName = created.courierName;
      providerStatusCode = created.providerStatusCode;
      providerStatusLabel = created.providerStatusLabel;
      nextStatus = awbNumber ? "label_created" : "not_created";
    }

    // Step B: Assign AWB if missing
    if (providerShipmentId && !awbNumber) {
      const assigned = await executeWithShiprocketToken({
        env: shiprocketEnv,
        adapter,
        run: (token, client) =>
          client.assignAwb({
            apiBaseUrl: shiprocketEnv.apiBaseUrl,
            token,
            providerShipmentId: providerShipmentId!,
            courierId: input.courierId,
          }),
      });
      awbNumber = assigned.awbCode;
      courierCompanyId = assigned.courierCompanyId ?? courierCompanyId;
      courierName = assigned.courierName ?? courierName;
      nextStatus = "label_created";
      providerStatusCode = 1;
      providerStatusLabel = "AWB ASSIGNED";
    }

    // Step C: Generate shipping label (best-effort; non-fatal if pending)
    if (providerShipmentId && awbNumber) {
      try {
        const labelRes = await executeWithShiprocketToken({
          env: shiprocketEnv,
          adapter,
          run: (token, client) =>
            client.generateLabel({
              apiBaseUrl: shiprocketEnv.apiBaseUrl,
              token,
              providerShipmentId: providerShipmentId!,
            }),
        });
        labelUrl = labelRes.labelUrl;
      } catch {
        // Label fetch may fail while courier warms up; AWB remains safely persisted
      }

      // Step D: Request pickup
      try {
        const pickupRes = await executeWithShiprocketToken({
          env: shiprocketEnv,
          adapter,
          run: (token, client) =>
            client.schedulePickup({
              apiBaseUrl: shiprocketEnv.apiBaseUrl,
              token,
              providerShipmentId: providerShipmentId!,
            }),
        });
        pickupScheduled = pickupRes.scheduled;
        if (pickupScheduled) {
          nextStatus = "pickup_scheduled";
          providerStatusCode = 3;
          providerStatusLabel = "PICKUP SCHEDULED";
        }
      } catch (pickupErr) {
        // Keep AWB/shipment created; record diagnostic for bounded retry
        lastErrorCode =
          pickupErr instanceof ShiprocketAdapterError
            ? pickupErr.code
            : "PICKUP_RETRY_PENDING";
        lastErrorMessage = redactShiprocketDiagnostic(
          pickupErr instanceof Error ? pickupErr.message : null,
          "Pickup generation pending retry."
        );
      }
    }

    if (awbNumber && !trackingUrl) {
      trackingUrl = `https://shiprocket.co/tracking/${encodeURIComponent(awbNumber)}`;
    }

    succeeded = Boolean(providerShipmentId && awbNumber);
  } catch (err) {
    succeeded = false;
    if (err instanceof ShiprocketAdapterError) {
      lastErrorCode = err.code;
      lastErrorMessage = redactShiprocketDiagnostic(err.message, err.code);
      if (err.isUncertainTimeout && !providerShipmentId) {
        needsReconciliation = true;
        reconciliationReason = "CREATE_SHIPMENT_TIMEOUT";
      }
    } else if (err instanceof ShippingServiceError) {
      lastErrorCode = err.code;
      lastErrorMessage = err.message;
    } else {
      lastErrorCode = "PROVIDER_ERROR";
      lastErrorMessage = "Unexpected failure during shipment creation.";
    }
  } finally {
    const fingerprint = await computeShipmentEventFingerprint({
      source: "dispatch",
      awb: awbNumber,
      providerShipmentId,
      statusCode: providerStatusCode,
      statusLabel: providerStatusLabel ?? nextStatus,
      eventId: `${lockToken}:${succeeded ? "ok" : lastErrorCode ?? "err"}`,
    });

    const { data: persistedRow, error: persistErr } = await admin.rpc(
      "record_shipment_dispatch_result_atomic",
      {
        p_shipment_id: lockRow.shipment_id,
        p_lock_token: lockToken,
        p_succeeded: succeeded,
        p_provider_order_id: providerOrderId,
        p_provider_shipment_id: providerShipmentId,
        p_awb_number: awbNumber,
        p_courier_company_id: courierCompanyId,
        p_courier_name: courierName,
        p_tracking_url: trackingUrl,
        p_label_url: labelUrl,
        p_status: nextStatus,
        p_provider_status_code: providerStatusCode,
        p_provider_status_label: providerStatusLabel,
        p_pickup_scheduled: pickupScheduled,
        p_error_code: lastErrorCode,
        p_error_message: lastErrorMessage,
        p_needs_reconciliation: needsReconciliation,
        p_reconciliation_reason: reconciliationReason,
        p_event_fingerprint: fingerprint,
        p_actor_user_id: params.session.user.id,
      }
    );

    await recordAdminAuditEvent({
      session: params.session,
      action: succeeded ? "shipment_dispatched" : "shipment_dispatch_failed",
      targetType: "shipment",
      targetId: lockRow.shipment_id,
      requestId: params.requestId,
      summary: {
        orderId: orderRow.id,
        orderNumber: orderRow.order_number,
        awbLast4: maskAwbForSummary(awbNumber),
        status: persistedRow?.status ?? nextStatus,
        succeeded,
        errorCode: lastErrorCode,
        needsReconciliation,
      },
    });

    if (succeeded && awbNumber) {
      void sendOrderLifecycleAlert({
        event: "dispatched",
        orderNumber: orderRow.order_number,
        phone: recipientPhone,
        customerName: recipientName,
        awbNumber,
        courierName,
        trackingUrl,
      }).catch(() => undefined);
    }

    logStructuredEvent({
      level: succeeded ? "info" : needsReconciliation ? "error" : "warn",
      event: succeeded ? "shiprocket.dispatch_succeeded" : "shiprocket.dispatch_failed",
      route: "/api/admin/shipments",
      requestId: params.requestId,
      provider: "shiprocket",
      orderId: orderRow.id,
      shipmentId: lockRow.shipment_id,
      status: persistedRow?.status ?? nextStatus,
      safeErrorCode: lastErrorCode,
      meta: {
        succeeded,
        needsReconciliation,
        reconciliationReason,
        awbLast4: maskAwbForSummary(awbNumber),
      },
    });

    if (persistErr) {
      throw new ShippingServiceError(
        "UNAVAILABLE",
        "Unable to persist shipment dispatch outcome.",
        503
      );
    }
  }

  if (!succeeded) {
    throw new ShippingServiceError(
      lastErrorCode === "MISSING_CUSTOMER_EMAIL"
        ? "MISSING_CUSTOMER_EMAIL"
        : needsReconciliation
          ? "RECONCILIATION_REQUIRED"
          : "PROVIDER_ERROR",
      lastErrorMessage ?? "Shipment creation failed.",
      needsReconciliation ? 409 : 502
    );
  }

  const { data: finalShip } = await admin
    .from("shipments")
    .select("*")
    .eq("id", lockRow.shipment_id)
    .single();

  if (!finalShip) {
    throw new ShippingServiceError("SHIPMENT_NOT_FOUND", "Shipment not found.", 404);
  }

  return {
    duplicate: false,
    shipment: mapAdminShipmentRow(finalShip, orderRow),
  };
}

export async function syncShipmentTracking(params: {
  shipmentId: string;
  rawInput: unknown;
  session: AuthorizedAdminSession;
  requestId: string;
  deps?: ShippingServiceDeps;
}): Promise<{
  disposition: string;
  shipment: AdminShipmentRecordDTO;
}> {
  if (!hasAdminPermission(params.session.staffRole, "orders_fulfill")) {
    throw new ShippingServiceError(
      "FORBIDDEN",
      "Your staff role cannot sync Shiprocket tracking.",
      403
    );
  }
  if (!SHIPMENT_ID_REGEX.test(params.shipmentId)) {
    throw new ShippingServiceError(
      "VALIDATION_ERROR",
      "Invalid shipment identifier.",
      400
    );
  }

  const parsedInput = syncShipmentRequestSchema.safeParse(params.rawInput ?? {});
  if (!parsedInput.success) {
    throw new ShippingServiceError(
      "VALIDATION_ERROR",
      parsedInput.error.issues[0]?.message ?? "Invalid sync request.",
      400
    );
  }
  const input = parsedInput.data;

  if (!hasPublicSupabaseEnv()) {
    throw new ShippingServiceError(
      "SHIPROCKET_UNCONFIGURED",
      "Shipment tracking sync requires live Supabase configuration.",
      503
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: shipRow, error: shipErr } = await admin
    .from("shipments")
    .select("*")
    .eq("id", params.shipmentId)
    .maybeSingle();

  if (shipErr || !shipRow) {
    throw new ShippingServiceError("SHIPMENT_NOT_FOUND", "Shipment not found.", 404);
  }

  const { data: orderRow } = await admin
    .from("orders")
    .select("order_number, status, payment_method, payment_status, total_paise")
    .eq("id", shipRow.order_id)
    .single();

  if (!orderRow) {
    throw new ShippingServiceError("ORDER_NOT_FOUND", "Parent order not found.", 404);
  }

  if (input.action === "mark_reconciled") {
    const cleanNote = redactShiprocketDiagnostic(
      input.note,
      "Ops team reviewed and cleared reconciliation flag."
    );

    const { data: updatedRow, error: updErr } = await admin
      .from("shipments")
      .update({
        needs_reconciliation: false,
        reconciliation_reason: null,
        last_error_code: null,
        last_error_message: null,
      })
      .eq("id", shipRow.id)
      .select("*")
      .single();

    if (updErr || !updatedRow) {
      throw new ShippingServiceError("UNAVAILABLE", "Unable to clear reconciliation.", 503);
    }

    const fingerprint = await computeShipmentEventFingerprint({
      source: "admin_reconcile",
      awb: shipRow.awb_number,
      providerShipmentId: shipRow.provider_shipment_id,
      statusLabel: shipRow.status,
      eventId: `${params.requestId}:${shipRow.updated_at}`,
    });

    await admin.from("shipment_events").insert({
      shipment_id: shipRow.id,
      order_id: shipRow.order_id,
      source: "admin_reconcile",
      event_fingerprint: fingerprint,
      mapped_status: shipRow.status,
      provider_status_label: "RECONCILED_BY_OPS",
      activity: cleanNote,
      event_timestamp: new Date().toISOString(),
      safe_summary: { actorRole: params.session.staffRole } as Json,
    });

    await recordAdminAuditEvent({
      session: params.session,
      action: "shipment_reconciled",
      targetType: "shipment",
      targetId: shipRow.id,
      requestId: params.requestId,
      summary: {
        orderNumber: orderRow.order_number,
        awbLast4: maskAwbForSummary(shipRow.awb_number),
        note: cleanNote,
      },
    });

    return {
      disposition: "reconciled",
      shipment: mapAdminShipmentRow(updatedRow, orderRow),
    };
  }

  // Live poll via Shiprocket /courier/track/awb/{awb}
  if (!shipRow.awb_number) {
    throw new ShippingServiceError(
      "MISSING_AWB",
      "Cannot poll tracking because no AWB is assigned yet.",
      409
    );
  }

  const shiprocketEnv =
    params.deps?.envOverride !== undefined
      ? params.deps.envOverride
      : getShiprocketServerEnv();
  if (!shiprocketEnv) {
    throw new ShippingServiceError(
      "SHIPROCKET_UNCONFIGURED",
      "Shiprocket credentials are not configured for live tracking sync.",
      503
    );
  }

  const adapter = params.deps?.adapter ?? defaultShiprocketHttpAdapter;
  const trackRes = await executeWithShiprocketToken({
    env: shiprocketEnv,
    adapter,
    run: (token, client) =>
      client.trackByAwb({
        apiBaseUrl: shiprocketEnv.apiBaseUrl,
        token,
        awb: shipRow.awb_number!,
      }),
  });

  const mapped = mapShiprocketStatusToInternal({
    statusCode: trackRes.providerStatusCode,
    statusLabel: trackRes.providerStatusLabel,
  });
  const normalizedTs = normalizeEventTimestamp(trackRes.latestTimestamp);
  const fingerprint = await computeShipmentEventFingerprint({
    source: "poll",
    awb: shipRow.awb_number,
    providerShipmentId: shipRow.provider_shipment_id,
    statusCode: trackRes.providerStatusCode,
    statusLabel: trackRes.providerStatusLabel,
    eventTimestamp: normalizedTs ?? trackRes.latestTimestamp,
  });

  const { data: applyRows, error: applyErr } = await admin.rpc(
    "apply_shipment_tracking_update_atomic",
    {
      p_shipment_id: shipRow.id,
      p_source: "poll",
      p_event_fingerprint: fingerprint,
      p_awb_number: shipRow.awb_number,
      p_provider_shipment_id: shipRow.provider_shipment_id,
      p_mapped_status: mapped.mappedStatus,
      p_provider_status_code: trackRes.providerStatusCode,
      p_provider_status_label: trackRes.providerStatusLabel,
      p_is_unknown_status: mapped.isUnknown,
      p_location: trackRes.latestLocation
        ? redactShiprocketDiagnostic(trackRes.latestLocation, "")
        : null,
      p_activity: trackRes.latestActivity
        ? redactShiprocketDiagnostic(trackRes.latestActivity, "")
        : null,
      p_event_timestamp: normalizedTs,
      p_courier_name: trackRes.courierName,
      p_tracking_url: trackRes.trackUrl,
      p_cod_reported_paise: null,
    }
  );

  if (applyErr) {
    throw new ShippingServiceError(
      "UNAVAILABLE",
      "Unable to apply pulled Shiprocket tracking state.",
      503
    );
  }

  const applyRes = Array.isArray(applyRows) ? applyRows[0] : applyRows;
  await recordAdminAuditEvent({
    session: params.session,
    action: "shipment_tracking_synced",
    targetType: "shipment",
    targetId: shipRow.id,
    requestId: params.requestId,
    summary: {
      orderNumber: orderRow.order_number,
      awbLast4: maskAwbForSummary(shipRow.awb_number),
      disposition: applyRes?.disposition ?? "processed",
      shipmentStatus: applyRes?.shipment_status ?? shipRow.status,
    },
  });

  const { data: refreshedShip } = await admin
    .from("shipments")
    .select("*")
    .eq("id", shipRow.id)
    .single();
  const { data: refreshedOrder } = await admin
    .from("orders")
    .select("order_number, status, payment_method, payment_status, total_paise")
    .eq("id", shipRow.order_id)
    .single();

  if (!refreshedShip || !refreshedOrder) {
    throw new ShippingServiceError("SHIPMENT_NOT_FOUND", "Shipment not found.", 404);
  }

  return {
    disposition: applyRes?.disposition ?? "processed",
    shipment: mapAdminShipmentRow(refreshedShip, refreshedOrder),
  };
}

export async function listAdminShippingOverview(
  deps?: ShippingServiceDeps
): Promise<AdminShippingOverviewDTO> {
  const shiprocketEnv =
    deps?.envOverride !== undefined ? deps.envOverride : getShiprocketServerEnv();

  if (!hasPublicSupabaseEnv()) {
    return {
      shiprocketConfigured: Boolean(shiprocketEnv),
      pickupLocationConfigured: Boolean(shiprocketEnv?.pickupLocation),
      defaultPackageConfigured: Boolean(shiprocketEnv?.defaultPackage),
      eligibleOrders: [],
      reconciliationShipments: [],
      staleShipments: [],
      recentShipments: [],
      failedWebhooks: [],
    };
  }

  const admin = createSupabaseAdminClient();
  const [ordersRes, shipmentsRes, webhooksRes] = await Promise.all([
    admin
      .from("orders")
      .select(
        "id, order_number, status, payment_method, payment_status, total_paise, postal_code, address_snapshot, created_at"
      )
      .in("status", ["confirmed", "processing"])
      .order("created_at", { ascending: false })
      .limit(40),
    admin
      .from("shipments")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(60),
    admin
      .from("webhook_events")
      .select(
        "id, provider, provider_event_id, event_type, processing_status, order_id, shipment_id, safe_error_code, attempt_count, received_at, processed_at"
      )
      .eq("provider", "shiprocket")
      .in("processing_status", ["failed", "reconciliation_required", "ignored_out_of_order"])
      .order("received_at", { ascending: false })
      .limit(30),
  ]);

  const shipments = shipmentsRes.data ?? [];
  const orderIdsForShipments = Array.from(new Set(shipments.map((s) => s.order_id)));
  const parentOrderMap = new Map<
    string,
    Pick<
      OrderRow,
      "id" | "order_number" | "status" | "payment_method" | "payment_status" | "total_paise"
    >
  >();

  if (orderIdsForShipments.length > 0) {
    const { data: parentOrders } = await admin
      .from("orders")
      .select("id, order_number, status, payment_method, payment_status, total_paise")
      .in("id", orderIdsForShipments);

    for (const po of parentOrders ?? []) {
      parentOrderMap.set(po.id, po);
    }
  }

  const shipmentByOrderId = new Map<string, ShipmentRow>();
  for (const s of shipments) {
    shipmentByOrderId.set(s.order_id, s);
  }

  const eligibleOrders: AdminDispatchEligibleOrderDTO[] = (ordersRes.data ?? [])
    .filter((o) => o.payment_method === "cod" || o.payment_status === "captured")
    .map((o) => {
      const addr = extractAddressSnapshotFields(o.address_snapshot, o.postal_code);
      const existingShip = shipmentByOrderId.get(o.id);
      return {
        orderId: o.id,
        orderNumber: o.order_number,
        orderStatus: o.status,
        paymentMethod: o.payment_method,
        paymentStatus: o.payment_status,
        totalPaise: o.total_paise,
        postalCode: o.postal_code,
        city: addr.city,
        state: addr.state,
        createdAt: o.created_at,
        shipmentStatus: existingShip ? existingShip.status : null,
      };
    })
    .filter(
      (o) => o.shipmentStatus === null || o.shipmentStatus === "not_created"
    );

  const recentShipments: AdminShipmentRecordDTO[] = shipments
    .map((s) => {
      const parent = parentOrderMap.get(s.order_id);
      if (!parent) return null;
      return mapAdminShipmentRow(s, parent);
    })
    .filter((item): item is AdminShipmentRecordDTO => item !== null);

  const reconciliationShipments = recentShipments.filter(
    (s) =>
      s.needsReconciliation ||
      s.status === "exception" ||
      s.status === "rto" ||
      s.codReconciliationStatus === "mismatch" ||
      s.codReconciliationStatus === "missing_collection" ||
      Boolean(s.lastErrorCode)
  );

  const staleShipments = recentShipments.filter((s) => s.staleTracking);

  const failedWebhooks: AdminFailedWebhookDTO[] = (webhooksRes.data ?? []).map((w) => ({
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

  return {
    shiprocketConfigured: Boolean(shiprocketEnv),
    pickupLocationConfigured: Boolean(shiprocketEnv?.pickupLocation),
    defaultPackageConfigured: Boolean(shiprocketEnv?.defaultPackage),
    eligibleOrders,
    reconciliationShipments,
    staleShipments,
    recentShipments,
    failedWebhooks,
  };
}

export async function getCustomerOrderTracking(
  orderId: string
): Promise<{
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  shipment: CustomerShipmentTrackingDTO | null;
}> {
  if (!hasPublicSupabaseEnv()) {
    const previewState = await readPreviewOrdersState();
    const order = previewState.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new ShippingServiceError("ORDER_NOT_FOUND", "Order not found.", 404);
    }
    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      orderStatus: order.status,
      shipment: order.shipment ?? null,
    };
  }

  const { orderRow } = await assertCallerOwnsDbOrder(orderId);
  const admin = createSupabaseAdminClient();

  const { data: shipRow } = await admin
    .from("shipments")
    .select("*")
    .eq("order_id", orderRow.id)
    .maybeSingle();

  if (!shipRow) {
    return {
      orderId: orderRow.id,
      orderNumber: orderRow.order_number,
      orderStatus: orderRow.status,
      shipment: null,
    };
  }

  const { data: events } = await admin
    .from("shipment_events")
    .select(
      "id, source, provider_status_label, mapped_status, location, activity, event_timestamp, created_at"
    )
    .eq("shipment_id", shipRow.id)
    .order("created_at", { ascending: true });

  return {
    orderId: orderRow.id,
    orderNumber: orderRow.order_number,
    orderStatus: orderRow.status,
    shipment: buildCustomerShipmentTrackingDTO({
      orderNumber: orderRow.order_number,
      shipment: shipRow,
      events: events ?? [],
    }),
  };
}

export async function processShiprocketWebhook(params: {
  rawBody: string;
  apiKeyHeader: string | null;
  requestId?: string | null;
  deps?: ShippingServiceDeps;
}): Promise<{
  duplicate: boolean;
  processingStatus: string;
  eventFingerprint: string;
  reason?: string;
}> {
  const startedAt = Date.now();
  const requestId = params.requestId ?? crypto.randomUUID();
  if (!hasPublicSupabaseEnv()) {
    throw new ShippingServiceError(
      "SHIPROCKET_UNCONFIGURED",
      "Webhook processing requires a configured Supabase database.",
      503
    );
  }

  const webhookSecret =
    params.deps?.webhookSecretOverride !== undefined
      ? params.deps.webhookSecretOverride
      : getShiprocketWebhookSecret();

  if (!webhookSecret) {
    throw new ShippingServiceError(
      "SHIPROCKET_UNCONFIGURED",
      "Logistics webhook secret is not configured on the server.",
      503
    );
  }

  if (!verifyShiprocketWebhookKey(params.apiKeyHeader, webhookSecret)) {
    logStructuredEvent({
      level: "warn",
      event: "shiprocket.webhook_invalid_auth",
      route: "/api/webhooks/logistics",
      requestId,
      provider: "shiprocket",
      durationMs: Date.now() - startedAt,
      status: 401,
      safeErrorCode: "INVALID_WEBHOOK_AUTH",
    });
    throw new ShippingServiceError(
      "INVALID_WEBHOOK_AUTH",
      "Invalid logistics webhook authentication token.",
      401
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(params.rawBody);
  } catch {
    throw new ShippingServiceError(
      "INVALID_WEBHOOK_PAYLOAD",
      "Webhook body is not valid JSON.",
      400
    );
  }

  const parsedPayload = shiprocketWebhookPayloadSchema.safeParse(parsedJson);
  if (!parsedPayload.success) {
    throw new ShippingServiceError(
      "INVALID_WEBHOOK_PAYLOAD",
      parsedPayload.error.issues[0]?.message ?? "Malformed logistics webhook payload.",
      400
    );
  }

  const evt = parsedPayload.data;
  const awb = (evt.awb ?? evt.awb_code)?.trim() || null;
  const providerShipmentId =
    evt.shipment_id !== undefined && evt.shipment_id !== null
      ? String(evt.shipment_id).trim() || null
      : null;

  const statusCode = parseShiprocketStatusCode(
    evt.current_status_id ?? evt.shipment_status_id
  );
  const statusLabel = evt.current_status.trim();
  const normalizedTs = normalizeEventTimestamp(evt.current_timestamp);
  const eventFingerprint = await computeShipmentEventFingerprint({
    source: "webhook",
    awb,
    providerShipmentId,
    statusCode,
    statusLabel,
    eventTimestamp: normalizedTs ?? evt.current_timestamp,
    eventId: evt.event_id,
  });
  const providerEventId = evt.event_id?.trim() || eventFingerprint;

  const admin = createSupabaseAdminClient();

  let webhookRecordId: string;
  const { data: insertedWebhook, error: insertErr } = await admin
    .from("webhook_events")
    .insert({
      provider: "shiprocket",
      provider_event_id: providerEventId,
      event_type: statusLabel.slice(0, 80),
      processing_status: "received",
      safe_summary: {
        awbLast4: maskAwbForSummary(awb),
        statusCode,
        statusLabel: statusLabel.slice(0, 80),
      } as Json,
    })
    .select("id")
    .single();

  if (insertErr?.code === "23505") {
    const { data: existingWebhook } = await admin
      .from("webhook_events")
      .select("id, processing_status, attempt_count")
      .eq("provider", "shiprocket")
      .eq("provider_event_id", providerEventId)
      .maybeSingle();

    if (!existingWebhook || existingWebhook.processing_status !== "failed") {
      logStructuredEvent({
        level: "info",
        event: "shiprocket.webhook_duplicate_ignored",
        route: "/api/webhooks/logistics",
        requestId,
        provider: "shiprocket",
        providerEventId,
        durationMs: Date.now() - startedAt,
        status: "ignored_duplicate",
      });
      return {
        duplicate: true,
        processingStatus: "ignored_duplicate",
        eventFingerprint,
      };
    }

    await admin
      .from("webhook_events")
      .update({
        processing_status: "received",
        attempt_count: existingWebhook.attempt_count + 1,
        safe_error_code: null,
      })
      .eq("id", existingWebhook.id);

    webhookRecordId = existingWebhook.id;
  } else if (insertErr || !insertedWebhook) {
    throw new ShippingServiceError(
      "UNAVAILABLE",
      "Unable to persist webhook deduplication record.",
      503
    );
  } else {
    webhookRecordId = insertedWebhook.id;
  }

  const updateWebhookStatus = async (paramsUpdate: {
    status:
      | "processed"
      | "ignored_duplicate"
      | "ignored_out_of_order"
      | "reconciliation_required"
      | "failed";
    orderId?: string | null;
    shipmentId?: string | null;
    safeErrorCode?: string | null;
    summary?: Record<string, Json>;
  }) => {
    await admin
      .from("webhook_events")
      .update({
        processing_status: paramsUpdate.status,
        order_id: paramsUpdate.orderId ?? null,
        shipment_id: paramsUpdate.shipmentId ?? null,
        safe_error_code: paramsUpdate.safeErrorCode ?? null,
        safe_summary: {
          awbLast4: maskAwbForSummary(awb),
          statusCode,
          statusLabel: statusLabel.slice(0, 80),
          ...(paramsUpdate.summary ?? {}),
        } as Json,
        processed_at: new Date().toISOString(),
      })
      .eq("id", webhookRecordId);
  };

  let matchedShipment: Pick<
    ShipmentRow,
    "id" | "order_id" | "awb_number" | "provider_shipment_id"
  > | null = null;

  if (awb) {
    const { data } = await admin
      .from("shipments")
      .select("id, order_id, awb_number, provider_shipment_id")
      .eq("awb_number", awb)
      .maybeSingle();
    matchedShipment = data;
  }

  if (!matchedShipment && providerShipmentId) {
    const { data } = await admin
      .from("shipments")
      .select("id, order_id, awb_number, provider_shipment_id")
      .eq("provider_shipment_id", providerShipmentId)
      .maybeSingle();
    matchedShipment = data;
  }

  if (!matchedShipment) {
    await updateWebhookStatus({
      status: "reconciliation_required",
      safeErrorCode: "UNKNOWN_SHIPMENT",
      summary: { reason: "No matching internal shipment for webhook AWB/shipment ID." },
    });
    return {
      duplicate: false,
      processingStatus: "reconciliation_required",
      eventFingerprint,
      reason: "UNKNOWN_SHIPMENT",
    };
  }

  const mapped = mapShiprocketStatusToInternal({ statusCode, statusLabel });
  const latestScan = evt.scans?.[0];
  const activity = latestScan?.activity ?? latestScan?.status ?? statusLabel;
  const location = latestScan?.location ?? null;
  const codReportedPaise = extractCodReportedPaise({
    collected_amount: evt.collected_amount,
    amount_collected: evt.amount_collected,
    cod_amount: evt.cod_amount,
  });

  const { data: applyRows, error: applyErr } = await admin.rpc(
    "apply_shipment_tracking_update_atomic",
    {
      p_shipment_id: matchedShipment.id,
      p_source: "webhook",
      p_event_fingerprint: eventFingerprint,
      p_awb_number: awb,
      p_provider_shipment_id: providerShipmentId,
      p_mapped_status: mapped.mappedStatus,
      p_provider_status_code: statusCode,
      p_provider_status_label: mapped.normalizedLabel ?? statusLabel,
      p_is_unknown_status: mapped.isUnknown,
      p_location: location ? redactShiprocketDiagnostic(location, "") : null,
      p_activity: activity ? redactShiprocketDiagnostic(activity, "") : null,
      p_event_timestamp: normalizedTs,
      p_courier_name: evt.courier_name?.trim() || null,
      p_tracking_url: evt.tracking_url?.trim() || null,
      p_cod_reported_paise: codReportedPaise,
    }
  );

  if (applyErr) {
    await updateWebhookStatus({
      status: "failed",
      orderId: matchedShipment.order_id,
      shipmentId: matchedShipment.id,
      safeErrorCode: "APPLY_TRACKING_FAILED",
    });
    throw new ShippingServiceError(
      "UNAVAILABLE",
      "Unable to apply webhook tracking update.",
      503
    );
  }

  const result = Array.isArray(applyRows) ? applyRows[0] : applyRows;
  const disposition = result?.disposition ?? "processed";

  let webhookStatus:
    | "processed"
    | "ignored_duplicate"
    | "ignored_out_of_order"
    | "reconciliation_required" = "processed";
  let safeErrorCode: string | null = null;

  if (disposition === "duplicate_event") {
    webhookStatus = "ignored_duplicate";
  } else if (disposition === "ignored_out_of_order") {
    webhookStatus = "ignored_out_of_order";
  } else if (
    disposition === "awb_mismatch" ||
    disposition === "shipment_id_mismatch" ||
    disposition === "reconciliation_required"
  ) {
    webhookStatus = "reconciliation_required";
    safeErrorCode = disposition.toUpperCase();
  }

  await updateWebhookStatus({
    status: webhookStatus,
    orderId: matchedShipment.order_id,
    shipmentId: matchedShipment.id,
    safeErrorCode,
    summary: {
      disposition,
      mappedStatus: result?.shipment_status ?? null,
      codReconciliationStatus: result?.cod_reconciliation_status ?? null,
    },
  });

  logStructuredEvent({
    level: webhookStatus === "reconciliation_required" ? "warn" : "info",
    event: `shiprocket.webhook_${webhookStatus}`,
    route: "/api/webhooks/logistics",
    requestId,
    provider: "shiprocket",
    orderId: matchedShipment.order_id,
    shipmentId: matchedShipment.id,
    providerEventId,
    durationMs: Date.now() - startedAt,
    status: webhookStatus,
    safeErrorCode,
    meta: {
      disposition,
      awbLast4: maskAwbForSummary(awb),
    },
  });

  return {
    duplicate: webhookStatus === "ignored_duplicate",
    processingStatus: webhookStatus,
    eventFingerprint,
    reason: safeErrorCode ?? undefined,
  };
}
