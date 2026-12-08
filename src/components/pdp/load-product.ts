import "server-only";
import { productSlugSchema } from "@/lib/catalog/schemas";
import {
  CatalogUnavailableError,
  getPublishedProductBySlug,
} from "@/lib/catalog/service";
import type { PublicProductDetailDTO } from "@/lib/catalog/types";
import { PREVIEW_PRODUCT_DETAILS } from "@/components/pdp/preview-fixtures";

export type LoadedProductResult =
  | { status: "ok"; product: PublicProductDetailDTO; isPreviewFallback: boolean }
  | { status: "invalid_slug" | "not_found" };

/**
 * Server-side product detail loader for `/products/[slug]`.
 * Validates slug format, reads published catalog data via `getPublishedProductBySlug`,
 * and falls back cleanly on `CatalogUnavailableError` to synthetic seed fixtures.
 */
export async function loadProductDetail(
  rawSlug: string
): Promise<LoadedProductResult> {
  const parsed = productSlugSchema.safeParse(rawSlug);
  if (!parsed.success) {
    return { status: "invalid_slug" };
  }

  const slug = parsed.data;

  try {
    const product = await getPublishedProductBySlug(slug);
    if (!product) {
      return { status: "not_found" };
    }
    return { status: "ok", product, isPreviewFallback: false };
  } catch (error) {
    if (error instanceof CatalogUnavailableError) {
      const preview = PREVIEW_PRODUCT_DETAILS[slug] ?? null;
      if (!preview) {
        return { status: "not_found" };
      }
      return { status: "ok", product: preview, isPreviewFallback: true };
    }
    throw error;
  }
}
