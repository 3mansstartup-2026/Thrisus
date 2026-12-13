import Image from "next/image";
import Link from "next/link";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ChevronRightIcon } from "@/components/ui/icons";
import { resolveCategoryImageUrl } from "@/lib/catalog/fallback-media";
import type { PublicCategoryDTO } from "@/lib/catalog/types";

export interface CategoryScrollerProps {
  categories: readonly PublicCategoryDTO[];
}

/**
 * Circular medallion horizontal category strip linking directly to collection slugs,
 * paired with a "View all ->" collections shortcut cleanly aligned to the right.
 */
export function CategoryScroller({ categories }: CategoryScrollerProps) {
  if (categories.length === 0) {
    return null;
  }

  return (
    <section
      className="thrisus-home-section thrisus-home-section--categories"
      aria-labelledby="curated-categories-heading"
      data-testid="home-categories"
    >
      <SectionHeading
        id="curated-categories-heading"
        title="Shop by Category"
        subtitle="Handcrafted regal adornments"
        action={
          <Link href="/collections" className="thrisus-section-action-link">
            <span>View all</span>
            <ChevronRightIcon width={16} height={16} />
          </Link>
        }
      />

      <ul className="thrisus-category-strip" aria-label="Jewelry categories">
        {categories.map((category) => {
          const imageUrl = resolveCategoryImageUrl(category.slug, category.imageUrl);
          const isLocal = imageUrl.startsWith("/images/thrisus/");
          return (
            <li key={category.id} className="thrisus-category-strip__item">
              <Link
                href={`/collections/${encodeURIComponent(category.slug)}`}
                className="thrisus-category-medallion"
                data-testid={`category-link-${category.slug}`}
              >
                <span className="thrisus-category-medallion__ring" aria-hidden="true">
                  <span className="thrisus-category-medallion__media">
                    <Image
                      src={imageUrl}
                      alt=""
                      fill
                      loading="eager"
                      unoptimized={isLocal}
                      sizes="(max-width: 767px) 88px, 108px"
                      className="thrisus-category-medallion__img"
                    />
                  </span>
                </span>
                <span className="thrisus-category-medallion__label">
                  {category.name}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
