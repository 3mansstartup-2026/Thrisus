import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  adminOrderActionRequestSchema,
  adminOrderListQuerySchema,
  canRoleAccessAdminOrders,
  canRolePerformAdminOrderAction,
} from "../../src/lib/admin/order-operations-schemas.ts";
import {
  getAllowedPermissions,
  hasAdminPermission,
  ROLE_PERMISSION_MATRIX,
  STAFF_ROLES,
} from "../../src/lib/admin/permissions.ts";
import { redactAuditSummary, redactAuditValue } from "../../src/lib/admin/redaction.ts";
import {
  createOrderRequestSchema,
  createRazorpayOrderRequestSchema,
  verifyRazorpayPaymentRequestSchema,
} from "../../src/lib/orders/state-machine.ts";
import {
  computeHmacSha256Hex,
  computeRazorpayPaymentSignature,
  parseRazorpayWebhookPayload,
  sanitizeSafeDiagnostic,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "../../src/lib/payments/razorpay-crypto.ts";
import {
  redactShiprocketDiagnostic,
  shiprocketWebhookPayloadSchema,
  verifyShiprocketWebhookKey,
} from "../../src/lib/shipping/shiprocket-schemas.ts";

const ROOT_DIR = process.cwd();

function collectFilesRecursive(dirPath, filterFn) {
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(fullPath, filterFn));
    } else if (entry.isFile() && filterFn(fullPath)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("@security @rls @admin @payments @webhook @checkout T4.1 pre-launch hardening regressions", () => {
  it("enforces RLS, REVOKE ALL, search_path hardening, and service_role RPC boundaries across all migrations @rls @security", () => {
    const migrationsDir = path.join(ROOT_DIR, "supabase", "migrations");
    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((name) => name.endsWith(".sql"))
      .sort();
    assert.ok(migrationFiles.length >= 10, "Expected T0-T3 migrations to exist");

    const combinedSql = migrationFiles
      .map((name) =>
        fs
          .readFileSync(path.join(migrationsDir, name), "utf8")
          .replace(/--[^\n]*/g, "")
      )
      .join("\n");

    const tableMatches = [
      ...combinedSql.matchAll(
        /CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+public\.([a-z0-9_]+)/gi
      ),
    ];
    assert.ok(tableMatches.length >= 15);

    const uniqueTables = [...new Set(tableMatches.map((m) => m[1]))];
    for (const tableName of uniqueTables) {
      assert.match(
        combinedSql,
        new RegExp(
          `ALTER\\s+TABLE\\s+public\\.${tableName}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`,
          "i"
        ),
        `public.${tableName} must enable Row Level Security`
      );
      assert.match(
        combinedSql,
        new RegExp(
          `REVOKE\\s+ALL\\s+ON\\s+TABLE\\s+public\\.${tableName}\\s+FROM\\s+PUBLIC\\s*,\\s*anon\\s*,\\s*authenticated`,
          "i"
        ),
        `public.${tableName} must revoke default privileges from PUBLIC, anon, authenticated`
      );
    }

    assert.equal(
      /GRANT\s+ALL\s+ON\s+TABLE\s+public\.[a-z0-9_]+\s+TO\s+(?:PUBLIC|anon|authenticated)\b/i.test(
        combinedSql
      ),
      false,
      "No migration may grant ALL ON TABLE to PUBLIC, anon, or authenticated"
    );
    assert.equal(
      /GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.[a-z0-9_]+\([^)]*\)\s+TO\s+(?:PUBLIC|anon)\b/i.test(
        combinedSql
      ),
      false,
      "No SECURITY DEFINER or public RPC may be granted to PUBLIC or anon"
    );

    const authenticatedRpcAllowlist = new Set([
      "is_staff",
      "current_staff_role",
      "set_default_address",
      "adjust_variant_stock",
    ]);
    const triggerFunctions = new Set(["handle_new_user", "set_updated_at"]);

    const definerMatches = [
      ...combinedSql.matchAll(
        /CREATE(?:\s+OR\s+REPLACE)?\s+FUNCTION\s+public\.([a-z0-9_]+)\(([\s\S]*?)\)\s+RETURNS[\s\S]*?SECURITY\s+DEFINER([\s\S]*?)AS\s+\$\$/gi
      ),
    ];
    assert.ok(definerMatches.length >= 12);

    for (const match of definerMatches) {
      const fnName = match[1];
      const headerBody = match[3] ?? "";
      assert.match(
        headerBody,
        /SET\s+search_path\s*=\s*''/i,
        `SECURITY DEFINER function public.${fnName} must set search_path = ''`
      );

      if (triggerFunctions.has(fnName)) {
        continue;
      }

      if (authenticatedRpcAllowlist.has(fnName)) {
        assert.match(
          combinedSql,
          new RegExp(
            `REVOKE\\s+ALL\\s+ON\\s+FUNCTION\\s+public\\.${fnName}\\([^)]*\\)\\s+FROM\\s+PUBLIC\\s*,\\s*anon`,
            "i"
          ),
          `Helper RPC public.${fnName} must revoke EXECUTE from PUBLIC and anon`
        );
      } else {
        assert.match(
          combinedSql,
          new RegExp(
            `REVOKE\\s+ALL\\s+ON\\s+FUNCTION\\s+public\\.${fnName}\\([^)]*\\)\\s+FROM\\s+PUBLIC\\s*,\\s*anon\\s*,\\s*authenticated`,
            "i"
          ),
          `Privileged RPC public.${fnName} must revoke EXECUTE from PUBLIC, anon, authenticated`
        );
        assert.match(
          combinedSql,
          new RegExp(
            `GRANT\\s+EXECUTE\\s+ON\\s+FUNCTION\\s+public\\.${fnName}\\([^)]*\\)\\s+TO\\s+service_role`,
            "i"
          ),
          `Privileged RPC public.${fnName} must grant EXECUTE to service_role`
        );
      }
    }
  });

  it("enforces fail-closed guards across admin/media routes, shipping service, preview-sign, and webhooks @admin @security @webhook", () => {
    const adminAndMediaRoutes = [
      ...collectFilesRecursive(
        path.join(ROOT_DIR, "src", "app", "api", "admin"),
        (p) => p.endsWith("route.ts")
      ),
      ...collectFilesRecursive(
        path.join(ROOT_DIR, "src", "app", "api", "media"),
        (p) => p.endsWith("route.ts")
      ),
    ];
    assert.ok(adminAndMediaRoutes.length >= 20);

    for (const routeFile of adminAndMediaRoutes) {
      const content = fs.readFileSync(routeFile, "utf8");
      const rel = path.relative(ROOT_DIR, routeFile);
      assert.match(
        content,
        /requireAdminApiAccess/,
        `${rel} must enforce server-side requireAdminApiAccess`
      );
      assert.match(
        content,
        /ADMIN_RESPONSE_HEADERS|no-store|handleAdmin/,
        `${rel} must return non-cacheable admin headers`
      );
    }

    const shippingService = fs.readFileSync(
      path.join(ROOT_DIR, "src", "lib", "shipping", "service.ts"),
      "utf8"
    );
    const fulfillChecks = shippingService.match(
      /hasAdminPermission\(params\.session\.staffRole,\s*["']orders_fulfill["']\)/g
    );
    assert.ok(
      fulfillChecks && fulfillChecks.length >= 2,
      "Shipping service dispatch & sync functions must both enforce orders_fulfill permission"
    );

    const adminDashboard = fs.readFileSync(
      path.join(ROOT_DIR, "src", "app", "admin", "page.tsx"),
      "utf8"
    );
    assert.match(
      adminDashboard,
      /access\.staffRole\s*!==\s*["']catalog_manager["'][\s\S]*Order Lookup/,
      "Admin dashboard must hide Order Lookup link from catalog_manager"
    );

    const previewSignRoute = fs.readFileSync(
      path.join(
        ROOT_DIR,
        "src",
        "app",
        "api",
        "payments",
        "razorpay",
        "preview-sign",
        "route.ts"
      ),
      "utf8"
    );
    assert.match(previewSignRoute, /hasPublicSupabaseEnv\(\)/);
    assert.match(previewSignRoute, /getRazorpayServerEnv\(\)/);
    assert.match(previewSignRoute, /appEnv\s*!==\s*["']local["']/);

    for (const webhookRel of [
      path.join("src", "app", "api", "webhooks", "razorpay", "route.ts"),
      path.join("src", "app", "api", "webhooks", "logistics", "route.ts"),
    ]) {
      const whCode = fs.readFileSync(path.join(ROOT_DIR, webhookRel), "utf8");
      assert.match(
        whCode,
        /request\.text\(\)/,
        `${webhookRel} must read raw body text before verification`
      );
      assert.equal(
        whCode.includes("createSupabaseBrowserClient") || whCode.includes("cookies("),
        false,
        `${webhookRel} must not trust browser client or cookies`
      );
    }
  });

  it("verifies complete Plan §6A 4-role x 12-permission matrix and admin order action truth table @admin @security", () => {
    const allPermissions = [
      "admin_access",
      "manage_staff",
      "catalog_read",
      "catalog_write",
      "inventory_adjust",
      "orders_read",
      "orders_fulfill",
      "orders_refund_cancel",
      "promotions_write",
      "reviews_moderate",
      "audit_read_own",
      "audit_read_all",
    ];

    const expectedMatrix = {
      owner: new Set(allPermissions),
      catalog_manager: new Set([
        "admin_access",
        "catalog_read",
        "catalog_write",
        "inventory_adjust",
        "orders_read",
        "promotions_write",
        "reviews_moderate",
        "audit_read_own",
      ]),
      fulfillment: new Set([
        "admin_access",
        "catalog_read",
        "inventory_adjust",
        "orders_read",
        "orders_fulfill",
        "audit_read_own",
      ]),
      support: new Set([
        "admin_access",
        "catalog_read",
        "orders_read",
        "reviews_moderate",
        "audit_read_own",
      ]),
      digital_marketing: new Set([
        "admin_access",
        "catalog_read",
        "catalog_write",
        "promotions_write",
        "reviews_moderate",
        "audit_read_own",
      ]),
    };

    for (const role of STAFF_ROLES) {
      assert.ok(ROLE_PERMISSION_MATRIX[role], `Missing ROLE_PERMISSION_MATRIX entry for ${role}`);
      const allowed = new Set(getAllowedPermissions(role));
      for (const perm of allPermissions) {
        assert.equal(
          hasAdminPermission(role, perm),
          expectedMatrix[role].has(perm),
          `Role ${role} permission mismatch on ${perm}`
        );
        assert.equal(allowed.has(perm), expectedMatrix[role].has(perm));
      }
    }

    for (const unpriv of [null, undefined, "customer", "superadmin"]) {
      for (const perm of allPermissions) {
        assert.equal(hasAdminPermission(unpriv, perm), false);
      }
      assert.equal(getAllowedPermissions(unpriv).length, 0);
      assert.equal(canRoleAccessAdminOrders(unpriv), false);
    }

    const expectedOrderActions = {
      owner: {
        advance_processing: true,
        add_note: true,
        escalate_refund_or_cancel: true,
        cancel_order: true,
      },
      fulfillment: {
        advance_processing: true,
        add_note: true,
        escalate_refund_or_cancel: false,
        cancel_order: false,
      },
      support: {
        advance_processing: false,
        add_note: true,
        escalate_refund_or_cancel: true,
        cancel_order: false,
      },
      catalog_manager: {
        advance_processing: false,
        add_note: false,
        escalate_refund_or_cancel: false,
        cancel_order: false,
      },
      digital_marketing: {
        advance_processing: false,
        add_note: false,
        escalate_refund_or_cancel: false,
        cancel_order: false,
      },
    };

    for (const role of STAFF_ROLES) {
      assert.equal(
        canRoleAccessAdminOrders(role),
        role !== "catalog_manager" && role !== "digital_marketing"
      );
      for (const [action, expected] of Object.entries(expectedOrderActions[role])) {
        assert.equal(
          canRolePerformAdminOrderAction(role, action),
          expected,
          `Order action mismatch for role=${role} action=${action}`
        );
      }
      assert.equal(canRolePerformAdminOrderAction(role, "mark_paid"), false);
    }
  });

  it("rejects malformed/replay webhook signatures, short secrets, and scrubs PII in logs @payments @webhook @security", async () => {
    const validSecret = "rzp_live_or_test_webhook_secret_01";
    const orderPaidPayload = {
      entity: "event",
      event: "order.paid",
      created_at: 1736000100,
      payload: {
        order: {
          entity: {
            id: "order_OrdPaid001",
            amount: 149900,
            amount_paid: 149900,
            currency: "INR",
            status: "paid",
          },
        },
        payment: {
          entity: {
            id: "pay_OrdPaid001",
            order_id: "order_OrdPaid001",
            amount: 149900,
            currency: "INR",
            status: "captured",
            method: "upi",
          },
        },
      },
    };

    const rawBody = JSON.stringify(orderPaidPayload);
    const validSig = await computeHmacSha256Hex(validSecret, rawBody);

    assert.equal(
      await verifyRazorpayWebhookSignature({
        rawBody,
        signatureHeader: validSig,
        webhookSecret: validSecret,
      }),
      true
    );

    // Non-hex, wrong-length, short-secret, or mismatched-secret digests must fail closed
    for (const badSig of [
      "",
      null,
      "abc",
      "z".repeat(64),
      validSig.slice(0, 63),
      `${validSig.slice(0, -2)}00`,
    ]) {
      assert.equal(
        await verifyRazorpayWebhookSignature({
          rawBody,
          signatureHeader: badSig,
          webhookSecret: validSecret,
        }),
        false
      );
    }

    assert.equal(
      await verifyRazorpayWebhookSignature({
        rawBody,
        signatureHeader: validSig,
        webhookSecret: "short",
      }),
      false
    );

    const parsedOrderPaid = parseRazorpayWebhookPayload(orderPaidPayload);
    assert.equal(parsedOrderPaid.ok, true);
    if (parsedOrderPaid.ok && parsedOrderPaid.event.kind === "order_paid") {
      assert.equal(parsedOrderPaid.event.outcome, "captured");
      assert.equal(parsedOrderPaid.event.providerOrderId, "order_OrdPaid001");
      assert.equal(parsedOrderPaid.event.paymentMethodType, "upi");
    }

    // Mismatched payment.order_id inside order.paid must be rejected
    const mismatchedOrderPaid = parseRazorpayWebhookPayload({
      ...orderPaidPayload,
      payload: {
        ...orderPaidPayload.payload,
        payment: {
          entity: {
            ...orderPaidPayload.payload.payment.entity,
            order_id: "order_OtherOrder999",
          },
        },
      },
    });
    assert.deepEqual(mismatchedOrderPaid, {
      ok: false,
      reason: "ORDER_PAYMENT_MISMATCH",
    });

    const unsupported = parseRazorpayWebhookPayload({
      event: "settlement.processed",
      payload: {},
    });
    assert.equal(unsupported.ok, true);
    if (unsupported.ok) {
      assert.equal(unsupported.event.kind, "unsupported");
    }

    // Shiprocket x-api-key timing-safe check
    const srSecret = "shiprocket_wh_secret_2027";
    assert.equal(verifyShiprocketWebhookKey(srSecret, srSecret), true);
    assert.equal(verifyShiprocketWebhookKey(`  ${srSecret}  `, srSecret), true);
    assert.equal(verifyShiprocketWebhookKey("shiprocket_wh_secret_2028", srSecret), false);
    assert.equal(verifyShiprocketWebhookKey("short77", "short77"), false);
    assert.equal(verifyShiprocketWebhookKey("   ", srSecret), false);

    assert.equal(
      shiprocketWebhookPayloadSchema.safeParse({ current_status: "IN TRANSIT" }).success,
      false
    );

    const rzpPaySig = await computeRazorpayPaymentSignature(
      "order_A",
      "pay_A",
      "key_secret_test_1234"
    );
    assert.equal(
      await verifyRazorpayPaymentSignature({
        razorpayOrderId: "order_A",
        razorpayPaymentId: "pay_A",
        razorpaySignature: rzpPaySig,
        keySecret: "key_secret_test_1234",
      }),
      true
    );
    assert.equal(
      await verifyRazorpayPaymentSignature({
        razorpayOrderId: "order_A",
        razorpayPaymentId: "pay_B",
        razorpaySignature: rzpPaySig,
        keySecret: "key_secret_test_1234",
      }),
      false
    );

    const safeSrDiag = redactShiprocketDiagnostic(
      "Bearer eyJhbGciOi.token failed for shopper@example.com +919876543210"
    );
    assert.equal(safeSrDiag.includes("eyJhbGciOi"), false);
    assert.equal(safeSrDiag.includes("shopper@example.com"), false);
    assert.equal(safeSrDiag.includes("9876543210"), false);

    const safePaymentDiag = sanitizeSafeDiagnostic(
      "Bearer rzp_secret fail for buyer@example.com 9876543210"
    );
    assert.ok(safePaymentDiag && !safePaymentDiag.includes("buyer@example.com"));
    assert.equal(safePaymentDiag.includes("9876543210"), false);

    const deepAudit = redactAuditSummary({
      actorRole: "support",
      nested: {
        email: "hidden@example.com",
        items: ["ok", "Call +919876543210 or alt@example.org", { token: "secret-val" }],
      },
    });
    assert.equal(deepAudit.nested.email, "[REDACTED]");
    assert.equal(deepAudit.nested.items[1].includes("9876543210"), false);
    assert.equal(deepAudit.nested.items[1].includes("alt@example.org"), false);
    assert.equal(deepAudit.nested.items[2].token, "[REDACTED]");
    assert.equal(redactAuditValue("Reach vip@example.com").includes("vip@example.com"), false);
  });

  it("rejects client-forged totals, status overrides, and invalid admin action parameters @checkout @admin @security", () => {
    for (const extraField of [
      { totalPaise: 1 },
      { subtotalPaise: 1 },
      { discountPaise: 99999 },
      { shippingPaise: 0 },
      { codFeePaise: 0 },
      { taxPaise: 0 },
      { status: "confirmed" },
      { paymentStatus: "captured" },
      { userId: "11111111-1111-4111-8111-111111111111" },
    ]) {
      const parsed = createOrderRequestSchema.safeParse({
        quoteId: "15151515-1515-4151-8151-151515151501",
        idempotencyKey: "ord-tamper-check-0001",
        ...extraField,
      });
      assert.equal(
        parsed.success,
        false,
        `createOrderRequestSchema must reject tampered field ${Object.keys(extraField).join(",")}`
      );
    }

    assert.equal(
      createRazorpayOrderRequestSchema.safeParse({
        orderId: "15151515-1515-4151-8151-151515151501",
        amountPaise: 1,
        currency: "INR",
      }).success,
      false
    );

    assert.equal(
      verifyRazorpayPaymentRequestSchema.safeParse({
        orderId: "15151515-1515-4151-8151-151515151501",
        razorpayOrderId: "order_123456",
        razorpayPaymentId: "pay_123456",
        razorpaySignature: "0".repeat(32),
      }).success,
      false
    );

    assert.equal(
      adminOrderActionRequestSchema.safeParse({
        action: "cancel_order",
        refundPaise: 999999,
      }).success,
      false
    );
    assert.equal(
      adminOrderListQuerySchema.safeParse({
        q: "TH-20270105",
        pageSize: 101,
      }).success,
      false
    );
  });
});
