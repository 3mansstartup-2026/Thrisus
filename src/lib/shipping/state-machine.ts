import { z } from "zod";
import type {
  CodReconciliationStatusValue,
  CustomerShipmentTrackingDTO,
  ShipmentStatusMeta,
  ShipmentStatusValue,
} from "./types";

const SHIPMENT_STATUSES = [
  "not_created",
  "label_created",
  "pickup_scheduled",
  "in_transit",
  "delivered",
  "exception",
  "rto",
] as const;

const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9:_-]{8,128}$/;

export const SHIPPING_ORDER_ID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|ord-[a-z0-9-]+)$/i;

export const SHIPMENT_ID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|shp-[a-z0-9-]+)$/i;

export const STALE_TRACKING_THRESHOLD_HOURS = 48;

export const SHIPMENT_STATE_TRANSITIONS: Record<
  ShipmentStatusValue,
  readonly ShipmentStatusValue[]
> = {
  not_created: [
    "label_created",
    "pickup_scheduled",
    "in_transit",
    "delivered",
    "exception",
    "rto",
  ],
  label_created: [
    "pickup_scheduled",
    "in_transit",
    "delivered",
    "exception",
    "rto",
  ],
  pickup_scheduled: ["in_transit", "delivered", "exception", "rto"],
  in_transit: ["delivered", "exception", "rto"],
  exception: ["pickup_scheduled", "in_transit", "delivered", "rto"],
  delivered: [],
  rto: [],
};

export function canTransitionShipmentStatus(
  from: ShipmentStatusValue,
  to: ShipmentStatusValue
): boolean {
  if (from === to) return true;
  return SHIPMENT_STATE_TRANSITIONS[from].includes(to);
}

export const SHIPMENT_STATUS_META: Record<
  ShipmentStatusValue,
  ShipmentStatusMeta
> = {
  not_created: {
    label: "Awaiting Dispatch",
    badgeText: "NOT CREATED",
    tone: "neutral",
    description:
      "Order is confirmed and queued for shipment creation with our courier partner.",
  },
  label_created: {
    label: "Label Created",
    badgeText: "LABEL READY",
    tone: "info",
    description:
      "Shipping label and airway bill (AWB) have been generated ahead of pickup.",
  },
  pickup_scheduled: {
    label: "Pickup Scheduled",
    badgeText: "PICKUP BOOKED",
    tone: "info",
    description:
      "Courier pickup has been scheduled from the THRISHU’S ORNAMENTS fulfilment desk.",
  },
  in_transit: {
    label: "In Transit",
    badgeText: "IN TRANSIT",
    tone: "info",
    description:
      "Your parcel is moving through the courier network towards your delivery PIN.",
  },
  delivered: {
    label: "Delivered",
    badgeText: "DELIVERED",
    tone: "success",
    description: "Shipment has been marked delivered by the courier partner.",
  },
  exception: {
    label: "Delivery Exception",
    badgeText: "ATTENTION",
    tone: "warning",
    description:
      "Courier reported a hold, delay, or delivery exception. Our operations team is reviewing it.",
  },
  rto: {
    label: "Return to Origin (RTO)",
    badgeText: "RTO",
    tone: "danger",
    description:
      "Shipment is returning to THRISHU’S ORNAMENTS origin after failed delivery or cancellation.",
  },
};

export function getShipmentStatusMeta(
  status: ShipmentStatusValue
): ShipmentStatusMeta {
  return SHIPMENT_STATUS_META[status];
}

/**
 * Explicit mapping from documented Shiprocket v1 shipment status IDs to THRISUS
 * internal shipment statuses. Unknown IDs are NEVER guessed or treated as success.
 */
export const SHIPROCKET_STATUS_CODE_MAP: Readonly<
  Record<number, ShipmentStatusValue>
