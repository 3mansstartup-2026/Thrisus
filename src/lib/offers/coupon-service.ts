import "server-only";
import { recordAdminAuditEvent } from "@/lib/admin/audit";
import type { AuthorizedAdminSession } from "@/lib/admin/guards";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database.types";
import type {
  AdminCouponDTO,
  AdminCouponInput,
  AdminCouponPatchInput,
  AdminOffersStatsDTO,
} from "./coupon-schemas";

export interface CartPromoValidationResult {
  ok: true;
  coupon: {
    code: string;
    title: string;
    discountPaise: number;
    paymentScope: "ALL" | "PREPAID_ONLY";
    firstOrderOnly: boolean;
  };
}

export interface CartPromoValidationError {
  ok: false;
  code: string;
  message: string;
  status: number;
}

const PREVIEW_COUPONS: readonly AdminCouponDTO[] = [
  {
    id: "preview-festive10",
    code: "FESTIVE10",
    title: "Festive 10% Royal Privilege",
    discountType: "percent",
    discountValue: 10,
    maxDiscountPaise: 50000,
    minOrderPaise: 100000,
    paymentScope: "ALL",
    firstOrderOnly: false,
    usageLimit: 500,
    usedCount: 12,
    startsAt: "2026-01-01T00:00:00.000Z",
    endsAt: null,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "preview-prepaid5",
    code: "PREPAID5",
    title: "Prepaid UPI 5% Booster",
    discountType: "percent",
    discountValue: 5,
    maxDiscountPaise: 50000,
    minOrderPaise: 99900,
    paymentScope: "PREPAID_ONLY",
    firstOrderOnly: false,
    usageLimit: 500,
    usedCount: 4,
    startsAt: "2026-01-01T00:00:00.000Z",
    endsAt: null,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

function getSafeAdminClient() {
  if (!hasPublicSupabaseEnv()) return null;
  try {
    return createSupabaseAdminClient();
  } catch {
    return null;
  }
}

function mapCouponRow(row: {
  id: string;
  code: string;
  title: string;
  discount_type: string;
  discount_value: number;
  max_discount_paise: number;
  min_order_paise: number;
  payment_scope: string;
  first_order_only: boolean;
  usage_limit: number;
  used_count: number;
  starts_at: string;
  ends_at: string | null;
  is_active: boolean;
  created_at: string;
}): AdminCouponDTO {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    discountType: row.discount_type === "flat_paise" ? "flat_paise" : "percent",
    discountValue: row.discount_value,
    maxDiscountPaise: row.max_discount_paise,
    minOrderPaise: row.min_order_paise,
    paymentScope:
      row.payment_scope === "PREPAID_ONLY" ? "PREPAID_ONLY" : "ALL",
    firstOrderOnly: row.first_order_only,
    usageLimit: row.usage_limit,
    usedCount: row.used_count,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

export async function listAdminCouponsAndStats(): Promise<{
  coupons: AdminCouponDTO[];
  stats: AdminOffersStatsDTO;
  isPreviewMode: boolean;
}> {
  const supabase = getSafeAdminClient();
  if (!supabase) {
    return {
      coupons: [...PREVIEW_COUPONS],
      stats: {
        activeCampaigns: PREVIEW_COUPONS.filter((c) => c.isActive).length,
        totalRedemptions: PREVIEW_COUPONS.reduce((s, c) => s + c.usedCount, 0),
        totalDiscountGivenPaise: 0,
        prepaidBoosterCount: PREVIEW_COUPONS.filter(
          (c) => c.paymentScope === "PREPAID_ONLY"
        ).length,
      },
      isPreviewMode: true,
    };
  }

  try {
    const [couponsRes, redemptionsRes] = await Promise.all([
      supabase
        .from("coupons")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.from("coupon_redemptions").select("discount_paise").limit(500),
    ]);

    if (couponsRes.error) {
      throw couponsRes.error;
    }

    const coupons = (couponsRes.data ?? []).map(mapCouponRow);
    const totalDiscountGivenPaise = (redemptionsRes.data ?? []).reduce(
      (sum, row) => sum + (row.discount_paise ?? 0),
      0
    );

    return {
      coupons,
      stats: {
        activeCampaigns: coupons.filter((c) => c.isActive).length,
        totalRedemptions: coupons.reduce((s, c) => s + c.usedCount, 0),
        totalDiscountGivenPaise,
        prepaidBoosterCount: coupons.filter(
          (c) => c.isActive && c.paymentScope === "PREPAID_ONLY"
        ).length,
      },
      isPreviewMode: false,
    };
  } catch {
    return {
      coupons: [],
      stats: {
        activeCampaigns: 0,
        totalRedemptions: 0,
        totalDiscountGivenPaise: 0,
        prepaidBoosterCount: 0,
      },
      isPreviewMode: true,
    };
  }
}

export async function createAdminCoupon(params: {
  session: AuthorizedAdminSession;
  input: AdminCouponInput;
}): Promise<AdminCouponDTO> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("coupons")
    .insert({
      code: params.input.code,
      title: params.input.title,
      discount_type: params.input.discountType,
      discount_value: params.input.discountValue,
      max_discount_paise: params.input.maxDiscountPaise,
      min_order_paise: params.input.minOrderPaise,
      payment_scope: params.input.paymentScope,
      first_order_only: params.input.firstOrderOnly,
      usage_limit: params.input.usageLimit,
      // Omit starts_at when unspecified so Postgres DEFAULT now() uses server UTC clock.
      ...(params.input.startsAt ? { starts_at: params.input.startsAt } : {}),
      ends_at: params.input.endsAt ?? null,
      is_active: params.input.isActive,
      created_by: params.session.user.id,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Unable to create coupon.");
  }

  await recordAdminAuditEvent({
    session: params.session,
    action: "coupon.created",
    targetType: "coupon",
    targetId: data.id,
    summary: { code: data.code, discountType: data.discount_type },
  }).catch(() => {});

  return mapCouponRow(data);
}

export async function updateAdminCoupon(params: {
  session: AuthorizedAdminSession;
  couponId: string;
  input: AdminCouponPatchInput;
}): Promise<AdminCouponDTO> {
  const supabase = createSupabaseAdminClient();
  const patch: Database["public"]["Tables"]["coupons"]["Update"] = {
    updated_at: new Date().toISOString(),
  };
  if (params.input.title !== undefined) patch.title = params.input.title;
  if (params.input.discountType !== undefined)
    patch.discount_type = params.input.discountType;
  if (params.input.discountValue !== undefined)
    patch.discount_value = params.input.discountValue;
  if (params.input.maxDiscountPaise !== undefined)
    patch.max_discount_paise = params.input.maxDiscountPaise;
  if (params.input.minOrderPaise !== undefined)
    patch.min_order_paise = params.input.minOrderPaise;
  if (params.input.paymentScope !== undefined)
    patch.payment_scope = params.input.paymentScope;
  if (params.input.firstOrderOnly !== undefined)
    patch.first_order_only = params.input.firstOrderOnly;
  if (params.input.usageLimit !== undefined)
    patch.usage_limit = params.input.usageLimit;
  if (params.input.endsAt !== undefined) patch.ends_at = params.input.endsAt;
  if (params.input.isActive !== undefined) patch.is_active = params.input.isActive;

  const { data, error } = await supabase
    .from("coupons")
    .update(patch)
    .eq("id", params.couponId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Unable to update coupon.");
  }

  await recordAdminAuditEvent({
    session: params.session,
    action: "coupon.updated",
    targetType: "coupon",
    targetId: data.id,
    summary: { code: data.code, isActive: data.is_active },
  }).catch(() => {});

  return mapCouponRow(data);
}

export async function validateCouponForCart(params: {
  code: string;
  subtotalPaise: number;
  paymentMethod?: "prepaid" | "cod";
  userId?: string | null;
}): Promise<CartPromoValidationResult | CartPromoValidationError> {
  const normalized = params.code.trim().toUpperCase();
  const supabase = getSafeAdminClient();

  let coupon: AdminCouponDTO | null = null;
  if (supabase) {
    const { data: couponRow } = await supabase
      .from("coupons")
      .select("*")
      .eq("code", normalized)
      .maybeSingle();

    if (couponRow) {
      coupon = mapCouponRow(couponRow);
    } else {
      const { data: promoRow } = await supabase
        .from("promotions")
        .select("*")
        .eq("code", normalized)
        .maybeSingle();
      if (promoRow) {
        coupon = {
          id: promoRow.id,
          code: promoRow.code,
          title: promoRow.description ?? promoRow.code,
          discountType:
            promoRow.discount_type === "fixed_paise" ? "flat_paise" : "percent",
          discountValue: promoRow.discount_value,
          maxDiscountPaise: promoRow.max_discount_paise,
          minOrderPaise: promoRow.min_order_paise,
          paymentScope: "ALL",
          firstOrderOnly: false,
          usageLimit: promoRow.usage_limit,
          usedCount: promoRow.used_count,
          startsAt: promoRow.starts_at,
          endsAt: promoRow.expires_at,
          isActive: promoRow.active,
          createdAt: promoRow.created_at,
        };
      }
    }
  } else {
    coupon = PREVIEW_COUPONS.find((c) => c.code === normalized) ?? null;
  }

  if (!coupon) {
    return {
      ok: false,
      code: "PROMO_NOT_FOUND",
      message: `Promo code "${normalized}" was not found.`,
      status: 404,
    };
  }
  if (!coupon.isActive) {
    return {
      ok: false,
      code: "PROMO_INACTIVE",
      message: `Promo code "${coupon.code}" is currently inactive.`,
      status: 400,
    };
  }

  const nowMs = Date.now();
  const startMs = Date.parse(coupon.startsAt);
  if (Number.isFinite(startMs) && nowMs < startMs) {
    return {
      ok: false,
      code: "PROMO_NOT_STARTED",
      message: `Promo code "${coupon.code}" is not active yet.`,
      status: 400,
    };
  }
  if (coupon.endsAt) {
    const endMs = Date.parse(coupon.endsAt);
    if (Number.isFinite(endMs) && nowMs >= endMs) {
      return {
        ok: false,
        code: "PROMO_EXPIRED",
        message: `Promo code "${coupon.code}" has expired.`,
        status: 400,
      };
    }
  }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    return {
      ok: false,
      code: "PROMO_CAP_REACHED",
      message: `Promo code "${coupon.code}" has reached its redemption limit.`,
      status: 400,
    };
  }
  if (
    coupon.paymentScope === "PREPAID_ONLY" &&
    params.paymentMethod === "cod"
  ) {
    return {
      ok: false,
      code: "PROMO_PREPAID_ONLY",
      message: `Promo "${coupon.code}" is valid on Prepaid UPI/Card orders only.`,
      status: 400,
    };
  }
  if (coupon.firstOrderOnly && supabase && params.userId) {
    const { count } = await supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("user_id", params.userId)
      .neq("status", "cancelled");
    if ((count ?? 0) > 0) {
      return {
        ok: false,
        code: "PROMO_FIRST_ORDER_ONLY",
        message: `Promo "${coupon.code}" is valid for your first THRISHU’S ORNAMENTS order only.`,
        status: 400,
      };
    }
  }
  if (params.subtotalPaise < coupon.minOrderPaise) {
    return {
      ok: false,
      code: "MIN_ORDER_NOT_MET",
      message: `Promo "${coupon.code}" requires a minimum item subtotal of ₹${Math.ceil(
        coupon.minOrderPaise / 100
      )}.`,
      status: 400,
    };
  }

  const rawDiscount =
    coupon.discountType === "percent"
      ? Math.floor((params.subtotalPaise * coupon.discountValue) / 100)
      : coupon.discountValue;

  const cap =
    coupon.maxDiscountPaise > 0
      ? Math.min(coupon.maxDiscountPaise, params.subtotalPaise)
      : params.subtotalPaise;

  const discountPaise = Math.max(0, Math.min(rawDiscount, cap));

  return {
    ok: true,
    coupon: {
      code: coupon.code,
      title: coupon.title,
      discountPaise,
      paymentScope: coupon.paymentScope,
      firstOrderOnly: coupon.firstOrderOnly,
    },
  };
}
