import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadProductDetail } from "@/components/pdp/load-product";
import { buildProductJsonLd } from "@/components/pdp/preview-fixtures";
import { ProductDetailView } from "@/components/pdp/ProductDetailView";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { getCustomerWishlistProductIds } from "@/lib/customer/service";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await loadProductDetail(slug);

  if (result.status !== "ok") {
    return {
      title: "Product Not Found — THRISHU’S ORNAMENTS",
    };
  }

  const description =
    result.product.description ??
    `Explore ${result.product.title} from THRISHU’S ORNAMENTS.`;
  const pageTitle = `${result.product.title} — THRISHU’S ORNAMENTS`;

  return {
    title: pageTitle,
    description,
    openGraph: {
      title: pageTitle,
      description,
      siteName: "THRISHU’S ORNAMENTS",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description,
    },
  };
}

/**
 * Mobile-first Product Detail Page (`/products/[slug]`) consuming published
 * product data via `getPublishedProductBySlug` with graceful 404 handling.
 */
export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await loadProductDetail(slug);

  if (result.status !== "ok") {
    notFound();
  }

  const initialVariant =
    result.product.variants.find((v) => v.inStock) ??
    result.product.variants[0] ??
    null;
  const jsonLd = buildProductJsonLd(result.product, initialVariant);

  let initialWishlisted = false;
  const session = await getCurrentSessionContext();
  if (session) {
    const savedIds = await getCustomerWishlistProductIds(session.user.id);
    initialWishlisted = savedIds.includes(result.product.id);
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <ProductDetailView
        product={result.product}
        isPreviewFallback={result.isPreviewFallback}
        initialWishlisted={initialWishlisted}
      />
    </>
  );
}
