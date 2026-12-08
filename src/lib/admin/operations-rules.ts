import { z } from "zod";

export const PROMO_CODE_REGEX = /^[A-Z0-9_-]{3,32}$/;
export const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9:_-]{8,128}$/;
export const MAX_DISCOUNT_PAISE_LIMIT = 500_000;
export const MAX_PROMO_USAGE_LIMIT = 100_000;
export const MAX_PROMO_PERCENT = 80;
export const MAX_PROMO_PER_USER_LIMIT = 10;
export const LOW_STOCK_THRESHOLD = 3;

export const UNRESOLVED_OPERATIONS_BLOCKERS = [
  {
    id: "stock-ownership-reservation-ttl",
    title: "Stock ownership & checkout reservation release window",
    description:
      "Manual stock adjustments block dropping below reserved_quantity. Automated cart/checkout hold expiration requires client sign-off on reservation TTL.",
  },
  {
    id: "promo-stacking-exclusivity",
    title: "Promotion stacking & exclusions policy",
    description:
      "All promotions are locked to non-stackable (stackable = false) with mandatory discount/usage caps until stacking rules are approved by the client.",
  },
  {
    id: "verified-review-eligibility",
    title: "Verified-purchase review eligibility & customer notifications",
    description:
      "Staff moderation toggles pending/approved/rejected state without altering server-derived verified_purchase or triggering automated customer messages.",
  },
  {
    id: "csv-bulk-apply-policy",
    title: "Bulk CSV catalog apply workflow",
    description:
      "CSV uploads execute strict validation and dry-run reporting only; direct bulk database mutations remain gated behind approved dry-run apply sign-off.",
  },
] as const;

export const stockAdjustmentSchema = z
  .object({
    variantId: z.string().uuid("Select a valid product variant."),
    deltaQuantity: z.coerce
      .number()
      .int("Stock delta must be an integer.")
      .min(-10_000, "Delta cannot be less than -10,000 units.")
      .max(10_000, "Delta cannot exceed 10,000 units.")
      .refine((v) => v !== 0, "Stock delta cannot be zero."),
    reason: z
      .string()
      .trim()
      .min(3, "Adjustment reason must be at least 3 characters.")
      .max(200, "Adjustment reason must be 200 characters or fewer."),
    idempotencyKey: z
      .string()
      .trim()
      .min(8, "Idempotency key must be at least 8 characters.")
      .max(128, "Idempotency key must be 128 characters or fewer.")
      .regex(
        IDEMPOTENCY_KEY_REGEX,
        "Idempotency key may only contain letters, numbers, colons, underscores, and hyphens."
      ),
    orderRef: z
      .string()
      .trim()
      .max(80, "Order reference must be 80 characters or fewer.")
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
  })
  .strict();

export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;

export const promotionUpsertSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .pipe(
        z
          .string()
          .regex(
            PROMO_CODE_REGEX,
            "Promo code must be 3-32 uppercase alphanumeric, hyphen, or underscore characters."
          )
      ),
    description: z
      .string()
      .trim()
      .max(240, "Description must be 240 characters or fewer.")
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
    discountType: z.enum(["percent", "fixed_paise"]),
    discountValue: z.coerce
      .number()
      .int("Discount value must be a whole integer.")
      .min(1, "Discount value must be greater than 0."),
    maxDiscountPaise: z.coerce
      .number()
      .int("Maximum discount cap must be integer paise.")
      .min(1, "Maximum discount cap is required.")
      .max(
        MAX_DISCOUNT_PAISE_LIMIT,
        `Maximum discount cap cannot exceed ${MAX_DISCOUNT_PAISE_LIMIT} paise.`
      ),
    minOrderPaise: z.coerce
      .number()
      .int("Minimum order must be integer paise.")
      .min(0)
      .max(10_000_000)
      .default(0),
    usageLimit: z.coerce
      .number()
      .int("Usage limit must be a whole integer.")
      .min(1, "Usage limit is required (unlimited promos are disallowed).")
      .max(MAX_PROMO_USAGE_LIMIT, `Usage limit cannot exceed ${MAX_PROMO_USAGE_LIMIT}.`),
    perUserLimit: z.coerce
      .number()
      .int("Per-user limit must be a whole integer.")
      .min(1)
      .max(MAX_PROMO_PER_USER_LIMIT)
      .default(1),
    stackable: z.literal(false).default(false),
    startsAt: z
      .string()
      .datetime({ offset: true, message: "Valid ISO-8601 start timestamp with timezone is required." }),
    expiresAt: z
      .string()
      .datetime({ offset: true, message: "Valid ISO-8601 expiry timestamp with timezone is required." }),
    active: z.boolean().default(true),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.discountType === "percent" && val.discountValue > MAX_PROMO_PERCENT) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: `Percent discount cannot exceed ${MAX_PROMO_PERCENT}%.`,
      });
    }
    if (val.discountType === "fixed_paise" && val.discountValue > val.maxDiscountPaise) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Fixed discount value cannot exceed the maximum discount cap.",
      });
    }
    if (new Date(val.expiresAt).getTime() <= new Date(val.startsAt).getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["expiresAt"],
        message: "Expiry date must be strictly after the start date.",
      });
    }
  });

