import Link from "next/link";
import { SectionHeading } from "@/components/ui/SectionHeading";
import type { PublicCategoryDTO } from "@/lib/catalog/types";

export interface CategoryScrollerProps {
  categories: readonly PublicCategoryDTO[];
}

/**
 * Arch-framed horizontal category scroller linking directly to collection slugs.
 * Horizontal overflow is isolated to `.thrisus-category-strip` so the page
 * maintains zero document-level horizontal overflow on 360px/390px viewports.
 */
export function CategoryScroller({ categories }: CategoryScrollerProps) {
  if (categories.length === 0) {
    return null;
  }

  return (
    <section
      className="thrisus-home-section"
      aria-labelledby="curated-categories-heading"
      data-testid="home-categories"
    >
      <SectionHeading
        id="curated-categories-heading"
        eyebrow="Curated Vault"
        title="Shop by Category"
        subtitle="Explore royal silhouettes crafted across necklaces, bridal chokers, earrings, and bangles."
      />

      <ul className="thrisus-category-strip" aria-label="Jewelry categories">
        {categories.map((category, index) => (
          <li key={category.id} className="thrisus-category-strip__item">
            <Link
              href={`/collections/${encodeURIComponent(category.slug)}`}
              className="thrisus-category-arch"
              data-testid={`category-link-${category.slug}`}
            >
              <span className="thrisus-category-arch__frame" aria-hidden="true">
                <span className="thrisus-category-arch__monogram">
                  {category.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="thrisus-category-arch__index">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </span>
              <span className="thrisus-category-arch__label">{category.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
