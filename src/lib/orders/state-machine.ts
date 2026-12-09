import { z } from "zod";

const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9:_-]{8,128}$/;
const QUOTE_ID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|quote-[a-z0-9-]+)$/i;

export const ORDER_ID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|ord-[a-z0-9-]+)$/i;

export const ORDER_STATUSES = [
  "draft",
  "pending_payment",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "payment_failed",
  "return_requested",
  "returned",
  "refunded",
] as const;

export type OrderState = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "unpaid",
  "authorized",
  "captured",
  "failed",
] as const;

export type PaymentState = (typeof PAYMENT_STATUSES)[number];

export const REFUND_STATUSES = ["pending", "processed", "failed"] as const;
export type RefundState = (typeof REFUND_STATUSES)[number];

export const ORDER_STATE_TRANSITIONS: Record<OrderState, readonly OrderState[]> = {
  draft: ["pending_payment", "confirmed", "cancelled"],
  pending_payment: ["confirmed", "payment_failed", "cancelled"],
  payment_failed: ["pending_payment", "confirmed", "cancelled"],
  confirmed: ["processing", "cancelled", "refunded"],
  processing: ["shipped", "cancelled", "refunded"],
  shipped: ["delivered", "return_requested"],
  delivered: ["return_requested"],
  return_requested: ["returned", "delivered"],
  returned: ["refunded"],
  cancelled: ["refunded"],
  refunded: [],
};

export const PAYMENT_STATE_TRANSITIONS: Record<PaymentState, readonly PaymentState[]> = {
  unpaid: ["authorized", "captured", "failed"],
  authorized: ["captured", "failed"],
  captured: [],
  failed: [],
};

export function canTransitionOrderStatus(from: OrderState, to: OrderState): boolean {
  if (from === to) return true;
  return ORDER_STATE_TRANSITIONS[from].includes(to);
}

export function canTransitionPaymentStatus(from: PaymentState, to: PaymentState): boolean {
  if (from === to) return true;
  return PAYMENT_STATE_TRANSITIONS[from].includes(to);
}

export function canRetryOrderPayment(params: {
  status: OrderState;
  paymentMethod: "prepaid" | "cod";
  paymentStatus: PaymentState;
}): boolean {
  if (params.paymentMethod !== "prepaid") return false;
  if (params.paymentStatus === "captured") return false;
  return params.status === "pending_payment" || params.status === "payment_failed";
}

export const ORDER_STATUS_META: Record<
  OrderState,
  { label: string; tone: "neutral" | "pending" | "success" | "danger" }
> = {
  draft: { label: "Draft", tone: "neutral" },
  pending_payment: { label: "Awaiting Payment Verification", tone: "pending" },
  confirmed: { label: "Confirmed", tone: "success" },
  processing: { label: "Processing", tone: "pending" },
  shipped: { label: "Shipped", tone: "pending" },
  delivered: { label: "Delivered", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
  payment_failed: { label: "Payment Failed", tone: "danger" },
  return_requested: { label: "Return Requested", tone: "pending" },
  returned: { label: "Returned", tone: "neutral" },
  refunded: { label: "Refunded", tone: "neutral" },
};

export const PAYMENT_STATUS_META: Record<
  PaymentState,
  { label: string; tone: "neutral" | "pending" | "success" | "danger" }
> = {
  unpaid: { label: "Unpaid", tone: "neutral" },
  authorized: { label: "Authorized (Pending Capture)", tone: "pending" },
  captured: { label: "Paid (Captured)", tone: "success" },
  failed: { label: "Payment Failed", tone: "danger" },
};

export const createOrderRequestSchema = z
  .object({
    quoteId: z
      .string()
      .trim()
      .regex(QUOTE_ID_REGEX, "Valid checkout quote identifier is required."),
    idempotencyKey: z
      .string()
      .trim()
      .regex(
        IDEMPOTENCY_KEY_REGEX,
        "Idempotency key must be 8-128 alphanumeric, colon, hyphen, or underscore characters."
      ),
    paymentMethod: z.enum(["prepaid", "cod"]).optional(),
    quoteToken: z.string().trim().min(10).max(4096).optional(),
  })
  .strict();

export type CreateOrderRequestInput = z.infer<typeof createOrderRequestSchema>;

export const createRazorpayOrderRequestSchema = z
  .object({
    orderId: z
      .string()
      .trim()
      .regex(ORDER_ID_REGEX, "Valid internal order identifier is required."),
  })
  .strict();

export type CreateRazorpayOrderRequestInput = z.infer<
  typeof createRazorpayOrderRequestSchema
>;

export const verifyRazorpayPaymentRequestSchema = z
  .object({
    orderId: z
      .string()
      .trim()
      .regex(ORDER_ID_REGEX, "Valid internal order identifier is required."),
    razorpayOrderId: z
      .string()
      .trim()
      .min(6, "Valid Razorpay order ID is required.")
      .max(100),
    razorpayPaymentId: z
      .string()
      .trim()
      .min(6, "Valid Razorpay payment ID is required.")
      .max(100),
    razorpaySignature: z
      .string()
      .trim()
      .regex(/^[0-9a-f]{64}$/i, "Invalid Razorpay payment signature format."),
  })
  .strict();

export type VerifyRazorpayPaymentRequestInput = z.infer<
  typeof verifyRazorpayPaymentRequestSchema
>;

export const failRazorpayPaymentRequestSchema = z
  .object({
    orderId: z
      .string()
      .trim()
      .regex(ORDER_ID_REGEX, "Valid internal order identifier is required."),
    razorpayOrderId: z.string().trim().min(6).max(100).optional(),
    reason: z.enum(["cancelled", "failed", "timeout"]).default("cancelled"),
    errorCode: z.string().trim().max(80).optional(),
    errorDescription: z.string().trim().max(240).optional(),
  })
  .strict();

export type FailRazorpayPaymentRequestInput = z.infer<
  typeof failRazorpayPaymentRequestSchema
>;
