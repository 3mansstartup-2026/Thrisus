import "server-only";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  mapCategoryRowToDTO,
  mapProductToCardDTO,
  mapProductToDetailDTO,
  type RawCategoryRow,
  type RawProductImageRow,
  type RawProductRow,
  type RawProductVariantRow,
} from "./mappers.ts";
import {
  catalogQuerySchema,
  productSlugSchema,
  type CatalogQueryInput,
} from "./schemas.ts";
import type {
  CatalogListResponseDTO,
  PublicCategoryDTO,
  PublicProductDetailDTO,
} from "./types.ts";

const PUBLIC_CATEGORY_SELECT =
  "id, slug, name, description, image_url, display_order";

const PUBLIC_PRODUCT_SELECT = [
  "id",
  "category_id",
  "slug",
  "sku",
  "title",
  "description",
  "material_disclosure",
  "plating_disclosure",
  "care_instructions",
  "mrp_paise",
  "price_paise",
  "currency",
  "badge_label",
  "occasion",
  "primary_color",
  "weight_grams",
  "dimensions_text",
  "sparkle_video_url",
].join(", ");

const PUBLIC_IMAGE_SELECT =
  "id, product_id, variant_id, cloudinary_public_id, secure_url, alt_text, sort_order, role, width, height";

const PUBLIC_VARIANT_SELECT =
  "id, product_id, sku, size_label, color_label, price_override_paise, active";

export class CatalogUnavailableError extends Error {
  constructor(message = "Catalog service is unavailable.") {
    super(message);
    this.name = "CatalogUnavailableError";
  }
}

