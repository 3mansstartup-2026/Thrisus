import Image from "next/image";
import Link from "next/link";
import { SectionHeading } from "@/components/ui/SectionHeading";
import type { PublicProductCardDTO } from "@/lib/catalog/types";

export interface SparkleReelSectionProps {
  products: readonly PublicProductCardDTO[];
}

interface GalleryLookItem {
  id: string;
  label: string;
  productTitle: string;
  imageUrl: string | null;
  altText: string;
  href: string;
}

const DEFAULT_GALLERY_LOOKS: readonly GalleryLookItem[] = [
  {
    id: "social-1",
    label: "Bridal Suite",
    productTitle: "Royal Bridal Choker Suite",
    imageUrl: null,
    altText: "Royal Bridal Choker Suite editorial preview",
    href: "/products/synthetic-bridal-choker-suite",
  },
  {
    id: "social-2",
    label: "Sangeet Drops",
    productTitle: "Festive Pearl-Drop Jhumka Pair",
    imageUrl: null,
    altText: "Festive Pearl-Drop Jhumka Pair editorial preview",
    href: "/products/synthetic-jhumka-pair",
  },
  {
    id: "social-3",
    label: "Kundan Stack",
    productTitle: "Emerald Kundan Stone Bangle Pair",
    imageUrl: null,
    altText: "Emerald Kundan Stone Bangle Pair editorial preview",
    href: "/products/synthetic-kundan-bangle-pair",
  },
  {
    id: "social-4",
    label: "Temple Haram",
    productTitle: "Temple-Style Haram Necklace Set",
    imageUrl: null,
    altText: "Temple-Style Haram Necklace Set editorial preview",
    href: "/products/synthetic-haram-set",
  },
] as const;

/**
 * "@ThrisusJewels" 4-square editorial lookbook gallery matching the reference layout
 * with "Follow" CTA pill and direct shoppable links to featured products.
 */
export function SparkleReelSection({ products }: SparkleReelSectionProps) {
  const looks: readonly GalleryLookItem[] =
    products.length > 0
      ? products.slice(0, 4).map((prod, idx) => ({
          id: `social-${prod.id}`,
          label:
            prod.categoryName ?? DEFAULT_GALLERY_LOOKS[idx]?.label ?? "Look",
          productTitle: prod.title,
          imageUrl: prod.heroImage?.url ?? null,
          altText: prod.heroImage?.altText ?? prod.title,
          href: `/products/${encodeURIComponent(prod.slug)}`,
        }))
      : DEFAULT_GALLERY_LOOKS;

  return (
    <section
      className="thrisus-home-section"
      aria-labelledby="sparkle-motion-heading"
      data-testid="home-sparkle-reels"
    >
      <SectionHeading
        id="sparkle-motion-heading"
        title="@ThrisusJewels"
        subtitle="Tag #ThrisusStyle to be featured"
        action={
          <Link href="/collections/new-arrivals" className="thrisus-follow-pill">
            Follow
          </Link>
        }
      />

      <div className="thrisus-social-grid">
        {looks.map((look) => (
          <Link
            key={look.id}
            href={look.href}
            className="thrisus-social-tile"
            aria-label={`View ${look.productTitle}`}
          >
            {look.imageUrl ? (
              <Image
                src={look.imageUrl}
                alt={look.altText}
                fill
                sizes="(max-width: 767px) 22vw, 18vw"
                className="thrisus-social-tile__img"
              />
            ) : (
              <span className="thrisus-social-tile__fallback" aria-hidden="true">
                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#FDD177"
                  strokeWidth="1.5"
                >
                  <polygon points="12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9 12 2" />
                </svg>
                <span className="thrisus-social-tile__caption">{look.label}</span>
              </span>
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}
