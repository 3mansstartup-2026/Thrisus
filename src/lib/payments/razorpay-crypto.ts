import { z } from "zod";

const textEncoder = new TextEncoder();

export async function computeHmacSha256Hex(
  secret: string,
  message: string
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, textEncoder.encode(message));
  const bytes = new Uint8Array(sig);
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i]!.toString(16).padStart(2, "0");
  }
  return hex;
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const left = a.trim().toLowerCase();
  const right = b.trim().toLowerCase();
  if (left.length !== right.length || left.length === 0) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < left.length; i++) {
    diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return diff === 0;
}

export async function computeRazorpayPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  keySecret: string
): Promise<string> {
  return computeHmacSha256Hex(
    keySecret,
    `${razorpayOrderId}|${razorpayPaymentId}`
  );
}

export async function verifyRazorpayPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  keySecret: string;
}): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/i.test(params.razorpaySignature.trim())) {
    return false;
  }
  const expected = await computeRazorpayPaymentSignature(
    params.razorpayOrderId.trim(),
    params.razorpayPaymentId.trim(),
    params.keySecret
  );
  return timingSafeEqualHex(expected, params.razorpaySignature);
}

export async function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | null | undefined;
  webhookSecret: string;
}): Promise<boolean> {
  if (!params.signatureHeader || !/^[0-9a-f]{64}$/i.test(params.signatureHeader.trim())) {
    return false;
  }
  const expected = await computeHmacSha256Hex(
    params.webhookSecret,
    params.rawBody
  );
  return timingSafeEqualHex(expected, params.signatureHeader);
}

const ALLOWED_SAFE_METHOD_TYPES = new Set([
  "upi",
  "card",
  "netbanking",
  "wallet",
  "emi",
  "paylater",
]);

export function sanitizePaymentMethodType(rawMethod: unknown): string | null {
  if (typeof rawMethod !== "string") return null;
  const cleaned = rawMethod.trim().toLowerCase();
  return ALLOWED_SAFE_METHOD_TYPES.has(cleaned) ? cleaned : "online";
}

export function sanitizeSafeDiagnostic(
  value: unknown,
  maxLength = 80
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED]")
    .replace(/\+?[0-9][0-9\s-]{8,14}[0-9]/g, "[REDACTED]")
    .trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLength) : null;
}

const razorpayPaymentEntitySchema = z
  .object({
    id: z.string().trim().min(6).max(100),
    order_id: z.string().trim().min(6).max(100).nullable().optional(),
    amount: z.number().int().nonnegative(),
    currency: z.string().trim().length(3),
    status: z.string().trim().min(1).max(40),
    method: z.string().trim().max(40).optional(),
    error_code: z.string().trim().max(80).nullable().optional(),
    error_description: z.string().trim().max(240).nullable().optional(),
  })
  .passthrough();

const razorpayOrderEntitySchema = z
  .object({
    id: z.string().trim().min(6).max(100),
    amount: z.number().int().nonnegative(),
    amount_paid: z.number().int().nonnegative().optional(),
    currency: z.string().trim().length(3),
    receipt: z.string().trim().max(80).nullable().optional(),
    status: z.string().trim().min(1).max(40),
  })
  .passthrough();

const razorpayRefundEntitySchema = z
  .object({
    id: z.string().trim().min(6).max(100),
    payment_id: z.string().trim().min(6).max(100),
    amount: z.number().int().positive(),
    currency: z.string().trim().length(3),
    status: z.string().trim().min(1).max(40),
  })
  .passthrough();

export const razorpayWebhookEnvelopeSchema = z
  .object({
    entity: z.literal("event").optional(),
    event: z.string().trim().min(3).max(120),
    created_at: z.number().int().optional(),
    payload: z
      .object({
        payment: z.object({ entity: razorpayPaymentEntitySchema }).optional(),
        order: z.object({ entity: razorpayOrderEntitySchema }).optional(),
        refund: z.object({ entity: razorpayRefundEntitySchema }).optional(),
      })
      .passthrough(),
  })
  .passthrough();

