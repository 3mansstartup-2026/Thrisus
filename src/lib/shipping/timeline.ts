import type { OrderDTO } from "../orders/types";
import type { ShipmentBadgeTone } from "./types";

export interface CustomerUnifiedTimelineEntryDTO {
  id: string;
  key: string;
  stageLabel: string;
  statusTone: ShipmentBadgeTone;
  detail: string;
  location: string | null;
  timestampIso: string;
  sourceKind: "order" | "shipment";
}

function mapOrderHistoryEntry(params: {
  entry: OrderDTO["history"][number];
  paymentMethod: OrderDTO["paymentMethod"];
}): CustomerUnifiedTimelineEntryDTO {
  const { entry, paymentMethod } = params;
  switch (entry.toStatus) {
    case "pending_payment":
      return {
        id: `ord-${entry.id}`,
        key: `order:${entry.toStatus}:${entry.createdAt}`,
        stageLabel: "Order Placed · Awaiting Payment Verification",
        statusTone: "info",
        detail:
          entry.note ??
          "Order snapshot created and awaiting payment confirmation.",
        location: null,
        timestampIso: entry.createdAt,
        sourceKind: "order",
      };
    case "payment_failed":
      return {
        id: `ord-${entry.id}`,
        key: `order:${entry.toStatus}:${entry.createdAt}`,
        stageLabel: "Payment Incomplete",
        statusTone: "danger",
        detail:
          entry.note ??
          "Payment did not complete. No funds were captured.",
        location: null,
        timestampIso: entry.createdAt,
        sourceKind: "order",
      };
    case "confirmed":
      return {
        id: `ord-${entry.id}`,
        key: `order:${entry.toStatus}:${entry.createdAt}`,
        stageLabel:
          paymentMethod === "cod"
            ? "Order Confirmed (Cash on Delivery)"
            : "Order Confirmed · Payment Verified",
        statusTone: "success",
        detail:
          entry.note ??
          (paymentMethod === "cod"
            ? "Confirmed for Cash on Delivery and queued for fulfilment."
            : "Payment captured and order queued for fulfilment."),
        location: null,
        timestampIso: entry.createdAt,
        sourceKind: "order",
      };
    case "processing":
      return {
        id: `ord-${entry.id}`,
        key: `order:${entry.toStatus}:${entry.createdAt}`,
        stageLabel: "Preparing Parcel",
        statusTone: "info",
        detail:
          entry.note ??
          "Your pieces are being checked and packed by THRISHU’S ORNAMENTS fulfilment.",
        location: null,
        timestampIso: entry.createdAt,
        sourceKind: "order",
      };
    case "shipped":
      return {
        id: `ord-${entry.id}`,
        key: `order:${entry.toStatus}:${entry.createdAt}`,
        stageLabel: "Dispatched to Courier",
        statusTone: "info",
        detail:
          entry.note ?? "Parcel has been handed over to the courier network.",
        location: null,
        timestampIso: entry.createdAt,
        sourceKind: "order",
      };
    case "delivered":
      return {
        id: `ord-${entry.id}`,
        key: `order:${entry.toStatus}:${entry.createdAt}`,
        stageLabel: "Delivered",
        statusTone: "success",
        detail: entry.note ?? "Courier marked the shipment delivered.",
        location: null,
        timestampIso: entry.createdAt,
        sourceKind: "order",
      };
    case "cancelled":
      return {
        id: `ord-${entry.id}`,
        key: `order:${entry.toStatus}:${entry.createdAt}`,
        stageLabel: "Order Cancelled",
        statusTone: "danger",
        detail: entry.note ?? "This order has been cancelled.",
        location: null,
        timestampIso: entry.createdAt,
        sourceKind: "order",
      };
    case "return_requested":
      return {
        id: `ord-${entry.id}`,
        key: `order:${entry.toStatus}:${entry.createdAt}`,
        stageLabel: "Return Requested",
        statusTone: "warning",
        detail: entry.note ?? "A return request is open for this order.",
        location: null,
        timestampIso: entry.createdAt,
        sourceKind: "order",
      };
    case "returned":
      return {
        id: `ord-${entry.id}`,
        key: `order:${entry.toStatus}:${entry.createdAt}`,
        stageLabel: "Returned",
        statusTone: "neutral",
        detail: entry.note ?? "Returned pieces have been received.",
        location: null,
        timestampIso: entry.createdAt,
        sourceKind: "order",
      };
    case "refunded":
      return {
        id: `ord-${entry.id}`,
        key: `order:${entry.toStatus}:${entry.createdAt}`,
        stageLabel: "Refund Processed",
        statusTone: "success",
        detail: entry.note ?? "Refund has been recorded against this order.",
        location: null,
        timestampIso: entry.createdAt,
        sourceKind: "order",
      };
    default:
      return {
        id: `ord-${entry.id}`,
        key: `order:${entry.toStatus}:${entry.createdAt}`,
        stageLabel: "Order Updated",
        statusTone: "neutral",
        detail: entry.note ?? "Order status updated.",
        location: null,
        timestampIso: entry.createdAt,
        sourceKind: "order",
      };
  }
}

