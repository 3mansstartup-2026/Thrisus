"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { ActiveFilterChips } from "@/components/catalog/ActiveFilterChips";
import { CatalogPagination } from "@/components/catalog/CatalogPagination";
import { CatalogProductCard } from "@/components/catalog/CatalogProductCard";
import { MobileFilterSheet } from "@/components/catalog/MobileFilterSheet";
import { StickyFilterSortBar } from "@/components/catalog/StickyFilterSortBar";
import {
  buildCatalogHref,
  countActiveFilters,
  getActiveFilterChips,
  type CatalogFilterState,
  type CatalogSortOption,
} from "@/components/catalog/catalog-url";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ChevronLeftIcon } from "@/components/ui/icons";
import type { CatalogListResponseDTO } from "@/lib/catalog/types";

export interface CatalogListingViewProps {
  basePath: string;
  eyebrow: string;
  title: string;
  description: string;
  data: CatalogListResponseDTO;
  filterState: CatalogFilterState;
  lockCategory?: boolean;
  defaultSort?: CatalogSortOption;
  isPreviewFallback: boolean;
  validationError: string | null;
  showSearchForm?: boolean;
}

/**
 * Interactive Product Listing & Search Results orchestrator coordinating
 * URL-backed sort/filter changes, sticky filter bar, swipeable active chips,
 * mobile bottom filter sheet, and empty/error states.
 */
