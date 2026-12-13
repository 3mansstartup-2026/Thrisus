import "server-only";
import type { AdminProductSummaryDTO } from "@/lib/admin/catalog-service";
import type { AuthorizedAdminSession } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { resolveProductFallbackImage } from "@/lib/catalog/fallback-media";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface AdminCatalogStudioStatsDTO {
  totalPublished: number;
  lowStockVariants: number;
  outOfStockVariants: number;
  draftItems: number;
}

export interface AdminCatalogStudioItemDTO extends AdminProductSummaryDTO {
  skuCount: number;
  totalAvailableStock: number;
  minPricePaise: number;
  maxPricePaise: number;
  thumbnailUrl: string;
  photoCount: number;
  hasSparkleVideo: boolean;
  primaryVariantId: string | null;
  primarySku: string;
}

const EMPTY_STATS: AdminCatalogStudioStatsDTO = {
  totalPublished: 0,
  lowStockVariants: 0,
  outOfStockVariants: 0,
  draftItems: 0,
};

function getSafeAdminClient() {
  if (!hasPublicSupabaseEnv()) return null;
  try {
    return createSupabaseAdminClient();
  } catch {
    return null;
  }
}

export async function getAdminCatalogStudioEnrichment(
  session: AuthorizedAdminSession,
  products: readonly AdminProductSummaryDTO[]
): Promise<{
  stats: AdminCatalogStudioStatsDTO;
  items: AdminCatalogStudioItemDTO[];
}> {
  const canRead = hasAdminPermission(session.staffRole, "catalog_read");
  const supabase = canRead ? getSafeAdminClient() : null;

  const fallbackItems: AdminCatalogStudioItemDTO[] = products.map((p) => ({
    ...p,
    skuCount: 1,
    totalAvailableStock: 0,
    minPricePaise: p.pricePaise,
    maxPricePaise: p.pricePaise,
    thumbnailUrl: resolveProductFallbackImage({
      slug: p.slug,
      categorySlug: "",
      title: p.title,
    }).url,
    photoCount: 0,
    hasSparkleVideo: false,
    primaryVariantId: null,
    primarySku: p.sku,
  }));

  if (!supabase) {
    return { stats: EMPTY_STATS, items: fallbackItems };
  }

  try {
    const productIds = products.map((p) => p.id);

    const [
      activeProdRes,
      draftProdRes,
      allInvRes,
      variantsRes,
      imagesRes,
      sparkleRes,
    ] = await Promise.all([
      supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("status", "active"),
      supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("status", "draft"),
      supabase
        .from("product_inventory")
        .select("stock_quantity, reserved_quantity")
        .limit(1000),
      productIds.length > 0
        ? supabase
            .from("product_variants")
            .select(
              "id, product_id, sku, price_override_paise, product_inventory(stock_quantity, reserved_quantity)"
            )
            .in("product_id", productIds)
        : Promise.resolve({ data: [] }),
      productIds.length > 0
        ? supabase
            .from("product_images")
            .select("product_id, secure_url, sort_order")
            .in("product_id", productIds)
            .order("sort_order", { ascending: true })
        : Promise.resolve({ data: [] }),
      productIds.length > 0
        ? supabase
            .from("products")
            .select("id, sparkle_video_url")
            .in("id", productIds)
        : Promise.resolve({ data: [] }),
    ]);

    let lowStockVariants = 0;
    let outOfStockVariants = 0;
    for (const inv of allInvRes.data ?? []) {
      const avail = Math.max(0, inv.stock_quantity - inv.reserved_quantity);
      if (avail === 0) outOfStockVariants += 1;
      else if (avail <= 5) lowStockVariants += 1;
    }

    const stats: AdminCatalogStudioStatsDTO = {
      totalPublished: activeProdRes.count ?? 0,
      lowStockVariants,
      outOfStockVariants,
      draftItems: draftProdRes.count ?? 0,
    };

    const imageByProduct = new Map<string, string>();
    const photoCountByProduct = new Map<string, number>();
    for (const img of imagesRes.data ?? []) {
      photoCountByProduct.set(
        img.product_id,
        (photoCountByProduct.get(img.product_id) ?? 0) + 1
      );
      if (!imageByProduct.has(img.product_id) && img.secure_url) {
        imageByProduct.set(img.product_id, img.secure_url);
      }
    }

    const sparkleByProduct = new Set<string>();
    for (const row of sparkleRes.data ?? []) {
      if (row.sparkle_video_url && row.sparkle_video_url.trim().length > 0) {
        sparkleByProduct.add(row.id);
      }
    }

    const variantsByProduct = new Map<
      string,
      Array<{
        id: string;
        sku: string;
        priceOverridePaise: number | null;
        availableStock: number;
      }>
    >();

    for (const v of variantsRes.data ?? []) {
      const inv = v.product_inventory as
        | { stock_quantity?: number; reserved_quantity?: number }
        | null;
      const avail = Math.max(
        0,
        (inv?.stock_quantity ?? 0) - (inv?.reserved_quantity ?? 0)
      );
      const list = variantsByProduct.get(v.product_id) ?? [];
      list.push({
        id: v.id,
        sku: v.sku,
        priceOverridePaise: v.price_override_paise,
        availableStock: avail,
      });
      variantsByProduct.set(v.product_id, list);
    }

    const items: AdminCatalogStudioItemDTO[] = products.map((p) => {
      const pVariants = variantsByProduct.get(p.id) ?? [];
      const prices = pVariants.map((v) => v.priceOverridePaise ?? p.pricePaise);
      const minPricePaise = prices.length > 0 ? Math.min(...prices) : p.pricePaise;
      const maxPricePaise = prices.length > 0 ? Math.max(...prices) : p.pricePaise;
      const totalAvailableStock = pVariants.reduce(
        (sum, v) => sum + v.availableStock,
        0
      );
      const primary = pVariants[0] ?? null;

      return {
        ...p,
        skuCount: Math.max(1, pVariants.length),
        totalAvailableStock,
        minPricePaise,
        maxPricePaise,
        thumbnailUrl:
          imageByProduct.get(p.id) ??
          resolveProductFallbackImage({
            slug: p.slug,
            categorySlug: "",
            title: p.title,
          }).url,
        photoCount: photoCountByProduct.get(p.id) ?? 0,
        hasSparkleVideo: sparkleByProduct.has(p.id),
        primaryVariantId: primary?.id ?? null,
        primarySku: primary?.sku ?? p.sku,
      };
    });

    return { stats, items };
  } catch {
    return { stats: EMPTY_STATS, items: fallbackItems };
  }
}