> = {
  1: "label_created", // AWB Assigned
  2: "label_created", // Label Generated
  3: "pickup_scheduled", // Pickup Scheduled/Generated
  4: "pickup_scheduled", // Pickup Queued
  5: "pickup_scheduled", // Manifest Generated
  6: "in_transit", // Shipped
  7: "delivered", // Delivered
  8: "exception", // Cancelled (requires ops reconciliation before any re-dispatch)
  9: "rto", // RTO Initiated
  10: "rto", // RTO Delivered
  11: "label_created", // Pending
  12: "exception", // Lost
  13: "exception", // Pickup Error
  14: "rto", // RTO Acknowledged
  15: "pickup_scheduled", // Pickup Rescheduled
  16: "exception", // Cancellation Requested
  17: "in_transit", // Out For Delivery
  18: "in_transit", // In Transit
  19: "pickup_scheduled", // Out For Pickup
  20: "exception", // Pickup Exception
  21: "exception", // Undelivered
  22: "exception", // Delayed
  23: "exception", // Partial Delivered (flag for reconciliation)
  24: "exception", // Destroyed
  25: "exception", // Damaged
  27: "pickup_scheduled", // Pickup Booked
  38: "in_transit", // Reached at Destination Hub
  39: "exception", // Misrouted
  40: "rto", // RTO NDR
  41: "rto", // RTO OFD
  42: "in_transit", // Picked Up
  45: "exception", // Cancelled Before Dispatched
  46: "rto", // RTO In Transit
  47: "exception", // QC Failed
  48: "rto", // Reached Warehouse (RTO)
};

export const SHIPROCKET_STATUS_LABEL_MAP: Readonly<
  Record<string, ShipmentStatusValue>
> = {
  "AWB ASSIGNED": "label_created",
  "LABEL GENERATED": "label_created",
  NEW: "not_created",
  PENDING: "label_created",
  "PICKUP SCHEDULED": "pickup_scheduled",
  "PICKUP GENERATED": "pickup_scheduled",
  "PICKUP SCHEDULED/GENERATED": "pickup_scheduled",
  "PICKUP QUEUED": "pickup_scheduled",
  "PICKUP BOOKED": "pickup_scheduled",
  "PICKUP RESCHEDULED": "pickup_scheduled",
  "MANIFEST GENERATED": "pickup_scheduled",
  "OUT FOR PICKUP": "pickup_scheduled",
  "PICKED UP": "in_transit",
  SHIPPED: "in_transit",
  "IN TRANSIT": "in_transit",
  "OUT FOR DELIVERY": "in_transit",
  "REACHED AT DESTINATION HUB": "in_transit",
  "HANDOVER TO COURIER": "in_transit",
  DELIVERED: "delivered",
  CANCELED: "exception",
  CANCELLED: "exception",
  "CANCELLATION REQUESTED": "exception",
  "CANCELLED BEFORE DISPATCHED": "exception",
  "PICKUP ERROR": "exception",
  "PICKUP EXCEPTION": "exception",
  UNDELIVERED: "exception",
  DELAYED: "exception",
  LOST: "exception",
  DAMAGED: "exception",
  DESTROYED: "exception",
  MISROUTED: "exception",
  "PARTIAL DELIVERED": "exception",
  "RTO INITIATED": "rto",
  "RTO IN TRANSIT": "rto",
  "RTO IN INTRANSIT": "rto",
  "RTO DELIVERED": "rto",
  "RTO ACKNOWLEDGED": "rto",
  "RTO NDR": "rto",
  "RTO OFD": "rto",
  "REACHED WAREHOUSE": "rto",
};

export interface ShiprocketStatusMappingResult {
  mappedStatus: ShipmentStatusValue | null;
  isUnknown: boolean;
  normalizedLabel: string | null;
}

export function mapShiprocketStatusToInternal(params: {
  statusCode?: number | null;
  statusLabel?: string | null;
}): ShiprocketStatusMappingResult {
  const normalizedLabel = params.statusLabel
    ? params.statusLabel.trim().replace(/\s+/g, " ").toUpperCase()
    : null;

  if (
    typeof params.statusCode === "number" &&
    Number.isInteger(params.statusCode)
  ) {
    const mappedByCode = SHIPROCKET_STATUS_CODE_MAP[params.statusCode];
    if (mappedByCode) {
      return {
        mappedStatus: mappedByCode,
        isUnknown: false,
        normalizedLabel,
      };
    }
    // An explicit status code that is missing from our approved map must be
    // flagged for reconciliation rather than silently forced via label guessing.
    return {
      mappedStatus: null,
      isUnknown: true,
      normalizedLabel,
    };
  }

  if (normalizedLabel) {
    const mappedByLabel = SHIPROCKET_STATUS_LABEL_MAP[normalizedLabel];
    if (mappedByLabel) {
      return {
        mappedStatus: mappedByLabel,
        isUnknown: false,
        normalizedLabel,
      };
    }
  }

  return {
    mappedStatus: null,
    isUnknown: true,
    normalizedLabel,
  };
}

