import Link from "next/link";
import { SectionHeading } from "@/components/ui/SectionHeading";
import type { PublicCategoryDTO } from "@/lib/catalog/types";

export interface CategoryScrollerProps {
  categories: readonly PublicCategoryDTO[];
}

/**
 * Circular medallion category strip matching the AI Studio reference:
 * horizontal scroll on 360px/390px mobile expanding cleanly across larger screens,
 * linking directly to verified category collection routes.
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
        title="Shop by Category"
        subtitle="Handcrafted regal adornments"
        action={
          <Link href="/collections" className="thrisus-inline-view-all">
            <span>View all</span>
            <span aria-hidden="true">→</span>
          </Link>
        }
      />

      <ul className="thrisus-category-strip" aria-label="Jewelry categories">
        {categories.map((category) => (
          <li key={category.id} className="thrisus-category-strip__item">
            <Link
              href={`/collections/${encodeURIComponent(category.slug)}`}
              className="thrisus-category-circle"
              data-testid={`category-link-${category.slug}`}
            >
              <span className="thrisus-category-circle__ring" aria-hidden="true">
                <span className="thrisus-category-circle__inner">
                  <svg
                    viewBox="0 0 64 64"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="thrisus-category-circle__motif"
                  >
                    <path
                      d="M16 24C22 38 27 44 32 44C37 44 42 38 48 24"
                      stroke="#3B1A5A"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <circle cx="32" cy="48" r="4" fill="#FDD177" stroke="#795905" strokeWidth="1.5" />
                    <circle cx="24" cy="40" r="2" fill="#795905" />
                    <circle cx="40" cy="40" r="2" fill="#795905" />
                  </svg>
                  <span className="thrisus-category-circle__monogram">
                    {category.name.slice(0, 2).toUpperCase()}
                  </span>
                </span>
              </span>
              <span className="thrisus-category-circle__label">{category.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
