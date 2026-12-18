import { z } from "zod";

export const INDIAN_PIN_REGEX = /^[1-9][0-9]{5}$/;
export const PHONE_REGEX = /^\+?[0-9]{10,15}$/;
export const PROMO_CODE_REGEX = /^[A-Z0-9_-]{3,32}$/;
export const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9:_-]{8,128}$/;
export const CART_VARIANT_ID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|var-[a-z0-9-]+)$/i;
export const CART_PRODUCT_ID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|prod-[a-z0-9-]+)$/i;
export const QUOTE_ID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|quote-[a-z0-9-]+)$/i;

export const MAX_CART_LINE_QUANTITY = 10;
export const MAX_CART_DISTINCT_ITEMS = 25;
export const QUOTE_TTL_SECONDS = 900; // 15 minutes
export const FREE_SHIPPING_THRESHOLD_PAISE = 149_900; // Rs. 1,499
export const STANDARD_SHIPPING_FEE_PAISE = 9_900; // Rs. 99
export const COD_HANDLING_FEE_PAISE = 4_900; // Rs. 49
export const MIN_COD_ORDER_PAISE = 49_900; // Rs. 499
export const MAX_COD_ORDER_PAISE = 1_000_000; // Rs. 10,000

export const UNRESOLVED_CHECKOUT_BLOCKERS = [
  {
    id: "shiprocket-rate-card",
    title: "Live Shiprocket rate card & weight-slab shipping rules",
    description:
      "Provisional shipping uses flat ₹99 below ₹1,499 and ₹0 above ₹1,499 until live Shiprocket courier zones and jewelry box weight slabs are approved.",
  },
  {
    id: "cod-fee-and-limits",
    title: "Cash on Delivery (COD) handling fee & PIN rules",
    description:
      "Provisional COD policy applies a ₹49 handling fee for ₹499–₹10,000 orders excluding APS (9xxxxx) and remote island PIN zones pending final client confirmation.",
  },
  {
    id: "reservation-ttl-release",
    title: "Stock reservation window (15 minutes)",
    description:
      "Adding to bag does not lock inventory. Locking a verified quote snapshot reserves stock atomically for up to 15 minutes and auto-releases expired holds.",
  },
  {
    id: "guest-checkout-and-gst-breakup",
    title: "Guest order confirmation & GST invoice breakup",
    description:
      "Displayed prices remain inclusive of all taxes (zero fabricated tax surcharges). Confirming guest-order OTP/email rules and HSN/GST percentages is required before T3.2 order creation.",
  },
] as const;

export const cartAddItemSchema = z
  .object({
    variantId: z
      .string()
      .trim()
      .regex(CART_VARIANT_ID_REGEX, "Invalid variant identifier.")
      .optional(),
    productId: z
      .string()
      .trim()
      .regex(CART_PRODUCT_ID_REGEX, "Invalid product identifier.")
      .optional(),
    quantity: z.coerce
      .number()
      .int("Quantity must be a whole number.")
      .min(1, "Minimum quantity is 1.")
      .max(MAX_CART_LINE_QUANTITY, `Maximum quantity per item is ${MAX_CART_LINE_QUANTITY}.`)
      .default(1),
    idempotencyKey: z
      .string()
      .trim()
      .regex(IDEMPOTENCY_KEY_REGEX, "Invalid idempotency key format.")
      .optional(),
  })
  .strict()
  .refine((val) => Boolean(val.variantId || val.productId), {
    message: "Provide variantId or productId.",
  });

export const cartUpdateItemSchema = z
  .object({
    quantity: z.coerce
      .number()
      .int("Quantity must be a whole number.")
      .min(0, "Quantity cannot be negative.")
      .max(MAX_CART_LINE_QUANTITY, `Maximum quantity per item is ${MAX_CART_LINE_QUANTITY}.`),
    idempotencyKey: z
      .string()
      .trim()
      .regex(IDEMPOTENCY_KEY_REGEX, "Invalid idempotency key format.")
      .optional(),
  })
  .strict();