async function fetchAvailabilityMap(
  variantIds: readonly string[]
): Promise<Map<string, boolean>> {
  const availability = new Map<string, boolean>();
  if (variantIds.length === 0) {
    return availability;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("published_variant_availability")
    .select("variant_id, in_stock")
    .in("variant_id", [...variantIds]);

  if (error) {
    throw new CatalogUnavailableError("Unable to load variant availability.");
  }

  for (const row of data ?? []) {
    availability.set(row.variant_id, Boolean(row.in_stock));
  }

  return availability;
}

export async function listPublishedCategories(): Promise<PublicCategoryDTO[]> {
  if (!hasPublicSupabaseEnv()) {
    throw new CatalogUnavailableError();
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("categories")
    .select(PUBLIC_CATEGORY_SELECT)
    .eq("active", true)
    .order("display_order", { ascending: true });

  if (error) {
    throw new CatalogUnavailableError("Unable to load categories.");
  }

  return ((data ?? []) as unknown as RawCategoryRow[]).map(mapCategoryRowToDTO);
}

function emptyCatalogResponse(
  filters: CatalogQueryInput,
  categories: PublicCategoryDTO[]
): CatalogListResponseDTO {
  return {
    items: [],
    categories,
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPrevPage: filters.page > 1,
    },
    appliedFilters: {
      category: filters.category ?? null,
      q: filters.q ?? null,
      occasion: filters.occasion ?? null,
      color: filters.color ?? null,
      minPricePaise: filters.minPricePaise ?? null,
      maxPricePaise: filters.maxPricePaise ?? null,
      inStock: filters.inStock ?? null,
      badge: filters.badge ?? null,
      sort: filters.sort,
    },
  };
}

export async function listPublishedCatalog(
  rawQuery: Record<string, unknown>
): Promise<CatalogListResponseDTO> {
  const parsed = catalogQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw parsed.error;
  }

  if (!hasPublicSupabaseEnv()) {
    throw new CatalogUnavailableError();
  }

  const filters = parsed.data;
  const supabase = await createSupabaseServerClient();

  const buildProductsQuery = (selectedCategoryId: string | null, inStockProductIds: string[] | null) => {
    let query = supabase
      .from("products")
      .select(PUBLIC_PRODUCT_SELECT, { count: "exact" })
      .eq("status", "active");

    if (selectedCategoryId) {
      query = query.eq("category_id", selectedCategoryId);
    }
    if (filters.occasion) {
      query = query.eq("occasion", filters.occasion);
    }
    if (filters.color) {
      query = query.ilike("primary_color", filters.color);
    }
    if (filters.badge) {
      query = query.eq("badge_label", filters.badge);
    }
    if (filters.minPricePaise !== undefined) {
      query = query.gte("price_paise", filters.minPricePaise);
    }
    if (filters.maxPricePaise !== undefined) {
      query = query.lte("price_paise", filters.maxPricePaise);
    }
    if (filters.q) {
      query = query.or(
        `title.ilike.%${filters.q}%,description.ilike.%${filters.q}%`
      );
    }
    if (filters.inStock === true && inStockProductIds) {
      query = query.in("id", inStockProductIds);
    } else if (
      filters.inStock === false &&
      inStockProductIds &&
      inStockProductIds.length > 0
    ) {
      query = query.not("id", "in", `(${inStockProductIds.join(",")})`);
    }

    switch (filters.sort) {
      case "newest":
        query = query
          .order("created_at", { ascending: false })
          .order("id", { ascending: false });
        break;
      case "price_asc":
        query = query
          .order("price_paise", { ascending: true })
          .order("id", { ascending: true });
        break;
      case "price_desc":
        query = query
          .order("price_paise", { ascending: false })
          .order("id", { ascending: false });
        break;
      case "featured":
      default:
        query = query
          .order("featured_rank", { ascending: true, nullsFirst: false })
          .order("created_at", { ascending: false })
          .order("id", { ascending: false });
        break;
    }

    const from = (filters.page - 1) * filters.pageSize;
    const to = from + filters.pageSize - 1;
    return query.range(from, to);
  };

  let catRows: unknown[] | null = null;
  let catError: unknown = null;
  let productRows: unknown[] | null = null;
  let count: number | null = null;
  let prodError: unknown = null;

  if (!filters.category && filters.inStock === undefined) {
    // Run independent category and product queries concurrently when neither
    // category slug resolution nor stock-availability prefiltering is needed.
    const [catResult, prodResult] = await Promise.all([
      supabase
        .from("categories")
        .select(PUBLIC_CATEGORY_SELECT)
        .eq("active", true)
        .order("display_order", { ascending: true }),
      buildProductsQuery(null, null),
    ]);
    catRows = catResult.data as unknown[] | null;
    catError = catResult.error;
    productRows = prodResult.data as unknown[] | null;
    count = prodResult.count;
    prodError = prodResult.error;
  } else {
    const catResult = await supabase
      .from("categories")
      .select(PUBLIC_CATEGORY_SELECT)
      .eq("active", true)
      .order("display_order", { ascending: true });
    catRows = catResult.data as unknown[] | null;
    catError = catResult.error;
  }

  if (catError) {
    throw new CatalogUnavailableError("Unable to load catalog categories.");
  }

  const rawCategories = (catRows ?? []) as unknown as RawCategoryRow[];
  const categories = rawCategories.map(mapCategoryRowToDTO);
  const categoryById = new Map(rawCategories.map((cat) => [cat.id, cat]));

  if (filters.category || filters.inStock !== undefined) {
    let selectedCategoryId: string | null = null;
    if (filters.category) {
      const matched = rawCategories.find((cat) => cat.slug === filters.category);
      if (!matched) {
        return emptyCatalogResponse(filters, categories);
      }
      selectedCategoryId = matched.id;
    }

    // If caller requests inStock=true/false, resolve eligible product IDs first so
    // pagination totals remain accurate without loading the entire catalog.
    let inStockProductIds: string[] | null = null;
    if (filters.inStock !== undefined) {
      const { data: availRows, error: availError } = await supabase
        .from("published_variant_availability")
        .select("variant_id, in_stock")
        .eq("in_stock", true);

      if (availError) {
        throw new CatalogUnavailableError("Unable to filter by availability.");
      }

      const inStockVariantIds = (availRows ?? []).map((row) => row.variant_id);
      if (inStockVariantIds.length === 0) {
        if (filters.inStock) {
          return emptyCatalogResponse(filters, categories);
        }
        inStockProductIds = [];
      } else {
        const { data: variantProducts, error: vpError } = await supabase
          .from("product_variants")
          .select("product_id")
          .in("id", inStockVariantIds)
          .eq("active", true);

        if (vpError) {
          throw new CatalogUnavailableError("Unable to resolve variant availability.");
        }

        inStockProductIds = Array.from(
          new Set((variantProducts ?? []).map((row) => row.product_id))
        );

        if (filters.inStock && inStockProductIds.length === 0) {
          return emptyCatalogResponse(filters, categories);
        }
      }
    }

    const prodResult = await buildProductsQuery(
      selectedCategoryId,
      inStockProductIds
    );
    productRows = prodResult.data as unknown[] | null;
    count = prodResult.count;
    prodError = prodResult.error;
  }

  if (prodError) {
    throw new CatalogUnavailableError("Unable to load catalog products.");
  }

  const products = (productRows ?? []) as unknown as RawProductRow[];
  const total = count ?? products.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / filters.pageSize);

  if (products.length === 0) {
    return {
      ...emptyCatalogResponse(filters, categories),
      pagination: {
        page: filters.page,
        pageSize: filters.pageSize,
        total,
        totalPages,
        hasNextPage: filters.page < totalPages,
        hasPrevPage: filters.page > 1,
      },
    };
  }

  const productIds = products.map((p) => p.id);

  const [{ data: imageRows, error: imgError }, { data: variantRows, error: varError }] =
    await Promise.all([
      supabase
        .from("product_images")
        .select(PUBLIC_IMAGE_SELECT)
        .in("product_id", productIds)
        .order("sort_order", { ascending: true }),
      supabase
        .from("product_variants")
        .select(PUBLIC_VARIANT_SELECT)
        .in("product_id", productIds)
        .eq("active", true),
    ]);

  if (imgError || varError) {
    throw new CatalogUnavailableError("Unable to load product media or variants.");
  }

  const images = (imageRows ?? []) as unknown as RawProductImageRow[];
  const variants = (variantRows ?? []) as unknown as RawProductVariantRow[];
  const availabilityByVariantId = await fetchAvailabilityMap(
    variants.map((v) => v.id)
  );

  const imagesByProduct = new Map<string, RawProductImageRow[]>();
  for (const img of images) {
    const list = imagesByProduct.get(img.product_id) ?? [];
    list.push(img);
    imagesByProduct.set(img.product_id, list);
  }

  const variantsByProduct = new Map<string, RawProductVariantRow[]>();
  for (const variant of variants) {
    const list = variantsByProduct.get(variant.product_id) ?? [];
    list.push(variant);
    variantsByProduct.set(variant.product_id, list);
  }

  const items = products.map((product) =>
    mapProductToCardDTO({
      product,
      category: product.category_id
        ? categoryById.get(product.category_id) ?? null
        : null,
      images: imagesByProduct.get(product.id) ?? [],
      variants: variantsByProduct.get(product.id) ?? [],
      availabilityByVariantId,
    })
  );

  return {
    items,
    categories,
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      total,
      totalPages,
      hasNextPage: filters.page < totalPages,
      hasPrevPage: filters.page > 1,
    },
    appliedFilters: {
      category: filters.category ?? null,
      q: filters.q ?? null,
      occasion: filters.occasion ?? null,
      color: filters.color ?? null,
      minPricePaise: filters.minPricePaise ?? null,
      maxPricePaise: filters.maxPricePaise ?? null,
      inStock: filters.inStock ?? null,
      badge: filters.badge ?? null,
      sort: filters.sort,
    },
  };
}

