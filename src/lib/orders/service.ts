import "server-only";
import { cookies } from "next/headers";
import { PREVIEW_PRODUCT_DETAILS } from "@/components/pdp/preview-fixtures";
import { getCurrentSessionContext } from "@/lib/auth/session";
import {
  GUEST_CART_COOKIE_NAME,
  PREVIEW_CART_COOKIE_NAME,
  sha256Hex,
  signHmacToken,
  verifyHmacToken,
} from "@/lib/checkout/guest-token";
import {
  calculateServerQuote,
  type CheckoutAddressInput,
  type PricedQuoteSourceItem,
  type QuoteComputedLineItem,
  type ServerPromoRecord,
} from "@/lib/checkout/pricing";
import type { CookieMutation } from "@/lib/checkout/service";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { logStructuredEvent } from "@/lib/observability/logger";
import { buildCustomerShipmentTrackingDTO } from "@/lib/shipping/state-machine";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  OrderItemRow,
  OrderRow,
  PaymentRow,
  RefundRow,
} from "@/types/database.types";
import {
  canRetryOrderPayment,
  createOrderRequestSchema,
  type OrderState,
  type PaymentState,
} from "./state-machine";
import type {
  OrderDTO,
  OrderItemSnapshotDTO,
  OrderPaymentSummaryDTO,
  OrderRefundSummaryDTO,
  OrderStatusHistoryDTO,
} from "./types";

export const GUEST_ORDER_COOKIE_NAME = "thrisus_guest_order";
export const PREVIEW_ORDERS_COOKIE_NAME = "thrisus_preview_orders";
const PREVIEW_RES_COOKIE_NAME = "thrisus_preview_res";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PREVIEW_STOCK_BY_VARIANT: Record<string, number> = {
  "var-active-std": 10,
  "var-bridal-1": 4,
  "var-earring-std": 0,
  "var-bangle-24": 4,
  "var-bangle-26": 0,
};

const PREVIEW_PROMOS: Record<string, ServerPromoRecord> = {
  FESTIVE10: {
    id: "preview-promo-festive10",
    code: "FESTIVE10",
    discountType: "percent",
    discountValue: 10,
    maxDiscountPaise: 50_000,
    minOrderPaise: 100_000,
    startsAt: "2026-01-01T00:00:00Z",
    expiresAt: "2027-12-31T23:59:59Z",
    usedCount: 0,
    usageLimit: 50,
    perUserLimit: 1,
    userRedemptionsCount: 0,
    active: true,
  },
  EXPIRED20: {
    id: "preview-promo-expired20",
    code: "EXPIRED20",
    discountType: "percent",
    discountValue: 20,
    maxDiscountPaise: 50_000,
    minOrderPaise: 100_000,
    startsAt: "2026-01-01T00:00:00Z",
    expiresAt: "2026-02-01T00:00:00Z",
    usedCount: 0,
    usageLimit: 10,
    perUserLimit: 1,
    userRedemptionsCount: 0,
    active: true,
  },
};

export type OrderErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "ORDER_NOT_FOUND"
  | "QUOTE_NOT_FOUND"
  | "STALE_QUOTE"
  | "PRICE_CHANGED"
  | "INSUFFICIENT_STOCK"
  | "ITEM_UNAVAILABLE"
  | "QUOTE_ALREADY_CONSUMED"
  | "UNSERVICEABLE_PIN"
  | "COD_INELIGIBLE"
  | "PAYMENT_METHOD_MISMATCH"
  | "PROMO_NOT_FOUND"
  | "PROMO_INACTIVE"
  | "PROMO_NOT_STARTED"
  | "PROMO_EXPIRED"
  | "PROMO_CAP_REACHED"
  | "PROMO_USER_LIMIT_REACHED"
  | "MIN_ORDER_NOT_MET"
  | "RETRY_NOT_ALLOWED"
  | "INVALID_SIGNATURE"
  | "PAYMENT_AMOUNT_MISMATCH"
  | "PROVIDER_ORDER_MISMATCH"
  | "PAYMENT_GATEWAY_UNCONFIGURED"
  | "PAYMENT_GATEWAY_ERROR"
  | "INVALID_WEBHOOK_SIGNATURE"
  | "INVALID_WEBHOOK_PAYLOAD"
  | "CONFLICT"
  | "UNAVAILABLE";