export function CatalogListingView({
  basePath,
  eyebrow,
  title,
  description,
  data,
  filterState,
  lockCategory = false,
  defaultSort = "featured",
  isPreviewFallback,
  validationError,
  showSearchForm = false,
}: CatalogListingViewProps) {
  const router = useRouter();
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterTriggerRef = useRef<HTMLElement | null>(null);

  const clearState: CatalogFilterState = {
    category: lockCategory ? filterState.category : undefined,
    sort: defaultSort,
    page: 1,
  };
  const clearHref = buildCatalogHref(basePath, clearState, {
    lockCategory,
    defaultSort,
  });

  const activeChips = getActiveFilterChips(filterState, data.categories, {
    lockCategory,
  });
  const activeFilterCount = countActiveFilters(filterState, { lockCategory });

  const navigateToState = useCallback(
    (nextState: CatalogFilterState) => {
      const href = buildCatalogHref(basePath, nextState, {
        lockCategory,
        defaultSort,
      });
      router.push(href);
    },
    [basePath, defaultSort, lockCategory, router]
  );

  const handleOpenFilter = () => {
    if (document.activeElement instanceof HTMLElement) {
      filterTriggerRef.current = document.activeElement;
    }
    setIsFilterOpen(true);
  };

  const handleCloseFilter = useCallback(() => {
    setIsFilterOpen(false);
    const trigger = filterTriggerRef.current;
    filterTriggerRef.current = null;
    if (trigger && trigger.isConnected) {
      requestAnimationFrame(() => trigger.focus());
    }
  }, []);

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const raw = formData.get("q");
    const trimmed = typeof raw === "string" ? raw.trim() : "";
    navigateToState({
      ...filterState,
      q: trimmed.length > 0 ? trimmed : undefined,
      page: 1,
    });
  };

  const handleBackNavigation = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  };

  return (
    <div className="thrisus-plp" data-testid="catalog-listing-view">
      <div className="thrisus-plp__hero">
        {showSearchForm ? (
          <div className="thrisus-plp__top-row">
            <button
              type="button"
              className="thrisus-plp__back-btn"
              onClick={handleBackNavigation}
              aria-label="Go back"
              data-testid="search-back-button"
            >
              <ChevronLeftIcon width={20} height={20} />
            </button>
            <div className="thrisus-plp__top-titles">
              <Badge tone="gold">{eyebrow}</Badge>
              <h1 className="thrisus-plp__title">{title}</h1>
            </div>
          </div>
        ) : (
          <>
            <Badge tone="gold">{eyebrow}</Badge>
            <h1 className="thrisus-plp__title">{title}</h1>
          </>
        )}
        <p className="thrisus-plp__description">{description}</p>

        {!lockCategory && data.categories.length > 0 ? (
          <nav className="thrisus-plp__cat-pills" aria-label="Quick category links">
            <Link
              href="/collections"
              className={`thrisus-chip-link${
                !filterState.category ? " thrisus-chip-link--active" : ""
              }`}
            >
              All
            </Link>
            {data.categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/collections/${encodeURIComponent(cat.slug)}`}
                className={`thrisus-chip-link${
                  filterState.category === cat.slug
                    ? " thrisus-chip-link--active"
                    : ""
                }`}
              >
                {cat.name}
              </Link>
            ))}
          </nav>
        ) : null}

        {showSearchForm ? (
          <form
            key={filterState.q ?? "__empty"}
            className="thrisus-plp__search-form"
            role="search"
            aria-label="Refine search query"
            onSubmit={handleSearchSubmit}
          >
            <label htmlFor="thrisus-plp-search-input" className="thrisus-sr-only">
              Search adornments
            </label>
            <input
              id="thrisus-plp-search-input"
              name="q"
              type="search"
              defaultValue={filterState.q ?? ""}
              placeholder="Search chokers, harams, jhumkas, bangles..."
              className="thrisus-plp__search-input"
              data-testid="plp-search-input"
            />
            <Button type="submit" variant="primary" data-testid="plp-search-submit">
              Search
            </Button>
          </form>
        ) : null}
      </div>

      {validationError ? (
        <div
          className="thrisus-plp__alert"
          role="alert"
          data-testid="catalog-validation-alert"
        >
          <span>
            Some filter values were ignored ({validationError}). Showing valid
            results instead.
          </span>
          <Link href={clearHref} className="thrisus-plp__alert-reset">
            Reset Filters
          </Link>
        </div>
      ) : null}

      {isPreviewFallback ? (
        <p className="thrisus-catalog-notice" role="status">
          Preview Catalog Mode: filtering synthetic seed fixtures while live
          Supabase catalog credentials are not configured in this environment.
        </p>
      ) : null}

      <StickyFilterSortBar
        totalCount={data.pagination.total}
        activeFilterCount={activeFilterCount}
        sort={filterState.sort}
        isFilterOpen={isFilterOpen}
        onOpenFilter={handleOpenFilter}
        onSortChange={(nextSort) =>
          navigateToState({ ...filterState, sort: nextSort, page: 1 })
        }
      />

      <ActiveFilterChips
        basePath={basePath}
        chips={activeChips}
        clearHref={clearHref}
        lockCategory={lockCategory}
        defaultSort={defaultSort}
      />

      {data.items.length === 0 ? (
        <section
          className="thrisus-empty-state"
          role="status"
          aria-live="polite"
          data-testid="catalog-zero-results"
        >
          <h2 className="thrisus-empty-state__title">
            No matching adornments found
          </h2>
          <p className="thrisus-empty-state__copy">
            Try clearing one or more filters or explore all curated THRISHU’S ORNAMENTS
            collections.
          </p>
          <div className="thrisus-plp__empty-actions">
            <Button href={clearHref} variant="primary" data-testid="reset-filters-btn">
              Clear Filters
            </Button>
            <Button href="/collections" variant="outline">
              Browse All Collections
            </Button>
          </div>
        </section>
      ) : (
        <section aria-label="Product results">
          <div className="thrisus-plp-grid" data-testid="catalog-product-grid">
            {data.items.map((product, index) => (
              <CatalogProductCard
                key={product.id}
                product={product}
                priorityImage={index < 2}
              />
            ))}
          </div>
        </section>
      )}

      <CatalogPagination
        basePath={basePath}
        state={filterState}
        pagination={data.pagination}
        lockCategory={lockCategory}
        defaultSort={defaultSort}
      />

      <section
        className="thrisus-guarantee-card"
        aria-label="THRISHU’S Guarantee"
      >
        <span className="thrisus-guarantee-card__icon" aria-hidden="true">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
          >
            <path d="M12 3 4 7v5c0 5 3.5 8.5 8 9 4.5-.5 8-4 8-9V7l-8-4Z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
        </span>
        <div>
          <h2 className="thrisus-guarantee-card__title">THRISHU’S Guarantee</h2>
          <p className="thrisus-guarantee-card__desc">
            22K micro gold plating with skin-safe hypoallergenic brass core.
          </p>
        </div>
      </section>

      {isFilterOpen ? (
        <MobileFilterSheet
          basePath={basePath}
          initialState={filterState}
          initialTotal={data.pagination.total}
          categories={data.categories}
          lockCategory={lockCategory}
          defaultSort={defaultSort}
          isPreviewFallback={isPreviewFallback}
          onClose={handleCloseFilter}
          onApply={navigateToState}
          onClearAll={() => router.push(clearHref)}
        />
      ) : null}
    </div>
  );
}
