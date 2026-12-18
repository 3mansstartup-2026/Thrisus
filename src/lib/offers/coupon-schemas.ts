import { z } from "zod";
import { PROMO_CODE_REGEX } from "@/lib/checkout/pricing";

export const couponDiscountTypeSchema = z.enum(["percent", "flat_paise"]);
export const couponPaymentScopeSchema = z.enum(["ALL", "PREPAID_ONLY"]);

export const adminCouponInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((val) => val.toUpperCase())
      .refine((val) => PROMO_CODE_REGEX.test(val), {
        message: "Code must be 3-32 uppercase letters, digits, hyphens, or underscores.",
      }),
    title: z.string().trim().min(2).max(120),
    discountType: couponDiscountTypeSchema,
    discountValue: z.number().int().positive(),
    maxDiscountPaise: z.number().int().min(0).default(0),
    minOrderPaise: z.number().int().min(0).default(0),
    paymentScope: couponPaymentScopeSchema.default("ALL"),
    firstOrderOnly: z.boolean().default(false),
    usageLimit: z.number().int().min(0).default(0),
    startsAt: z.string().datetime().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .strict();

export const adminCouponPatchSchema = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),
    discountType: couponDiscountTypeSchema.optional(),
    discountValue: z.number().int().positive().optional(),
    maxDiscountPaise: z.number().int().min(0).optional(),
    minOrderPaise: z.number().int().min(0).optional(),
    paymentScope: couponPaymentScopeSchema.optional(),
    firstOrderOnly: z.boolean().optional(),
    usageLimit: z.number().int().min(0).optional(),
    endsAt: z.string().datetime().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export type AdminCouponInput = z.infer<typeof adminCouponInputSchema>;
export type AdminCouponPatchInput = z.infer<typeof adminCouponPatchSchema>;

export interface AdminCouponDTO {
  id: string;
  code: string;
  title: string;
  discountType: "percent" | "flat_paise";
  discountValue: number;
  maxDiscountPaise: number;
  minOrderPaise: number;
  paymentScope: "ALL" | "PREPAID_ONLY";
  firstOrderOnly: boolean;
  usageLimit: number;
  usedCount: number;
  startsAt: string;
  endsAt: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface AdminOffersStatsDTO {
  activeCampaigns: number;
  totalRedemptions: number;
  totalDiscountGivenPaise: number;
  prepaidBoosterCount: number;
}

export interface CouponPresetTemplate {
  id: string;
  label: string;
  description: string;
  payload: AdminCouponInput;
}

export const COUPON_PRESET_TEMPLATES: readonly CouponPresetTemplate[] = [
  {
    id: "prepaid-upi-5",
    label: "Prepaid UPI 5% Booster",
    description: "5% off up to ₹500 on prepaid UPI/card orders above ₹999.",
    payload: {
      code: "PREPAID5",
      title: "Prepaid UPI 5% Booster",
      discountType: "percent",
      discountValue: 5,
      maxDiscountPaise: 50000,
      minOrderPaise: 99900,
      paymentScope: "PREPAID_ONLY",
      firstOrderOnly: false,
      usageLimit: 500,
      isActive: true,
    },
  },
  {
    id: "bridal-flat-750",
    label: "Bridal Flat ₹750 Off",
    description: "Flat ₹750 off bridal & heritage orders above ₹4,999.",
    payload: {
      code: "BRIDAL750",
      title: "Bridal Flat ₹750 Off",
      discountType: "flat_paise",
      discountValue: 75000,
      maxDiscountPaise: 75000,
      minOrderPaise: 499900,
      paymentScope: "ALL",
      firstOrderOnly: false,
      usageLimit: 250,
      isActive: true,
    },
  },
  {
    id: "first-order-welcome",
    label: "First Order Welcome",
    description: "10% off up to ₹400 for first-time THRISHU’S ORNAMENTS patrons.",
    payload: {
      code: "WELCOME10",
      title: "First Order Welcome",
      discountType: "percent",
      discountValue: 10,
      maxDiscountPaise: 40000,
      minOrderPaise: 99900,
      paymentScope: "ALL",
      firstOrderOnly: true,
      usageLimit: 1000,
      isActive: true,
    },
  },
] as const;
