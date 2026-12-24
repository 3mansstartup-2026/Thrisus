import "server-only";
import { recordAdminAuditEvent } from "@/lib/admin/audit";
import {
  adminCatalogListQuerySchema,
  categoryUpsertSchema,
  productImageAttachSchema,
  productImageReorderSchema,
  productUpsertSchema,
  validateProductPublishReadiness,
  variantUpsertSchema,
} from "@/lib/admin/catalog-schemas";
import type { AuthorizedAdminSession } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { getCloudinaryServerEnv } from "@/lib/env.server";
import {
  sanitizeUploadFolder,
  validateReturnedCloudinaryAsset,
} from "@/lib/media/cloudinary-validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  CatalogStatus,
  ImageRole,
  ProductBadge,
  ProductOccasion,
} from "@/types/database.types";

export interface AdminCategoryDTO {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  displayOrder: number;
  active: boolean;
  updatedAt: string;
}

export interface AdminProductSummaryDTO {
  id: string;
  categoryId: string | null;
  categoryName: string | null;
  slug: string;
  sku: string;
  title: string;
  mrpPaise: number;
  pricePaise: number;
  status: CatalogStatus;
  claimsApproved: boolean;
  updatedAt: string;
}

export interface AdminVariantDTO {
  id: string;
  sku: string;
  sizeLabel: string | null;
  colorLabel: string | null;
  priceOverridePaise: number | null;
  active: boolean;
  stockQuantity: number;
  reservedQuantity: number;
}

export interface AdminProductImageDTO {
  id: string;
  cloudinaryPublicId: string;
  secureUrl: string;
  altText: string;
  sortOrder: number;
  role: ImageRole;
  width: number | null;
  height: number | null;
  variantId: string | null;
}

export interface AdminProductDetailDTO extends AdminProductSummaryDTO {
  description: string | null;
  materialDisclosure: string | null;
  platingDisclosure: string | null;
  careInstructions: string | null;
  featuredRank: number | null;
  occasion: ProductOccasion | null;
  primaryColor: string | null;
  badgeLabel: ProductBadge | null;
  weightGrams: number | null;
  dimensionsText: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  sparkleVideoUrl: string | null;
  variants: AdminVariantDTO[];
  images: AdminProductImageDTO[];
}

export class AdminCatalogError extends Error {
  constructor(
    public readonly code:
      | "FORBIDDEN"
      | "NOT_FOUND"
      | "VALIDATION_ERROR"
      | "CONFLICT"
      | "UNAVAILABLE",
    message: string
  ) {
    super(message);
    this.name = "AdminCatalogError";
  }
}

function assertCatalogWrite(session: AuthorizedAdminSession) {
  if (!hasAdminPermission(session.staffRole, "catalog_write")) {
    throw new AdminCatalogError(
      "FORBIDDEN",
      "Only Owner or Catalog Manager can modify catalog records."
    );
  }
}

function assertCatalogRead(session: AuthorizedAdminSession) {
  if (!hasAdminPermission(session.staffRole, "catalog_read")) {
    throw new AdminCatalogError("FORBIDDEN", "Catalog read access denied.");
  }
}

export async function listAdminCategories(
  session: AuthorizedAdminSession
): Promise<AdminCategoryDTO[]> {
  assertCatalogRead(session);
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("categories")
    .select("id, slug, name, description, display_order, active, updated_at")
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw new AdminCatalogError("UNAVAILABLE", "Unable to load categories.");
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    displayOrder: row.display_order,
    active: row.active,
    updatedAt: row.updated_at,
  }));
}

export async function upsertAdminCategory(
  session: AuthorizedAdminSession,
  categoryId: string | null,
  rawInput: unknown
): Promise<AdminCategoryDTO> {
  assertCatalogWrite(session);
  const input = categoryUpsertSchema.parse(rawInput);
  const supabase = await createSupabaseServerClient();

  if (categoryId) {
    const { data, error } = await supabase
      .from("categories")
      .update({
        name: input.name,
        slug: input.slug,
        description: input.description,
        display_order: input.displayOrder,
        active: input.active,
      })
      .eq("id", categoryId)
      .select("id, slug, name, description, display_order, active, updated_at")
      .maybeSingle();

    if (error) {
      throw new AdminCatalogError("CONFLICT", error.message);
    }
    if (!data) {
      throw new AdminCatalogError("NOT_FOUND", "Category not found.");
    }

    await recordAdminAuditEvent({
      session,
      action: "category.updated",
      targetType: "categories",
      targetId: data.id,
      summary: { slug: data.slug, active: data.active },
    });

    return {
      id: data.id,
      slug: data.slug,
      name: data.name,
      description: data.description,
      displayOrder: data.display_order,
      active: data.active,
      updatedAt: data.updated_at,
    };
  }

  const { data, error } = await supabase
    .from("categories")
    .insert({
      name: input.name,
      slug: input.slug,
      description: input.description,
      display_order: input.displayOrder,
      active: input.active,
    })
    .select("id, slug, name, description, display_order, active, updated_at")
    .single();

  if (error || !data) {
    throw new AdminCatalogError(
      "CONFLICT",
      error?.message ?? "Unable to create category."
    );
  }

  await recordAdminAuditEvent({
    session,
    action: "category.created",
    targetType: "categories",
    targetId: data.id,
    summary: { slug: data.slug, active: data.active },
  });

  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    description: data.description,
    displayOrder: data.display_order,
    active: data.active,
    updatedAt: data.updated_at,
  };
}