export const checkoutAddressSchema = z
  .object({
    recipientName: z
      .string()
      .trim()
      .min(1, "Enter the recipient's full name.")
      .max(120, "Recipient name must be 120 characters or fewer."),
    phone: z
      .string()
      .trim()
      .regex(PHONE_REGEX, "Enter a valid 10 to 15 digit mobile number."),
    line1: z
      .string()
      .trim()
      .min(1, "Enter house/flat number and street address.")
      .max(200, "Address line 1 must be 200 characters or fewer."),
    line2: z
      .string()
      .trim()
      .max(200, "Address line 2 must be 200 characters or fewer.")
      .transform((val) => (val === "" ? null : val))
      .nullable()
      .optional()
      .default(null),
    city: z
      .string()
      .trim()
      .min(1, "Enter city or town.")
      .max(100, "City must be 100 characters or fewer."),
    state: z
      .string()
      .trim()
      .min(1, "Enter state or union territory.")
      .max(100, "State must be 100 characters or fewer."),
    postalCode: z
      .string()
      .trim()
      .regex(INDIAN_PIN_REGEX, "Enter a valid 6-digit Indian PIN code."),
  })
  .strict();

export type CheckoutAddressInput = z.infer<typeof checkoutAddressSchema>;

export const checkoutQuoteRequestSchema = z
  .object({
    savedAddressId: z.string().trim().uuid("Invalid saved address ID.").nullable().optional(),
    address: checkoutAddressSchema.nullable().optional(),
    promoCode: z
      .string()
      .trim()
      .transform((val) => (val === "" ? null : val.toUpperCase()))
      .nullable()
      .optional()
      .default(null)
      .refine((val) => val === null || PROMO_CODE_REGEX.test(val), {
        message: "Promo code must be 3-32 uppercase letters, digits, hyphens, or underscores.",
      }),
    paymentMethod: z.enum(["prepaid", "cod"]).default("prepaid"),
  })
  .strict()
  .refine((val) => Boolean(val.savedAddressId || val.address), {
    message: "Select a saved address or complete the delivery address fields.",
    path: ["address"],
  });

export type CheckoutQuoteRequestInput = z.infer<typeof checkoutQuoteRequestSchema>;

export const checkoutReserveRequestSchema = z
  .object({
    quoteId: z.string().trim().regex(QUOTE_ID_REGEX, "Valid quote identifier is required."),
    idempotencyKey: z
      .string()
      .trim()
      .regex(
        IDEMPOTENCY_KEY_REGEX,
        "Idempotency key must be 8-128 alphanumeric, colon, hyphen, or underscore characters."
      ),
    quoteToken: z.string().trim().min(10).max(4096).optional(),
  })
  .strict();

export type CheckoutReserveRequestInput = z.infer<typeof checkoutReserveRequestSchema>;

export interface PinDeliveryPolicyResult {
  validFormat: boolean;
  serviceable: boolean;
  codEligible: boolean;
  zone: "metro" | "standard" | "remote" | "restricted" | "invalid";
  estimatedDaysLabel: string | null;
  reason: string | null;
  codIneligibleReason: string | null;
}

const METRO_PIN_PREFIXES = new Set(["1", "4", "5", "6"]);
const COD_EXCLUDED_PREFIXES = ["744", "68255", "796", "797", "798"];