export class OrderServiceError extends Error {
  constructor(
    public readonly code: OrderErrorCode,
    message: string,
    public readonly status: number = 400
  ) {
    super(message);
    this.name = "OrderServiceError";
  }
}

interface PreviewOrdersCookieState {
  v: 1;
  orders: OrderDTO[];
  idempotencyMap: Record<string, string>;
}

interface GuestOrderCookiePayload {
  v: 1;
  orderIds: string[];
}

export async function resolveVerifiedGuestHashFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  const signedGuest = cookieStore.get(GUEST_CART_COOKIE_NAME)?.value;
  const rawToken = await verifyHmacToken(signedGuest);
  if (!rawToken) return null;
  return sha256Hex(rawToken);
}

export async function readAuthorizedGuestOrderIds(): Promise<string[]> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(GUEST_ORDER_COOKIE_NAME)?.value;
  const decoded = await verifyHmacToken(raw);
  if (!decoded) return [];
  try {
    const parsed = JSON.parse(decoded) as Partial<GuestOrderCookiePayload>;
    if (parsed.v !== 1 || !Array.isArray(parsed.orderIds)) return [];
    return parsed.orderIds.filter((id): id is string => typeof id === "string");
  } catch {
    return [];
  }
}

export async function buildGuestOrderCookieMutation(
  orderId: string
): Promise<CookieMutation> {
  const existingIds = await readAuthorizedGuestOrderIds();
  const deduped = Array.from(new Set([...existingIds, orderId])).slice(-15);
  const signed = await signHmacToken(
    JSON.stringify({ v: 1, orderIds: deduped } satisfies GuestOrderCookiePayload)
  );
  return {
    name: GUEST_ORDER_COOKIE_NAME,
    value: signed,
    maxAge: 60 * 60 * 24 * 30,
  };
}

export async function readPreviewOrdersState(): Promise<PreviewOrdersCookieState> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(PREVIEW_ORDERS_COOKIE_NAME)?.value;
  const decoded = await verifyHmacToken(raw);
  if (!decoded) {
    return { v: 1, orders: [], idempotencyMap: {} };
  }
  try {
    const parsed = JSON.parse(decoded) as Partial<PreviewOrdersCookieState>;
    if (parsed.v !== 1 || !Array.isArray(parsed.orders)) {
      return { v: 1, orders: [], idempotencyMap: {} };
    }
    return {
      v: 1,
      orders: parsed.orders.slice(-8),
      idempotencyMap: parsed.idempotencyMap ?? {},
    };
  } catch {
    return { v: 1, orders: [], idempotencyMap: {} };
  }
}

function compactPreviewOrder(order: OrderDTO): OrderDTO {
  return {
    ...order,
    payments: order.payments.slice(0, 2),
    history: order.history.slice(-5),
  };
}

