import { z } from "zod";
import type { StaffRole } from "@/types/database.types";

export const STALE_PENDING_PAYMENT_MINUTES = 15;
export const AWAITING_DISPATCH_SLA_HOURS = 24;
export const STALE_SHIPMENT_HOURS = 48;
export const LOW_STOCK_ALERT_THRESHOLD = 3;

export const simulateAlertPayloadSchema = z
  .object({
    scenario: z.enum([
      "staging_error",
      "duplicate_webhook",
      "provider_timeout",
    ]),
    note: z.string().trim().min(3).max(160).optional(),
  })
  .strict();

export type SimulateAlertScenario = z.infer<
  typeof simulateAlertPayloadSchema
>["scenario"];

export type MonitoringAlertSeverity = "critical" | "warning" | "info";

export interface NamedAlertOwner {
  name: string;
  scope: string;
  escalationTarget: string;
}

export const MONITORING_NAMED_OWNERS: Record<
  "worker_payments" | "operations_shipping" | "support_triage" | "catalog_stock",
  NamedAlertOwner
> = {
  worker_payments: {
    name: "Munees",
    scope: "Cloudflare Worker, Storefront 5xx, Razorpay Payments & Webhooks",
    escalationTarget: "Pending client-approved escalation webhook/email",
  },
  operations_shipping: {
    name: "munees (operations)",
    scope: "Shiprocket Dispatch, COD Reconciliation & Stale Fulfilment",
    escalationTarget: "Pending client-approved ops escalation channel",
  },
  support_triage: {
    name: "Support Desk",
    scope: "Pending Refunds & Order Triage",
    escalationTarget: "Pending client-approved support contact",
  },
  catalog_stock: {
    name: "Catalog Manager / Operations",
    scope: "Zero-Stock & Low-Stock Variants",
    escalationTarget: "Pending client-approved inventory contact",
  },
};

export interface MonitoringAlertDTO {
  id: string;
  severity: MonitoringAlertSeverity;
  code: string;
  title: string;
  signal: string;
  count: number;
  threshold: string;
  owner: NamedAlertOwner;
  runbookAnchor: string;
  ackGuidance: string;
}

export interface MonitoringSummaryCardsDTO {
  ordersTodayCount: number | null;
  paidOrdersTodayCount: number | null;
  codOrdersTodayCount: number | null;
  pendingPaymentsCount: number | null;
  failedPaymentsCount: number | null;
  stalePendingOrdersCount: number | null;
  awaitingDispatchCount: number | null;
  delayedDispatchSlaCount: number | null;
  delayedShipmentsCount: number | null;
  exceptionOrRtoShipmentsCount: number | null;
  shipmentReconciliationCount: number | null;
  failedWebhooksCount: number | null;
  refundsAwaitingActionCount: number | null;
  lowStockVariantsCount: number;
  zeroStockVariantsCount: number;
}

export interface StaleOrderReconciliationItemDTO {
  orderId: string;
  orderNumber: string;
  status: string;
  paymentMethod: "prepaid" | "cod";
  paymentStatus: string;
  totalPaise: number;
  ageMinutes: number;
  needsReconciliation: boolean;
  reconciliationReason: string | null;
  createdAt: string;
}

