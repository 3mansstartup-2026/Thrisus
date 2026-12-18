import "server-only";
import {
  PREVIEW_CART_COOKIE_NAME,
} from "@/lib/checkout/guest-token";
import type { CookieMutation } from "@/lib/checkout/service";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { getRazorpayServerEnv, getRazorpayWebhookSecret } from "@/lib/env.server";
import { logStructuredEvent } from "@/lib/observability/logger";
import {
  assertCallerOwnsDbOrder,
  buildPreviewOrdersCookieMutation,
  hydrateDbOrderById,
  OrderServiceError,
  readPreviewOrdersState,
} from "@/lib/orders/service";
import {
  canRetryOrderPayment,
  createRazorpayOrderRequestSchema,
  failRazorpayPaymentRequestSchema,
  verifyRazorpayPaymentRequestSchema,
} from "@/lib/orders/state-machine";
import type { OrderDTO, RazorpayClientCheckoutOrderDTO } from "@/lib/orders/types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database.types";
import {
  computeRazorpayPaymentSignature,
  parseRazorpayWebhookPayload,
  sanitizePaymentMethodType,
  sanitizeSafeDiagnostic,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "./razorpay-crypto";

const PREVIEW_RES_COOKIE_NAME = "thrisus_preview_res";
const PREVIEW_TEST_KEY_ID = "rzp_test_preview_thrisus";
const PREVIEW_TEST_KEY_SECRET = "thrisus_preview_razorpay_test_secret";

export interface RazorpayHttpAdapter {
  createOrder(params: {
    keyId: string;
    keySecret: string;
    amountPaise: number;
    currency: "INR";
    receipt: string;
    notes: Record<string, string>;
  }): Promise<{
    id: string;
    amount: number;
    currency: string;
    receipt: string | null;
    status: string;
  }>;
  fetchPayment(params: {
    keyId: string;
    keySecret: string;
    paymentId: string;
  }): Promise<{
    id: string;
    order_id: string | null;
    amount: number;
    currency: string;
    status: string;
    method?: string;
    error_code?: string | null;
    error_description?: string | null;
  }>;
  fetchOrderPayments(params: {
    keyId: string;
    keySecret: string;
    razorpayOrderId: string;
  }): Promise<
    Array<{
      id: string;
      order_id: string | null;
      amount: number;
      currency: string;
      status: string;
      method?: string;
    }>
  >;
}

function buildBasicAuthHeader(keyId: string, keySecret: string): string {
  return `Basic ${btoa(`${keyId}:${keySecret}`)}`;
}

async function fetchRazorpayApi(
  url: string,
  init: RequestInit,
  operation: string
): Promise<Response> {
  const startedAt = Date.now();
  try {
    const res = await fetch(url, init);
    if (!res.ok) {
      logStructuredEvent({
        level: "warn",
        event: "razorpay.provider_http_error",
        route: `/api/payments/razorpay/${operation}`,
        provider: "razorpay",
        durationMs: Date.now() - startedAt,
        status: res.status,
        safeErrorCode: "PAYMENT_GATEWAY_ERROR",
        meta: { operation },
      });
    }
    return res;
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    logStructuredEvent({
      level: "error",
      event: isTimeout ? "razorpay.provider_timeout" : "razorpay.provider_network_error",
      route: `/api/payments/razorpay/${operation}`,
      provider: "razorpay",
      durationMs: Date.now() - startedAt,
      status: 502,
      safeErrorCode: isTimeout ? "PROVIDER_TIMEOUT" : "PAYMENT_GATEWAY_ERROR",
      meta: { operation, isTimeout },
    });
    throw new OrderServiceError(
      "PAYMENT_GATEWAY_ERROR",
      isTimeout
        ? "Razorpay payment service timed out."
        : "Unable to reach Razorpay payment service.",
      502
    );
  }
}

const defaultRazorpayHttpAdapter: RazorpayHttpAdapter = {
  async createOrder(params) {
    const res = await fetchRazorpayApi(
      "https://api.razorpay.com/v1/orders",
      {
        method: "POST",
        headers: {
          Authorization: buildBasicAuthHeader(params.keyId, params.keySecret),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: params.amountPaise,
          currency: params.currency,
          receipt: params.receipt.slice(0, 40),
          notes: params.notes,
        }),
        signal: AbortSignal.timeout(10_000),
      },
      "create_order"
    );

    if (!res.ok) {
      throw new OrderServiceError(
        "PAYMENT_GATEWAY_ERROR",
        "Unable to initialize Razorpay payment order.",
        502
      );
    }

    const data = (await res.json()) as {
      id?: string;
      amount?: number;
      currency?: string;
      receipt?: string | null;
      status?: string;
    };

    if (
      !data.id ||
      typeof data.amount !== "number" ||
      typeof data.currency !== "string"
    ) {
      throw new OrderServiceError(
        "PAYMENT_GATEWAY_ERROR",
        "Invalid response received from Razorpay order service.",
        502
      );
    }

    return {
      id: data.id,
      amount: data.amount,
      currency: data.currency,
      receipt: data.receipt ?? null,
      status: data.status ?? "created",
    };
  },

  async fetchPayment(params) {
    const res = await fetchRazorpayApi(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(params.paymentId)}`,
      {
        method: "GET",
        headers: {
          Authorization: buildBasicAuthHeader(params.keyId, params.keySecret),
        },
        signal: AbortSignal.timeout(10_000),
      },
      "fetch_payment"
    );

    if (!res.ok) {
      throw new OrderServiceError(
        "PAYMENT_GATEWAY_ERROR",
        "Unable to verify payment status with Razorpay.",
        502
      );
    }

    const data = (await res.json()) as {
      id?: string;
      order_id?: string | null;
      amount?: number;
      currency?: string;
      status?: string;
      method?: string;
      error_code?: string | null;
      error_description?: string | null;
    };

    if (
      !data.id ||
      typeof data.amount !== "number" ||
      typeof data.currency !== "string" ||
      !data.status
    ) {
      throw new OrderServiceError(
        "PAYMENT_GATEWAY_ERROR",
        "Incomplete payment verification payload from Razorpay.",
        502
      );
    }

    return {
      id: data.id,
      order_id: data.order_id ?? null,
      amount: data.amount,
      currency: data.currency,
      status: data.status,
      method: data.method,
      error_code: data.error_code ?? null,
      error_description: data.error_description ?? null,
    };
  },

  async fetchOrderPayments(params) {
    const res = await fetchRazorpayApi(
      `https://api.razorpay.com/v1/orders/${encodeURIComponent(
        params.razorpayOrderId
      )}/payments`,
      {
        method: "GET",
        headers: {
          Authorization: buildBasicAuthHeader(params.keyId, params.keySecret),
        },
        signal: AbortSignal.timeout(10_000),
      },
      "fetch_order_payments"
    );

    if (!res.ok) {
      return [];
    }

    const data = (await res.json()) as {
      items?: Array<{
        id: string;
        order_id: string | null;
        amount: number;
        currency: string;
        status: string;
        method?: string;
      }>;
    };
    return Array.isArray(data.items) ? data.items : [];
  },
};

export async function createOrResumeRazorpayOrder(
  rawInput: unknown,
  adapter: RazorpayHttpAdapter = defaultRazorpayHttpAdapter
): Promise<{
  checkoutOrder: RazorpayClientCheckoutOrderDTO;
  cookiesToSet: CookieMutation[];
}> {
  const input = createRazorpayOrderRequestSchema.parse(rawInput);

  if (!hasPublicSupabaseEnv()) {
    const state = await readPreviewOrdersState();
    const idx = state.orders.findIndex((o) => o.id === input.orderId);
    if (idx === -1) {
      throw new OrderServiceError("ORDER_NOT_FOUND", "Order not found.", 404);
    }
    const order = state.orders[idx]!;
    if (
      !canRetryOrderPayment({
        status: order.status,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
      })
    ) {
      throw new OrderServiceError(
        "RETRY_NOT_ALLOWED",
        "Online payment cannot be initiated or retried for this order.",
        409
      );
    }

    const existingPending = order.payments.find(
      (p) =>
        p.provider === "razorpay" &&
        p.status === "unpaid" &&
        p.providerOrderId &&
        p.amountPaise === order.totalPaise
    );

    if (order.status === "pending_payment" && existingPending?.providerOrderId) {
      return {
        checkoutOrder: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          razorpayOrderId: existingPending.providerOrderId,
          keyId: PREVIEW_TEST_KEY_ID,
          amountPaise: order.totalPaise,
          currency: "INR",
          isPreviewMode: true,
          prefillName: order.address.recipientName,
          prefillContact: order.address.phone,
        },
        cookiesToSet: [],
      };
    }

    const nowIso = new Date().toISOString();
    const attemptNumber = (order.payments[0]?.attemptNumber ?? 0) + 1;
    const providerOrderId = `order_preview_${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`;

    const updatedOrder: OrderDTO = {
      ...order,
      status: "pending_payment",
      paymentStatus: "unpaid",
      canRetryPayment: true,
      payments: [
        {
          id: `pay-${order.id}-${attemptNumber}`,
          provider: "razorpay",
          providerOrderId,
          providerPaymentId: null,
          amountPaise: order.totalPaise,
          currency: "INR",
          status: "unpaid",
          attemptNumber,
          signatureVerified: false,
          paymentMethodType: null,
          safeErrorCode: null,
          safeErrorMessage: null,
          authorizedAt: null,
          capturedAt: null,
          failedAt: null,
          createdAt: nowIso,
        },
        ...order.payments,
      ],
      history:
        order.status === "payment_failed"
          ? [
              ...order.history,
              {
                id: `hist-${order.id}-${order.history.length + 1}`,
                fromStatus: "payment_failed",
                toStatus: "pending_payment",
                source: "checkout",
                reasonCode: "payment_retry",
                note: "Initiated Razorpay retry attempt.",
                createdAt: nowIso,
              },
            ]
          : order.history,
      updatedAt: nowIso,
    };

    const nextOrders = [...state.orders];
    nextOrders[idx] = updatedOrder;
    const cookie = await buildPreviewOrdersCookieMutation({
      ...state,
      orders: nextOrders,
    });

    return {
      checkoutOrder: {
        orderId: updatedOrder.id,
        orderNumber: updatedOrder.orderNumber,
        razorpayOrderId: providerOrderId,
        keyId: PREVIEW_TEST_KEY_ID,
        amountPaise: updatedOrder.totalPaise,
        currency: "INR",
        isPreviewMode: true,
        prefillName: updatedOrder.address.recipientName,
        prefillContact: updatedOrder.address.phone,
      },
      cookiesToSet: [cookie],
    };
  }

  const { userId, guestTokenHash } = await assertCallerOwnsDbOrder(input.orderId);
  const env = getRazorpayServerEnv();
  if (!env) {
    throw new OrderServiceError(
      "PAYMENT_GATEWAY_UNCONFIGURED",
      "Razorpay test credentials are not configured on the server.",
      503
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: retryRow, error: retryErr } = await admin.rpc(
    "prepare_order_payment_retry_atomic",
    {
      p_order_id: input.orderId,
      p_user_id: userId,
      p_guest_token_hash: guestTokenHash,
    }
  );

  if (retryErr) {
    const msg = retryErr.message ?? "";
    if (msg.includes("INSUFFICIENT_STOCK") || msg.includes("ITEM_UNAVAILABLE")) {
      throw new OrderServiceError(
        "INSUFFICIENT_STOCK",
        "Insufficient stock remaining to retry payment for this order.",
        409
      );
    }
    if (msg.includes("PRICE_CHANGED")) {
      throw new OrderServiceError(
        "PRICE_CHANGED",
        "Item prices changed since this order was created.",
        409
      );
    }
    if (msg.includes("RETRY_NOT_ALLOWED")) {
      throw new OrderServiceError(
        "RETRY_NOT_ALLOWED",
        "Payment cannot be retried for this order.",
        409
      );
    }
    throw new OrderServiceError(
      "UNAVAILABLE",
      "Unable to prepare Razorpay payment order.",
      503
    );
  }

  const prepared = Array.isArray(retryRow) ? retryRow[0] : retryRow;
  if (!prepared) {
    throw new OrderServiceError("ORDER_NOT_FOUND", "Order not found.", 404);
  }

  const order = await hydrateDbOrderById(prepared.order_id);
  const reusable = order.payments.find(
    (p) =>
      p.provider === "razorpay" &&
      p.status === "unpaid" &&
      p.providerOrderId &&
      p.amountPaise === order.totalPaise
  );

  if (reusable?.providerOrderId) {
    return {
      checkoutOrder: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        razorpayOrderId: reusable.providerOrderId,
        keyId: env.keyId,
        amountPaise: order.totalPaise,
        currency: "INR",
        isPreviewMode: false,
        prefillName: order.address.recipientName,
        prefillContact: order.address.phone,
      },
      cookiesToSet: [],
    };
  }

  const rzpOrder = await adapter.createOrder({
    keyId: env.keyId,
    keySecret: env.keySecret,
    amountPaise: order.totalPaise,
    currency: "INR",
    receipt: order.orderNumber,
    notes: {
      internal_order_id: order.id,
      order_number: order.orderNumber,
    },
  });

  if (
    rzpOrder.amount !== order.totalPaise ||
    rzpOrder.currency.toUpperCase() !== order.currency
  ) {
    throw new OrderServiceError(
      "PAYMENT_AMOUNT_MISMATCH",
      "Razorpay returned an unexpected order amount or currency.",
      502
    );
  }

  const { error: bindErr } = await admin.rpc("bind_razorpay_order_atomic", {
    p_order_id: order.id,
    p_provider_order_id: rzpOrder.id,
    p_amount_paise: order.totalPaise,
    p_currency: "INR",
  });

  if (bindErr) {
    throw new OrderServiceError(
      "UNAVAILABLE",
      "Unable to bind Razorpay order to internal order.",
      503
    );
  }

  return {
    checkoutOrder: {
      orderId: order.id,
      orderNumber: order.orderNumber,
      razorpayOrderId: rzpOrder.id,
      keyId: env.keyId,
      amountPaise: order.totalPaise,
      currency: "INR",
      isPreviewMode: false,
      prefillName: order.address.recipientName,
      prefillContact: order.address.phone,
    },
    cookiesToSet: [],
  };
}

export async function generatePreviewRazorpayTestSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string
): Promise<string> {
  if (hasPublicSupabaseEnv()) {
    throw new OrderServiceError(
      "FORBIDDEN",
      "Preview test signature generation is disabled in live environments.",
      403
    );
  }
  return computeRazorpayPaymentSignature(
    razorpayOrderId,
    razorpayPaymentId,
    PREVIEW_TEST_KEY_SECRET
  );
}

export async function verifyRazorpayPaymentForOrder(
  rawInput: unknown,
  adapter: RazorpayHttpAdapter = defaultRazorpayHttpAdapter
): Promise<{
  order: OrderDTO;
  cookiesToSet: CookieMutation[];
  cookiesToClear: string[];
}> {
  const input = verifyRazorpayPaymentRequestSchema.parse(rawInput);

  if (!hasPublicSupabaseEnv()) {
    const state = await readPreviewOrdersState();
    const idx = state.orders.findIndex((o) => o.id === input.orderId);
    if (idx === -1) {
      throw new OrderServiceError("ORDER_NOT_FOUND", "Order not found.", 404);
    }

    const order = state.orders[idx]!;
    const matchingPayment = order.payments.find(
      (p) => p.providerOrderId === input.razorpayOrderId
    );
    if (!matchingPayment) {
      throw new OrderServiceError(
        "PROVIDER_ORDER_MISMATCH",
        "Razorpay order ID does not match this THRISHU’S ORNAMENTS order.",
        400
      );
    }

    const validSig = await verifyRazorpayPaymentSignature({
      razorpayOrderId: input.razorpayOrderId,
      razorpayPaymentId: input.razorpayPaymentId,
      razorpaySignature: input.razorpaySignature,
      keySecret: PREVIEW_TEST_KEY_SECRET,
    });
    if (!validSig) {
      throw new OrderServiceError(
        "INVALID_SIGNATURE",
        "Payment signature verification failed.",
        400
      );
    }

    const nowIso = new Date().toISOString();
    const updatedPayments = order.payments.map((p) =>
      p.id === matchingPayment.id
        ? {
            ...p,
            providerPaymentId: input.razorpayPaymentId,
            status: "captured" as const,
            signatureVerified: true,
            paymentMethodType: "upi",
            capturedAt: nowIso,
          }
        : p
    );

    const updatedOrder: OrderDTO = {
      ...order,
      status: "confirmed",
      paymentStatus: "captured",
      canRetryPayment: false,
      confirmedAt: order.confirmedAt ?? nowIso,
      payments: updatedPayments,
      history:
        order.status === "confirmed"
          ? order.history
          : [
              ...order.history,
              {
                id: `hist-${order.id}-${order.history.length + 1}`,
                fromStatus: order.status,
                toStatus: "confirmed",
                source: "payment_verify",
                reasonCode: "payment_captured",
                note: "Razorpay test-mode signature verified and payment captured.",
                createdAt: nowIso,
              },
            ],
      updatedAt: nowIso,
    };

    const nextOrders = [...state.orders];
    nextOrders[idx] = updatedOrder;
    return {
      order: updatedOrder,
      cookiesToSet: [
        await buildPreviewOrdersCookieMutation({ ...state, orders: nextOrders }),
      ],
      cookiesToClear: [PREVIEW_CART_COOKIE_NAME, PREVIEW_RES_COOKIE_NAME],
    };
  }

  await assertCallerOwnsDbOrder(input.orderId);
  const order = await hydrateDbOrderById(input.orderId);

  if (order.paymentMethod !== "prepaid") {
    throw new OrderServiceError(
      "VALIDATION_ERROR",
      "Payment verification applies only to prepaid orders.",
      400
    );
  }

  const paymentAttempt = order.payments.find(
    (p) => p.provider === "razorpay" && p.providerOrderId === input.razorpayOrderId
  );
  if (!paymentAttempt) {
    throw new OrderServiceError(
      "PROVIDER_ORDER_MISMATCH",
      "Razorpay order ID does not match this internal order.",
      400
    );
  }

  const env = getRazorpayServerEnv();
  if (!env) {
    throw new OrderServiceError(
      "PAYMENT_GATEWAY_UNCONFIGURED",
      "Razorpay credentials are not configured on the server.",
      503
    );
  }

  const signatureOk = await verifyRazorpayPaymentSignature({
    razorpayOrderId: input.razorpayOrderId,
    razorpayPaymentId: input.razorpayPaymentId,
    razorpaySignature: input.razorpaySignature,
    keySecret: env.keySecret,
  });

  if (!signatureOk) {
    throw new OrderServiceError(
      "INVALID_SIGNATURE",
      "Razorpay payment signature verification failed.",
      400
    );
  }

  // Always verify authoritative payment status, order binding, amount, and currency with Razorpay
  const fetchedPayment = await adapter.fetchPayment({
    keyId: env.keyId,
    keySecret: env.keySecret,
    paymentId: input.razorpayPaymentId,
  });

  if (fetchedPayment.order_id !== input.razorpayOrderId) {
    throw new OrderServiceError(
      "PROVIDER_ORDER_MISMATCH",
      "Provider payment does not belong to the expected Razorpay order.",
      400
    );
  }

  if (
    fetchedPayment.amount !== order.totalPaise ||
    fetchedPayment.currency.toUpperCase() !== order.currency
  ) {
    throw new OrderServiceError(
      "PAYMENT_AMOUNT_MISMATCH",
      "Payment amount or currency does not match the server-calculated order total.",
      400
    );
  }

  if (fetchedPayment.status === "created") {
    // Still pending authorization/capture on Razorpay
    return {
      order,
      cookiesToSet: [],
      cookiesToClear: [],
    };
  }

  const outcome =
    fetchedPayment.status === "captured"
      ? "captured"
      : fetchedPayment.status === "authorized"
      ? "authorized"
      : "failed";

  const admin = createSupabaseAdminClient();
  const { error: applyErr } = await admin.rpc("apply_payment_outcome_atomic", {
    p_order_id: order.id,
    p_provider_order_id: input.razorpayOrderId,
    p_provider_payment_id: input.razorpayPaymentId,
    p_outcome: outcome,
    p_amount_paise: fetchedPayment.amount,
    p_currency: fetchedPayment.currency.toUpperCase(),
    p_signature_verified: true,
    p_source: "payment_verify",
    p_payment_method_type: sanitizePaymentMethodType(fetchedPayment.method),
    p_safe_error_code: sanitizeSafeDiagnostic(fetchedPayment.error_code, 80),
    p_safe_error_message: sanitizeSafeDiagnostic(
      fetchedPayment.error_description,
      200
    ),
  });

  if (applyErr) {
    throw new OrderServiceError(
      "UNAVAILABLE",
      "Unable to finalize payment verification state.",
      503
    );
  }

  return {
    order: await hydrateDbOrderById(order.id),
    cookiesToSet: [],
    cookiesToClear: [],
  };
}

export async function reportRazorpayPaymentFailureForOrder(
  rawInput: unknown,
  adapter: RazorpayHttpAdapter = defaultRazorpayHttpAdapter
): Promise<{
  order: OrderDTO;
  cookiesToSet: CookieMutation[];
}> {
  const input = failRazorpayPaymentRequestSchema.parse(rawInput);

  if (!hasPublicSupabaseEnv()) {
    const state = await readPreviewOrdersState();
    const idx = state.orders.findIndex((o) => o.id === input.orderId);
    if (idx === -1) {
      throw new OrderServiceError("ORDER_NOT_FOUND", "Order not found.", 404);
    }
    const order = state.orders[idx]!;
    if (order.paymentStatus === "captured" || order.status === "confirmed") {
      return { order, cookiesToSet: [] };
    }

    const nowIso = new Date().toISOString();
    const safeCode =
      sanitizeSafeDiagnostic(input.errorCode, 80) ??
      (input.reason === "cancelled"
        ? "checkout_cancelled"
        : input.reason === "timeout"
        ? "payment_timeout"
        : "payment_failed");
    const safeMsg =
      sanitizeSafeDiagnostic(input.errorDescription, 200) ??
      (input.reason === "cancelled"
        ? "Checkout was cancelled before payment completion."
        : input.reason === "timeout"
        ? "Payment verification timed out."
        : "Payment failed; you may retry safely.");

    const updatedPayments = order.payments.map((p, pIdx) =>
      pIdx === 0 && p.status === "unpaid"
        ? {
            ...p,
            status: "failed" as const,
            safeErrorCode: safeCode,
            safeErrorMessage: safeMsg,
            failedAt: nowIso,
          }
        : p
    );

    const updatedOrder: OrderDTO = {
      ...order,
      status: "payment_failed",
      paymentStatus: "failed",
      canRetryPayment: true,
      payments: updatedPayments,
      history: [
        ...order.history,
        {
          id: `hist-${order.id}-${order.history.length + 1}`,
          fromStatus: order.status,
          toStatus: "payment_failed",
          source: "checkout",
          reasonCode: safeCode,
          note: safeMsg,
          createdAt: nowIso,
        },
      ],
      updatedAt: nowIso,
    };

    const nextOrders = [...state.orders];
    nextOrders[idx] = updatedOrder;
    return {
      order: updatedOrder,
      cookiesToSet: [
        await buildPreviewOrdersCookieMutation({ ...state, orders: nextOrders }),
      ],
    };
  }

  await assertCallerOwnsDbOrder(input.orderId);
  const order = await hydrateDbOrderById(input.orderId);

  if (order.paymentMethod !== "prepaid") {
    throw new OrderServiceError(
      "VALIDATION_ERROR",
      "Only prepaid orders can report Razorpay payment failure.",
      400
    );
  }
  if (order.paymentStatus === "captured" || order.status === "confirmed") {
    return { order, cookiesToSet: [] };
  }

  const targetAttempt = input.razorpayOrderId
    ? order.payments.find((p) => p.providerOrderId === input.razorpayOrderId)
    : order.payments.find(
        (p) => p.provider === "razorpay" && p.providerOrderId && p.status === "unpaid"
      );

  if (!targetAttempt?.providerOrderId) {
    throw new OrderServiceError(
      "PROVIDER_ORDER_MISMATCH",
      "No active Razorpay attempt found for this order.",
      400
    );
  }

  // Reconcile against Razorpay before trusting a browser failure/dismissal callback
  const env = getRazorpayServerEnv();
  const admin = createSupabaseAdminClient();
  if (env) {
    const existingPayments = await adapter.fetchOrderPayments({
      keyId: env.keyId,
      keySecret: env.keySecret,
      razorpayOrderId: targetAttempt.providerOrderId,
    });
    const settled = existingPayments.find(
      (p) => p.status === "captured" || p.status === "authorized"
    );
    if (
      settled &&
      settled.amount === order.totalPaise &&
      settled.currency.toUpperCase() === order.currency
    ) {
      await admin.rpc("apply_payment_outcome_atomic", {
        p_order_id: order.id,
        p_provider_order_id: targetAttempt.providerOrderId,
        p_provider_payment_id: settled.id,
        p_outcome: settled.status === "captured" ? "captured" : "authorized",
        p_amount_paise: settled.amount,
        p_currency: settled.currency.toUpperCase(),
        p_signature_verified: true,
        p_source: "payment_verify",
        p_payment_method_type: sanitizePaymentMethodType(settled.method),
        p_safe_error_code: null,
        p_safe_error_message: null,
      });
      return { order: await hydrateDbOrderById(order.id), cookiesToSet: [] };
    }
  }

  const safeCode =
    sanitizeSafeDiagnostic(input.errorCode, 80) ??
    (input.reason === "cancelled"
      ? "checkout_cancelled"
      : input.reason === "timeout"
      ? "payment_timeout"
      : "payment_failed");
  const safeMsg =
    sanitizeSafeDiagnostic(input.errorDescription, 200) ??
    (input.reason === "cancelled"
      ? "Payment was cancelled before completion."
      : input.reason === "timeout"
      ? "Payment confirmation timed out."
      : "Payment could not be completed.");

  await admin.rpc("apply_payment_outcome_atomic", {
    p_order_id: order.id,
    p_provider_order_id: targetAttempt.providerOrderId,
    p_provider_payment_id: "",
    p_outcome: "failed",
    p_amount_paise: order.totalPaise,
    p_currency: order.currency,
    p_signature_verified: false,
    p_source: "checkout",
    p_payment_method_type: null,
    p_safe_error_code: safeCode,
    p_safe_error_message: safeMsg,
  });

  return {
    order: await hydrateDbOrderById(order.id),
    cookiesToSet: [],
  };
}

export async function processRazorpayWebhook(params: {
  rawBody: string;
  signatureHeader: string | null;
  eventIdHeader: string | null;
  requestId?: string | null;
}): Promise<{
  duplicate: boolean;
  processingStatus: string;
  eventId: string;
}> {
  const startedAt = Date.now();
  const requestId = params.requestId ?? crypto.randomUUID();
  if (!hasPublicSupabaseEnv()) {
    throw new OrderServiceError(
      "PAYMENT_GATEWAY_UNCONFIGURED",
      "Webhook persistence requires a configured Supabase database.",
      503
    );
  }

  const webhookSecret = getRazorpayWebhookSecret();
  if (!webhookSecret) {
    throw new OrderServiceError(
      "PAYMENT_GATEWAY_UNCONFIGURED",
      "RAZORPAY_WEBHOOK_SECRET is not configured.",
      503
    );
  }

  const eventId = params.eventIdHeader?.trim() ?? "";
  if (eventId.length < 1 || eventId.length > 180) {
    throw new OrderServiceError(
      "INVALID_WEBHOOK_PAYLOAD",
      "Missing or invalid x-razorpay-event-id header.",
      400
    );
  }

  const sigValid = await verifyRazorpayWebhookSignature({
    rawBody: params.rawBody,
    signatureHeader: params.signatureHeader,
    webhookSecret,
  });
  if (!sigValid) {
    logStructuredEvent({
      level: "warn",
      event: "razorpay.webhook_invalid_signature",
      route: "/api/webhooks/razorpay",
      requestId,
      provider: "razorpay",
      providerEventId: eventId,
      durationMs: Date.now() - startedAt,
      status: 401,
      safeErrorCode: "INVALID_WEBHOOK_SIGNATURE",
    });
    throw new OrderServiceError(
      "INVALID_WEBHOOK_SIGNATURE",
      "Invalid Razorpay webhook signature.",
      401
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(params.rawBody);
  } catch {
    throw new OrderServiceError(
      "INVALID_WEBHOOK_PAYLOAD",
      "Webhook body is not valid JSON.",
      400
    );
  }

  const parsedEvent = parseRazorpayWebhookPayload(parsedJson);
  if (!parsedEvent.ok) {
    throw new OrderServiceError(
      "INVALID_WEBHOOK_PAYLOAD",
      `Invalid webhook payload: ${parsedEvent.reason}`,
      400
    );
  }

  const evt = parsedEvent.event;
  const admin = createSupabaseAdminClient();

  let webhookRecordId: string;
  const { data: insertedWebhook, error: insertErr } = await admin
    .from("webhook_events")
    .insert({
      provider: "razorpay",
      provider_event_id: eventId,
      event_type: evt.eventName,
      provider_order_id:
        evt.kind === "payment" || evt.kind === "order_paid"
          ? evt.providerOrderId
          : evt.kind === "unsupported"
          ? evt.providerOrderId
          : null,
      provider_payment_id:
        evt.kind === "payment" || evt.kind === "order_paid" || evt.kind === "refund"
          ? evt.providerPaymentId
          : evt.kind === "unsupported"
          ? evt.providerPaymentId
          : null,
      processing_status: "received",
      safe_summary: { event: evt.eventName } as Json,
    })
    .select("id")
    .single();

  if (insertErr?.code === "23505") {
    const { data: existingWebhook } = await admin
      .from("webhook_events")
      .select("id, processing_status, attempt_count")
      .eq("provider", "razorpay")
      .eq("provider_event_id", eventId)
      .maybeSingle();

    if (!existingWebhook || existingWebhook.processing_status !== "failed") {
      logStructuredEvent({
        level: "info",
        event: "razorpay.webhook_duplicate_ignored",
        route: "/api/webhooks/razorpay",
        requestId,
        provider: "razorpay",
        providerEventId: eventId,
        durationMs: Date.now() - startedAt,
        status: "ignored_duplicate",
      });
      return {
        duplicate: true,
        processingStatus: "ignored_duplicate",
        eventId,
      };
    }

    await admin
      .from("webhook_events")
      .update({
        processing_status: "received",
        attempt_count: existingWebhook.attempt_count + 1,
        safe_error_code: null,
      })
      .eq("id", existingWebhook.id);

    webhookRecordId = existingWebhook.id;
  } else if (insertErr || !insertedWebhook) {
    throw new OrderServiceError(
      "UNAVAILABLE",
      "Unable to persist webhook deduplication record.",
      503
    );
  } else {
    webhookRecordId = insertedWebhook.id;
  }

  const updateWebhookStatus = async (paramsUpdate: {
    status:
      | "processed"
      | "ignored_out_of_order"
      | "reconciliation_required"
      | "failed";
    orderId?: string | null;
    safeErrorCode?: string | null;
    summary?: Record<string, Json>;
  }) => {
    await admin
      .from("webhook_events")
      .update({
        processing_status: paramsUpdate.status,
        order_id: paramsUpdate.orderId ?? null,
        safe_error_code: paramsUpdate.safeErrorCode ?? null,
        safe_summary: {
          event: evt.eventName,
          ...(paramsUpdate.summary ?? {}),
        } as Json,
        processed_at: new Date().toISOString(),
      })
      .eq("id", webhookRecordId);
  };

  if (evt.kind === "unsupported") {
    await updateWebhookStatus({
      status: "processed",
      summary: { note: "unsupported_event_acknowledged" },
    });
    return { duplicate: false, processingStatus: "processed", eventId };
  }

  if (evt.kind === "refund") {
    const { data: payRow } = await admin
      .from("payments")
      .select("id, order_id, amount_paise, currency")
      .eq("provider_payment_id", evt.providerPaymentId)
      .maybeSingle();

    if (!payRow) {
      await updateWebhookStatus({
        status: "reconciliation_required",
        safeErrorCode: "PAYMENT_NOT_FOUND",
      });
      return {
        duplicate: false,
        processingStatus: "reconciliation_required",
        eventId,
      };
    }

    if (evt.currency !== payRow.currency || evt.amountPaise > payRow.amount_paise) {
      await updateWebhookStatus({
        status: "reconciliation_required",
        orderId: payRow.order_id,
        safeErrorCode: "INVALID_REFUND_AMOUNT",
      });
      return {
        duplicate: false,
        processingStatus: "reconciliation_required",
        eventId,
      };
    }

    const { error: refErr } = await admin.rpc("record_refund_event_atomic", {
      p_order_id: payRow.order_id,
      p_payment_id: payRow.id,
      p_provider_refund_id: evt.providerRefundId,
      p_amount_paise: evt.amountPaise,
      p_currency: evt.currency,
      p_status: evt.refundStatus,
      p_reason: `Webhook ${evt.eventName}`,
    });

    if (refErr) {
      await updateWebhookStatus({
        status: "failed",
        orderId: payRow.order_id,
        safeErrorCode: "REFUND_RECORD_FAILED",
      });
      throw new OrderServiceError("UNAVAILABLE", "Unable to record refund event.", 503);
    }

    await updateWebhookStatus({
      status: "processed",
      orderId: payRow.order_id,
      summary: { refundStatus: evt.refundStatus, amountPaise: evt.amountPaise },
    });
    return { duplicate: false, processingStatus: "processed", eventId };
  }

  // payment.* or order.paid
  const { data: paymentRow } = await admin
    .from("payments")
    .select("id, order_id, amount_paise, currency")
    .eq("provider_order_id", evt.providerOrderId)
    .maybeSingle();

  if (!paymentRow) {
    await updateWebhookStatus({
      status: "reconciliation_required",
      safeErrorCode: "ORDER_NOT_FOUND",
    });
    return {
      duplicate: false,
      processingStatus: "reconciliation_required",
      eventId,
    };
  }

  const { data: orderRow } = await admin
    .from("orders")
    .select("id, total_paise, currency")
    .eq("id", paymentRow.order_id)
    .maybeSingle();

  if (
    !orderRow ||
    evt.amountPaise !== orderRow.total_paise ||
    evt.currency !== orderRow.currency
  ) {
    await admin
      .from("orders")
      .update({
        needs_reconciliation: true,
        reconciliation_reason: "webhook_amount_or_currency_mismatch",
      })
      .eq("id", paymentRow.order_id);

    await updateWebhookStatus({
      status: "reconciliation_required",
      orderId: paymentRow.order_id,
      safeErrorCode: "PAYMENT_AMOUNT_MISMATCH",
    });
    return {
      duplicate: false,
      processingStatus: "reconciliation_required",
      eventId,
    };
  }

  const { data: outcomeData, error: outcomeErr } = await admin.rpc(
    "apply_payment_outcome_atomic",
    {
      p_order_id: orderRow.id,
      p_provider_order_id: evt.providerOrderId,
      p_provider_payment_id: evt.providerPaymentId,
      p_outcome: evt.outcome,
      p_amount_paise: evt.amountPaise,
      p_currency: evt.currency,
      p_signature_verified: true,
      p_source: "webhook",
      p_payment_method_type: evt.paymentMethodType,
      p_safe_error_code: evt.kind === "payment" ? evt.safeErrorCode : null,
      p_safe_error_message: evt.kind === "payment" ? evt.safeErrorMessage : null,
    }
  );

  if (outcomeErr) {
    await updateWebhookStatus({
      status: "failed",
      orderId: orderRow.id,
      safeErrorCode: "OUTCOME_APPLY_FAILED",
    });
    throw new OrderServiceError(
      "UNAVAILABLE",
      "Unable to reconcile Razorpay webhook event.",
      503
    );
  }

  const outcomeRow = Array.isArray(outcomeData) ? outcomeData[0] : outcomeData;
  const disposition = outcomeRow?.disposition ?? "processed";
  const finalStatus =
    disposition === "ignored_out_of_order" || disposition === "ignored_stale_attempt"
      ? "ignored_out_of_order"
      : disposition === "reconciliation_required"
      ? "reconciliation_required"
      : "processed";

  await updateWebhookStatus({
    status: finalStatus,
    orderId: orderRow.id,
    summary: {
      disposition,
      orderStatus: outcomeRow?.order_status ?? null,
      paymentStatus: outcomeRow?.payment_status ?? null,
    },
  });

  logStructuredEvent({
    level:
      finalStatus === "reconciliation_required"
        ? "error"
        : finalStatus === "ignored_out_of_order"
        ? "warn"
        : "info",
    event: `razorpay.webhook_${finalStatus}`,
    route: "/api/webhooks/razorpay",
    requestId,
    provider: "razorpay",
    orderId: orderRow.id,
    providerEventId: eventId,
    durationMs: Date.now() - startedAt,
    status: finalStatus,
    safeErrorCode: finalStatus === "reconciliation_required" ? disposition : null,
    meta: { eventName: evt.eventName, disposition },
  });

  return {
    duplicate: false,
    processingStatus: finalStatus,
    eventId,
  };
}