export type PromotionUpsertInput = z.infer<typeof promotionUpsertSchema>;

export const promotionToggleSchema = z
  .object({
    id: z.string().uuid("Select a valid promotion."),
    active: z.boolean(),
  })
  .strict();

export const reviewModerationSchema = z
  .object({
    moderationState: z.enum(["approved", "rejected"]),
    moderationNotes: z
      .string()
      .trim()
      .max(300, "Moderation notes must be 300 characters or fewer.")
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
  })
  .strict();

export type ReviewModerationInput = z.infer<typeof reviewModerationSchema>;

export type StockHealthStatus = "in_stock" | "low_stock" | "out_of_stock";

export function classifyStockHealth(stockQuantity: number, reservedQuantity: number): StockHealthStatus {
  const available = stockQuantity - reservedQuantity;
  if (stockQuantity <= 0 || available <= 0) {
    return "out_of_stock";
  }
  if (available <= LOW_STOCK_THRESHOLD) {
    return "low_stock";
  }
  return "in_stock";
}

export function computeStockAdjustment(params: {
  currentStock: number;
  reservedQuantity: number;
  deltaQuantity: number;
}):
  | {
      ok: true;
      nextStock: number;
      availableAfter: number;
      stockHealth: StockHealthStatus;
    }
  | {
      ok: false;
      code: "INVALID_INPUT" | "INSUFFICIENT_UNRESERVED_STOCK";
      message: string;
    } {
  const { currentStock, reservedQuantity, deltaQuantity } = params;
  if (
    !Number.isInteger(currentStock) ||
    currentStock < 0 ||
    !Number.isInteger(reservedQuantity) ||
    reservedQuantity < 0 ||
    !Number.isInteger(deltaQuantity) ||
    deltaQuantity === 0
  ) {
    return {
      ok: false,
      code: "INVALID_INPUT",
      message: "Stock quantities must be non-negative integers with a non-zero integer delta.",
    };
  }

  const nextStock = currentStock + deltaQuantity;
  if (nextStock < 0 || nextStock < reservedQuantity) {
    return {
      ok: false,
      code: "INSUFFICIENT_UNRESERVED_STOCK",
      message: `Cannot adjust stock to ${nextStock} below reserved quantity (${reservedQuantity}).`,
    };
  }

  return {
    ok: true,
    nextStock,
    availableAfter: nextStock - reservedQuantity,
    stockHealth: classifyStockHealth(nextStock, reservedQuantity),
  };
}

export type PromoEvaluationErrorCode =
  | "INVALID_SUBTOTAL"
  | "PROMO_INACTIVE"
  | "PROMO_NOT_STARTED"
  | "PROMO_EXPIRED"
  | "MIN_ORDER_NOT_MET"
  | "PROMO_CAP_REACHED";

export function evaluatePromoRedemption(params: {
  discountType: "percent" | "fixed_paise";
  discountValue: number;
  maxDiscountPaise: number;
  minOrderPaise: number;
  subtotalPaise: number;
  startsAt: string | Date;
  expiresAt: string | Date;
  usedCount: number;
  usageLimit: number;
  active: boolean;
  now?: Date;
}):
  | {
      ok: true;
      discountPaise: number;
      finalSubtotalPaise: number;
      remainingUsesAfter: number;
    }
  | {
      ok: false;
      code: PromoEvaluationErrorCode;
      message: string;
    } {
  if (!Number.isInteger(params.subtotalPaise) || params.subtotalPaise <= 0) {
    return {
      ok: false,
      code: "INVALID_SUBTOTAL",
      message: "Order subtotal must be a positive integer in paise.",
    };
  }
  if (!params.active) {
    return {
      ok: false,
      code: "PROMO_INACTIVE",
      message: "Promotion is currently inactive.",
    };
  }

  const nowMs = (params.now ?? new Date()).getTime();
  const startMs = new Date(params.startsAt).getTime();
  const expireMs = new Date(params.expiresAt).getTime();

  if (Number.isNaN(startMs) || Number.isNaN(expireMs) || nowMs < startMs) {
    return {
      ok: false,
      code: "PROMO_NOT_STARTED",
      message: "Promotion has not started yet.",
    };
  }
  if (nowMs >= expireMs) {
    return {
      ok: false,
      code: "PROMO_EXPIRED",
      message: "Promotion has expired.",
    };
  }
  if (params.subtotalPaise < params.minOrderPaise) {
    return {
      ok: false,
      code: "MIN_ORDER_NOT_MET",
      message: `Minimum order of ${params.minOrderPaise} paise is required.`,
    };
  }
  if (params.usedCount >= params.usageLimit) {
    return {
      ok: false,
      code: "PROMO_CAP_REACHED",
      message: "Promotion redemption limit has been reached.",
    };
  }

  const rawDiscount =
    params.discountType === "percent"
      ? Math.floor((params.subtotalPaise * params.discountValue) / 100)
      : params.discountValue;

  const discountPaise = Math.max(
    0,
    Math.min(rawDiscount, params.maxDiscountPaise, params.subtotalPaise)
  );

  return {
    ok: true,
    discountPaise,
    finalSubtotalPaise: params.subtotalPaise - discountPaise,
    remainingUsesAfter: params.usageLimit - (params.usedCount + 1),
  };
}