export async function getPublishedProductBySlug(
  rawSlug: string
): Promise<PublicProductDetailDTO | null> {
  const parsed = productSlugSchema.safeParse(rawSlug);
  if (!parsed.success) {
    throw parsed.error;
  }

  if (!hasPublicSupabaseEnv()) {
    throw new CatalogUnavailableError();
  }

  const supabase = await createSupabaseServerClient();
  const { data: productRow, error: prodError } = await supabase
    .from("products")
    .select(PUBLIC_PRODUCT_SELECT)
    .eq("slug", parsed.data)
    .eq("status", "active")
    .maybeSingle();

  if (prodError) {
    throw new CatalogUnavailableError("Unable to load product.");
  }

  if (!productRow) {
    return null;
  }

  const product = productRow as unknown as RawProductRow;

  const [
    { data: categoryRow },
    { data: imageRows, error: imgError },
    { data: variantRows, error: varError },
  ] = await Promise.all([
    product.category_id
      ? supabase
          .from("categories")
          .select(PUBLIC_CATEGORY_SELECT)
          .eq("id", product.category_id)
          .eq("active", true)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("product_images")
      .select(PUBLIC_IMAGE_SELECT)
      .eq("product_id", product.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("product_variants")
      .select(PUBLIC_VARIANT_SELECT)
      .eq("product_id", product.id)
      .eq("active", true),
  ]);

  if (imgError || varError) {
    throw new CatalogUnavailableError("Unable to load product details.");
  }

  const variants = (variantRows ?? []) as unknown as RawProductVariantRow[];
  const availabilityByVariantId = await fetchAvailabilityMap(
    variants.map((v) => v.id)
  );

  return mapProductToDetailDTO({
    product,
    category: (categoryRow as unknown as RawCategoryRow | null) ?? null,
    images: (imageRows ?? []) as unknown as RawProductImageRow[],
    variants,
    availabilityByVariantId,
  });
}

export async function getHomeSparkleReelProducts(): Promise<
  import("./types").PublicProductCardDTO[]
> {
  if (!hasPublicSupabaseEnv()) {
    return [];
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: rows, error } = await supabase
      .from("products")
      .select(PUBLIC_PRODUCT_SELECT)
      .eq("status", "active")
      .not("sparkle_video_url", "is", null)
      .order("updated_at", { ascending: false })
      .limit(4);

    if (error || !rows || rows.length === 0) {
      return [];
    }

    const products = rows as unknown as RawProductRow[];
    const productIds = products.map((p) => p.id);

    const [categories, { data: imageRows }, { data: variantRows }] =
      await Promise.all([
        listPublishedCategories().catch(() => [] as PublicCategoryDTO[]),
        supabase
          .from("product_images")
          .select(PUBLIC_IMAGE_SELECT)
          .in("product_id", productIds)
          .order("sort_order", { ascending: true }),
        supabase
          .from("product_variants")
          .select(PUBLIC_VARIANT_SELECT)
          .in("product_id", productIds)
          .eq("active", true),
      ]);

    const rawCategoriesById = new Map<string, RawCategoryRow>();
    for (const c of categories) {
      rawCategoriesById.set(c.id, {
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        image_url: c.imageUrl,
        display_order: c.displayOrder,
      });
    }

    const variants = (variantRows ?? []) as unknown as RawProductVariantRow[];
    const availabilityByVariantId = await fetchAvailabilityMap(
      variants.map((v) => v.id)
    ).catch(() => new Map<string, boolean>());

    const imagesByProduct = new Map<string, RawProductImageRow[]>();
    for (const img of (imageRows ?? []) as unknown as RawProductImageRow[]) {
      const list = imagesByProduct.get(img.product_id) ?? [];
      list.push(img);
      imagesByProduct.set(img.product_id, list);
    }

    const variantsByProduct = new Map<string, RawProductVariantRow[]>();
    for (const v of variants) {
      const list = variantsByProduct.get(v.product_id) ?? [];
      list.push(v);
      variantsByProduct.set(v.product_id, list);
    }

    return products.map((product) =>
      mapProductToCardDTO({
        product,
        category: product.category_id
          ? rawCategoriesById.get(product.category_id) ?? null
          : null,
        images: imagesByProduct.get(product.id) ?? [],
        variants: variantsByProduct.get(product.id) ?? [],
        availabilityByVariantId,
      })
    );
  } catch {
    return [];
  }
}

