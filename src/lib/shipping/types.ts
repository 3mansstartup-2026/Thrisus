export const SHIPMENT_STATUSES = [
  "not_created",
  "label_created",
  "pickup_scheduled",
  "in_transit",
  "delivered",
  "exception",
  "rto",
] as const;

export type ShipmentStatusValue = (typeof SHIPMENT_STATUSES)[number];

export const COD_RECONCILIATION_STATUSES = [
  "not_applicable",
  "pending",
  "matched",
  "mismatch",
  "missing_collection",
] as const;

export type CodReconciliationStatusValue =
  (typeof COD_RECONCILIATION_STATUSES)[number];

export const SHIPMENT_EVENT_SOURCES = [
  "dispatch",
  "webhook",
  "poll",
  "admin_reconcile",
] as const;

export type ShipmentEventSource = (typeof SHIPMENT_EVENT_SOURCES)[number];

export type ShipmentBadgeTone =
  | "neutral"
  | "info"
  | "warning"
  | "success"
  | "danger";

export interface ShipmentStatusMeta {
  label: string;
  badgeText: string;
  tone: ShipmentBadgeTone;
  description: string;
}

export interface ShipmentEventDTO {
  id: string;
  source: ShipmentEventSource;
  statusLabel: string;
  mappedStatus: ShipmentStatusValue | null;
  location: string | null;
  activity: string | null;
  eventTimestamp: string | null;
  createdAt: string;
}

export interface CustomerShipmentTrackingDTO {
  shipmentId: string;
  orderId: string;
  orderNumber: string;
  status: ShipmentStatusValue;
  statusLabel: string;
  statusBadge: string;
  statusTone: ShipmentBadgeTone;
  statusDescription: string;
  awbNumber: string | null;
  courierName: string | null;
  trackingUrl: string | null;
  providerStatusLabel: string | null;
  latestEventAt: string | null;
  pickupScheduledAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  staleTracking: boolean;
  events: ShipmentEventDTO[];
}

export interface AdminShipmentRecordDTO {
  shipmentId: string;
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  paymentMethod: "prepaid" | "cod";
  paymentStatus: string;
  totalPaise: number;
  status: ShipmentStatusValue;
  statusLabel: string;
  statusTone: ShipmentBadgeTone;
  awbNumber: string | null;
  providerOrderId: string | null;
  providerShipmentId: string | null;
  courierName: string | null;
  trackingUrl: string | null;
  labelUrl: string | null;
  packageWeightGrams: number;
  packageLengthCm: number;
  packageBreadthCm: number;
  packageHeightCm: number;
  codExpectedPaise: number;
  codReportedPaise: number | null;
  codReconciliationStatus: CodReconciliationStatusValue;
  attemptCount: number;
  lastAttemptAt: string | null;
  nextRetryAt: string | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  needsReconciliation: boolean;
  reconciliationReason: string | null;
  latestEventAt: string | null;
  staleTracking: boolean;
  updatedAt: string;
}

export interface AdminDispatchEligibleOrderDTO {
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  paymentMethod: "prepaid" | "cod";
  paymentStatus: string;
  totalPaise: number;
  postalCode: string;
  city: string;
  state: string;
  createdAt: string;
  shipmentStatus: ShipmentStatusValue | null;
}

export interface AdminFailedWebhookDTO {
  id: string;
  provider: string;
  providerEventId: string;
  eventType: string;
  processingStatus: string;
  orderId: string | null;
  shipmentId: string | null;
  safeErrorCode: string | null;
  attemptCount: number;
  receivedAt: string;
  processedAt: string | null;
}

export interface AdminShippingOverviewDTO {
  shiprocketConfigured: boolean;
  pickupLocationConfigured: boolean;
  defaultPackageConfigured: boolean;
  eligibleOrders: AdminDispatchEligibleOrderDTO[];
  reconciliationShipments: AdminShipmentRecordDTO[];
  staleShipments: AdminShipmentRecordDTO[];
  recentShipments: AdminShipmentRecordDTO[];
  failedWebhooks: AdminFailedWebhookDTO[];
}