export type SupportedRazorpayWebhookEvent =
  | {
      kind: "payment";
      eventName: "payment.authorized" | "payment.captured" | "payment.failed";
      outcome: "authorized" | "captured" | "failed";
      providerOrderId: string;
      providerPaymentId: string;
      amountPaise: number;
      currency: string;
      paymentMethodType: string | null;
      safeErrorCode: string | null;
      safeErrorMessage: string | null;
    }
  | {
      kind: "order_paid";
      eventName: "order.paid";
      outcome: "captured";
      providerOrderId: string;
      providerPaymentId: string;
      amountPaise: number;
      currency: string;
      paymentMethodType: string | null;
    }
  | {
      kind: "refund";
      eventName: "refund.created" | "refund.processed" | "refund.failed";
      refundStatus: "pending" | "processed" | "failed";
      providerRefundId: string;
      providerPaymentId: string;
      amountPaise: number;
      currency: string;
    }
  | {
      kind: "unsupported";
      eventName: string;
      providerOrderId: string | null;
      providerPaymentId: string | null;
    };

export function parseRazorpayWebhookPayload(
  rawJson: unknown
):
  | { ok: true; event: SupportedRazorpayWebhookEvent }
  | { ok: false; reason: string } {
  const parsed = razorpayWebhookEnvelopeSchema.safeParse(rawJson);
  if (!parsed.success) {
    return { ok: false, reason: "INVALID_WEBHOOK_PAYLOAD" };
  }

  const { event, payload } = parsed.data;
  const payment = payload.payment?.entity;
  const order = payload.order?.entity;
  const refund = payload.refund?.entity;

  if (
    event === "payment.authorized" ||
    event === "payment.captured" ||
    event === "payment.failed"
  ) {
    if (!payment || !payment.order_id) {
      return { ok: false, reason: "MISSING_PAYMENT_ORDER_ID" };
    }
    const outcome =
      event === "payment.authorized"
        ? "authorized"
        : event === "payment.captured"
        ? "captured"
        : "failed";
    return {
      ok: true,
      event: {
        kind: "payment",
        eventName: event,
        outcome,
        providerOrderId: payment.order_id,
        providerPaymentId: payment.id,
        amountPaise: payment.amount,
        currency: payment.currency.toUpperCase(),
        paymentMethodType: sanitizePaymentMethodType(payment.method),
        safeErrorCode: sanitizeSafeDiagnostic(payment.error_code, 80),
        safeErrorMessage: sanitizeSafeDiagnostic(payment.error_description, 200),
      },
    };
  }

  if (event === "order.paid") {
    if (!order || !payment) {
      return { ok: false, reason: "MISSING_ORDER_PAID_ENTITIES" };
    }
    if (payment.order_id && payment.order_id !== order.id) {
      return { ok: false, reason: "ORDER_PAYMENT_MISMATCH" };
    }
    return {
      ok: true,
      event: {
        kind: "order_paid",
        eventName: "order.paid",
        outcome: "captured",
        providerOrderId: order.id,
        providerPaymentId: payment.id,
        amountPaise: payment.amount,
        currency: payment.currency.toUpperCase(),
        paymentMethodType: sanitizePaymentMethodType(payment.method),
      },
    };
  }

  if (
    event === "refund.created" ||
    event === "refund.processed" ||
    event === "refund.failed"
  ) {
    if (!refund) {
      return { ok: false, reason: "MISSING_REFUND_ENTITY" };
    }
    const refundStatus =
      event === "refund.processed"
        ? "processed"
        : event === "refund.failed"
        ? "failed"
        : "pending";
    return {
      ok: true,
      event: {
        kind: "refund",
        eventName: event,
        refundStatus,
        providerRefundId: refund.id,
        providerPaymentId: refund.payment_id,
        amountPaise: refund.amount,
        currency: refund.currency.toUpperCase(),
      },
    };
  }

  return {
    ok: true,
    event: {
      kind: "unsupported",
      eventName: event,
      providerOrderId: order?.id ?? payment?.order_id ?? null,
      providerPaymentId: payment?.id ?? refund?.payment_id ?? null,
    },
  };
}
