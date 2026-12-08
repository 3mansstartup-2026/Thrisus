import Link from "next/link";
import { CloseIcon } from "@/components/ui/icons";
import {
  buildCatalogHref,
  type ActiveFilterChip,
  type CatalogSortOption,
} from "@/components/catalog/catalog-url";

export interface ActiveFilterChipsProps {
  basePath: string;
  chips: readonly ActiveFilterChip[];
  clearHref: string;
  lockCategory?: boolean;
  defaultSort?: CatalogSortOption;
}

/**
 * Swipeable horizontal filter pill strip above the product grid allowing
 * one-tap removal of individual active filters or clearing all filters.
 */
export function ActiveFilterChips({
  basePath,
  chips,
  clearHref,
  lockCategory = false,
  defaultSort = "featured",
}: ActiveFilterChipsProps) {
  if (chips.length === 0) {
    return null;
  }

  return (
    <div
      className="thrisus-filter-chips"
      role="region"
      aria-label="Applied filters"
      data-testid="active-filter-chips"
    >
      <ul className="thrisus-filter-chips__list">
        {chips.map((chip) => (
          <li key={chip.key} className="thrisus-filter-chips__item">
            <Link
              href={buildCatalogHref(basePath, chip.nextState, {
                lockCategory,
                defaultSort,
              })}
              className="thrisus-filter-chip"
              aria-label={`Remove ${chip.label} filter`}
              data-testid={`remove-filter-${chip.key}`}
            >
              <span>{chip.label}</span>
              <CloseIcon width={14} height={14} />
            </Link>
          </li>
        ))}

        <li className="thrisus-filter-chips__item">
          <Link
            href={clearHref}
            className="thrisus-filter-chip thrisus-filter-chip--clear"
            data-testid="clear-all-chips"
          >
            Clear All
          </Link>
        </li>
      </ul>
    </div>
  );
}
