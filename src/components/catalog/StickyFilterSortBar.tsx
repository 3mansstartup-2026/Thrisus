"use client";

import {
  SORT_OPTIONS,
  type CatalogSortOption,
} from "@/components/catalog/catalog-url";
import { useLanguage } from "@/components/layout/LanguageContext";

export interface StickyFilterSortBarProps {
  totalCount: number;
  activeFilterCount: number;
  sort: CatalogSortOption;
  isFilterOpen: boolean;
  onOpenFilter: () => void;
  onSortChange: (nextSort: CatalogSortOption) => void;
}

/**
 * Sticky 44px+ filter & sort toolbar pinned beneath the storefront header.
 * Exposes a thumb-safe filter drawer trigger with active count badge and a
 * native accessible sort dropdown.
 */
export function StickyFilterSortBar({
  totalCount,
  activeFilterCount,
  sort,
  isFilterOpen,
  onOpenFilter,
  onSortChange,
}: StickyFilterSortBarProps) {
  const { t } = useLanguage();
  const sortLabelFor = (value: CatalogSortOption, fallback: string) => {
    if (value === "featured") return t.catalog.sortFeatured;
    if (value === "newest") return t.catalog.sortNewest;
    if (value === "price_asc") return t.catalog.sortPriceAsc;
    if (value === "price_desc") return t.catalog.sortPriceDesc;
    return fallback;
  };
  return (
    <div
      className="thrisus-plp-toolbar"
      role="region"
      aria-label="Filter and sort controls"
      data-testid="sticky-filter-sort-bar"
    >
      <div className="thrisus-plp-toolbar__left">
        <button
          type="button"
          className="thrisus-plp-toolbar__filter-btn"
          aria-expanded={isFilterOpen}
          aria-controls="thrisus-filter-sheet"
          onClick={onOpenFilter}
          data-testid="open-filter-sheet"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 6h18" />
            <path d="M7 12h10" />
            <path d="M10 18h4" />
          </svg>
          <span>{t.catalog.filters}</span>
          {activeFilterCount > 0 ? (
            <span
              className="thrisus-plp-toolbar__count"
              data-testid="active-filter-count"
            >
              {activeFilterCount}
            </span>
          ) : null}
        </button>

        <p className="thrisus-plp-toolbar__total thrisus-tabular" aria-live="polite">
          {totalCount}{" "}
          {totalCount === 1
            ? t.catalog.creationSingular
            : t.catalog.creationPlural}
        </p>
      </div>

      <div className="thrisus-plp-toolbar__sort">
        <label htmlFor="thrisus-plp-sort" className="thrisus-sr-only">
          {t.catalog.sortLabel}
        </label>
        <select
          id="thrisus-plp-sort"
          aria-label={t.catalog.sortLabel}
          value={sort}
          onChange={(event) =>
            onSortChange(event.target.value as CatalogSortOption)
          }
          className="thrisus-plp-toolbar__select"
          data-testid="catalog-sort-select"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {sortLabelFor(option.value, option.label)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
