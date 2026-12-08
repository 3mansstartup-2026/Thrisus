import "server-only";
import {
  CatalogUnavailableError,
  listPublishedCatalog,
} from "@/lib/catalog/service";
import type { CatalogListResponseDTO } from "@/lib/catalog/types";
import {
  parseCatalogUrlParams,
  type CatalogFilterState,
  type CatalogSortOption,
} from "@/components/catalog/catalog-url";
import { filterPreviewCatalog } from "@/components/catalog/formatters";

export interface LoadedCatalogListing {
  data: CatalogListResponseDTO;
  filterState: CatalogFilterState;
  isPreviewFallback: boolean;
  validationError: string | null;
}

/**
 * Server-side catalog loader for `/collections`, `/collections/[slug]`, and `/search`.
 * Validates URL parameters strictly against `catalogQuerySchema`, invokes read-only
 * `listPublishedCatalog`, and falls back gracefully if Supabase env vars are absent.
 */
export async function loadCatalogListing(
  rawSearchParams: Record<string, string | string[] | undefined>,
  options?: {
    lockedCategory?: string;
    defaultSort?: CatalogSortOption;
  }
): Promise<LoadedCatalogListing> {
  const parsed = parseCatalogUrlParams(rawSearchParams, options);

  if (!parsed.ok) {
    const fallbackQuery = {
      category: parsed.fallbackState.category,
      sort: parsed.fallbackState.sort,
      page: parsed.fallbackState.page,
    };
    try {
      const fallbackData = await listPublishedCatalog(fallbackQuery);
      return {
        data: fallbackData,
        filterState: parsed.fallbackState,
        isPreviewFallback: false,
        validationError: parsed.errorMessage,
      };
    } catch {
      const previewData = filterPreviewCatalog({
        ...parsed.fallbackState,
        pageSize: 12,
      });
      return {
        data: previewData,
        filterState: parsed.fallbackState,
        isPreviewFallback: true,
        validationError: parsed.errorMessage,
      };
    }
  }

  try {
    const data = await listPublishedCatalog(parsed.queryInput);
    return {
      data,
      filterState: parsed.state,
      isPreviewFallback: false,
      validationError: null,
    };
  } catch (error) {
    if (error instanceof CatalogUnavailableError) {
      const previewData = filterPreviewCatalog(parsed.queryInput);
      return {
        data: previewData,
        filterState: parsed.state,
        isPreviewFallback: true,
        validationError: null,
      };
    }
    throw error;
  }
}