export function evaluatePinDeliveryPolicy(rawPin: string): PinDeliveryPolicyResult {
  const cleaned = rawPin.trim();
  if (!INDIAN_PIN_REGEX.test(cleaned)) {
    return {
      validFormat: false,
      serviceable: false,
      codEligible: false,
      zone: "invalid",
      estimatedDaysLabel: null,
      reason: "Enter a valid 6-digit Indian PIN code (cannot start with 0).",
      codIneligibleReason: "Enter a valid 6-digit Indian PIN code first.",
    };
  }

  if (cleaned.startsWith("9")) {
    return {
      validFormat: true,
      serviceable: false,
      codEligible: false,
      zone: "restricted",
      estimatedDaysLabel: null,
      reason: "Delivery is unavailable for Army Postal Service / restricted 9xxxxx PIN codes.",
      codIneligibleReason: "Cash on Delivery is unavailable for restricted PIN codes.",
    };
  }

  if (COD_EXCLUDED_PREFIXES.some((prefix) => cleaned.startsWith(prefix))) {
    return {
      validFormat: true,
      serviceable: true,
      codEligible: false,
      zone: "remote",
      estimatedDaysLabel: "7-10 business days",
      reason: null,
      codIneligibleReason:
        "Cash on Delivery is unavailable for island and remote hill zones; prepaid payment is available.",
    };
  }

  const isMetro = METRO_PIN_PREFIXES.has(cleaned[0] ?? "");
  return {
    validFormat: true,
    serviceable: true,
    codEligible: true,
    zone: isMetro ? "metro" : "standard",
    estimatedDaysLabel: isMetro ? "3-5 business days" : "5-7 business days",
    reason: null,
    codIneligibleReason: null,
  };
}

export interface PricedQuoteSourceItem {
  variantId: string;
  productId: string;
  productSlug: string;
  sku: string;
  title: string;
  sizeLabel: string | null;
  colorLabel: string | null;
  unitPricePaise: number;
  mrpPaise: number;
  quantity: number;
  availableQuantity: number;
  variantActive: boolean;
  productStatus: string;
}

export interface ServerPromoRecord {
  id: string;
  code: string;
  discountType: "percent" | "fixed_paise";
  discountValue: number;
  maxDiscountPaise: number;
  minOrderPaise: number;
  startsAt: string;
  expiresAt: string | null;
  usedCount: number;
  usageLimit: number;
  perUserLimit: number;
  userRedemptionsCount?: number;
  active: boolean;
  paymentScope?: "ALL" | "PREPAID_ONLY";
  firstOrderOnly?: boolean;
  hasPriorOrders?: boolean;
}

export interface QuoteComputedLineItem {
  variantId: string;
  productId: string;
  productSlug: string;
  sku: string;
  title: string;
  sizeLabel: string | null;
  colorLabel: string | null;
  quantity: number;
  unitPricePaise: number;
  mrpPaise: number;
  lineTotalPaise: number;
}

export interface CalculatedQuoteOutput {
  currency: "INR";
  lineItems: QuoteComputedLineItem[];
  subtotalPaise: number;
  discountPaise: number;
  promoCode: string | null;
  shippingPaise: number;
  codFeePaise: number;
  codFeePreviewPaise: number;
  taxPaise: number;
  taxTreatment: "inclusive_pending_gst_schedule";
  totalPaise: number;
  paymentMethod: "prepaid" | "cod";
  codEligible: boolean;
  codIneligibleReason: string | null;
  pinPolicy: PinDeliveryPolicyResult;
  freeShippingThresholdPaise: number;
}

export type QuoteCalculationErrorCode =
  | "EMPTY_CART"
  | "ITEM_UNAVAILABLE"
  | "INSUFFICIENT_STOCK"
  | "UNSERVICEABLE_PIN"
  | "PROMO_NOT_FOUND"
  | "PROMO_INACTIVE"
  | "PROMO_NOT_STARTED"
  | "PROMO_EXPIRED"
  | "PROMO_CAP_REACHED"
  | "PROMO_USER_LIMIT_REACHED"
  | "PROMO_PREPAID_ONLY"
  | "PROMO_FIRST_ORDER_ONLY"
  | "MIN_ORDER_NOT_MET"
  | "COD_INELIGIBLE";

