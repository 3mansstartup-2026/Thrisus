import {
  catalogQuerySchema,
  DEFAULT_CATALOG_PAGE_SIZE,
  type CatalogQueryInput,
} from "../../lib/catalog/schemas";
import type { PublicCategoryDTO } from "@/lib/catalog/types";
import type { ProductBadge, ProductOccasion } from "@/types/database.types";

export type CatalogSortOption = "featured" | "newest" | "price_asc" | "price_desc";

export interface CatalogFilterState {
  category?: string;
  q?: string;
  occasion?: ProductOccasion;
  color?: string;
  minPricePaise?: number;
  maxPricePaise?: number;
  inStock?: boolean;
  badge?: ProductBadge;
  sort: CatalogSortOption;
  page: number;
}

export interface PriceRangePreset {
  id: string;
  label: string;
  minPricePaise?: number;
  maxPricePaise?: number;
}

export const PRICE_RANGE_PRESETS: readonly PriceRangePreset[] = [
  { id: "under-1500", label: "Under ₹1,500", maxPricePaise: 150000 },
  {
    id: "1500-3000",
    label: "₹1,500 – ₹3,000",
    minPricePaise: 150000,
    maxPricePaise: 300000,
  },
  { id: "above-3000", label: "₹3,000 & Above", minPricePaise: 300000 },
] as const;

export const OCCASION_OPTIONS: readonly {
  value: ProductOccasion;
  label: string;
}[] = [
  { value: "bridal", label: "Bridal" },
  { value: "festive", label: "Festive" },
  { value: "daily", label: "Daily / Minimal" },
] as const;

export const COLOR_TONE_OPTIONS: readonly string[] = [
  "Antique Gold",
  "Ruby Gold",
  "Pearl Gold",
  "Emerald Gold",
] as const;

export const SORT_OPTIONS: readonly {
  value: CatalogSortOption;
  label: string;
}[] = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest First" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
] as const;

export const BADGE_OPTIONS: readonly {
  value: ProductBadge;
  label: string;
}[] = [
  { value: "bestseller", label: "Bestsellers" },
  { value: "new", label: "New Arrivals" },
  { value: "limited", label: "Limited Edit" },
] as const;

export interface ActiveFilterChip {
  key: string;
  label: string;
  nextState: CatalogFilterState;
}

function firstParam(
  raw: string | string[] | undefined
): string | undefined {
  if (Array.isArray(raw)) {
    return raw[0];
  }
  return raw;
}

export function parseCatalogUrlParams(
  rawSearchParams: Record<string, string | string[] | undefined>,
  options?: {
    lockedCategory?: string;
    defaultSort?: CatalogSortOption;
  }
):
  | { ok: true; state: CatalogFilterState; queryInput: CatalogQueryInput }
  | { ok: false; errorMessage: string; fallbackState: CatalogFilterState } {
  const defaultSort = options?.defaultSort ?? "featured";
  const candidate: Record<string, unknown> = {
    page: firstParam(rawSearchParams.page),
    pageSize: DEFAULT_CATALOG_PAGE_SIZE,
    category: options?.lockedCategory ?? firstParam(rawSearchParams.category),
    q: firstParam(rawSearchParams.q),
    occasion: firstParam(rawSearchParams.occasion),
    color: firstParam(rawSearchParams.color),
    minPricePaise: firstParam(rawSearchParams.minPricePaise),
    maxPricePaise: firstParam(rawSearchParams.maxPricePaise),
    inStock: firstParam(rawSearchParams.inStock),
    badge: firstParam(rawSearchParams.badge),
    sort: firstParam(rawSearchParams.sort) ?? defaultSort,
  };

  // Drop empty string q so `/search?q=` renders clean default search state
  if (typeof candidate.q === "string" && candidate.q.trim() === "") {
    candidate.q = undefined;
  }

  const parsed = catalogQuerySchema.safeParse(candidate);
  if (!parsed.success) {
    return {
      ok: false,
      errorMessage:
        parsed.error.issues[0]?.message ?? "Invalid filter or sort parameter.",
      fallbackState: {
        category: options?.lockedCategory,
        sort: defaultSort,
        page: 1,
      },
    };
  }

  const data = parsed.data;
  return {
    ok: true,
    queryInput: data,
    state: {
      category: data.category,
      q: data.q,
      occasion: data.occasion,
      color: data.color,
      minPricePaise: data.minPricePaise,
      maxPricePaise: data.maxPricePaise,
      inStock: data.inStock,
      badge: data.badge,
      sort: data.sort,
      page: data.page,
    },
  };
}