export async function buildPreviewOrdersCookieMutation(
  state: PreviewOrdersCookieState
): Promise<CookieMutation> {
  const compactedOrders = state.orders.slice(-2).map(compactPreviewOrder);
  let trimmedState: PreviewOrdersCookieState = {
    v: 1,
    orders: compactedOrders,
    idempotencyMap: Object.fromEntries(
      Object.entries(state.idempotencyMap).slice(-4)
    ),
  };

  let signed = await signHmacToken(JSON.stringify(trimmedState));
  if (signed.length > 3200 && compactedOrders.length > 0) {
    const latestOrder = compactedOrders[compactedOrders.length - 1]!;
    const latestIdem = Object.fromEntries(
      Object.entries(state.idempotencyMap)
        .filter(([, id]) => id === latestOrder.id)
        .slice(-2)
    );
    trimmedState = {
      v: 1,
      orders: [latestOrder],
      idempotencyMap: latestIdem,
    };
    signed = await signHmacToken(JSON.stringify(trimmedState));

    if (signed.length > 3600) {
      trimmedState = {
        v: 1,
        orders: [
          {
            ...latestOrder,
            payments: latestOrder.payments.slice(0, 1),
            history: latestOrder.history.slice(-2),
          },
        ],
        idempotencyMap: latestIdem,
      };
      signed = await signHmacToken(JSON.stringify(trimmedState));
    }
  }

  return {
    name: PREVIEW_ORDERS_COOKIE_NAME,
    value: signed,
    maxAge: 60 * 60 * 24 * 14,
  };
}

function findPreviewVariant(variantId: string): PricedQuoteSourceItem | null {
  for (const product of Object.values(PREVIEW_PRODUCT_DETAILS)) {
    for (const variant of product.variants) {
      if (variant.id === variantId) {
        const baseStock = variant.inStock
          ? PREVIEW_STOCK_BY_VARIANT[variant.id] ?? 5
          : 0;
        return {
          variantId: variant.id,
          productId: product.id,
          productSlug: product.slug,
          sku: variant.sku,
          title: product.title,
          sizeLabel: variant.sizeLabel,
          colorLabel: variant.colorLabel,
          unitPricePaise: variant.effectivePricePaise,
          mrpPaise: product.mrpPaise,
          quantity: 1,
          availableQuantity: baseStock,
          variantActive: true,
          productStatus: "active",
        };
      }
    }
  }
  return null;
}

function mapAddressSnapshot(
  raw: unknown,
  fallbackPostalCode: string
): CheckoutAddressInput & { country: "IN" } {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    recipientName:
      typeof obj.recipientName === "string" ? obj.recipientName : "Customer",
    phone: typeof obj.phone === "string" ? obj.phone : "",
    line1: typeof obj.line1 === "string" ? obj.line1 : "",
    line2: typeof obj.line2 === "string" ? obj.line2 : null,
    city: typeof obj.city === "string" ? obj.city : "",
    state: typeof obj.state === "string" ? obj.state : "",
    postalCode:
      typeof obj.postalCode === "string" ? obj.postalCode : fallbackPostalCode,
    country: "IN",
  };
}

function mapOrderItemRow(row: OrderItemRow): OrderItemSnapshotDTO {
  return {
    id: row.id,
    productId: row.product_id,
    variantId: row.variant_id,
    productSlug: row.product_slug,
    sku: row.sku,
    title: row.product_title,
    sizeLabel: row.size_label,
    colorLabel: row.color_label,
    unitPricePaise: row.unit_price_paise,
    mrpPaise: row.mrp_paise,
    quantity: row.quantity,
    lineTotalPaise: row.line_total_paise,
  };
}

function mapPaymentRow(row: PaymentRow): OrderPaymentSummaryDTO {
  return {
    id: row.id,
    provider: row.provider === "cod" ? "cod" : "razorpay",
    providerOrderId: row.provider_order_id,
    providerPaymentId: row.provider_payment_id,
    amountPaise: row.amount_paise,
    currency: "INR",
    status: row.status as PaymentState,
    attemptNumber: row.attempt_number,
    signatureVerified: row.signature_verified,
    paymentMethodType: row.payment_method_type,
    safeErrorCode: row.safe_error_code,
    safeErrorMessage: row.safe_error_message,
    authorizedAt: row.authorized_at,
    capturedAt: row.captured_at,
    failedAt: row.failed_at,
    createdAt: row.created_at,
  };
}

