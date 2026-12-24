import "server-only";
import { z } from "zod";
import { recordAdminAuditEvent } from "@/lib/admin/audit";
import { AdminCatalogError } from "@/lib/admin/catalog-service";
import {
  buildFormulaSafeCatalogCsv,
  csvDryRunRequestSchema,
  type CatalogCsvExportRow,
  type CsvDryRunReport,
  validateCatalogCsvDryRun,
} from "@/lib/admin/csv";
import type { AuthorizedAdminSession } from "@/lib/admin/guards";
import {
  classifyStockHealth,
  promotionToggleSchema,
  promotionUpsertSchema,
  reviewModerationSchema,
  stockAdjustmentSchema,
  type StockHealthStatus,
} from "@/lib/admin/operations-rules";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { logStructuredEvent } from "@/lib/observability/logger";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CatalogStatus } from "@/types/database.types";

export interface AdminVariantStockDTO {
  variantId: string;
  variantSku: string;
  productId: string;
  productSlug: string;
  productSku: string;
  productTitle: string;
  productStatus: CatalogStatus;
  sizeLabel: string | null;
  colorLabel: string | null;
  active: boolean;
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  stockHealth: StockHealthStatus;
}

export interface AdminInventoryMovementDTO {
  id: string;
  variantId: string;
  variantSku: string | null;
  deltaQuantity: number;
  reason: string;
  orderRef: string | null;
  balanceAfter: number;
  createdAt: string;
}

export interface AdminStockAdjustmentResultDTO {
  movementId: string;
  variantId: string;
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  stockHealth: StockHealthStatus;
  duplicate: boolean;
}

export interface AdminPromotionDTO {
  id: string;
  code: string;
  description: string | null;
  discountType: "percent" | "fixed_paise";
  discountValue: number;
  maxDiscountPaise: number;
  minOrderPaise: number;
  usageLimit: number;
  usedCount: number;
  perUserLimit: number;
  stackable: boolean;
  startsAt: string;
  expiresAt: string;
  active: boolean;
  expired: boolean;
  capReached: boolean;
  updatedAt: string;
}

export interface AdminReviewModerationDTO {
  id: string;
  productId: string;
  productSlug: string | null;
  productTitle: string | null;
  authorDisplayName: string;
  rating: number;
  title: string | null;
  body: string;
  verifiedPurchase: boolean;
  moderationState: "pending" | "approved" | "rejected";
  moderatedAt: string | null;
  moderationNotes: string | null;
  createdAt: string;
}

function assertOperationsRead(session: AuthorizedAdminSession) {
  if (!hasAdminPermission(session.staffRole, "catalog_read")) {
    throw new AdminCatalogError(
      "FORBIDDEN",
      "Staff permissions are required to view catalog operations."
    );
  }
}

function assertInventoryAdjust(session: AuthorizedAdminSession) {
  if (!hasAdminPermission(session.staffRole, "inventory_adjust")) {
    throw new AdminCatalogError(
      "FORBIDDEN",
      "Only Owner, Catalog Manager, or Fulfillment can adjust inventory stock."
    );
  }
}

function assertPromotionsWrite(session: AuthorizedAdminSession) {
  if (!hasAdminPermission(session.staffRole, "promotions_write")) {
    throw new AdminCatalogError(
      "FORBIDDEN",
      "Only Owner or Catalog Manager can manage promotions."
    );
  }
}

function assertReviewsModerate(session: AuthorizedAdminSession) {
  if (!hasAdminPermission(session.staffRole, "reviews_moderate")) {
    throw new AdminCatalogError(
      "FORBIDDEN",
      "Only Owner, Catalog Manager, or Support can moderate customer reviews."
    );
  }
}

function assertCatalogCsvDryRun(session: AuthorizedAdminSession) {
  if (!hasAdminPermission(session.staffRole, "catalog_write")) {
    throw new AdminCatalogError(
      "FORBIDDEN",
      "Only Owner or Catalog Manager can validate catalog CSV imports."
    );
  }
}