export function buildCatalogHref(
  basePath: string,
  state: CatalogFilterState,
  options?: {
    lockCategory?: boolean;
    defaultSort?: CatalogSortOption;
  }
): string {
  const params = new URLSearchParams();
  const defaultSort = options?.defaultSort ?? "featured";

  if (!options?.lockCategory && state.category) {
    params.set("category", state.category);
  }
  if (state.q) {
    params.set("q", state.q);
  }
  if (state.occasion) {
    params.set("occasion", state.occasion);
  }
  if (state.color) {
    params.set("color", state.color);
  }
  if (state.minPricePaise !== undefined) {
    params.set("minPricePaise", String(state.minPricePaise));
  }
  if (state.maxPricePaise !== undefined) {
    params.set("maxPricePaise", String(state.maxPricePaise));
  }
  if (state.inStock !== undefined) {
    params.set("inStock", String(state.inStock));
  }
  if (state.badge) {
    params.set("badge", state.badge);
  }
  if (state.sort && state.sort !== defaultSort) {
    params.set("sort", state.sort);
  }
  if (state.page > 1) {
    params.set("page", String(state.page));
  }

  const qs = params.toString();
  return qs.length > 0 ? `${basePath}?${qs}` : basePath;
}

export function getActiveFilterChips(
  state: CatalogFilterState,
  categories: readonly PublicCategoryDTO[],
  options?: { lockCategory?: boolean }
): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];

  if (!options?.lockCategory && state.category) {
    const matched = categories.find((c) => c.slug === state.category);
    chips.push({
      key: "category",
      label: `Category: ${matched?.name ?? state.category}`,
      nextState: { ...state, category: undefined, page: 1 },
    });
  }

  if (state.q) {
    chips.push({
      key: "q",
      label: `Search: "${state.q}"`,
      nextState: { ...state, q: undefined, page: 1 },
    });
  }

  if (state.occasion) {
    const occLabel =
      OCCASION_OPTIONS.find((o) => o.value === state.occasion)?.label ??
      state.occasion;
    chips.push({
      key: "occasion",
      label: `Occasion: ${occLabel}`,
      nextState: { ...state, occasion: undefined, page: 1 },
    });
  }

  if (state.color) {
    chips.push({
      key: "color",
      label: `Finish: ${state.color}`,
      nextState: { ...state, color: undefined, page: 1 },
    });
  }

  if (state.minPricePaise !== undefined || state.maxPricePaise !== undefined) {
    const preset = PRICE_RANGE_PRESETS.find(
      (p) =>
        p.minPricePaise === state.minPricePaise &&
        p.maxPricePaise === state.maxPricePaise
    );
    const label = preset
      ? preset.label
      : `Price: ₹${Math.floor((state.minPricePaise ?? 0) / 100)}–${
          state.maxPricePaise !== undefined
            ? `₹${Math.floor(state.maxPricePaise / 100)}`
            : "Any"
        }`;
    chips.push({
      key: "price",
      label,
      nextState: {
        ...state,
        minPricePaise: undefined,
        maxPricePaise: undefined,
        page: 1,
      },
    });
  }

  if (state.inStock === true) {
    chips.push({
      key: "inStock",
      label: "In Stock Only",
      nextState: { ...state, inStock: undefined, page: 1 },
    });
  }

  if (state.badge) {
    const badgeLabel =
      BADGE_OPTIONS.find((b) => b.value === state.badge)?.label ?? state.badge;
    chips.push({
      key: "badge",
      label: badgeLabel,
      nextState: { ...state, badge: undefined, page: 1 },
    });
  }

  return chips;
}

export function countActiveFilters(
  state: CatalogFilterState,
  options?: { lockCategory?: boolean }
): number {
  let count = 0;
  if (!options?.lockCategory && state.category) count += 1;
  if (state.occasion) count += 1;
  if (state.color) count += 1;
  if (state.minPricePaise !== undefined || state.maxPricePaise !== undefined) {
    count += 1;
  }
  if (state.inStock === true) count += 1;
  if (state.badge) count += 1;
  return count;
}