export async function listActiveStorefrontOffers(): Promise<
  import("./types").PublicOfferDTO[]
> {
  const FALLBACK_OFFERS: import("./types").PublicOfferDTO[] = [
    {
      code: "UPI5",
      title: "Prepaid UPI 5% Booster",
      discountType: "percent",
      discountValue: 5,
      maxDiscountPaise: 50000,
      minOrderPaise: 99900,
      paymentScope: "PREPAID_ONLY",
      firstOrderOnly: false,
    },
    {
      code: "ROYAL500",
      title: "Bridal Flat ₹500 Off",
      discountType: "flat_paise",
      discountValue: 50000,
      maxDiscountPaise: 50000,
      minOrderPaise: 349900,
      paymentScope: "ALL",
      firstOrderOnly: false,
    },
    {
      code: "FIRST10",
      title: "First Order Royal Welcome",
      discountType: "percent",
      discountValue: 10,
      maxDiscountPaise: 40000,
      minOrderPaise: 0,
      paymentScope: "ALL",
      firstOrderOnly: true,
    },
  ];

  if (!hasPublicSupabaseEnv()) {
    return FALLBACK_OFFERS;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("coupons")
      .select(
        "code, title, discount_type, discount_value, max_discount_paise, min_order_paise, payment_scope, first_order_only, starts_at, ends_at"
      )
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(8);

    if (error || !data || data.length === 0) {
      return FALLBACK_OFFERS;
    }

    const nowMs = Date.now();
    const active = data.filter((c) => {
      if (c.starts_at && Date.parse(c.starts_at) > nowMs) return false;
      if (c.ends_at && Date.parse(c.ends_at) < nowMs) return false;
      return true;
    });

    if (active.length === 0) {
      return FALLBACK_OFFERS;
    }

    return active.slice(0, 4).map((c) => ({
      code: c.code,
      title: c.title,
      discountType: c.discount_type === "flat_paise" ? "flat_paise" : "percent",
      discountValue: c.discount_value,
      maxDiscountPaise: c.max_discount_paise,
      minOrderPaise: c.min_order_paise,
      paymentScope: c.payment_scope === "PREPAID_ONLY" ? "PREPAID_ONLY" : "ALL",
      firstOrderOnly: Boolean(c.first_order_only),
    }));
  } catch {
    return FALLBACK_OFFERS;
  }
}

export async function getActiveAnnouncementPromoMessage(): Promise<
  string | undefined
> {
  if (!hasPublicSupabaseEnv()) {
    return undefined;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("coupons")
      .select("code, title, discount_type, discount_value, starts_at, ends_at")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(10);

    if (error || !data || data.length === 0) {
      return undefined;
    }

    const nowMs = Date.now();
    const activeCoupon = data.find((c) => {
      if (c.starts_at && Date.parse(c.starts_at) > nowMs) return false;
      if (c.ends_at && Date.parse(c.ends_at) < nowMs) return false;
      return true;
    });

    if (!activeCoupon) {
      return undefined;
    }

    const benefit =
      activeCoupon.discount_type === "percent"
        ? `${activeCoupon.discount_value}% OFF`
        : `₹${Math.round(activeCoupon.discount_value / 100)} OFF`;
    return `USE CODE ${activeCoupon.code} FOR ${benefit} • ${activeCoupon.title.toUpperCase()}`;
  } catch {
    return undefined;
  }
}