function mapRefundRow(row: RefundRow): OrderRefundSummaryDTO {
  return {
    id: row.id,
    paymentId: row.payment_id,
    provider: row.provider === "manual_cod" ? "manual_cod" : "razorpay",
    providerRefundId: row.provider_refund_id,
    amountPaise: row.amount_paise,
    currency: "INR",
    status: row.status,
    reason: row.reason,
    processedAt: row.processed_at,
    createdAt: row.created_at,
  };
}

export async function hydrateDbOrderById(orderId: string): Promise<OrderDTO> {
  const admin = createSupabaseAdminClient();
  const [orderRes, itemsRes, paymentsRes, refundsRes, historyRes, shipmentRes, shipmentEventsRes] =
    await Promise.all([
      admin.from("orders").select("*").eq("id", orderId).maybeSingle(),
      admin
        .from("order_items")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: true }),
      admin
        .from("payments")
        .select("*")
        .eq("order_id", orderId)
        .order("attempt_number", { ascending: false }),
      admin
        .from("refunds")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false }),
      admin
        .from("order_status_history")
        .select("id, from_status, to_status, source, reason_code, note, created_at")
        .eq("order_id", orderId)
        .eq("is_customer_visible", true)
        .order("created_at", { ascending: true }),
      admin.from("shipments").select("*").eq("order_id", orderId).maybeSingle(),
      admin
        .from("shipment_events")
        .select(
          "id, source, provider_status_label, mapped_status, location, activity, event_timestamp, created_at"
        )
        .eq("order_id", orderId)
        .order("created_at", { ascending: true }),
    ]);

  if (orderRes.error || !orderRes.data) {
    throw new OrderServiceError("ORDER_NOT_FOUND", "Order not found.", 404);
  }

  const o: OrderRow = orderRes.data;
  const status = o.status as OrderState;
  const paymentStatus = o.payment_status as PaymentState;
  const paymentMethod = o.payment_method;

  return {
    id: o.id,
    orderNumber: o.order_number,
    quoteId: o.quote_id,
    isPreviewMode: false,
    paymentMethod,
    status,
    paymentStatus,
    currency: "INR",
    subtotalPaise: o.subtotal_paise,
    discountPaise: o.discount_paise,
    shippingPaise: o.shipping_paise,
    codFeePaise: o.cod_fee_paise,
    taxPaise: o.tax_paise,
    totalPaise: o.total_paise,
    promoCode: o.promo_code,
    postalCode: o.postal_code,
    address: mapAddressSnapshot(o.address_snapshot, o.postal_code),
    items: (itemsRes.data ?? []).map(mapOrderItemRow),
    payments: (paymentsRes.data ?? []).map(mapPaymentRow),
    refunds: (refundsRes.data ?? []).map(mapRefundRow),
    history: (historyRes.data ?? []).map(
      (h): OrderStatusHistoryDTO => ({
        id: h.id,
        fromStatus: h.from_status,
        toStatus: h.to_status,
        source: h.source,
        reasonCode: h.reason_code,
        note: h.note,
        createdAt: h.created_at,
      })
    ),
    canRetryPayment: canRetryOrderPayment({
      status,
      paymentMethod,
      paymentStatus,
    }),
    needsReconciliation: o.needs_reconciliation,
    confirmedAt: o.confirmed_at,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    shipment: shipmentRes.data
      ? buildCustomerShipmentTrackingDTO({
          orderNumber: o.order_number,
          shipment: shipmentRes.data,
          events: shipmentEventsRes.data ?? [],
        })
      : null,
  };
}