export async function setAdminCategoryActive(
  session: AuthorizedAdminSession,
  categoryId: string,
  active: boolean
): Promise<AdminCategoryDTO> {
  assertCatalogWrite(session);
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("categories")
    .update({ active })
    .eq("id", categoryId)
    .select("id, slug, name, description, display_order, active, updated_at")
    .maybeSingle();

  if (error) {
    throw new AdminCatalogError("UNAVAILABLE", "Unable to update category status.");
  }
  if (!data) {
    throw new AdminCatalogError("NOT_FOUND", "Category not found.");
  }

  await recordAdminAuditEvent({
    session,
    action: active ? "category.restored" : "category.archived",
    targetType: "categories",
    targetId: data.id,
    summary: { slug: data.slug, active: data.active },
  });

  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    description: data.description,
    displayOrder: data.display_order,
    active: data.active,
    updatedAt: data.updated_at,
  };
}

export async function listAdminProducts(
  session: AuthorizedAdminSession,
  rawQuery: Record<string, unknown>,
  preloadedCategories?: AdminCategoryDTO[]
): Promise<{
  items: AdminProductSummaryDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  assertCatalogRead(session);
  const filters = adminCatalogListQuerySchema.parse(rawQuery);
  const supabase = await createSupabaseServerClient();

  const categories = preloadedCategories ?? (await listAdminCategories(session));
  const catNameById = new Map(categories.map((c) => [c.id, c.name]));

  let query = supabase
    .from("products")
    .select(
      "id, category_id, slug, sku, title, mrp_paise, price_paise, status, claims_approved, updated_at",
      { count: "exact" }
    );

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }
  if (filters.categoryId) {
    query = query.eq("category_id", filters.categoryId);
  }
  if (filters.q) {
    query = query.or(
      `title.ilike.%${filters.q}%,sku.ilike.%${filters.q}%,slug.ilike.%${filters.q}%`
    );
  }

  const from = (filters.page - 1) * filters.pageSize;
  const to = from + filters.pageSize - 1;

  const { data, count, error } = await query
    .order("updated_at", { ascending: false })
    .range(from, to);

  if (error) {
    throw new AdminCatalogError("UNAVAILABLE", "Unable to load products.");
  }

  const total = count ?? (data ?? []).length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / filters.pageSize);

  return {
    items: (data ?? []).map((row) => ({
      id: row.id,
      categoryId: row.category_id,
      categoryName: row.category_id ? catNameById.get(row.category_id) ?? null : null,
      slug: row.slug,
      sku: row.sku,
      title: row.title,
      mrpPaise: row.mrp_paise,
      pricePaise: row.price_paise,
      status: row.status,
      claimsApproved: row.claims_approved,
      updatedAt: row.updated_at,
    })),
    total,
    page: filters.page,
    pageSize: filters.pageSize,
    totalPages,
  };
}