function mapPromotionRow(row: {
  id: string;
  code: string;
  description: string | null;
  discount_type: string;
  discount_value: number;
  max_discount_paise: number;
  min_order_paise: number;
  usage_limit: number;
  used_count: number;
  per_user_limit: number;
  stackable: boolean;
  starts_at: string;
  expires_at: string;
  active: boolean;
  updated_at: string;
}): AdminPromotionDTO {
  const nowMs = Date.now();
  const expiresMs = new Date(row.expires_at).getTime();
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    discountType: row.discount_type === "fixed_paise" ? "fixed_paise" : "percent",
    discountValue: row.discount_value,
    maxDiscountPaise: row.max_discount_paise,
    minOrderPaise: row.min_order_paise,
    usageLimit: row.usage_limit,
    usedCount: row.used_count,
    perUserLimit: row.per_user_limit,
    stackable: row.stackable,
    startsAt: row.starts_at,
    expiresAt: row.expires_at,
    active: row.active,
    expired: !Number.isNaN(expiresMs) && nowMs >= expiresMs,
    capReached: row.used_count >= row.usage_limit,
    updatedAt: row.updated_at,
  };
}

export async function listInventorySnapshot(
  session: AuthorizedAdminSession
): Promise<{
  variants: AdminVariantStockDTO[];
  movements: AdminInventoryMovementDTO[];
}> {
  assertOperationsRead(session);
  if (!hasPublicSupabaseEnv()) {
    return { variants: [], movements: [] };
  }

  const supabase = await createSupabaseServerClient();
  const [variantsRes, inventoryRes, productsRes, movementsRes] = await Promise.all([
    supabase
      .from("product_variants")
      .select("id, product_id, sku, size_label, color_label, active")
      .order("sku", { ascending: true })
      .limit(100),
    supabase
      .from("product_inventory")
      .select("variant_id, stock_quantity, reserved_quantity")
      .limit(200),
    supabase
      .from("products")
      .select("id, slug, sku, title, status")
      .limit(200),
    supabase
      .from("inventory_movements")
      .select("id, variant_id, delta_quantity, reason, order_ref, balance_after, created_at")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  if (variantsRes.error || inventoryRes.error || productsRes.error || movementsRes.error) {
    throw new AdminCatalogError("UNAVAILABLE", "Unable to load inventory operations data.");
  }

  const invByVariant = new Map(
    (inventoryRes.data ?? []).map((inv) => [inv.variant_id, inv])
  );
  const productById = new Map(
    (productsRes.data ?? []).map((prod) => [prod.id, prod])
  );
  const variantSkuById = new Map(
    (variantsRes.data ?? []).map((variant) => [variant.id, variant.sku])
  );

  const variants: AdminVariantStockDTO[] = (variantsRes.data ?? []).map((variant) => {
    const product = productById.get(variant.product_id);
    const inv = invByVariant.get(variant.id);
    const stockQuantity = inv?.stock_quantity ?? 0;
    const reservedQuantity = inv?.reserved_quantity ?? 0;
    return {
      variantId: variant.id,
      variantSku: variant.sku,
      productId: variant.product_id,
      productSlug: product?.slug ?? "",
      productSku: product?.sku ?? "",
      productTitle: product?.title ?? "Untitled product",
      productStatus: product?.status ?? "draft",
      sizeLabel: variant.size_label,
      colorLabel: variant.color_label,
      active: variant.active,
      stockQuantity,
      reservedQuantity,
      availableQuantity: Math.max(0, stockQuantity - reservedQuantity),
      stockHealth: classifyStockHealth(stockQuantity, reservedQuantity),
    };
  });

  // Sort low/out-of-stock variants to the top so urgent inventory stands out on mobile.
  variants.sort((a, b) => {
    const rank = { out_of_stock: 0, low_stock: 1, in_stock: 2 };
    const healthDiff = rank[a.stockHealth] - rank[b.stockHealth];
    if (healthDiff !== 0) return healthDiff;
    return a.variantSku.localeCompare(b.variantSku);
  });

  const movements: AdminInventoryMovementDTO[] = (movementsRes.data ?? []).map((m) => ({
    id: m.id,
    variantId: m.variant_id,
    variantSku: variantSkuById.get(m.variant_id) ?? null,
    deltaQuantity: m.delta_quantity,
    reason: m.reason,
    orderRef: m.order_ref,
    balanceAfter: m.balance_after,
    createdAt: m.created_at,
  }));

  return { variants, movements };
}

export async function adjustVariantStockAtomic(
  session: AuthorizedAdminSession,
  rawInput: unknown
): Promise<AdminStockAdjustmentResultDTO> {
  assertInventoryAdjust(session);
  const input = stockAdjustmentSchema.parse(rawInput);

  if (!hasPublicSupabaseEnv()) {
    throw new AdminCatalogError("UNAVAILABLE", "Supabase is not configured.");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("adjust_variant_stock", {
    p_variant_id: input.variantId,
    p_delta: input.deltaQuantity,
    p_reason: input.reason,
    p_idempotency_key: input.idempotencyKey,
    p_order_ref: input.orderRef,
  });

  if (error) {
    logStructuredEvent({
      level: "error",
      event: "admin.stock_adjust_rpc_error",
      route: "/api/admin/operations/stock",
      provider: "supabase",
      status: 503,
      safeErrorCode: error.code ?? "RPC_ERROR",
      meta: {
        variantId: input.variantId,
        deltaQuantity: input.deltaQuantity,
      },
    });
    if (error.code === "42501") {
      throw new AdminCatalogError("FORBIDDEN", "Insufficient role for stock adjustment.");
    }
    if (error.code === "P0002" || error.code === "23503") {
      throw new AdminCatalogError("NOT_FOUND", "Variant inventory record not found.");
    }
    if (error.code === "22023") {
      throw new AdminCatalogError(
        "VALIDATION_ERROR",
        error.message || "Insufficient unreserved stock for adjustment."
      );
    }
    if (error.code === "23505") {
      throw new AdminCatalogError("CONFLICT", "Duplicate idempotency key conflict.");
    }
    throw new AdminCatalogError("UNAVAILABLE", "Unable to adjust variant stock.");
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new AdminCatalogError("UNAVAILABLE", "Stock adjustment returned no ledger entry.");
  }

  if (!row.duplicate) {
    await recordAdminAuditEvent({
      session,
      action: "inventory.adjusted",
      targetType: "product_variant",
      targetId: row.variant_id,
      summary: {
        deltaQuantity: input.deltaQuantity,
        stockQuantity: row.stock_quantity,
        reservedQuantity: row.reserved_quantity,
        hasOrderRef: Boolean(input.orderRef),
      },
    });
  }

  return {
    movementId: row.movement_id,
    variantId: row.variant_id,
    stockQuantity: row.stock_quantity,
    reservedQuantity: row.reserved_quantity,
    availableQuantity: Math.max(0, row.stock_quantity - row.reserved_quantity),
    stockHealth: classifyStockHealth(row.stock_quantity, row.reserved_quantity),
    duplicate: Boolean(row.duplicate),
  };
}

export async function listPromotions(
  session: AuthorizedAdminSession
): Promise<AdminPromotionDTO[]> {
  assertOperationsRead(session);
  if (!hasPublicSupabaseEnv()) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("promotions")
    .select(
      "id, code, description, discount_type, discount_value, max_discount_paise, min_order_paise, usage_limit, used_count, per_user_limit, stackable, starts_at, expires_at, active, updated_at"
    )
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    throw new AdminCatalogError("UNAVAILABLE", "Unable to load promotions.");
  }

  return (data ?? []).map(mapPromotionRow);
}

export async function createPromotion(
  session: AuthorizedAdminSession,
  rawInput: unknown
): Promise<AdminPromotionDTO> {
  assertPromotionsWrite(session);
  const input = promotionUpsertSchema.parse(rawInput);

  if (!hasPublicSupabaseEnv()) {
    throw new AdminCatalogError("UNAVAILABLE", "Supabase is not configured.");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("promotions")
    .insert({
      code: input.code,
      description: input.description,
      discount_type: input.discountType,
      discount_value: input.discountValue,
      max_discount_paise: input.maxDiscountPaise,
      min_order_paise: input.minOrderPaise,
      usage_limit: input.usageLimit,
      per_user_limit: input.perUserLimit,
      stackable: false,
      starts_at: input.startsAt,
      expires_at: input.expiresAt,
      active: input.active,
      created_by: session.user.id,
      updated_by: session.user.id,
    })
    .select(
      "id, code, description, discount_type, discount_value, max_discount_paise, min_order_paise, usage_limit, used_count, per_user_limit, stackable, starts_at, expires_at, active, updated_at"
    )
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new AdminCatalogError("CONFLICT", `Promotion code "${input.code}" already exists.`);
    }
    if (error.code === "42501") {
      throw new AdminCatalogError("FORBIDDEN", "Permission denied while creating promotion.");
    }
    if (error.code === "23514") {
      throw new AdminCatalogError("VALIDATION_ERROR", "Promotion violates server guardrails.");
    }
    throw new AdminCatalogError("UNAVAILABLE", "Unable to create promotion.");
  }

  await recordAdminAuditEvent({
    session,
    action: "promotion.created",
    targetType: "promotion",
    targetId: data.id,
    summary: {
      code: data.code,
      discountType: data.discount_type,
      discountValue: data.discount_value,
      maxDiscountPaise: data.max_discount_paise,
      usageLimit: data.usage_limit,
      stackable: data.stackable,
    },
  });

  return mapPromotionRow(data);
}

export async function togglePromotionActive(
  session: AuthorizedAdminSession,
  rawInput: unknown
): Promise<AdminPromotionDTO> {
  assertPromotionsWrite(session);
  const input = promotionToggleSchema.parse(rawInput);

  if (!hasPublicSupabaseEnv()) {
    throw new AdminCatalogError("UNAVAILABLE", "Supabase is not configured.");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("promotions")
    .update({
      active: input.active,
      updated_by: session.user.id,
    })
    .eq("id", input.id)
    .select(
      "id, code, description, discount_type, discount_value, max_discount_paise, min_order_paise, usage_limit, used_count, per_user_limit, stackable, starts_at, expires_at, active, updated_at"
    )
    .maybeSingle();

  if (error) {
    if (error.code === "42501") {
      throw new AdminCatalogError("FORBIDDEN", "Permission denied while updating promotion.");
    }
    throw new AdminCatalogError("UNAVAILABLE", "Unable to update promotion.");
  }
  if (!data) {
    throw new AdminCatalogError("NOT_FOUND", "Promotion not found.");
  }

  await recordAdminAuditEvent({
    session,
    action: data.active ? "promotion.activated" : "promotion.deactivated",
    targetType: "promotion",
    targetId: data.id,
    summary: {
      code: data.code,
      active: data.active,
    },
  });

  return mapPromotionRow(data);
}

export async function listReviewsForModeration(
  session: AuthorizedAdminSession
): Promise<AdminReviewModerationDTO[]> {
  assertOperationsRead(session);
  if (!hasPublicSupabaseEnv()) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  const { data: reviewRows, error: reviewsError } = await supabase
    .from("reviews")
    .select(
      "id, product_id, author_display_name, rating, title, body, verified_purchase, moderation_state, moderated_at, moderation_notes, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(50);

  if (reviewsError) {
    throw new AdminCatalogError("UNAVAILABLE", "Unable to load reviews for moderation.");
  }

  const productIds = Array.from(new Set((reviewRows ?? []).map((r) => r.product_id)));
  const productMap = new Map<string, { slug: string; title: string }>();
  if (productIds.length > 0) {
    const { data: productsData } = await supabase
      .from("products")
      .select("id, slug, title")
      .in("id", productIds);

    for (const product of productsData ?? []) {
      productMap.set(product.id, { slug: product.slug, title: product.title });
    }
  }

  return (reviewRows ?? []).map((row) => {
    const product = productMap.get(row.product_id);
    const state =
      row.moderation_state === "approved" || row.moderation_state === "rejected"
        ? row.moderation_state
        : "pending";
    return {
      id: row.id,
      productId: row.product_id,
      productSlug: product?.slug ?? null,
      productTitle: product?.title ?? null,
      authorDisplayName: row.author_display_name,
      rating: row.rating,
      title: row.title,
      body: row.body,
      verifiedPurchase: row.verified_purchase,
      moderationState: state,
      moderatedAt: row.moderated_at,
      moderationNotes: row.moderation_notes,
      createdAt: row.created_at,
    };
  });
}

export async function moderateReview(
  session: AuthorizedAdminSession,
  reviewId: string,
  rawInput: unknown
): Promise<AdminReviewModerationDTO> {
  assertReviewsModerate(session);
  const validatedId = z.string().uuid("Invalid review identifier.").parse(reviewId);
  const input = reviewModerationSchema.parse(rawInput);

  if (!hasPublicSupabaseEnv()) {
    throw new AdminCatalogError("UNAVAILABLE", "Supabase is not configured.");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("reviews")
    .update({
      moderation_state: input.moderationState,
      moderation_notes: input.moderationNotes,
      moderated_by: session.user.id,
      moderated_at: new Date().toISOString(),
    })
    .eq("id", validatedId)
    .select(
      "id, product_id, author_display_name, rating, title, body, verified_purchase, moderation_state, moderated_at, moderation_notes, created_at"
    )
    .maybeSingle();

  if (error) {
    if (error.code === "42501") {
      throw new AdminCatalogError("FORBIDDEN", "Permission denied while moderating review.");
    }
    throw new AdminCatalogError("UNAVAILABLE", "Unable to moderate review.");
  }
  if (!data) {
    throw new AdminCatalogError("NOT_FOUND", "Review not found.");
  }

  await recordAdminAuditEvent({
    session,
    action: `review.${data.moderation_state}`,
    targetType: "review",
    targetId: data.id,
    summary: {
      productId: data.product_id,
      moderationState: data.moderation_state,
      verifiedPurchase: data.verified_purchase,
    },
  });

  const { data: productData } = await supabase
    .from("products")
    .select("slug, title")
    .eq("id", data.product_id)
    .maybeSingle();

  return {
    id: data.id,
    productId: data.product_id,
    productSlug: productData?.slug ?? null,
    productTitle: productData?.title ?? null,
    authorDisplayName: data.author_display_name,
    rating: data.rating,
    title: data.title,
    body: data.body,
    verifiedPurchase: data.verified_purchase,
    moderationState: data.moderation_state === "approved" ? "approved" : "rejected",
    moderatedAt: data.moderated_at,
    moderationNotes: data.moderation_notes,
    createdAt: data.created_at,
  };
}

export async function runCatalogCsvDryRun(
  session: AuthorizedAdminSession,
  rawInput: unknown
): Promise<CsvDryRunReport> {
  assertCatalogCsvDryRun(session);
  const input = csvDryRunRequestSchema.parse(rawInput);

  let categorySlugs: Set<string> | undefined;
  let existingVariantSkus: Set<string> | undefined;

  if (hasPublicSupabaseEnv()) {
    const supabase = await createSupabaseServerClient();
    const [categoriesRes, variantsRes] = await Promise.all([
      supabase.from("categories").select("slug").limit(500),
      supabase.from("product_variants").select("sku").limit(500),
    ]);

    if (!categoriesRes.error && categoriesRes.data) {
      categorySlugs = new Set(categoriesRes.data.map((c) => c.slug));
    }
    if (!variantsRes.error && variantsRes.data) {
      existingVariantSkus = new Set(variantsRes.data.map((v) => v.sku));
    }
  }

  const report = validateCatalogCsvDryRun(input.csvText, {
    categorySlugs,
    existingVariantSkus,
  });

  await recordAdminAuditEvent({
    session,
    action: "catalog.csv_dry_run",
    targetType: "catalog_csv",
    summary: {
      valid: report.valid,
      totalRows: report.totalRows,
      errorRows: report.errorRows,
      applied: false,
    },
  });

  return report;
}

export async function exportCatalogCsvForAdmin(
  session: AuthorizedAdminSession
): Promise<{ csv: string; rowCount: number }> {
  assertOperationsRead(session);

  if (!hasPublicSupabaseEnv()) {
    return { csv: buildFormulaSafeCatalogCsv([]), rowCount: 0 };
  }

  const supabase = await createSupabaseServerClient();
  const [categoriesRes, productsRes, variantsRes, inventoryRes] = await Promise.all([
    supabase.from("categories").select("id, slug").limit(500),
    supabase
      .from("products")
      .select(
        "id, category_id, slug, sku, title, mrp_paise, price_paise, status, material_disclosure, plating_disclosure, care_instructions"
      )
      .limit(500),
    supabase
      .from("product_variants")
      .select("id, product_id, sku, size_label, color_label")
      .order("sku", { ascending: true })
      .limit(500),
    supabase.from("product_inventory").select("variant_id, stock_quantity").limit(500),
  ]);

  if (categoriesRes.error || productsRes.error || variantsRes.error || inventoryRes.error) {
    throw new AdminCatalogError("UNAVAILABLE", "Unable to export catalog CSV.");
  }

  const categorySlugById = new Map(
    (categoriesRes.data ?? []).map((cat) => [cat.id, cat.slug])
  );
  const productById = new Map(
    (productsRes.data ?? []).map((prod) => [prod.id, prod])
  );
  const stockByVariantId = new Map(
    (inventoryRes.data ?? []).map((inv) => [inv.variant_id, inv.stock_quantity])
  );

  const exportRows: CatalogCsvExportRow[] = [];
  for (const variant of variantsRes.data ?? []) {
    const product = productById.get(variant.product_id);
    if (!product) continue;
    exportRows.push({
      product_slug: product.slug,
      product_sku: product.sku,
      title: product.title,
      category_slug: product.category_id ? categorySlugById.get(product.category_id) ?? "" : "",
      variant_sku: variant.sku,
      size_label: variant.size_label,
      color_label: variant.color_label,
      mrp_paise: product.mrp_paise,
      price_paise: product.price_paise,
      stock_quantity: stockByVariantId.get(variant.id) ?? 0,
      status: product.status,
      material_disclosure: product.material_disclosure,
      plating_disclosure: product.plating_disclosure,
      care_instructions: product.care_instructions,
    });
  }

  const csv = buildFormulaSafeCatalogCsv(exportRows);

  await recordAdminAuditEvent({
    session,
    action: "catalog.csv_exported",
    targetType: "catalog_csv",
    summary: { rowCount: exportRows.length },
  });

  return { csv, rowCount: exportRows.length };
}

export async function getAdminOperationsOverview(session: AuthorizedAdminSession): Promise<{
  variants: AdminVariantStockDTO[];
  movements: AdminInventoryMovementDTO[];
  promotions: AdminPromotionDTO[];
  reviews: AdminReviewModerationDTO[];
}> {
  const [inventory, promotions, reviews] = await Promise.all([
    listInventorySnapshot(session),
    listPromotions(session),
    listReviewsForModeration(session),
  ]);

  return {
    variants: inventory.variants,
    movements: inventory.movements,
    promotions,
    reviews,
  };
}
