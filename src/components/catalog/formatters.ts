import type { CatalogQueryInput } from "@/lib/catalog/schemas";
import type {
  CatalogListResponseDTO,
  PublicCategoryDTO,
  PublicProductCardDTO,
} from "@/lib/catalog/types";
import type { ProductBadge } from "@/types/database.types";

/**
 * Deterministically formats an integer paise amount into Indian Rupee notation
 * (`₹2,499`, `₹1,24,999`, or `₹1,499.50`).
 */
export function formatInrFromPaise(paise: number): string {
  if (!Number.isFinite(paise)) {
    return "₹0";
  }

  const normalized = Math.round(paise);
  const isNegative = normalized < 0;
  const absPaise = Math.abs(normalized);
  const wholeRupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;

  const digits = String(wholeRupees);
  let grouped = digits;
  if (digits.length > 3) {
    const lastThree = digits.slice(-3);
    const leading = digits.slice(0, -3);
    const leadingGrouped = leading.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    grouped = `${leadingGrouped},${lastThree}`;
  }

  const decimalPart =
    remPaise > 0 ? `.${String(remPaise).padStart(2, "0")}` : "";
  return `${isNegative ? "-" : ""}₹${grouped}${decimalPart}`;
}

/**
 * Computes integer discount percentage when MRP strictly exceeds selling price.
 */
export function computeDiscountPercent(
  mrpPaise: number,
  pricePaise: number
): number | null {
  if (
    !Number.isFinite(mrpPaise) ||
    !Number.isFinite(pricePaise) ||
    mrpPaise <= 0 ||
    pricePaise <= 0 ||
    pricePaise >= mrpPaise
  ) {
    return null;
  }

  const pct = Math.round(((mrpPaise - pricePaise) / mrpPaise) * 100);
  return pct > 0 ? pct : null;
}

/**
 * Maps internal badge enum values to customer-facing editorial labels.
 */
export function formatProductBadgeLabel(badge: ProductBadge | null): string | null {
  switch (badge) {
    case "bestseller":
      return "Bestseller";
    case "new":
      return "New Arrival";
    case "limited":
      return "Limited Edit";
    default:
      return null;
  }
}

/**
 * Maps `primaryColor` strings from T1.1 products into visual swatch hex tokens.
 */
export function getSwatchHex(primaryColor: string | null): string {
  const normalized = (primaryColor ?? "").toLowerCase();
  if (normalized.includes("ruby")) return "#8e244d";
  if (normalized.includes("emerald")) return "#1d6b4e";
  if (normalized.includes("pearl")) return "#f2ece1";
  if (normalized.includes("silver")) return "#c9cdd4";
  return "#c6a365";
}

/**
 * Synthetic category fixtures matching `supabase/seed.sql` for offline/CI
 * Worker preview when live Supabase env vars are unconfigured.
 */
export const PREVIEW_CATEGORIES: readonly PublicCategoryDTO[] = [
  {
    id: "cat-necklaces",
    slug: "necklaces",
    name: "Necklaces",
    description: "Temple harams and layered heritage chains",
    imageUrl: null,
    displayOrder: 1,
  },
  {
    id: "cat-bridal",
    slug: "bridal",
    name: "Bridal Sets",
    description: "Royal bridal chokers and coordinated suites",
    imageUrl: null,
    displayOrder: 2,
  },
  {
    id: "cat-earrings",
    slug: "earrings",
    name: "Earrings",
    description: "Jhumkas, chandbalis, and pearl drops",
    imageUrl: null,
    displayOrder: 3,
  },
  {
    id: "cat-bangles",
    slug: "bangles",
    name: "Bangles",
    description: "Stone-studded kadas and festive bangle pairs",
    imageUrl: null,
    displayOrder: 4,
  },
  {
    id: "cat-maang-tikka",
    slug: "maang-tikka",
    name: "Maang Tikka",
    description: "Active empty category fixture for edge-case verification",
    imageUrl: null,
    displayOrder: 5,
  },
] as const;