export async function assertCallerOwnsDbOrder(orderId: string): Promise<{
  orderRow: OrderRow;
  userId: string | null;
  guestTokenHash: string | null;
}> {
  if (!UUID_REGEX.test(orderId)) {
    throw new OrderServiceError(
      "VALIDATION_ERROR",
      "Invalid order identifier.",
      400
    );
  }

  const [session, guestCartHash, guestOrderIds] = await Promise.all([
    getCurrentSessionContext(),
    resolveVerifiedGuestHashFromCookies(),
    readAuthorizedGuestOrderIds(),
  ]);

  const admin = createSupabaseAdminClient();
  const { data: orderRow, error } = await admin
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();

  if (error) {
    throw new OrderServiceError(
      "UNAVAILABLE",
      "Unable to verify order access.",
      503
    );
  }
  if (!orderRow) {
    throw new OrderServiceError("ORDER_NOT_FOUND", "Order not found.", 404);
  }

  if (orderRow.user_id) {
    if (!session) {
      throw new OrderServiceError(
        "UNAUTHENTICATED",
        "Sign in required to view this order.",
        401
      );
    }
    if (session.user.id !== orderRow.user_id) {
      throw new OrderServiceError(
        "FORBIDDEN",
        "You do not have permission to access this order.",
        403
      );
    }
    return { orderRow, userId: session.user.id, guestTokenHash: null };
  }

  // Guest order: authorize ONLY via signed guest order cookie or matching guest cart hash
  const matchesGuestOrderCookie = guestOrderIds.includes(orderRow.id);
  const matchesGuestCartHash = Boolean(
    guestCartHash &&
      orderRow.guest_token_hash &&
      guestCartHash === orderRow.guest_token_hash
  );
  if (!matchesGuestOrderCookie && !matchesGuestCartHash) {
    throw new OrderServiceError(
      session ? "FORBIDDEN" : "UNAUTHENTICATED",
      "You do not have permission to access this guest order.",
      session ? 403 : 401
    );
  }

  return {
    orderRow,
    userId: null,
    guestTokenHash: orderRow.guest_token_hash,
  };
}

export async function getAuthorizedOrderById(
  orderId: string
): Promise<OrderDTO> {
  if (!hasPublicSupabaseEnv()) {
    const state = await readPreviewOrdersState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new OrderServiceError("ORDER_NOT_FOUND", "Order not found.", 404);
    }
    return order;
  }

  await assertCallerOwnsDbOrder(orderId);
  return hydrateDbOrderById(orderId);
}