export interface CodReconciliationEvaluation {
  status: CodReconciliationStatusValue;
  needsReconciliation: boolean;
  reason: string | null;
}

export function evaluateCodReconciliation(params: {
  paymentMethod: "prepaid" | "cod";
  codExpectedPaise: number;
  codReportedPaise: number | null;
  mappedStatus: ShipmentStatusValue | null;
  currentCodStatus: CodReconciliationStatusValue;
}): CodReconciliationEvaluation {
  if (params.paymentMethod !== "cod") {
    return {
      status: "not_applicable",
      needsReconciliation: false,
      reason: null,
    };
  }

  if (
    typeof params.codReportedPaise === "number" &&
    Number.isInteger(params.codReportedPaise)
  ) {
    if (params.codReportedPaise === params.codExpectedPaise) {
      return {
        status: "matched",
        needsReconciliation: false,
        reason: null,
      };
    }

    return {
      status: "mismatch",
      needsReconciliation: true,
      reason: "COD_AMOUNT_MISMATCH",
    };
  }

  if (
    params.mappedStatus === "delivered" &&
    (params.currentCodStatus === "pending" ||
      params.currentCodStatus === "not_applicable")
  ) {
    return {
      status: "missing_collection",
      needsReconciliation: true,
      reason: "COD_COLLECTION_UNREPORTED",
    };
  }

  return {
    status: params.currentCodStatus === "not_applicable"
      ? "pending"
      : params.currentCodStatus,
    needsReconciliation:
      params.currentCodStatus === "mismatch" ||
      params.currentCodStatus === "missing_collection",
    reason:
      params.currentCodStatus === "mismatch"
        ? "COD_AMOUNT_MISMATCH"
        : params.currentCodStatus === "missing_collection"
          ? "COD_COLLECTION_UNREPORTED"
          : null,
  };
}

export interface PackageDimensionsSpec {
  weightGrams: number;
  lengthCm: number;
  breadthCm: number;
  heightCm: number;
}

export function resolvePackageDimensionsAndWeight(params: {
  override?: Partial<PackageDimensionsSpec> | null;
  serverDefault?: PackageDimensionsSpec | null;
}):
  | { ok: true; value: PackageDimensionsSpec }
  | { ok: false; code: string; message: string } {
  const weightGrams =
    params.override?.weightGrams ?? params.serverDefault?.weightGrams;
  const lengthCm = params.override?.lengthCm ?? params.serverDefault?.lengthCm;
  const breadthCm =
    params.override?.breadthCm ?? params.serverDefault?.breadthCm;
  const heightCm = params.override?.heightCm ?? params.serverDefault?.heightCm;

  if (
    typeof weightGrams !== "number" ||
    !Number.isInteger(weightGrams) ||
    weightGrams <= 0 ||
    weightGrams > 50000
  ) {
    return {
      ok: false,
      code: "MISSING_PACKAGE_WEIGHT",
      message:
        "Approved positive package weight in grams (1–50000g) is required before creating a shipment.",
    };
  }

  if (
    typeof lengthCm !== "number" ||
    typeof breadthCm !== "number" ||
    typeof heightCm !== "number" ||
    !Number.isFinite(lengthCm) ||
    !Number.isFinite(breadthCm) ||
    !Number.isFinite(heightCm) ||
    lengthCm <= 0 ||
    breadthCm <= 0 ||
    heightCm <= 0 ||
    lengthCm > 200 ||
    breadthCm > 200 ||
    heightCm > 200
  ) {
    return {
      ok: false,
      code: "MISSING_PACKAGE_DIMENSIONS",
      message:
        "Approved positive package dimensions (length, breadth, height in cm) are required before creating a shipment.",
    };
  }

  return {
    ok: true,
    value: {
      weightGrams,
      lengthCm: Number(lengthCm.toFixed(2)),
      breadthCm: Number(breadthCm.toFixed(2)),
      heightCm: Number(heightCm.toFixed(2)),
    },
  };
}

