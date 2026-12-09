import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  buildCustomerShipmentTrackingDTO,
  canTransitionShipmentStatus,
  dispatchShipmentRequestSchema,
  evaluateCodReconciliation,
  isShipmentTrackingStale,
  mapShiprocketStatusToInternal,
  resolvePackageDimensionsAndWeight,
  SHIPMENT_STATUS_META,
} from "../../src/lib/shipping/state-machine.ts";
import {
  buildShiprocketAdhocOrderPayload,
  computeShipmentEventFingerprint,
  extractCodReportedPaise,
  maskAwbForSummary,
  redactShiprocketDiagnostic,
  shiprocketWebhookPayloadSchema,
  verifyShiprocketWebhookKey,
} from "../../src/lib/shipping/shiprocket-schemas.ts";

const ROOT_DIR = process.cwd();

describe("@shipping @webhook @security @monitoring T3.3 Shiprocket workflow, state machine, and webhook guards", () => {
  it("enforces shipment lifecycle state transitions and blocks terminal state regression @shipping", () => {
    assert.equal(canTransitionShipmentStatus("not_created", "label_created"), true);
    assert.equal(canTransitionShipmentStatus("label_created", "pickup_scheduled"), true);
    assert.equal(canTransitionShipmentStatus("pickup_scheduled", "in_transit"), true);
    assert.equal(canTransitionShipmentStatus("in_transit", "delivered"), true);
    assert.equal(canTransitionShipmentStatus("in_transit", "exception"), true);
    assert.equal(canTransitionShipmentStatus("in_transit", "rto"), true);
    assert.equal(canTransitionShipmentStatus("exception", "in_transit"), true);

    // Terminal states cannot auto-regress
    assert.equal(canTransitionShipmentStatus("delivered", "in_transit"), false);
    assert.equal(canTransitionShipmentStatus("delivered", "label_created"), false);
    assert.equal(canTransitionShipmentStatus("delivered", "rto"), false);
    assert.equal(canTransitionShipmentStatus("rto", "in_transit"), false);
    assert.equal(canTransitionShipmentStatus("rto", "delivered"), false);

    for (const status of Object.keys(SHIPMENT_STATUS_META)) {
      const meta = SHIPMENT_STATUS_META[status];
      assert.ok(meta.label.length > 0 && meta.badgeText.length > 0);
    }
  });

  it("maps documented Shiprocket status codes/labels explicitly and quarantines unknown codes @shipping @monitoring", () => {
    assert.deepEqual(
      mapShiprocketStatusToInternal({ statusCode: 1, statusLabel: "AWB Assigned" }),
      { mappedStatus: "label_created", isUnknown: false, normalizedLabel: "AWB ASSIGNED" }
    );
    assert.deepEqual(
      mapShiprocketStatusToInternal({ statusCode: 3, statusLabel: "Pickup Scheduled" }),
      {
        mappedStatus: "pickup_scheduled",
        isUnknown: false,
        normalizedLabel: "PICKUP SCHEDULED",
      }
    );
    assert.deepEqual(
      mapShiprocketStatusToInternal({ statusCode: 18, statusLabel: "In Transit" }),
      { mappedStatus: "in_transit", isUnknown: false, normalizedLabel: "IN TRANSIT" }
    );
    assert.deepEqual(
      mapShiprocketStatusToInternal({ statusCode: 7, statusLabel: "Delivered" }),
      { mappedStatus: "delivered", isUnknown: false, normalizedLabel: "DELIVERED" }
    );
    assert.deepEqual(
      mapShiprocketStatusToInternal({ statusCode: 20, statusLabel: "Pickup Exception" }),
      {
        mappedStatus: "exception",
        isUnknown: false,
        normalizedLabel: "PICKUP EXCEPTION",
      }
    );
    assert.deepEqual(
      mapShiprocketStatusToInternal({ statusCode: 9, statusLabel: "RTO Initiated" }),
      { mappedStatus: "rto", isUnknown: false, normalizedLabel: "RTO INITIATED" }
    );

    // Label-only fallback when numeric statusCode omitted
    assert.equal(
      mapShiprocketStatusToInternal({ statusLabel: "out for delivery" }).mappedStatus,
      "in_transit"
    );

    // Unknown status code MUST be quarantined, even if label sounds friendly
    const unknownCodeRes = mapShiprocketStatusToInternal({
      statusCode: 999,
      statusLabel: "Delivered",
    });
    assert.equal(unknownCodeRes.isUnknown, true);
    assert.equal(unknownCodeRes.mappedStatus, null);

    // Unknown string status MUST be quarantined
    const unknownLabelRes = mapShiprocketStatusToInternal({
      statusLabel: "CUSTOM_HOLD_UNDOCUMENTED",
    });
    assert.equal(unknownLabelRes.isUnknown, true);
    assert.equal(unknownLabelRes.mappedStatus, null);
  });

  it("requires approved positive package weight & dimensions and refuses silent defaults @shipping", () => {
    const missingBoth = resolvePackageDimensionsAndWeight({});
    assert.equal(missingBoth.ok, false);
    assert.equal(missingBoth.code, "MISSING_PACKAGE_WEIGHT");

    const missingDims = resolvePackageDimensionsAndWeight({
      override: { weightGrams: 250 },
    });
    assert.equal(missingDims.ok, false);
    assert.equal(missingDims.code, "MISSING_PACKAGE_DIMENSIONS");

    const zeroDims = resolvePackageDimensionsAndWeight({
      override: { weightGrams: 250, lengthCm: 10, breadthCm: 0, heightCm: 5 },
    });
    assert.equal(zeroDims.ok, false);

    const validOverride = resolvePackageDimensionsAndWeight({
      override: { weightGrams: 300, lengthCm: 18, breadthCm: 14, heightCm: 6 },
    });
    assert.equal(validOverride.ok, true);
    assert.deepEqual(validOverride.value, {
      weightGrams: 300,
      lengthCm: 18,
      breadthCm: 14,
      heightCm: 6,
    });
  });

  it("evaluates COD collection reconciliation and rejects COD mismatches or boolean flags @shipping @monitoring", () => {
    assert.deepEqual(
      evaluateCodReconciliation({
        paymentMethod: "prepaid",
        codExpectedPaise: 0,
        codReportedPaise: null,
        mappedStatus: "delivered",
        currentCodStatus: "not_applicable",
      }),
      { status: "not_applicable", needsReconciliation: false, reason: null }
    );

    assert.deepEqual(
      evaluateCodReconciliation({
        paymentMethod: "cod",
        codExpectedPaise: 154800,
        codReportedPaise: 154800,
        mappedStatus: "delivered",
        currentCodStatus: "pending",
      }),
      { status: "matched", needsReconciliation: false, reason: null }
    );

    assert.deepEqual(
      evaluateCodReconciliation({
        paymentMethod: "cod",
        codExpectedPaise: 154800,
        codReportedPaise: 149900,
        mappedStatus: "delivered",
        currentCodStatus: "pending",
      }),
      {
        status: "mismatch",
        needsReconciliation: true,
        reason: "COD_AMOUNT_MISMATCH",
      }
    );

    assert.deepEqual(
      evaluateCodReconciliation({
        paymentMethod: "cod",
        codExpectedPaise: 154800,
        codReportedPaise: null,
        mappedStatus: "delivered",
        currentCodStatus: "pending",
      }),
      {
        status: "missing_collection",
        needsReconciliation: true,
        reason: "COD_COLLECTION_UNREPORTED",
      }
    );

    // Must ignore boolean `cod: 1` and convert explicit rupee amounts to integer paise
    assert.equal(extractCodReportedPaise({}), null);
    assert.equal(extractCodReportedPaise({ collected_amount: "1548.00" }), 154800);
    assert.equal(extractCodReportedPaise({ cod_amount: 1499 }), 149900);
  });

  it("builds exact Shiprocket adhoc order payloads matching server-calculated COD and Prepaid totals @shipping", () => {
    const codPayload = buildShiprocketAdhocOrderPayload({
      orderNumber: "TH-20270105-AB12CD",
      createdAtIso: "2027-01-05T10:00:00.000Z",
      pickupLocation: "Primary",
      paymentMethod: "cod",
      subtotalPaise: 149900,
      discountPaise: 10000,
      shippingPaise: 9900,
      codFeePaise: 4900,
      taxPaise: 0,
      totalPaise: 154700,
      recipientName: "Ananya Iyer",
      phone: "+919876543210",
      line1: "42 Mylapore Tank Road",
      line2: "Near Kapaleeshwarar Temple",
      city: "Chennai",
      state: "Tamil Nadu",
      postalCode: "600004",
      customerEmail: "ananya@thrisus.test",
      weightGrams: 250,
      lengthCm: 18,
      breadthCm: 14,
      heightCm: 6,
      items: [
        {
          title: "Kundan Bridal Bangle",
          sku: "THR-BNG-024",
          quantity: 1,
          unitPricePaise: 149900,
        },
      ],
    });

    assert.equal(codPayload.payment_method, "COD");
    assert.equal(codPayload.billing_phone, "9876543210");
    assert.equal(codPayload.weight, 0.25);
    const collectableRupees =
      codPayload.sub_total +
      codPayload.shipping_charges +
      codPayload.giftwrap_charges +
      codPayload.transaction_charges -
      codPayload.total_discount;
    assert.equal(Math.round(collectableRupees * 100), 154700);
  });

  it("verifies constant-time webhook auth, rejects malformed payloads, and produces deterministic dedupe fingerprints @webhook @security", async () => {
    assert.equal(verifyShiprocketWebhookKey("wh_secret_1234", "wh_secret_1234"), true);
    assert.equal(verifyShiprocketWebhookKey("wh_secret_1235", "wh_secret_1234"), false);
    assert.equal(verifyShiprocketWebhookKey("", "wh_secret_1234"), false);
    assert.equal(verifyShiprocketWebhookKey("short", "short"), false);

    assert.equal(
      shiprocketWebhookPayloadSchema.safeParse({ current_status: "DELIVERED" }).success,
      false
    );
    assert.equal(
      shiprocketWebhookPayloadSchema.safeParse({
        awb: "19041234567890",
        shipment_id: 987654,
        current_status: "IN TRANSIT",
        current_status_id: 18,
        current_timestamp: "2027-01-05 14:30:00",
      }).success,
      true
    );

    const fp1 = await computeShipmentEventFingerprint({
      source: "webhook",
      awb: "19041234567890",
      providerShipmentId: "987654",
      statusCode: 18,
      statusLabel: "IN TRANSIT",
      eventTimestamp: "2027-01-05T09:00:00.000Z",
    });
    const fp2 = await computeShipmentEventFingerprint({
      source: "webhook",
      awb: "19041234567890",
      providerShipmentId: "987654",
      statusCode: 18,
      statusLabel: "in transit",
      eventTimestamp: "2027-01-05T09:00:00.000Z",
    });
    const fp3 = await computeShipmentEventFingerprint({
      source: "webhook",
      awb: "19041234567890",
      providerShipmentId: "987654",
      statusCode: 7,
      statusLabel: "DELIVERED",
      eventTimestamp: "2027-01-05T11:00:00.000Z",
    });
    assert.equal(fp1, fp2);
    assert.notEqual(fp1, fp3);
  });

  it("rejects client dispatch overrides, flags stale >48h shipments, and redacts sensitive diagnostics @security @monitoring", () => {
    const tamperedDispatch = dispatchShipmentRequestSchema.safeParse({
      orderId: "ord-1234",
      idempotencyKey: "shp-idem-0001",
      codExpectedPaise: 0,
      status: "delivered",
    });
    assert.equal(tamperedDispatch.success, false);

    const nowMs = Date.parse("2027-01-08T12:00:00.000Z");
    assert.equal(
      isShipmentTrackingStale({
        status: "in_transit",
        latestEventAt: "2027-01-05T10:00:00.000Z",
        updatedAt: "2027-01-05T10:00:00.000Z",
        nowMs,
      }),
      true
    );
    assert.equal(
      isShipmentTrackingStale({
        status: "delivered",
        latestEventAt: "2027-01-01T10:00:00.000Z",
        updatedAt: "2027-01-01T10:00:00.000Z",
        nowMs,
      }),
      false
    );

    const redacted = redactShiprocketDiagnostic(
      "Bearer eyJhbGciOiJIUzI1NiJ9.abc failed for customer@example.com phone 9876543210"
    );
    assert.equal(redacted.includes("eyJhbGciOi"), false);
    assert.equal(redacted.includes("customer@example.com"), false);
    assert.equal(redacted.includes("9876543210"), false);
    assert.equal(maskAwbForSummary("19041234567890"), "***7890");

    const dto = buildCustomerShipmentTrackingDTO({
      orderNumber: "TH-20270105-0001",
      shipment: {
        id: "shp-1",
        order_id: "ord-1",
        status: "exception",
        awb_number: "AWB12345",
        courier_name: "Delhivery",
        tracking_url: "https://shiprocket.co/tracking/AWB12345",
        provider_status_label: "UNDELIVERED",
        latest_event_at: "2027-01-05T10:00:00.000Z",
        pickup_scheduled_at: null,
        shipped_at: null,
        delivered_at: null,
        updated_at: "2027-01-05T10:00:00.000Z",
      },
      events: [],
    });
    assert.equal(dto.statusLabel, "Delivery Exception");
    assert.equal("lastErrorMessage" in dto, false);
    assert.equal("providerOrderId" in dto, false);
  });

  it("ensures non-idempotent Shiprocket order creation never retries blindly on timeout @shipping", () => {
    const adapterSrc = fs.readFileSync(
      path.join(ROOT_DIR, "src", "lib", "shipping", "shiprocket.ts"),
      "utf8"
    );
    assert.match(adapterSrc, /orders\/create\/adhoc[\s\S]{0,200}idempotent:\s*false/);
    assert.match(adapterSrc, /courier\/track\/awb\/[\s\S]{0,200}idempotent:\s*true/);
    assert.equal(adapterSrc.includes("console.log"), false);
  });
});