export async function listAuthenticatedCustomerOrders(): Promise<OrderDTO[]> {
  if (!hasPublicSupabaseEnv()) {
    const session = await getCurrentSessionContext();
    if (!session) {
      throw new OrderServiceError(
        "UNAUTHENTICATED",
        "Sign in required to view orders.",
        401
      );
    }
    return [];
  }

  const session = await getCurrentSessionContext();
  if (!session) {
    throw new OrderServiceError(
      "UNAUTHENTICATED",
      "Sign in required to view orders.",
      401
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: orderRows, error } = await admin
    .from("orders")
    .select("id")
    .eq("user_id", session.user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    throw new OrderServiceError(
      "UNAVAILABLE",
      "Unable to load customer orders.",
      503
    );
  }

  return Promise.all((orderRows ?? []).map((r) => hydrateDbOrderById(r.id)));
}

function mapRpcOrderError(message: string, code?: string): OrderServiceError {
  if (message.includes("QUOTE_EXPIRED") || message.includes("STALE_QUOTE")) {
    return new OrderServiceError(
      "STALE_QUOTE",
      "Checkout quote has expired. Generate a fresh quote to continue.",
      409
    );
  }
  if (message.includes("PRICE_CHANGED")) {
    return new OrderServiceError(
      "PRICE_CHANGED",
      "Item prices or totals changed since your quote was issued. Refresh your quote.",
      409
    );
  }
  if (message.includes("INSUFFICIENT_STOCK") || message.includes("ITEM_UNAVAILABLE")) {
    return new OrderServiceError(
      "INSUFFICIENT_STOCK",
      "One or more items in your quote are out of stock or unavailable.",
      409
    );
  }
  if (message.includes("QUOTE_ALREADY_CONSUMED")) {
    return new OrderServiceError(
      "QUOTE_ALREADY_CONSUMED",
      "This quote has already been converted into an order.",
      409
    );
  }
  if (message.includes("COD_INELIGIBLE")) {
    return new OrderServiceError(
      "COD_INELIGIBLE",
      "Cash on Delivery is not eligible for this order or PIN code.",
      400
    );
  }
  if (message.includes("UNSERVICEABLE_PIN")) {
    return new OrderServiceError(
      "UNSERVICEABLE_PIN",
      "Delivery is unavailable for this PIN code.",
      400
    );
  }
  if (message.includes("PAYMENT_METHOD_MISMATCH")) {
    return new OrderServiceError(
      "PAYMENT_METHOD_MISMATCH",
      "Selected payment method does not match the verified quote.",
      400
    );
  }
  if (message.includes("PROMO_PREPAID_ONLY")) {
    return new OrderServiceError(
      "PROMO_INACTIVE",
      "This coupon is valid on Prepaid UPI/Card orders only.",
      400
    );
  }
  if (message.includes("PROMO_FIRST_ORDER_ONLY")) {
    return new OrderServiceError(
      "PROMO_INACTIVE",
      "This coupon is valid for your first order only.",
      400
    );
  }
  if (message.includes("PROMO_NOT_STARTED")) {
    return new OrderServiceError(
      "PROMO_INACTIVE",
      "This promotion code is not active yet.",
      400
    );
  }
  if (message.includes("MIN_ORDER_NOT_MET")) {
    return new OrderServiceError(
      "PROMO_INACTIVE",
      "Your cart subtotal does not meet the minimum order value for this coupon.",
      400
    );
  }
  if (message.includes("PROMO_CAP_REACHED") || message.includes("PROMO_USER_LIMIT_REACHED")) {
    return new OrderServiceError(
      "PROMO_CAP_REACHED",
      "This promotion code has reached its usage limit.",
      400
    );
  }
  if (
    message.includes("PROMO_EXPIRED") ||
    message.includes("PROMO_INACTIVE") ||
    message.includes("PROMO_NOT_FOUND")
  ) {
    return new OrderServiceError(
      "PROMO_EXPIRED",
      "Promotion code is no longer valid for this order.",
      400
    );
  }
  if (code === "42501" || message.includes("FORBIDDEN")) {
    return new OrderServiceError(
      "FORBIDDEN",
      "You do not have permission to place an order for this quote.",
      403
    );
  }
  if (code === "P0002" || message.includes("QUOTE_NOT_FOUND")) {
    return new OrderServiceError("QUOTE_NOT_FOUND", "Checkout quote not found.", 404);
  }
  return new OrderServiceError("UNAVAILABLE", "Unable to create order right now.", 503);
}

interface PreviewSignedQuoteToken {
  v: number;
  quoteId: string;
  quoteHash: string;
  expiresAt: string;
  paymentMethod?: "prepaid" | "cod";
  promoCode?: string | null;
  codEligible?: boolean;
  totalPaise?: number;
  address?: CheckoutAddressInput & { country: "IN" };
  lineItems: QuoteComputedLineItem[];
}

export async function createOrderFromQuote(rawInput: unknown): Promise<{
  order: OrderDTO;
  duplicate: boolean;
  cookiesToSet: CookieMutation[];
  cookiesToClear: string[];
}> {
  const input = createOrderRequestSchema.parse(rawInput);

  if (!hasPublicSupabaseEnv()) {
    const state = await readPreviewOrdersState();
    const existingOrderId = state.idempotencyMap[input.idempotencyKey];
    if (existingOrderId) {
      const existingOrder = state.orders.find((o) => o.id === existingOrderId);
      if (existingOrder) {
        return {
          order: existingOrder,
          duplicate: true,
          cookiesToSet: [],
          cookiesToClear: [],
        };
      }
    }

    const decodedToken = await verifyHmacToken(input.quoteToken);
    if (!decodedToken) {
      throw new OrderServiceError(
        "STALE_QUOTE",
        "Quote signature is missing or invalid. Refresh your quote to continue.",
        409
      );
    }

    let parsedToken: PreviewSignedQuoteToken;
    try {
      parsedToken = JSON.parse(decodedToken) as PreviewSignedQuoteToken;
    } catch {
      throw new OrderServiceError("STALE_QUOTE", "Invalid quote signature.", 409);
    }

    if (parsedToken.quoteId !== input.quoteId) {
      throw new OrderServiceError("FORBIDDEN", "Quote token mismatch.", 403);
    }
    if (Date.now() >= new Date(parsedToken.expiresAt).getTime()) {
      throw new OrderServiceError(
        "STALE_QUOTE",
        "Checkout quote expired. Generate a fresh quote.",
        409
      );
    }
    if (
      !parsedToken.address ||
      !parsedToken.paymentMethod ||
      !Array.isArray(parsedToken.lineItems)
    ) {
      throw new OrderServiceError(
        "STALE_QUOTE",
        "Quote token is incomplete. Refresh your checkout quote.",
        409
      );
    }
    if (input.paymentMethod && input.paymentMethod !== parsedToken.paymentMethod) {
      throw new OrderServiceError(
        "PAYMENT_METHOD_MISMATCH",
        "Selected payment method does not match the verified quote.",
        400
      );
    }

    // Revalidate live preview catalog prices, stock, promo & COD rules
    const sourceItems: PricedQuoteSourceItem[] = [];
    for (const li of parsedToken.lineItems) {
      const live = findPreviewVariant(li.variantId);
      if (!live) {
        throw new OrderServiceError(
          "ITEM_UNAVAILABLE",
          "One or more items are no longer available.",
          409
        );
      }
      if (live.unitPricePaise !== li.unitPricePaise) {
        throw new OrderServiceError(
          "PRICE_CHANGED",
          `Price changed for ${live.title}. Refresh your quote.`,
          409
        );
      }
      sourceItems.push({ ...live, quantity: li.quantity });
    }

    const promo = parsedToken.promoCode
      ? PREVIEW_PROMOS[parsedToken.promoCode] ?? null
      : null;

    const recalc = calculateServerQuote({
      items: sourceItems,
      postalCode: parsedToken.address.postalCode,
      paymentMethod: parsedToken.paymentMethod,
      requestedPromoCode: parsedToken.promoCode ?? null,
      promoRecord: promo,
    });

    if (!recalc.ok) {
      throw mapRpcOrderError(recalc.code);
    }

    if (
      typeof parsedToken.totalPaise === "number" &&
      recalc.quote.totalPaise !== parsedToken.totalPaise
    ) {
      throw new OrderServiceError(
        "PRICE_CHANGED",
        "Quote total changed since calculation. Refresh your quote.",
        409
      );
    }

    const nowIso = new Date().toISOString();
    const orderId = `ord-${crypto.randomUUID()}`;
    const randomSuffix = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
    const orderNumber = `TH-${nowIso.slice(0, 10).replace(/-/g, "")}-${randomSuffix}`;
    const isCod = recalc.quote.paymentMethod === "cod";
    const initialStatus: OrderState = isCod ? "confirmed" : "pending_payment";

    const order: OrderDTO = {
      id: orderId,
      orderNumber,
      quoteId: parsedToken.quoteId,
      isPreviewMode: true,
      paymentMethod: recalc.quote.paymentMethod,
      status: initialStatus,
      paymentStatus: "unpaid",
      currency: "INR",
      subtotalPaise: recalc.quote.subtotalPaise,
      discountPaise: recalc.quote.discountPaise,
      shippingPaise: recalc.quote.shippingPaise,
      codFeePaise: recalc.quote.codFeePaise,
      taxPaise: recalc.quote.taxPaise,
      totalPaise: recalc.quote.totalPaise,
      promoCode: recalc.quote.promoCode,
      postalCode: parsedToken.address.postalCode,
      address: parsedToken.address,
      items: recalc.quote.lineItems.map((li, idx) => ({
        id: `oi-${orderId}-${idx + 1}`,
        productId: li.productId,
        variantId: li.variantId,
        productSlug: li.productSlug,
        sku: li.sku,
        title: li.title,
        sizeLabel: li.sizeLabel,
        colorLabel: li.colorLabel,
        unitPricePaise: li.unitPricePaise,
        mrpPaise: li.mrpPaise,
        quantity: li.quantity,
        lineTotalPaise: li.lineTotalPaise,
      })),
      payments: isCod
        ? [
            {
              id: `pay-${orderId}-1`,
              provider: "cod",
              providerOrderId: null,
              providerPaymentId: null,
              amountPaise: recalc.quote.totalPaise,
              currency: "INR",
              status: "unpaid",
              attemptNumber: 1,
              signatureVerified: false,
              paymentMethodType: "cod",
              safeErrorCode: null,
              safeErrorMessage: null,
              authorizedAt: null,
              capturedAt: null,
              failedAt: null,
              createdAt: nowIso,
            },
          ]
        : [],
      refunds: [],
      history: [
        {
          id: `hist-${orderId}-1`,
          fromStatus: null,
          toStatus: initialStatus,
          source: "checkout",
          reasonCode: isCod ? "cod_eligibility_verified" : "awaiting_razorpay_payment",
          note: isCod
            ? "Order confirmed for Cash on Delivery."
            : "Order created; awaiting Razorpay payment.",
          createdAt: nowIso,
        },
      ],
      canRetryPayment: !isCod,
      needsReconciliation: false,
      confirmedAt: isCod ? nowIso : null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextState: PreviewOrdersCookieState = {
      v: 1,
      orders: [...state.orders, order],
      idempotencyMap: {
        ...state.idempotencyMap,
        [input.idempotencyKey]: orderId,
      },
    };

    const ordersCookie = await buildPreviewOrdersCookieMutation(nextState);
    return {
      order,
      duplicate: false,
      cookiesToSet: [ordersCookie],
      cookiesToClear: isCod
        ? [PREVIEW_CART_COOKIE_NAME, PREVIEW_RES_COOKIE_NAME]
        : [],
    };
  }

  if (!UUID_REGEX.test(input.quoteId)) {
    throw new OrderServiceError(
      "VALIDATION_ERROR",
      "Invalid checkout quote identifier.",
      400
    );
  }

  const [session, guestHash] = await Promise.all([
    getCurrentSessionContext(),
    resolveVerifiedGuestHashFromCookies(),
  ]);

  if (!session && !guestHash) {
    throw new OrderServiceError(
      "UNAUTHENTICATED",
      "Active shopper session or bag cookie is required to place an order.",
      401
    );
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("create_order_from_quote_atomic", {
    p_quote_id: input.quoteId,
    p_idempotency_key: input.idempotencyKey,
    p_user_id: session?.user.id ?? null,
    p_guest_token_hash: session ? null : guestHash,
    p_payment_method: input.paymentMethod ?? null,
  });

  if (error) {
    const mapped = mapRpcOrderError(error.message ?? "", error.code);
    if (mapped.status >= 500) {
      logStructuredEvent({
        level: "error",
        event: "order.rpc_failed",
        route: "/api/orders",
        provider: "supabase",
        status: mapped.status,
        safeErrorCode: error.code ? `PG_${error.code}` : "RPC_ERROR",
        meta: {
          rpc: "create_order_from_quote_atomic",
        },
      });
    }
    throw mapped;
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.order_id) {
    throw new OrderServiceError(
      "UNAVAILABLE",
      "Order creation returned an empty result.",
      503
    );
  }

  const order = await hydrateDbOrderById(row.order_id);
  const cookiesToSet: CookieMutation[] = [];
  if (!session) {
    cookiesToSet.push(await buildGuestOrderCookieMutation(order.id));
  }

  return {
    order,
    duplicate: Boolean(row.duplicate),
    cookiesToSet,
    cookiesToClear: [],
  };
}
