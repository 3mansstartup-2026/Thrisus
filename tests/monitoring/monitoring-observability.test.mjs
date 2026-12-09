import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  buildStructuredLogEntry,
  logStructuredEvent,
  sanitizeLogString,
  sanitizeLogValue,
} from "../../src/lib/observability/logger.ts";
import {
  buildMonitoringAlerts,
  maskAwbLast4,
  MONITORING_NAMED_OWNERS,
  scopeMonitoringSnapshotForRole,
  simulateAlertPayloadSchema,
} from "../../src/lib/observability/monitoring.ts";

const ROOT_DIR = process.cwd();

describe("@monitoring @webhook @security @admin T4.3 observability, redaction, alerts, and runbooks", () => {
  it("strips all synthetic PII and secret canaries from emitted structured logs while preserving correlation IDs @monitoring @security", () => {
    const canaries = [
      "canary-vip@example.com",
      "+919876543210",
      "9876543210",
      "42 Mylapore Palace Road",
      "600001",
      "super_secret_bearer_token_999",
      "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTYifQ.sigvalue1234",
      "rzp_test_CanarySecretValue999",
      "rzp_live_CanarySecretValue888",
      "cookie_session_secret_abc",
      "raw_webhook_payload_secret",
      "4111222233334444",
    ];

    const capturedLines = [];
    const entry = logStructuredEvent(
      {
        level: "error",
        event: "monitoring.synthetic_canary_check",
        route: "/api/webhooks/razorpay",
        requestId: "req-corr-001",
        environment: "staging",
        provider: "razorpay",
        orderId: "ord-corr-001",
        shipmentId: "shp-corr-001",
        providerEventId: "evt_corr_001",
        durationMs: 143,
        status: 502,
        safeErrorCode: "PROVIDER_TIMEOUT",
        meta: {
          note: "Customer canary-vip@example.com called +919876543210 using Bearer super_secret_bearer_token_999",
          jwtNote: "Authorization failed eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTYifQ.sigvalue1234",
          keyLeak: "rzp_test_CanarySecretValue999 and rzp_live_CanarySecretValue888",
          email: "canary-vip@example.com",
          phone: "+919876543210",
          address: "42 Mylapore Palace Road",
          postalCode: "600001",
          authorization: "Bearer super_secret_bearer_token_999",
          cookie: "cookie_session_secret_abc",
          rawBody: "raw_webhook_payload_secret",
          cardNumber: "4111222233334444",
          nested: {
            recipient: "Ananya Synthetic",
            webhookSecret: "whsec_secret_123456",
            safeCount: 3,
          },
        },
      },
      (line) => capturedLines.push(line)
    );

    assert.equal(capturedLines.length, 1);
    const jsonLine = capturedLines[0];
    const parsed = JSON.parse(jsonLine);

    assert.equal(parsed.requestId, "req-corr-001");
    assert.equal(parsed.orderId, "ord-corr-001");
    assert.equal(parsed.shipmentId, "shp-corr-001");
    assert.equal(parsed.providerEventId, "evt_corr_001");
    assert.equal(parsed.safeErrorCode, "PROVIDER_TIMEOUT");
    assert.equal(parsed.durationMs, 143);
    assert.equal(parsed.meta.email, "[REDACTED]");
    assert.equal(parsed.meta.phone, "[REDACTED]");
    assert.equal(parsed.meta.address, "[REDACTED]");
    assert.equal(parsed.meta.postalCode, "[REDACTED]");
    assert.equal(parsed.meta.authorization, "[REDACTED]");
    assert.equal(parsed.meta.cookie, "[REDACTED]");
    assert.equal(parsed.meta.rawBody, "[REDACTED]");
    assert.equal(parsed.meta.cardNumber, "[REDACTED]");
    assert.equal(parsed.meta.nested.recipient, "[REDACTED]");
    assert.equal(parsed.meta.nested.webhookSecret, "[REDACTED]");
    assert.equal(parsed.meta.nested.safeCount, 3);

    for (const canary of canaries) {
      assert.equal(
        jsonLine.includes(canary),
        false,
        `Structured log output leaked canary value: ${canary}`
      );
    }

    assert.equal(entry.event, "monitoring.synthetic_canary_check");
    assert.equal(sanitizeLogString("  hello\nworld  "), "hello world");
    assert.equal(sanitizeLogValue({ a: { b: { c: { d: { e: "deep" } } } } }).a.b.c.d.e, "[REDACTED]");
    assert.ok(buildStructuredLogEntry({ level: "info", event: "ping", route: "/api/health" }).timestamp);
  });

  it("generates operational alerts with named owners and runbook links for staging error, webhook backlog, timeout, and low stock @monitoring @webhook @admin", () => {
    const integrations = {
      supabaseConfigured: true,
      cloudinaryConfigured: true,
      razorpayConfigured: true,
      razorpayWebhookConfigured: true,
      shiprocketConfigured: true,
      shiprocketWebhookConfigured: true,
      alertDestinationConfigured: false,
    };

    const alerts = buildMonitoringAlerts({
      integrations,
      cards: {
        ordersTodayCount: 12,
        paidOrdersTodayCount: 8,
        codOrdersTodayCount: 4,
        pendingPaymentsCount: 2,
        failedPaymentsCount: 1,
        stalePendingOrdersCount: 2,
        awaitingDispatchCount: 3,
        delayedDispatchSlaCount: 1,
        delayedShipmentsCount: 1,
        exceptionOrRtoShipmentsCount: 1,
        shipmentReconciliationCount: 1,
        failedWebhooksCount: 2,
        refundsAwaitingActionCount: 1,
        lowStockVariantsCount: 2,
        zeroStockVariantsCount: 1,
      },
    });

    const codes = new Set(alerts.map((a) => a.code));
    for (const expectedCode of [
      "WEBHOOK_FAILURE_BACKLOG",
      "STALE_PENDING_PAYMENTS",
      "REFUNDS_AWAITING_ACTION",
      "SHIPMENT_EXCEPTION_OR_COD_RECONCILIATION",
      "DISPATCH_OR_COURIER_DELAY",
      "LOW_OR_ZERO_STOCK_VARIANTS",
      "EXTERNAL_ALERT_DESTINATION_PENDING",
    ]) {
      assert.equal(codes.has(expectedCode), true, `Missing alert code ${expectedCode}`);
    }

    for (const alert of alerts) {
      assert.ok(alert.owner.name.length > 0);
      assert.match(alert.runbookAnchor, /^docs\/T4\.3-monitoring-runbooks\.md#/);
      assert.ok(alert.ackGuidance.length > 10);
    }

    assert.equal(MONITORING_NAMED_OWNERS.worker_payments.name, "Munees");
    assert.equal(MONITORING_NAMED_OWNERS.operations_shipping.name, "munees (operations)");
    assert.equal(maskAwbLast4("19041234567890"), "***7890");

    // Simulation schema rejects tampered extra keys and invalid scenario values
    assert.equal(
      simulateAlertPayloadSchema.safeParse({ scenario: "staging_error", note: "ok note" }).success,
      true
    );
    assert.equal(
      simulateAlertPayloadSchema.safeParse({ scenario: "duplicate_webhook" }).success,
      true
    );
    assert.equal(
      simulateAlertPayloadSchema.safeParse({ scenario: "provider_timeout" }).success,
      true
    );
    assert.equal(
      simulateAlertPayloadSchema.safeParse({
        scenario: "staging_error",
        destinationUrl: "https://evil.example.com",
      }).success,
      false
    );
  });

  it("scopes monitoring snapshots strictly per staff role without leaking order/webhook data to catalog_manager or Razorpay data to fulfillment @admin @security @monitoring", () => {
    const sampleSnapshot = {
      generatedAt: "2026-12-09T15:30:00.000Z",
      environment: "staging",
      isPreviewMode: false,
      role: "owner",
      integrations: {
        supabaseConfigured: true,
        cloudinaryConfigured: true,
        razorpayConfigured: true,
        razorpayWebhookConfigured: true,
        shiprocketConfigured: true,
        shiprocketWebhookConfigured: true,
        alertDestinationConfigured: false,
      },
      cards: {
        ordersTodayCount: 5,
        paidOrdersTodayCount: 3,
        codOrdersTodayCount: 2,
        pendingPaymentsCount: 1,
        failedPaymentsCount: 1,
        stalePendingOrdersCount: 1,
        awaitingDispatchCount: 2,
        delayedDispatchSlaCount: 1,
        delayedShipmentsCount: 1,
        exceptionOrRtoShipmentsCount: 1,
        shipmentReconciliationCount: 1,
        failedWebhooksCount: 2,
        refundsAwaitingActionCount: 1,
        lowStockVariantsCount: 2,
        zeroStockVariantsCount: 1,
      },
      alerts: buildMonitoringAlerts({
        integrations: {
          supabaseConfigured: true,
          cloudinaryConfigured: true,
          razorpayConfigured: true,
          razorpayWebhookConfigured: true,
          shiprocketConfigured: true,
          shiprocketWebhookConfigured: true,
          alertDestinationConfigured: false,
        },
        cards: {
          ordersTodayCount: 5,
          paidOrdersTodayCount: 3,
          codOrdersTodayCount: 2,
          pendingPaymentsCount: 1,
          failedPaymentsCount: 1,
          stalePendingOrdersCount: 1,
          awaitingDispatchCount: 2,
          delayedDispatchSlaCount: 1,
          delayedShipmentsCount: 1,
          exceptionOrRtoShipmentsCount: 1,
          shipmentReconciliationCount: 1,
          failedWebhooksCount: 2,
          refundsAwaitingActionCount: 1,
          lowStockVariantsCount: 2,
          zeroStockVariantsCount: 1,
        },
      }),
      staleOrders: [
        {
          orderId: "ord-1",
          orderNumber: "TH-1",
          status: "pending_payment",
          paymentMethod: "prepaid",
          paymentStatus: "unpaid",
          totalPaise: 149900,
          ageMinutes: 25,
          needsReconciliation: false,
          reconciliationReason: null,
          createdAt: "2026-12-09T15:00:00.000Z",
        },
      ],
      failedWebhooks: [
        {
          id: "wh-1",
          provider: "razorpay",
          providerEventId: "evt_rzp_1",
          eventType: "payment.captured",
          processingStatus: "reconciliation_required",
          orderId: "ord-1",
          shipmentId: null,
          safeErrorCode: "PAYMENT_AMOUNT_MISMATCH",
          attemptCount: 1,
          receivedAt: "2026-12-09T15:05:00.000Z",
          processedAt: null,
        },
        {
          id: "wh-2",
          provider: "shiprocket",
          providerEventId: "evt_sr_1",
          eventType: "UNDELIVERED",
          processingStatus: "reconciliation_required",
          orderId: "ord-1",
          shipmentId: "shp-1",
          safeErrorCode: "UNKNOWN_SHIPMENT",
          attemptCount: 1,
          receivedAt: "2026-12-09T15:06:00.000Z",
          processedAt: null,
        },
      ],
      shipmentExceptions: [
        {
          shipmentId: "shp-1",
          orderId: "ord-1",
          orderNumber: "TH-1",
          status: "exception",
          awbLast4: "***7890",
          needsReconciliation: true,
          reconciliationReason: "CREATE_SHIPMENT_TIMEOUT",
          codReconciliationStatus: "pending",
          staleTracking: false,
          updatedAt: "2026-12-09T15:10:00.000Z",
        },
      ],
      lowStockVariants: [
        {
          variantId: "var-1",
          sku: "TH-001",
          productSlug: "seed-prod",
          productTitle: "Seed Prod",
          stockQuantity: 0,
          reservedQuantity: 0,
          availableQuantity: 0,
        },
      ],
      pendingBlockers: [],
    };

    const catScoped = scopeMonitoringSnapshotForRole(sampleSnapshot, "catalog_manager");
    assert.equal(catScoped.cards.ordersTodayCount, null);
    assert.equal(catScoped.cards.pendingPaymentsCount, null);
    assert.equal(catScoped.cards.failedWebhooksCount, null);
    assert.equal(catScoped.cards.awaitingDispatchCount, null);
    assert.equal(catScoped.cards.lowStockVariantsCount, 2);
    assert.equal(catScoped.cards.zeroStockVariantsCount, 1);
    assert.deepEqual(catScoped.staleOrders, []);
    assert.deepEqual(catScoped.failedWebhooks, []);
    assert.deepEqual(catScoped.shipmentExceptions, []);
    assert.equal(
      catScoped.alerts.every(
        (a) =>
          a.code === "LOW_OR_ZERO_STOCK_VARIANTS" ||
          a.code === "EXTERNAL_ALERT_DESTINATION_PENDING"
      ),
      true
    );

    const fulfillScoped = scopeMonitoringSnapshotForRole(sampleSnapshot, "fulfillment");
    assert.equal(fulfillScoped.cards.pendingPaymentsCount, null);
    assert.equal(fulfillScoped.cards.refundsAwaitingActionCount, null);
    assert.equal(fulfillScoped.cards.awaitingDispatchCount, 2);
    assert.deepEqual(fulfillScoped.staleOrders, []);
    assert.equal(fulfillScoped.failedWebhooks.length, 1);
    assert.equal(fulfillScoped.failedWebhooks[0]?.provider, "shiprocket");

    const ownerScoped = scopeMonitoringSnapshotForRole(sampleSnapshot, "owner");
    assert.equal(ownerScoped.failedWebhooks.length, 2);
    assert.equal(ownerScoped.staleOrders.length, 1);
  });

  it("enforces Cloudflare Wrangler observability, source maps, production simulation block, and runbook completeness @monitoring @security", () => {
    const wrangler = JSON.parse(
      fs.readFileSync(path.join(ROOT_DIR, "wrangler.jsonc"), "utf8")
    );
    assert.equal(wrangler.upload_source_maps, true);
    assert.equal(wrangler.observability.enabled, true);
    assert.equal(wrangler.observability.redact_query_string, true);
    assert.equal(wrangler.observability.logs.enabled, true);
    assert.deepEqual(wrangler.observability.logs.destinations, []);
    assert.equal(wrangler.env.staging.upload_source_maps, true);
    assert.equal(wrangler.env.staging.observability.redact_query_string, true);
    assert.deepEqual(wrangler.env.staging.observability.logs.destinations, []);

    const nextConfig = fs.readFileSync(path.join(ROOT_DIR, "next.config.ts"), "utf8");
    assert.equal(nextConfig.includes("productionBrowserSourceMaps: true"), false);

    const monRoute = fs.readFileSync(
      path.join(ROOT_DIR, "src", "app", "api", "admin", "monitoring", "route.ts"),
      "utf8"
    );
    assert.match(monRoute, /requireAdminApiAccess\("admin_access"\)/);
    assert.match(monRoute, /ADMIN_RESPONSE_HEADERS/);

    const simRoute = fs.readFileSync(
      path.join(
        ROOT_DIR,
        "src",
        "app",
        "api",
        "admin",
        "monitoring",
        "simulate",
        "route.ts"
      ),
      "utf8"
    );
    assert.match(simRoute, /requireAdminApiAccess\("manage_staff"\)/);
    assert.match(simRoute, /ADMIN_RESPONSE_HEADERS/);

    const monService = fs.readFileSync(
      path.join(ROOT_DIR, "src", "lib", "observability", "service.ts"),
      "utf8"
    );
    assert.match(monService, /import "server-only"/);
    assert.match(monService, /SIMULATION_DISABLED_IN_PRODUCTION/);
    assert.match(monService, /hasAdminPermission\(params\.session\.staffRole,\s*["']manage_staff["']\)/);

    const rzpSvc = fs.readFileSync(
      path.join(ROOT_DIR, "src", "lib", "payments", "razorpay.ts"),
      "utf8"
    );
    assert.match(rzpSvc, /razorpay\.provider_timeout/);
    assert.match(rzpSvc, /razorpay\.webhook_duplicate_ignored/);

    const srSvc = fs.readFileSync(
      path.join(ROOT_DIR, "src", "lib", "shipping", "service.ts"),
      "utf8"
    );
    assert.match(srSvc, /shiprocket\.webhook_duplicate_ignored/);

    const srAdapter = fs.readFileSync(
      path.join(ROOT_DIR, "src", "lib", "shipping", "shiprocket.ts"),
      "utf8"
    );
    assert.match(srAdapter, /shiprocket\.provider_timeout/);

    const runbook = fs.readFileSync(
      path.join(ROOT_DIR, "docs", "T4.3-monitoring-runbooks.md"),
      "utf8"
    );
    for (const requiredSection of [
      "Redaction & Retention Policy",
      "Alert Ownership & Escalation Matrix",
      "Incident Checklist",
      "Razorpay Stale-Order & Webhook Reconciliation",
      "Shiprocket Dispatch Timeout, Exception & COD Reconciliation",
      "Pre-Launch Client Handover Checklist",
    ]) {
      assert.ok(runbook.includes(requiredSection), `Runbook missing section ${requiredSection}`);
    }
  });
});