export const PREVIEW_PRODUCTS: readonly PublicProductCardDTO[] = [
  {
    id: "prod-active",
    slug: "synthetic-haram-set",
    sku: "TH-SEED-001",
    title: "Temple-Style Haram Necklace Set",
    categorySlug: "necklaces",
    categoryName: "Necklaces",
    mrpPaise: 299900,
    pricePaise: 249900,
    currency: "INR",
    badgeLabel: "bestseller",
    occasion: "festive",
    primaryColor: "Antique Gold",
    heroImage: null,
    inStock: true,
  },
  {
    id: "prod-bridal",
    slug: "synthetic-bridal-choker-suite",
    sku: "TH-SEED-003",
    title: "Royal Bridal Choker Suite",
    categorySlug: "bridal",
    categoryName: "Bridal Sets",
    mrpPaise: 499900,
    pricePaise: 429900,
    currency: "INR",
    badgeLabel: "new",
    occasion: "bridal",
    primaryColor: "Ruby Gold",
    heroImage: null,
    inStock: true,
  },
  {
    id: "prod-earring",
    slug: "synthetic-jhumka-pair",
    sku: "TH-SEED-004",
    title: "Festive Pearl-Drop Jhumka Pair",
    categorySlug: "earrings",
    categoryName: "Earrings",
    mrpPaise: 129900,
    pricePaise: 99900,
    currency: "INR",
    badgeLabel: null,
    occasion: "daily",
    primaryColor: "Pearl Gold",
    heroImage: null,
    inStock: false,
  },
  {
    id: "prod-bangle",
    slug: "synthetic-kundan-bangle-pair",
    sku: "TH-SEED-005",
    title: "Emerald Kundan Stone Bangle Pair",
    categorySlug: "bangles",
    categoryName: "Bangles",
    mrpPaise: 189900,
    pricePaise: 149900,
    currency: "INR",
    badgeLabel: "limited",
    occasion: "festive",
    primaryColor: "Emerald Gold",
    heroImage: null,
    inStock: true,
  },
] as const;

/**
 * Applies the exact `CatalogQueryInput` filter/sort/pagination semantics over
 * synthetic seed fixtures when `CatalogUnavailableError` occurs.
 */
export function filterPreviewCatalog(
  filters: CatalogQueryInput
): CatalogListResponseDTO {
  let filtered = [...PREVIEW_PRODUCTS];

  if (filters.category) {
    filtered = filtered.filter((item) => item.categorySlug === filters.category);
  }
  if (filters.occasion) {
    filtered = filtered.filter((item) => item.occasion === filters.occasion);
  }
  if (filters.color) {
    const target = filters.color.toLowerCase();
    filtered = filtered.filter(
      (item) => (item.primaryColor ?? "").toLowerCase() === target
    );
  }
  if (filters.badge) {
    filtered = filtered.filter((item) => item.badgeLabel === filters.badge);
  }
  if (filters.inStock !== undefined) {
    filtered = filtered.filter((item) => item.inStock === filters.inStock);
  }
  if (filters.minPricePaise !== undefined) {
    filtered = filtered.filter(
      (item) => item.pricePaise >= filters.minPricePaise!
    );
  }
  if (filters.maxPricePaise !== undefined) {
    filtered = filtered.filter(
      (item) => item.pricePaise <= filters.maxPricePaise!
    );
  }
  if (filters.q) {
    const term = filters.q.toLowerCase();
    filtered = filtered.filter(
      (item) =>
        item.title.toLowerCase().includes(term) ||
        (item.categoryName ?? "").toLowerCase().includes(term) ||
        (item.primaryColor ?? "").toLowerCase().includes(term)
    );
  }

  switch (filters.sort) {
    case "price_asc":
      filtered.sort((a, b) => a.pricePaise - b.pricePaise);
      break;
    case "price_desc":
      filtered.sort((a, b) => b.pricePaise - a.pricePaise);
      break;
    case "newest":
      filtered.reverse();
      break;
    case "featured":
    default:
      break;
  }

  const total = filtered.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / filters.pageSize);
  const offset = (filters.page - 1) * filters.pageSize;
  const items = filtered.slice(offset, offset + filters.pageSize);

  return {
    items,
    categories: [...PREVIEW_CATEGORIES],
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      total,
      totalPages,
      hasNextPage: filters.page < totalPages,
      hasPrevPage: filters.page > 1,
    },
    appliedFilters: {
      category: filters.category ?? null,
      q: filters.q ?? null,
      occasion: filters.occasion ?? null,
      color: filters.color ?? null,
      minPricePaise: filters.minPricePaise ?? null,
      maxPricePaise: filters.maxPricePaise ?? null,
      inStock: filters.inStock ?? null,
      badge: filters.badge ?? null,
      sort: filters.sort,
    },
  };
}