export async function getAdminProductDetail(
  session: AuthorizedAdminSession,
  productId: string
): Promise<AdminProductDetailDTO | null> {
  assertCatalogRead(session);
  const supabase = await createSupabaseServerClient();

  const { data: product, error } = await supabase
    .from("products")
    .select(
      "id, category_id, slug, sku, title, description, material_disclosure, plating_disclosure, care_instructions, claims_approved, mrp_paise, price_paise, status, featured_rank, occasion, primary_color, badge_label, weight_grams, dimensions_text, seo_title, seo_description, sparkle_video_url, updated_at"
    )
    .eq("id", productId)
    .maybeSingle();

  if (error) {
    throw new AdminCatalogError("UNAVAILABLE", "Unable to load product.");
  }
  if (!product) {
    return null;
  }

  const [{ data: category }, { data: variants }, { data: images }] =
    await Promise.all([
      product.category_id
        ? supabase
            .from("categories")
            .select("name")
            .eq("id", product.category_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from("product_variants")
        .select("id, sku, size_label, color_label, price_override_paise, active")
        .eq("product_id", product.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("product_images")
        .select(
          "id, cloudinary_public_id, secure_url, alt_text, sort_order, role, width, height, variant_id"
        )
        .eq("product_id", product.id)
        .order("sort_order", { ascending: true }),
    ]);

  const variantIds = (variants ?? []).map((v) => v.id);
  const stockMap = new Map<string, { stock: number; reserved: number }>();
  if (variantIds.length > 0) {
    const { data: invRows } = await supabase
      .from("product_inventory")
      .select("variant_id, stock_quantity, reserved_quantity")
      .in("variant_id", variantIds);

    for (const inv of invRows ?? []) {
      stockMap.set(inv.variant_id, {
        stock: inv.stock_quantity,
        reserved: inv.reserved_quantity,
      });
    }
  }

  return {
    id: product.id,
    categoryId: product.category_id,
    categoryName: category?.name ?? null,
    slug: product.slug,
    sku: product.sku,
    title: product.title,
    description: product.description,
    materialDisclosure: product.material_disclosure,
    platingDisclosure: product.plating_disclosure,
    careInstructions: product.care_instructions,
    claimsApproved: product.claims_approved,
    mrpPaise: product.mrp_paise,
    pricePaise: product.price_paise,
    status: product.status,
    featuredRank: product.featured_rank,
    occasion: product.occasion,
    primaryColor: product.primary_color,
    badgeLabel: product.badge_label,
    weightGrams: product.weight_grams,
    dimensionsText: product.dimensions_text,
    seoTitle: product.seo_title,
    seoDescription: product.seo_description,
    sparkleVideoUrl: product.sparkle_video_url,
    updatedAt: product.updated_at,
    variants: (variants ?? []).map((v) => ({
      id: v.id,
      sku: v.sku,
      sizeLabel: v.size_label,
      colorLabel: v.color_label,
      priceOverridePaise: v.price_override_paise,
      active: v.active,
      stockQuantity: stockMap.get(v.id)?.stock ?? 0,
      reservedQuantity: stockMap.get(v.id)?.reserved ?? 0,
    })),
    images: (images ?? []).map((img) => ({
      id: img.id,
      cloudinaryPublicId: img.cloudinary_public_id,
      secureUrl: img.secure_url,
      altText: img.alt_text,
      sortOrder: img.sort_order,
      role: img.role,
      width: img.width,
      height: img.height,
      variantId: img.variant_id,
    })),
  };
}

export async function upsertAdminProduct(
  session: AuthorizedAdminSession,
  productId: string | null,
  rawInput: unknown
): Promise<AdminProductDetailDTO> {
  assertCatalogWrite(session);
  const input = productUpsertSchema.parse(rawInput);
  const supabase = await createSupabaseServerClient();

  let activeVariantCount = 0;
  let imageCount = 0;

  if (productId) {
    const existing = await getAdminProductDetail(session, productId);
    if (!existing) {
      throw new AdminCatalogError("NOT_FOUND", "Product not found.");
    }
    activeVariantCount = existing.variants.filter((v) => v.active).length;
    imageCount = existing.images.length;
  }

  if (input.status === "active") {
    const readiness = validateProductPublishReadiness({
      categoryId: input.categoryId,
      mrpPaise: input.mrpPaise,
      pricePaise: input.pricePaise,
      title: input.title,
      description: input.description,
      materialDisclosure: input.materialDisclosure,
      platingDisclosure: input.platingDisclosure,
      careInstructions: input.careInstructions,
      claimsApproved: input.claimsApproved,
      activeVariantCount,
      imageCount,
    });

    if (!readiness.ok) {
      throw new AdminCatalogError(
        "VALIDATION_ERROR",
        readiness.reasons.join(" ")
      );
    }
  }

  const rowPayload = {
    category_id: input.categoryId,
    slug: input.slug,
    sku: input.sku,
    title: input.title,
    description: input.description,
    material_disclosure: input.materialDisclosure,
    plating_disclosure: input.platingDisclosure,
    care_instructions: input.careInstructions,
    claims_approved: input.claimsApproved,
    mrp_paise: input.mrpPaise,
    price_paise: input.pricePaise,
    status: input.status,
    featured_rank: input.featuredRank,
    occasion: input.occasion,
    primary_color: input.primaryColor,
    badge_label: input.badgeLabel,
    weight_grams: input.weightGrams,
    dimensions_text: input.dimensionsText,
    seo_title: input.seoTitle,
    seo_description: input.seoDescription,
    sparkle_video_url: input.sparkleVideoUrl,
  };

  if (productId) {
    const { error } = await supabase
      .from("products")
      .update(rowPayload)
      .eq("id", productId);

    if (error) {
      throw new AdminCatalogError("CONFLICT", error.message);
    }

    await recordAdminAuditEvent({
      session,
      action:
        input.status === "active"
          ? "product.published"
          : input.status === "archived"
          ? "product.archived"
          : "product.updated",
      targetType: "products",
      targetId: productId,
      summary: { sku: input.sku, status: input.status },
    });

    const updated = await getAdminProductDetail(session, productId);
    if (!updated) {
      throw new AdminCatalogError("NOT_FOUND", "Product not found.");
    }
    return updated;
  }

  const { data: created, error } = await supabase
    .from("products")
    .insert(rowPayload)
    .select("id")
    .single();

  if (error || !created) {
    throw new AdminCatalogError(
      "CONFLICT",
      error?.message ?? "Unable to create product."
    );
  }

  await recordAdminAuditEvent({
    session,
    action: "product.created",
    targetType: "products",
    targetId: created.id,
    summary: { sku: input.sku, status: input.status },
  });

  const detail = await getAdminProductDetail(session, created.id);
  if (!detail) {
    throw new AdminCatalogError("NOT_FOUND", "Product not found.");
  }
  return detail;
}

export async function transitionAdminProductStatus(
  session: AuthorizedAdminSession,
  productId: string,
  targetStatus: CatalogStatus
): Promise<AdminProductDetailDTO> {
  assertCatalogWrite(session);
  const existing = await getAdminProductDetail(session, productId);
  if (!existing) {
    throw new AdminCatalogError("NOT_FOUND", "Product not found.");
  }

  if (existing.status === targetStatus) {
    return existing;
  }

  if (targetStatus === "active") {
    const readiness = validateProductPublishReadiness({
      categoryId: existing.categoryId,
      mrpPaise: existing.mrpPaise,
      pricePaise: existing.pricePaise,
      title: existing.title,
      description: existing.description,
      materialDisclosure: existing.materialDisclosure,
      platingDisclosure: existing.platingDisclosure,
      careInstructions: existing.careInstructions,
      claimsApproved: existing.claimsApproved,
      activeVariantCount: existing.variants.filter((v) => v.active).length,
      imageCount: existing.images.length,
    });

    if (!readiness.ok) {
      throw new AdminCatalogError(
        "VALIDATION_ERROR",
        readiness.reasons.join(" ")
      );
    }
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("products")
    .update({ status: targetStatus })
    .eq("id", productId);

  if (error) {
    throw new AdminCatalogError("UNAVAILABLE", "Unable to change product status.");
  }

  await recordAdminAuditEvent({
    session,
    action: `product.status_${targetStatus}`,
    targetType: "products",
    targetId: productId,
    summary: {
      sku: existing.sku,
      previousStatus: existing.status,
      nextStatus: targetStatus,
    },
  });

  const updated = await getAdminProductDetail(session, productId);
  if (!updated) {
    throw new AdminCatalogError("NOT_FOUND", "Product not found.");
  }
  return updated;
}

export async function createOrUpdateAdminVariant(
  session: AuthorizedAdminSession,
  productId: string,
  variantId: string | null,
  rawInput: unknown
): Promise<void> {
  assertCatalogWrite(session);
  const input = variantUpsertSchema.parse(rawInput);
  const supabase = await createSupabaseServerClient();

  if (variantId) {
    const { data, error } = await supabase
      .from("product_variants")
      .update({
        sku: input.sku,
        size_label: input.sizeLabel,
        color_label: input.colorLabel,
        price_override_paise: input.priceOverridePaise,
        active: input.active,
      })
      .eq("id", variantId)
      .eq("product_id", productId)
      .select("id")
      .maybeSingle();

    if (error) {
      throw new AdminCatalogError("CONFLICT", error.message);
    }
    if (!data) {
      throw new AdminCatalogError("NOT_FOUND", "Variant not found.");
    }

    await recordAdminAuditEvent({
      session,
      action: "variant.updated",
      targetType: "product_variants",
      targetId: variantId,
      summary: { productId, sku: input.sku, active: input.active },
    });
    return;
  }

  const { data: created, error } = await supabase
    .from("product_variants")
    .insert({
      product_id: productId,
      sku: input.sku,
      size_label: input.sizeLabel,
      color_label: input.colorLabel,
      price_override_paise: input.priceOverridePaise,
      active: input.active,
    })
    .select("id")
    .single();

  if (error || !created) {
    throw new AdminCatalogError(
      "CONFLICT",
      error?.message ?? "Unable to create variant."
    );
  }

  if (hasAdminPermission(session.staffRole, "inventory_adjust")) {
    await supabase.from("product_inventory").upsert(
      {
        variant_id: created.id,
        stock_quantity: input.initialStockQuantity,
        reserved_quantity: 0,
      },
      { onConflict: "variant_id" }
    );
  }

  await recordAdminAuditEvent({
    session,
    action: "variant.created",
    targetType: "product_variants",
    targetId: created.id,
    summary: { productId, sku: input.sku },
  });
}

export async function attachAdminProductImage(
  session: AuthorizedAdminSession,
  productId: string,
  rawInput: unknown
): Promise<void> {
  assertCatalogWrite(session);
  const input = productImageAttachSchema.parse(rawInput);

  const cloudEnv = getCloudinaryServerEnv();
  const expectedFolderPrefix = cloudEnv
    ? sanitizeUploadFolder(cloudEnv.uploadFolder)
    : undefined;

  const assetCheck = validateReturnedCloudinaryAsset({
    cloudinaryPublicId: input.cloudinaryPublicId,
    secureUrl: input.secureUrl,
    width: input.width,
    height: input.height,
    bytes: input.bytes,
    expectedFolderPrefix,
    expectedCloudName: cloudEnv?.cloudName,
  });

  if (!assetCheck.ok) {
    throw new AdminCatalogError("VALIDATION_ERROR", assetCheck.reason);
  }

  const supabase = await createSupabaseServerClient();

  if (input.role === "cutout") {
    // Keep at most one active try-on cutout row per product
    await supabase
      .from("product_images")
      .delete()
      .eq("product_id", productId)
      .eq("role", "cutout");
  }

  const { data: existingImages } = await supabase
    .from("product_images")
    .select("sort_order")
    .eq("product_id", productId)
    .order("sort_order", { ascending: false })
    .limit(1);

  const nextSortOrder = ((existingImages?.[0]?.sort_order ?? -1) + 1);

  const { data: inserted, error } = await supabase
    .from("product_images")
    .insert({
      product_id: productId,
      variant_id: input.variantId,
      cloudinary_public_id: input.cloudinaryPublicId,
      secure_url: input.secureUrl,
      alt_text: input.altText,
      role: input.role,
      width: input.width,
      height: input.height,
      sort_order: nextSortOrder,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    throw new AdminCatalogError(
      "UNAVAILABLE",
      error?.message ?? "Unable to attach image."
    );
  }

  await recordAdminAuditEvent({
    session,
    action: "product.image_attached",
    targetType: "product_images",
    targetId: inserted.id,
    summary: { productId, role: input.role },
  });
}

export async function reorderAdminProductImages(
  session: AuthorizedAdminSession,
  productId: string,
  rawInput: unknown
): Promise<void> {
  assertCatalogWrite(session);
  const { imageIds } = productImageReorderSchema.parse(rawInput);
  const supabase = await createSupabaseServerClient();

  for (let index = 0; index < imageIds.length; index++) {
    const imageId = imageIds[index];
    if (!imageId) continue;

    const { error } = await supabase
      .from("product_images")
      .update({
        sort_order: index,
        role: index === 0 ? "hero" : "detail",
      })
      .eq("id", imageId)
      .eq("product_id", productId)
      .neq("role", "cutout");

    if (error) {
      throw new AdminCatalogError("UNAVAILABLE", "Unable to reorder images.");
    }
  }

  await recordAdminAuditEvent({
    session,
    action: "product.images_reordered",
    targetType: "products",
    targetId: productId,
    summary: { count: imageIds.length },
  });
}

export async function deleteAdminProductImage(
  session: AuthorizedAdminSession,
  productId: string,
  imageId: string
): Promise<void> {
  assertCatalogWrite(session);
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("product_images")
    .delete()
    .eq("id", imageId)
    .eq("product_id", productId)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new AdminCatalogError("UNAVAILABLE", "Unable to remove image.");
  }
  if (!data) {
    throw new AdminCatalogError("NOT_FOUND", "Image not found.");
  }

  await recordAdminAuditEvent({
    session,
    action: "product.image_removed",
    targetType: "product_images",
    targetId: imageId,
    summary: { productId },
  });
}
