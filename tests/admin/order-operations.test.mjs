import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  adminOrderActionRequestSchema,
  adminOrderListQuerySchema,
  canRoleAccessAdminOrders,
  canRolePerformAdminOrderAction,
  maskPhoneForSearchList,
  maskRecipientForSearchList,
  sanitizeOrderSearchToken,
} from "../../src/lib/admin/order-operations-schemas.ts";
import { buildUnifiedCustomerOrderTimeline } from "../../src/lib/shipping/timeline.ts";

const ROOT_DIR = process.cwd();

describe("@admin @security @shipping T3.4 order operations RBAC, schemas, and unified customer timeline", () => {
  it("enforces role matrix across Owner, Fulfillment, Support, and Catalog Manager @admin @security", () => {
    assert.equal(canRoleAccessAdminOrders("owner"), true);
    assert.equal(canRoleAccessAdminOrders("fulfillment"), true);
    assert.equal(canRoleAccessAdminOrders("support"), true);
    assert.equal(canRoleAccessAdminOrders("catalog_manager"), false);
    assert.equal(canRoleAccessAdminOrders(null), false);

    // advance_processing -> owner, fulfillment only
    assert.equal(canRolePerformAdminOrderAction("owner", "advance_processing"), true);
    assert.equal(
      canRolePerformAdminOrderAction("fulfillment", "advance_processing"),
      true
    );
    assert.equal(
      canRolePerformAdminOrderAction("support", "advance_processing"),
      false
    );
    assert.equal(
      canRolePerformAdminOrderAction("catalog_manager", "advance_processing"),
      false
    );

    // add_note -> owner, fulfillment, support
    assert.equal(canRolePerformAdminOrderAction("owner", "add_note"), true);
    assert.equal(canRolePerformAdminOrderAction("fulfillment", "add_note"), true);
    assert.equal(canRolePerformAdminOrderAction("support", "add_note"), true);
    assert.equal(
      canRolePerformAdminOrderAction("catalog_manager", "add_note"),
      false
    );

    // escalate_refund_or_cancel -> owner, support
    assert.equal(
      canRolePerformAdminOrderAction("owner", "escalate_refund_or_cancel"),
      true
    );
    assert.equal(
      canRolePerformAdminOrderAction("support", "escalate_refund_or_cancel"),
      true
    );
    assert.equal(
      canRolePerformAdminOrderAction("fulfillment", "escalate_refund_or_cancel"),
      false
    );

    // cancel_order -> owner only
    assert.equal(canRolePerformAdminOrderAction("owner", "cancel_order"), true);
    assert.equal(
      canRolePerformAdminOrderAction("fulfillment", "cancel_order"),
      false
    );
    assert.equal(canRolePerformAdminOrderAction("support", "cancel_order"), false);
  });

  it("validates pagination limits, filter enums, strict action payloads, and PostgREST token sanitization @admin @security", () => {
    assert.equal(
      adminOrderListQuerySchema.safeParse({
        q: "TH-20270105",
        orderStatus: "confirmed",
        paymentMethod: "cod",
        page: 1,
        pageSize: 20,
      }).success,
      true
    );

    // Reject oversized page size (>50) or arbitrary status/keys
    assert.equal(
      adminOrderListQuerySchema.safeParse({ pageSize: 200 }).success,
      false
    );
    assert.equal(
      adminOrderListQuerySchema.safeParse({ sortBy: "guest_token_hash" }).success,
      false
    );
    assert.equal(
      adminOrderListQuerySchema.safeParse({ unexpectedField: "x" }).success,
      false
    );

    // Reject forged payment/order totals in action requests
    assert.equal(
      adminOrderActionRequestSchema.safeParse({
        action: "advance_processing",
        paymentStatus: "captured",
      }).success,
      false
    );
    assert.equal(
      adminOrderActionRequestSchema.safeParse({
        action: "add_note",
        note: "ok",
      }).success,
      false
    );
    assert.equal(
      adminOrderActionRequestSchema.safeParse({
        action: "escalate_refund_or_cancel",
        note: "bad",
      }).success,
      false
    );
    assert.equal(
      adminOrderActionRequestSchema.safeParse({
        action: "escalate_refund_or_cancel",
        note: "Customer requested pre-dispatch cancel review",
      }).success,
      true
    );

    assert.equal(
      sanitizeOrderSearchToken("TH-2027,or(id.eq.1)%"),
      "TH-2027 or id eq 1"
    );
    assert.equal(maskPhoneForSearchList("+919876543210"), "******3210");
    assert.equal(maskRecipientForSearchList("Ananya Iyer"), "Ananya I.");
  });

  it("builds a deduplicated unified customer timeline from stored DB records without leaking internal notes @shipping @security", () => {
    const timeline = buildUnifiedCustomerOrderTimeline({
      paymentMethod: "prepaid",
      history: [
        {
          id: "h1",
          fromStatus: "draft",
          toStatus: "pending_payment",
          source: "checkout",
          reasonCode: "order_created",
          note: "Awaiting Razorpay confirmation.",
          createdAt: "2027-01-05T09:00:00.000Z",
        },
        {
          id: "h2",
          fromStatus: "pending_payment",
          toStatus: "confirmed",
          source: "payment_verify",
          reasonCode: "payment_captured",
          note: "Razorpay payment verified and captured.",
          createdAt: "2027-01-05T09:02:00.000Z",
        },
        {
          id: "h3",
          fromStatus: "confirmed",
          toStatus: "confirmed",
          source: "admin",
          reasonCode: "ops_note",
          note: "INTERNAL VIP CALL BACK NUMBER 9876543210",
          createdAt: "2027-01-05T09:05:00.000Z",
        },
        {
          id: "h4",
          fromStatus: "confirmed",
          toStatus: "confirmed",
          source: "admin",
          reasonCode: "refund_cancel_escalation",
          note: "Escalated internally",
          createdAt: "2027-01-05T09:06:00.000Z",
        },
      ],
      shipment: {
        shipmentId: "shp-1",
        orderId: "ord-1",
        orderNumber: "TH-20270105-0001",
        status: "exception",
        statusLabel: "Delivery Exception",
        statusBadge: "ATTENTION",
        statusTone: "warning",
        statusDescription: "Held",
        awbNumber: "AWB1234",
        courierName: "Delhivery",
        trackingUrl: null,
        providerStatusLabel: "UNDELIVERED",
        latestEventAt: "2027-01-05T15:00:00.000Z",
        pickupScheduledAt: "2027-01-05T10:00:00.000Z",
        shippedAt: "2027-01-05T12:00:00.000Z",
        deliveredAt: null,
        staleTracking: false,
        events: [
          {
            id: "ev1",
            source: "dispatch",
            statusLabel: "AWB ASSIGNED",
            mappedStatus: "label_created",
            location: "Jaipur Warehouse",
            activity: "Airway bill assigned",
            eventTimestamp: "2027-01-05T09:30:00.000Z",
            createdAt: "2027-01-05T09:30:00.000Z",
          },
          {
            id: "ev-dup",
            source: "webhook",
            statusLabel: "AWB ASSIGNED",
            mappedStatus: "label_created",
            location: "Jaipur Warehouse",
            activity: "Duplicate event",
            eventTimestamp: "2027-01-05T09:30:00.000Z",
            createdAt: "2027-01-05T09:31:00.000Z",
          },
          {
            id: "ev-rec",
            source: "admin_reconcile",
            statusLabel: "RECONCILED_BY_OPS",
            mappedStatus: "exception",
            location: null,
            activity: "Internal reconciliation cleared",
            eventTimestamp: "2027-01-05T14:00:00.000Z",
            createdAt: "2027-01-05T14:00:00.000Z",
          },
          {
            id: "ev2",
            source: "webhook",
            statusLabel: "OUT FOR DELIVERY",
            mappedStatus: "in_transit",
            location: "Chennai Hub",
            activity: "Out for delivery attempt #1",
            eventTimestamp: "2027-01-05T13:00:00.000Z",
            createdAt: "2027-01-05T13:00:00.000Z",
          },
          {
            id: "ev3",
            source: "webhook",
            statusLabel: "UNDELIVERED",
            mappedStatus: "exception",
            location: "Chennai Hub",
            activity: "Recipient unavailable at door",
            eventTimestamp: "2027-01-05T15:00:00.000Z",
            createdAt: "2027-01-05T15:00:00.000Z",
          },
        ],
      },
    });

    // Private ops_note, refund_cancel_escalation, admin_reconcile, and duplicate scan must be excluded
    assert.equal(timeline.length, 5);
    assert.deepEqual(
      timeline.map((e) => e.stageLabel),
      [
        "Order Placed · Awaiting Payment Verification",
        "Order Confirmed · Payment Verified",
        "Shipment Created · AWB Assigned",
        "Out for Delivery",
        "Courier Exception / Delay",
      ]
    );
    const serialized = JSON.stringify(timeline);
    assert.equal(serialized.includes("INTERNAL VIP"), false);
    assert.equal(serialized.includes("Escalated internally"), false);
    assert.equal(serialized.includes("Internal reconciliation"), false);
  });

  it("ensures admin order actions invoke audit logging and never execute silent Razorpay refunds @admin @security", () => {
    const svcSrc = fs.readFileSync(
      path.join(ROOT_DIR, "src", "lib", "admin", "order-operations-service.ts"),
      "utf8"
    );
    assert.ok(svcSrc.includes("recordAdminAuditEvent"));
    assert.equal(svcSrc.includes("api.razorpay.com/v1/payments"), false);
  });
});
