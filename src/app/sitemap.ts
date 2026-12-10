import type { MetadataRoute } from "next";
import { PREVIEW_CATEGORIES, PREVIEW_PRODUCTS } from "@/components/home/formatters";
import { MAX_CATALOG_PAGE_SIZE } from "@/lib/catalog/schemas";
import { listPublishedCatalog } from "@/lib/catalog/service";
import { resolveRuntimeSiteConfig } from "@/lib/seo/runtime-site";

export const dynamic = "force-dynamic";

const MAX_SITEMAP_CATALOG_PAGES = 10;

async function collectPublicCatalogEntries(): Promise<{
  categorySlugs: string[];
  productSlugs: string[];
}> {
  try {
    const firstPage = await listPublishedCatalog({
      page: 1,
      pageSize: MAX_CATALOG_PAGE_SIZE,
      sort: "featured",
    });

    const categorySlugs = firstPage.categories.map((cat) => cat.slug);
    const productSlugs = firstPage.items.map((item) => item.slug);
    const totalPages = Math.min(
      firstPage.pagination.totalPages,
      MAX_SITEMAP_CATALOG_PAGES
    );

    for (let page = 2; page <= totalPages; page += 1) {
      const nextPage = await listPublishedCatalog({
        page,
        pageSize: MAX_CATALOG_PAGE_SIZE,
        sort: "featured",
      });
      for (const item of nextPage.items) {
        productSlugs.push(item.slug);
      }
    }

    return {
      categorySlugs: Array.from(new Set(categorySlugs)),
      productSlugs: Array.from(new Set(productSlugs)),
    };
  } catch {
    return {
      categorySlugs: PREVIEW_CATEGORIES.map((cat) => cat.slug),
      productSlugs: PREVIEW_PRODUCTS.map((item) => item.slug),
    };
  }
}

/**
 * Generates `/sitemap.xml` listing public catalog landing pages and published
 * categories/products only (excluding private customer, checkout, and admin paths).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ origin }, catalog] = await Promise.all([
    resolveRuntimeSiteConfig(),
    collectPublicCatalogEntries(),
  ]);

  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${origin}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${origin}/collections`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${origin}/collections/new-arrivals`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${origin}/search`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.5,
    },
  ];

  for (const slug of catalog.categorySlugs) {
    entries.push({
      url: `${origin}/collections/${encodeURIComponent(slug)}`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    });
  }

  for (const slug of catalog.productSlugs) {
    entries.push({
      url: `${origin}/products/${encodeURIComponent(slug)}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  return entries;
}