export function isShipmentTrackingStale(params: {
  status: ShipmentStatusValue;
  latestEventAt: string | null;
  updatedAt: string;
  nowMs?: number;
}): boolean {
  if (
    params.status === "not_created" ||
    params.status === "delivered" ||
    params.status === "rto"
  ) {
    return false;
  }

  const referenceIso = params.latestEventAt ?? params.updatedAt;
  const refMs = Date.parse(referenceIso);
  if (!Number.isFinite(refMs)) {
    return false;
  }

  const nowMs = params.nowMs ?? Date.now();
  const ageHours = (nowMs - refMs) / (1000 * 60 * 60);
  return ageHours >= STALE_TRACKING_THRESHOLD_HOURS;
}

export const packageSpecSchema = z
  .object({
    weightGrams: z.number().int().positive().max(50000),
    lengthCm: z.number().positive().max(200),
    breadthCm: z.number().positive().max(200),
    heightCm: z.number().positive().max(200),
  })
  .strict();

export const dispatchShipmentRequestSchema = z
  .object({
    orderId: z.string().regex(SHIPPING_ORDER_ID_REGEX, "Invalid order ID"),
    idempotencyKey: z
      .string()
      .regex(IDEMPOTENCY_KEY_REGEX, "Valid idempotency key is required"),
    courierId: z.number().int().positive().optional(),
    allowReconcile: z.boolean().optional().default(false),
    packageSpec: packageSpecSchema.optional(),
  })
  .strict();

export const syncShipmentRequestSchema = z
  .object({
    action: z.enum(["sync_tracking", "mark_reconciled"]).default("sync_tracking"),
    note: z.string().trim().max(240).optional(),
  })
  .strict();

export const shipmentStatusSchema = z.enum(SHIPMENT_STATUSES);

export interface RawShipmentRowLike {
  id: string;
  order_id: string;
  status: ShipmentStatusValue;
  awb_number: string | null;
  courier_name: string | null;
  tracking_url: string | null;
  provider_status_label: string | null;
  latest_event_at: string | null;
  pickup_scheduled_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  updated_at: string;
}

export interface RawShipmentEventRowLike {
  id: string;
  source: string;
  provider_status_label: string | null;
  mapped_status: ShipmentStatusValue | null;
  location: string | null;
  activity: string | null;
  event_timestamp: string | null;
  created_at: string;
}

export function buildCustomerShipmentTrackingDTO(params: {
  orderNumber: string;
  shipment: RawShipmentRowLike;
  events: RawShipmentEventRowLike[];
}): CustomerShipmentTrackingDTO {
  const meta = getShipmentStatusMeta(params.shipment.status);
  const staleTracking = isShipmentTrackingStale({
    status: params.shipment.status,
    latestEventAt: params.shipment.latest_event_at,
    updatedAt: params.shipment.updated_at,
  });

  return {
    shipmentId: params.shipment.id,
    orderId: params.shipment.order_id,
    orderNumber: params.orderNumber,
    status: params.shipment.status,
    statusLabel: meta.label,
    statusBadge: meta.badgeText,
    statusTone: meta.tone,
    statusDescription: meta.description,
    awbNumber: params.shipment.awb_number,
    courierName: params.shipment.courier_name,
    trackingUrl: params.shipment.tracking_url,
    providerStatusLabel: params.shipment.provider_status_label,
    latestEventAt: params.shipment.latest_event_at,
    pickupScheduledAt: params.shipment.pickup_scheduled_at,
    shippedAt: params.shipment.shipped_at,
    deliveredAt: params.shipment.delivered_at,
    staleTracking,
    events: params.events.map((ev) => ({
      id: ev.id,
      source:
        ev.source === "dispatch" ||
        ev.source === "webhook" ||
        ev.source === "poll" ||
        ev.source === "admin_reconcile"
          ? ev.source
          : "webhook",
      statusLabel:
        ev.provider_status_label ??
        (ev.mapped_status ? getShipmentStatusMeta(ev.mapped_status).label : "Update Logged"),
      mappedStatus: ev.mapped_status,
      location: ev.location,
      activity: ev.activity,
      eventTimestamp: ev.event_timestamp,
      createdAt: ev.created_at,
    })),
  };
}
