import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  canRetryOrderPayment,
  canTransitionOrderStatus,
  canTransitionPaymentStatus,
  createOrderRequestSchema,
  createRazorpayOrderRequestSchema,
  failRazorpayPaymentRequestSchema,
  verifyRazorpayPaymentRequestSchema,
} from "../../src/lib/orders/state-machine.ts";
import {
  computeHmacSha256Hex,
  computeRazorpayPaymentSignature,
  parseRazorpayWebhookPayload,
  sanitizePaymentMethodType,
  sanitizeSafeDiagnostic,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "../../src/lib/payments/razorpay-crypto.ts";

const ROOT_DIR = process.cwd();

describe("@checkout @payments @webhook @security T3.2 state machine, tamper guards, and Razorpay HMAC crypto", () => {
  it("enforces legal order/payment transitions and prevents captured payment overwrite @payments @security", () => {
    assert.equal(canTransitionOrderStatus("pending_payment", "confirmed"), true);
    assert.equal(canTransitionOrderStatus("pending_payment", "payment_failed"), true);
    assert.equal(canTransitionOrderStatus("payment_failed", "pending_payment"), true);
    assert.equal(canTransitionOrderStatus("confirmed", "processing"), true);
    assert.equal(canTransitionOrderStatus("delivered", "pending_payment"), false);
    assert.equal(canTransitionOrderStatus("refunded", "confirmed"), false);

    assert.equal(canTransitionPaymentStatus("unpaid", "authorized"), true);
    assert.equal(canTransitionPaymentStatus("authorized", "captured"), true);
    assert.equal(canTransitionPaymentStatus("captured", "failed"), false);
    assert.equal(canTransitionPaymentStatus("captured", "unpaid"), false);
    assert.equal(canTransitionPaymentStatus("failed", "captured"), false);

    assert.equal(
      canRetryOrderPayment({
        status: "payment_failed",
        paymentMethod: "prepaid",
        paymentStatus: "failed",
      }),
      true
    );
    assert.equal(
      canRetryOrderPayment({
        status: "confirmed",
        paymentMethod: "prepaid",
        paymentStatus: "captured",
      }),
      false
    );
    assert.equal(
      canRetryOrderPayment({
        status: "confirmed",
        paymentMethod: "cod",
        paymentStatus: "unpaid",
      }),
      false
    );
  });

  it("rejects client-supplied totals, status overrides, or malformed Razorpay inputs via strict Zod schemas @checkout @payments @security", () => {
    const tamperedOrder = createOrderRequestSchema.safeParse({
      quoteId: "15151515-1515-4151-8151-151515151501",
      idempotencyKey: "ord-idem-0001",
      totalPaise: 100,
      status: "confirmed",
      paymentStatus: "captured",
    });
    assert.equal(tamperedOrder.success, false);

    const tamperedRzpOrder = createRazorpayOrderRequestSchema.safeParse({
      orderId: "15151515-1515-4151-8151-151515151501",
      amountPaise: 100,
    });
    assert.equal(tamperedRzpOrder.success, false);

    const badSigVerify = verifyRazorpayPaymentRequestSchema.safeParse({
      orderId: "15151515-1515-4151-8151-151515151501",
      razorpayOrderId: "order_test_12345",
      razorpayPaymentId: "pay_test_12345",
      razorpaySignature: "not-a-hex-sha256",
    });
    assert.equal(badSigVerify.success, false);

    const validFail = failRazorpayPaymentRequestSchema.safeParse({
      orderId: "ord-preview-1234",
      razorpayOrderId: "order_preview_1234",
      reason: "cancelled",
    });
    assert.equal(validFail.success, true);
  });

  it("verifies Razorpay payment HMAC-SHA256 signatures and rejects wrong order IDs or tampered digests @payments @security", async () => {
    const secret = "rzp_test_unit_secret_0001";
    const rzpOrderId = "order_TestOrder001";
    const rzpPaymentId = "pay_TestPayment001";

    const validSig = await computeRazorpayPaymentSignature(
      rzpOrderId,
      rzpPaymentId,
      secret
    );
    assert.equal(validSig.length, 64);

    assert.equal(
      await verifyRazorpayPaymentSignature({
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: validSig,
        keySecret: secret,
      }),
      true
    );

    // Wrong Razorpay order ID must fail
    assert.equal(
      await verifyRazorpayPaymentSignature({
        razorpayOrderId: "order_OtherOrder999",
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: validSig,
        keySecret: secret,
      }),
      false
    );

    // Tampered signature must fail
    const tamperedSig = `${validSig.slice(0, -1)}${validSig.endsWith("0") ? "1" : "0"}`;
    assert.equal(
      await verifyRazorpayPaymentSignature({
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: tamperedSig,
        keySecret: secret,
      }),
      false
    );
  });

  it("verifies Razorpay raw-body webhook HMAC and safely parses payment/order/refund events without card/PII retention @webhook @security", async () => {
    const webhookSecret = "rzp_webhook_unit_secret_0001";
    const rawPayload = JSON.stringify({
      entity: "event",
      event: "payment.captured",
      created_at: 1736000000,
      payload: {
        payment: {
          entity: {
            id: "pay_Webhook001",
            order_id: "order_Webhook001",
            amount: 149900,
            currency: "INR",
            status: "captured",
            method: "card",
            card: { last4: "1111", network: "Visa" },
          },
        },
      },
    });

    const validHeader = await computeHmacSha256Hex(webhookSecret, rawPayload);
    assert.equal(
      await verifyRazorpayWebhookSignature({
        rawBody: rawPayload,
        signatureHeader: validHeader,
        webhookSecret,
      }),
      true
    );

    // Changing a single byte in rawBody must fail HMAC verification
    assert.equal(
      await verifyRazorpayWebhookSignature({
        rawBody: `${rawPayload} `,
        signatureHeader: validHeader,
        webhookSecret,
      }),
      false
    );

    assert.equal(
      await verifyRazorpayWebhookSignature({
        rawBody: rawPayload,
        signatureHeader: null,
        webhookSecret,
      }),
      false
    );

    const parsedCapture = parseRazorpayWebhookPayload(JSON.parse(rawPayload));
    assert.equal(parsedCapture.ok, true);
    if (parsedCapture.ok && parsedCapture.event.kind === "payment") {
      assert.equal(parsedCapture.event.outcome, "captured");
      assert.equal(parsedCapture.event.providerOrderId, "order_Webhook001");
      assert.equal(parsedCapture.event.providerPaymentId, "pay_Webhook001");
      assert.equal(parsedCapture.event.amountPaise, 149900);
      assert.equal(parsedCapture.event.paymentMethodType, "card");
      assert.equal("card" in parsedCapture.event, false);
    }

    const parsedRefund = parseRazorpayWebhookPayload({
      event: "refund.processed",
      payload: {
        refund: {
          entity: {
            id: "rfnd_Test001",
            payment_id: "pay_Webhook001",
            amount: 149900,
            currency: "INR",
            status: "processed",
          },
        },
      },
    });
    assert.equal(parsedRefund.ok, true);
    if (parsedRefund.ok && parsedRefund.event.kind === "refund") {
      assert.equal(parsedRefund.event.refundStatus, "processed");
      assert.equal(parsedRefund.event.providerRefundId, "rfnd_Test001");
    }

    assert.equal(sanitizePaymentMethodType("UPI"), "upi");
    assert.equal(sanitizePaymentMethodType("unknown_instrument"), "online");
    const redacted = sanitizeSafeDiagnostic(
      "Contact customer@example.com or +919876543210 failed",
      100
    );
    assert.ok(redacted && !redacted.includes("customer@example.com"));
    assert.ok(redacted && !redacted.includes("9876543210"));
  });

  it("keeps server-only boundaries intact across order and payment modules @security", () => {
    const orderSvc = fs.readFileSync(
      path.join(ROOT_DIR, "src", "lib", "orders", "service.ts"),
      "utf8"
    );
    const rzpSvc = fs.readFileSync(
      path.join(ROOT_DIR, "src", "lib", "payments", "razorpay.ts"),
      "utf8"
    );
    assert.ok(orderSvc.includes('import "server-only"'));
    assert.ok(rzpSvc.includes('import "server-only"'));
  });
});