function mapShipmentStatusTone(
  mappedStatus: string | null
): ShipmentBadgeTone {
  if (mappedStatus === "delivered") return "success";
  if (mappedStatus === "exception") return "warning";
  if (mappedStatus === "rto") return "danger";
  if (
    mappedStatus === "label_created" ||
    mappedStatus === "pickup_scheduled" ||
    mappedStatus === "in_transit"
  ) {
    return "info";
  }
  return "neutral";
}

function friendlyShipmentStageTitle(
  mappedStatus: string | null,
  rawLabel: string
): string {
  const upper = rawLabel.trim().toUpperCase();
  if (upper.includes("OUT FOR DELIVERY")) return "Out for Delivery";
  if (upper.includes("PICKED UP")) return "Picked Up by Courier";
  if (upper.includes("AWB ASSIGNED") || mappedStatus === "label_created") {
    return "Shipment Created · AWB Assigned";
  }
  if (mappedStatus === "pickup_scheduled") return "Courier Pickup Scheduled";
  if (mappedStatus === "in_transit") return "In Transit";
  if (mappedStatus === "delivered") return "Delivered by Courier";
  if (mappedStatus === "exception") return "Courier Exception / Delay";
  if (mappedStatus === "rto") return "Return to Origin (RTO)";
  return "Courier Status Update";
}

/**
 * Builds a chronologically sorted, deduplicated customer timeline grounded
 * strictly in stored DB order history and shipment events. Never fabricates
 * delivery estimates or leaks internal ops notes / reconciliation details.
 */
export function buildUnifiedCustomerOrderTimeline(
  order: Pick<OrderDTO, "paymentMethod" | "history" | "shipment">
): CustomerUnifiedTimelineEntryDTO[] {
  const entries: CustomerUnifiedTimelineEntryDTO[] = [];
  const seenKeys = new Set<string>();

  for (const h of order.history) {
    // Defense-in-depth: never render private ops notes or escalations even if passed in memory
    if (
      h.reasonCode === "ops_note" ||
      h.reasonCode === "refund_cancel_escalation"
    ) {
      continue;
    }
    const mapped = mapOrderHistoryEntry({
      entry: h,
      paymentMethod: order.paymentMethod,
    });
    if (!seenKeys.has(mapped.key)) {
      seenKeys.add(mapped.key);
      entries.push(mapped);
    }
  }

  for (const ev of order.shipment?.events ?? []) {
    if (ev.source === "admin_reconcile") {
      // Internal ops reconciliation notes are never exposed to customers
      continue;
    }
    const ts = ev.eventTimestamp ?? ev.createdAt;
    const dedupeKey = `shp:${ev.mappedStatus ?? ev.statusLabel}:${ts}`;
    if (seenKeys.has(dedupeKey)) {
      continue;
    }
    seenKeys.add(dedupeKey);
    entries.push({
      id: `shp-${ev.id}`,
      key: dedupeKey,
      stageLabel: friendlyShipmentStageTitle(ev.mappedStatus, ev.statusLabel),
      statusTone: mapShipmentStatusTone(ev.mappedStatus),
      detail: ev.activity ?? ev.statusLabel,
      location: ev.location,
      timestampIso: ts,
      sourceKind: "shipment",
    });
  }

  return entries.sort((a, b) => {
    const tA = Date.parse(a.timestampIso);
    const tB = Date.parse(b.timestampIso);
    if (!Number.isFinite(tA) || !Number.isFinite(tB)) {
      return a.timestampIso.localeCompare(b.timestampIso);
    }
    return tA - tB;
  });
}