export function calculateServerQuote(params: {
  items: readonly PricedQuoteSourceItem[];
  postalCode: string;
  paymentMethod: "prepaid" | "cod";
  requestedPromoCode: string | null;
  promoRecord: ServerPromoRecord | null;
  now?: Date;
}):
  | { ok: true; quote: CalculatedQuoteOutput }
  | { ok: false; code: QuoteCalculationErrorCode; message: string; variantId?: string } {
  if (params.items.length === 0) {
    return { ok: false, code: "EMPTY_CART", message: "Your bag is empty." };
  }

  const lineItems: QuoteComputedLineItem[] = [];
  let subtotalPaise = 0;

  for (const item of params.items) {
    if (item.productStatus !== "active" || !item.variantActive) {
      return {
        ok: false,
        code: "ITEM_UNAVAILABLE",
        variantId: item.variantId,
        message: `${item.title} (${item.sku}) is no longer available for checkout.`,
      };
    }

    if (
      !Number.isInteger(item.unitPricePaise) ||
      item.unitPricePaise < 0 ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > MAX_CART_LINE_QUANTITY
    ) {
      return {
        ok: false,
        code: "ITEM_UNAVAILABLE",
        variantId: item.variantId,
        message: `Invalid item pricing or quantity for ${item.title}.`,
      };
    }

    if (item.availableQuantity < item.quantity) {
      return {
        ok: false,
        code: "INSUFFICIENT_STOCK",
        variantId: item.variantId,
        message:
          item.availableQuantity <= 0
            ? `${item.title} (${item.sku}) is currently out of stock.`
            : `Only ${item.availableQuantity} unit(s) available for ${item.title} (${item.sku}).`,
      };
    }

    const lineTotalPaise = item.unitPricePaise * item.quantity;
    subtotalPaise += lineTotalPaise;
    lineItems.push({
      variantId: item.variantId,
      productId: item.productId,
      productSlug: item.productSlug,
      sku: item.sku,
      title: item.title,
      sizeLabel: item.sizeLabel,
      colorLabel: item.colorLabel,
      quantity: item.quantity,
      unitPricePaise: item.unitPricePaise,
      mrpPaise: item.mrpPaise,
      lineTotalPaise,
    });
  }

  const pinPolicy = evaluatePinDeliveryPolicy(params.postalCode);
  if (!pinPolicy.serviceable) {
    return {
      ok: false,
      code: "UNSERVICEABLE_PIN",
      message: pinPolicy.reason ?? "This PIN code is currently not serviceable.",
    };
  }

  let discountPaise = 0;
  let appliedPromoCode: string | null = null;

  if (params.requestedPromoCode) {
    const promo = params.promoRecord;
    if (!promo || promo.code !== params.requestedPromoCode) {
      return {
        ok: false,
        code: "PROMO_NOT_FOUND",
        message: `Promo code "${params.requestedPromoCode}" was not found.`,
      };
    }
    if (!promo.active) {
      return {
        ok: false,
        code: "PROMO_INACTIVE",
        message: `Promo code "${promo.code}" is currently inactive.`,
      };
    }

    const nowMs = (params.now ?? new Date()).getTime();
    const startMs = new Date(promo.startsAt).getTime();
    const endMs = promo.expiresAt ? new Date(promo.expiresAt).getTime() : null;

    if (Number.isNaN(startMs) || nowMs < startMs) {
      return {
        ok: false,
        code: "PROMO_NOT_STARTED",
        message: `Promo code "${promo.code}" is not active yet.`,
      };
    }
    if (endMs !== null && !Number.isNaN(endMs) && nowMs >= endMs) {
      return {
        ok: false,
        code: "PROMO_EXPIRED",
        message: `Promo code "${promo.code}" has expired.`,
      };
    }
    if (promo.usageLimit > 0 && promo.usedCount >= promo.usageLimit) {
      return {
        ok: false,
        code: "PROMO_CAP_REACHED",
        message: `Promo code "${promo.code}" has reached its redemption limit.`,
      };
    }
    if (
      promo.paymentScope === "PREPAID_ONLY" &&
      params.paymentMethod === "cod"
    ) {
      return {
        ok: false,
        code: "PROMO_PREPAID_ONLY",
        message: `Promo "${promo.code}" is valid on Prepaid UPI/Card orders only.`,
      };
    }
    if (promo.firstOrderOnly && promo.hasPriorOrders) {
      return {
        ok: false,
        code: "PROMO_FIRST_ORDER_ONLY",
        message: `Promo "${promo.code}" is valid for your first THRISHU’S ORNAMENTS order only.`,
      };
    }
    if ((promo.userRedemptionsCount ?? 0) >= promo.perUserLimit) {
      return {
        ok: false,
        code: "PROMO_USER_LIMIT_REACHED",
        message: `You have already used promo code "${promo.code}" up to the per-customer limit.`,
      };
    }
    if (subtotalPaise < promo.minOrderPaise) {
      return {
        ok: false,
        code: "MIN_ORDER_NOT_MET",
        message: `Promo "${promo.code}" requires a minimum item subtotal of ₹${Math.ceil(
          promo.minOrderPaise / 100
        )}.`,
      };
    }

    const rawDiscount =
      promo.discountType === "percent"
        ? Math.floor((subtotalPaise * promo.discountValue) / 100)
        : promo.discountValue;

    const maxCap =
      promo.maxDiscountPaise > 0
        ? Math.min(promo.maxDiscountPaise, subtotalPaise)
        : subtotalPaise;
    discountPaise = Math.max(0, Math.min(rawDiscount, maxCap));
    appliedPromoCode = promo.code;
  }

  const discountedSubtotalPaise = subtotalPaise - discountPaise;
  const shippingPaise =
    discountedSubtotalPaise >= FREE_SHIPPING_THRESHOLD_PAISE
      ? 0
      : STANDARD_SHIPPING_FEE_PAISE;
  const preCodPayable = discountedSubtotalPaise + shippingPaise;

  let codEligible = pinPolicy.codEligible;
  let codIneligibleReason = pinPolicy.codIneligibleReason;

  if (codEligible && preCodPayable < MIN_COD_ORDER_PAISE) {
    codEligible = false;
    codIneligibleReason = `Cash on Delivery requires at least ₹${Math.floor(
      MIN_COD_ORDER_PAISE / 100
    )} before COD fee.`;
  } else if (codEligible && preCodPayable > MAX_COD_ORDER_PAISE) {
    codEligible = false;
    codIneligibleReason = `Cash on Delivery is capped at ₹${Math.floor(
      MAX_COD_ORDER_PAISE / 100
    ).toLocaleString("en-IN")}; prepaid online payment is available.`;
  }

  if (params.paymentMethod === "cod" && !codEligible) {
    return {
      ok: false,
      code: "COD_INELIGIBLE",
      message: codIneligibleReason ?? "Cash on Delivery is not eligible for this order.",
    };
  }

  const codFeePaise = params.paymentMethod === "cod" ? COD_HANDLING_FEE_PAISE : 0;
  const totalPaise = preCodPayable + codFeePaise;

  return {
    ok: true,
    quote: {
      currency: "INR",
      lineItems,
      subtotalPaise,
      discountPaise,
      promoCode: appliedPromoCode,
      shippingPaise,
      codFeePaise,
      codFeePreviewPaise: COD_HANDLING_FEE_PAISE,
      taxPaise: 0,
      taxTreatment: "inclusive_pending_gst_schedule",
      totalPaise,
      paymentMethod: params.paymentMethod,
      codEligible,
      codIneligibleReason,
      pinPolicy,
      freeShippingThresholdPaise: FREE_SHIPPING_THRESHOLD_PAISE,
    },
  };
}
