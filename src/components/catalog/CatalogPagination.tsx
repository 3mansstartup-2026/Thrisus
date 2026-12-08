import Link from "next/link";
import {
  buildCatalogHref,
  type CatalogFilterState,
  type CatalogSortOption,
} from "@/components/catalog/catalog-url";
import type { CatalogPaginationDTO } from "@/lib/catalog/types";

export interface CatalogPaginationProps {
  basePath: string;
  state: CatalogFilterState;
  pagination: CatalogPaginationDTO;
  lockCategory?: boolean;
  defaultSort?: CatalogSortOption;
}

/**
 * Accessible URL-backed pagination bar for THRISUS collection and search routes.
 */
export function CatalogPagination({
  basePath,
  state,
  pagination,
  lockCategory = false,
  defaultSort = "featured",
}: CatalogPaginationProps) {
  if (pagination.totalPages <= 1) {
    return null;
  }

  const prevHref = buildCatalogHref(
    basePath,
    { ...state, page: Math.max(1, pagination.page - 1) },
    { lockCategory, defaultSort }
  );
  const nextHref = buildCatalogHref(
    basePath,
    { ...state, page: Math.min(pagination.totalPages, pagination.page + 1) },
    { lockCategory, defaultSort }
  );

  return (
    <nav
      className="thrisus-pagination"
      aria-label="Catalog pagination"
      data-testid="catalog-pagination"
    >
      {pagination.hasPrevPage ? (
        <Link href={prevHref} className="thrisus-btn thrisus-btn--outline thrisus-btn--sm">
          Previous
        </Link>
      ) : (
        <span
          className="thrisus-btn thrisus-btn--ghost thrisus-btn--sm thrisus-pagination__disabled"
          aria-disabled="true"
        >
          Previous
        </span>
      )}

      <span className="thrisus-pagination__status thrisus-tabular">
        Page {pagination.page} of {pagination.totalPages}
      </span>

      {pagination.hasNextPage ? (
        <Link href={nextHref} className="thrisus-btn thrisus-btn--outline thrisus-btn--sm">
          Next
        </Link>
      ) : (
        <span
          className="thrisus-btn thrisus-btn--ghost thrisus-btn--sm thrisus-pagination__disabled"
          aria-disabled="true"
        >
          Next
        </span>
      )}
    </nav>
  );
}