export interface ProviderWebhookFailureDTO {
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

export interface ShipmentExceptionSummaryDTO {
  shipmentId: string;
  orderId: string;
  orderNumber: string;
  status: string;
  awbLast4: string | null;
  needsReconciliation: boolean;
  reconciliationReason: string | null;
  codReconciliationStatus: string;
  staleTracking: boolean;
  updatedAt: string;
}

export interface LowStockVariantAlertDTO {
  variantId: string;
  sku: string;
  productSlug: string;
  productTitle: string;
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
}

export interface IntegrationReadinessDTO {
  supabaseConfigured: boolean;
  cloudinaryConfigured: boolean;
  razorpayConfigured: boolean;
  razorpayWebhookConfigured: boolean;
  shiprocketConfigured: boolean;
  shiprocketWebhookConfigured: boolean;
  alertDestinationConfigured: boolean;
}

export interface MonitoringSnapshotDTO {
  generatedAt: string;
  environment: string;
  isPreviewMode: boolean;
  role: StaffRole;
  integrations: IntegrationReadinessDTO;
  cards: MonitoringSummaryCardsDTO;
  alerts: MonitoringAlertDTO[];
  staleOrders: StaleOrderReconciliationItemDTO[];
  failedWebhooks: ProviderWebhookFailureDTO[];
  shipmentExceptions: ShipmentExceptionSummaryDTO[];
  lowStockVariants: LowStockVariantAlertDTO[];
  pendingBlockers: readonly { id: string; title: string; detail: string }[];
}

export const UNRESOLVED_MONITORING_BLOCKERS = [
  {
    id: "alert-destinations-contacts",
    title: "External alert destinations & support contacts",
    detail:
      "Cloudflare Worker Observability and in-app /admin/monitoring alerts are active; no external webhook/email/PagerDuty destination is wired until client-approved endpoints and escalation contacts are provided.",
  },
  {
    id: "retention-sampling-budget",
    title: "Log retention & production sampling budget",
    detail:
      "Staging uses 100% redacted structured logs (0.25 traces, query strings redacted). Production retention windows and Cloudflare Workers paid tier limits require client budget confirmation before production deploy.",
  },
  {
    id: "dispatch-sla-escalation-hours",
    title: "Provisional SLA & escalation hours",
    detail:
      "Operational thresholds (15m stale pending payment, 24h dispatch queue warning, 48h stale courier scan, <=3 low stock) are provisional baselines pending client sign-off.",
  },
] as const;

export function maskAwbLast4(awb: string | null | undefined): string | null {
  const trimmed = awb?.trim();
  if (!trimmed) return null;
  return trimmed.length <= 4 ? "****" : `***${trimmed.slice(-4)}`;
}

export function buildMonitoringAlerts(params: {
  cards: MonitoringSummaryCardsDTO;
  integrations: IntegrationReadinessDTO;
}): MonitoringAlertDTO[] {
  const alerts: MonitoringAlertDTO[] = [];
  const { cards, integrations } = params;

  if ((cards.failedWebhooksCount ?? 0) > 0) {
    alerts.push({
      id: "alert-failed-webhooks",
      severity: "critical",
      code: "WEBHOOK_FAILURE_BACKLOG",
      title: "Provider webhook failures or reconciliation cases",
      signal: `${cards.failedWebhooksCount} callback event(s) require triage across Razorpay/Shiprocket.`,
      count: cards.failedWebhooksCount ?? 0,
      threshold: "> 0 failed or reconciliation_required events",
      owner: MONITORING_NAMED_OWNERS.worker_payments,
      runbookAnchor: "docs/T4.3-monitoring-runbooks.md#webhook-failure-backlog",
      ackGuidance:
        "Inspect providerEventId & safeErrorCode in Failed Webhooks below, verify provider dashboard event delivery, and reconcile order/shipment state before retry.",
    });
  }

  if ((cards.stalePendingOrdersCount ?? 0) > 0) {
    alerts.push({
      id: "alert-stale-pending-orders",
      severity: "warning",
      code: "STALE_PENDING_PAYMENTS",
      title: "Stale pending payments or reconciliation-flagged orders",
      signal: `${cards.stalePendingOrdersCount} order(s) stuck in pending_payment (>15m) or flagged needs_reconciliation.`,
      count: cards.stalePendingOrdersCount ?? 0,
      threshold: `> ${STALE_PENDING_PAYMENT_MINUTES}m in pending_payment or needs_reconciliation = true`,
      owner: MONITORING_NAMED_OWNERS.worker_payments,
      runbookAnchor: "docs/T4.3-monitoring-runbooks.md#razorpay-stale-reconciliation",
      ackGuidance:
        "Check Razorpay order/payment state by internal orderId before capturing/cancelling or releasing inventory holds.",
    });
  }

  if ((cards.refundsAwaitingActionCount ?? 0) > 0) {
    alerts.push({
      id: "alert-refunds-awaiting",
      severity: "warning",
      code: "REFUNDS_AWAITING_ACTION",
      title: "Refunds awaiting processing or Owner review",
      signal: `${cards.refundsAwaitingActionCount} pending refund(s) or cancelled captured-payment escalations need follow-up.`,
      count: cards.refundsAwaitingActionCount ?? 0,
      threshold: "> 0 pending refunds",
      owner: MONITORING_NAMED_OWNERS.support_triage,
      runbookAnchor: "docs/T4.3-monitoring-runbooks.md#refund-escalation-reconciliation",
      ackGuidance:
        "Owner verifies Razorpay refund status and records final refund state; Support never issues silent automatic refunds.",
    });
  }

  if (
    (cards.exceptionOrRtoShipmentsCount ?? 0) > 0 ||
    (cards.shipmentReconciliationCount ?? 0) > 0
  ) {
    const totalShipIssues =
      (cards.exceptionOrRtoShipmentsCount ?? 0) +
      (cards.shipmentReconciliationCount ?? 0);
    alerts.push({
      id: "alert-shiprocket-exceptions",
      severity: (cards.shipmentReconciliationCount ?? 0) > 0 ? "critical" : "warning",
      code: "SHIPMENT_EXCEPTION_OR_COD_RECONCILIATION",
      title: "Shiprocket exceptions, RTO, or COD mismatches",
      signal: `${cards.exceptionOrRtoShipmentsCount ?? 0} exception/RTO and ${cards.shipmentReconciliationCount ?? 0} reconciliation/COD issue(s).`,
      count: totalShipIssues,
      threshold: "> 0 exception, rto, needs_reconciliation, or COD mismatch",
      owner: MONITORING_NAMED_OWNERS.operations_shipping,
      runbookAnchor: "docs/T4.3-monitoring-runbooks.md#shiprocket-exception-and-cod",
      ackGuidance:
        "Review /admin/shipping reconciliation section and sync tracking AWB before retrying dispatch or adjusting COD ledger.",
    });
  }

  if ((cards.delayedDispatchSlaCount ?? 0) > 0 || (cards.delayedShipmentsCount ?? 0) > 0) {
    alerts.push({
      id: "alert-dispatch-or-courier-delay",
      severity: "warning",
      code: "DISPATCH_OR_COURIER_DELAY",
      title: "Confirmed orders awaiting dispatch SLA or stale courier tracking",
      signal: `${cards.delayedDispatchSlaCount ?? 0} unshipped >${AWAITING_DISPATCH_SLA_HOURS}h and ${cards.delayedShipmentsCount ?? 0} courier scans >${STALE_SHIPMENT_HOURS}h.`,
      count:
        (cards.delayedDispatchSlaCount ?? 0) + (cards.delayedShipmentsCount ?? 0),
      threshold: `Dispatch > ${AWAITING_DISPATCH_SLA_HOURS}h or scan > ${STALE_SHIPMENT_HOURS}h`,
      owner: MONITORING_NAMED_OWNERS.operations_shipping,
      runbookAnchor: "docs/T4.3-monitoring-runbooks.md#dispatch-sla-and-stale-tracking",
      ackGuidance:
        "Dispatch eligible queued orders in /admin/shipping and run manual AWB sync on active parcels.",
    });
  }

  if (cards.zeroStockVariantsCount > 0 || cards.lowStockVariantsCount > 0) {
    alerts.push({
      id: "alert-low-stock",
      severity: cards.zeroStockVariantsCount > 0 ? "warning" : "info",
      code: "LOW_OR_ZERO_STOCK_VARIANTS",
      title: "Low-stock or out-of-stock active catalog variants",
      signal: `${cards.zeroStockVariantsCount} zero-stock and ${cards.lowStockVariantsCount} low-stock (<= ${LOW_STOCK_ALERT_THRESHOLD}) variants.`,
      count: cards.zeroStockVariantsCount + cards.lowStockVariantsCount,
      threshold: `stock_quantity <= ${LOW_STOCK_ALERT_THRESHOLD}`,
      owner: MONITORING_NAMED_OWNERS.catalog_stock,
      runbookAnchor: "docs/T4.3-monitoring-runbooks.md#low-stock-triage",
      ackGuidance:
        "Review variant balances in /admin/operations and record an audited stock adjustment only after physical count verification.",
    });
  }

  if (!integrations.alertDestinationConfigured) {
    alerts.push({
      id: "alert-destination-unconfigured",
      severity: "info",
      code: "EXTERNAL_ALERT_DESTINATION_PENDING",
      title: "External alert routing awaiting client destination approval",
      signal:
        "Structured logs and Cloudflare Workers Observability are active; external Slack/email/webhook sinks remain intentionally unconfigured.",
      count: 1,
      threshold: "Client-approved alert destination setup",
      owner: MONITORING_NAMED_OWNERS.worker_payments,
      runbookAnchor: "docs/T4.3-monitoring-runbooks.md#alert-routing-handover",
      ackGuidance:
        "Connect client-approved notification destinations in Cloudflare Workers Observability during UAT/launch handover.",
    });
  }

  return alerts;
}

export function scopeMonitoringSnapshotForRole(
  snapshot: MonitoringSnapshotDTO,
  staffRole: StaffRole
): MonitoringSnapshotDTO {
  if (staffRole === "owner") {
    return snapshot;
  }

  if (staffRole === "catalog_manager") {
    return {
      ...snapshot,
      role: staffRole,
      cards: {
        ordersTodayCount: null,
        paidOrdersTodayCount: null,
        codOrdersTodayCount: null,
        pendingPaymentsCount: null,
        failedPaymentsCount: null,
        stalePendingOrdersCount: null,
        awaitingDispatchCount: null,
        delayedDispatchSlaCount: null,
        delayedShipmentsCount: null,
        exceptionOrRtoShipmentsCount: null,
        shipmentReconciliationCount: null,
        failedWebhooksCount: null,
        refundsAwaitingActionCount: null,
        lowStockVariantsCount: snapshot.cards.lowStockVariantsCount,
        zeroStockVariantsCount: snapshot.cards.zeroStockVariantsCount,
      },
      alerts: snapshot.alerts.filter(
        (a) =>
          a.code === "LOW_OR_ZERO_STOCK_VARIANTS" ||
          a.code === "EXTERNAL_ALERT_DESTINATION_PENDING"
      ),
      staleOrders: [],
      failedWebhooks: [],
      shipmentExceptions: [],
    };
  }

  if (staffRole === "fulfillment") {
    return {
      ...snapshot,
      role: staffRole,
      cards: {
        ...snapshot.cards,
        ordersTodayCount: null,
        paidOrdersTodayCount: null,
        codOrdersTodayCount: null,
        pendingPaymentsCount: null,
        failedPaymentsCount: null,
        stalePendingOrdersCount: null,
        refundsAwaitingActionCount: null,
      },
      alerts: snapshot.alerts.filter(
        (a) =>
          a.code !== "STALE_PENDING_PAYMENTS" &&
          a.code !== "REFUNDS_AWAITING_ACTION"
      ),
      staleOrders: [],
      failedWebhooks: snapshot.failedWebhooks.filter(
        (w) => w.provider === "shiprocket"
      ),
    };
  }

  // support: read-only operational alerts & triage without staff/admin management or simulation privileges
  return {
    ...snapshot,
    role: staffRole,
  };
}
