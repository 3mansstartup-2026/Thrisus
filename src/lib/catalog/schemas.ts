import { z } from "zod";

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SKU_REGEX = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;

export const MAX_CATALOG_PAGE = 100;
export const DEFAULT_CATALOG_PAGE_SIZE = 12;
export const MAX_CATALOG_PAGE_SIZE = 24;
export const MAX_PRICE_PAISE = 10_000_000;

export const CATALOG_SORT_OPTIONS = [
  "featured",
  "newest",
  "price_asc",
  "price_desc",
] as const;

export const PRODUCT_OCCASIONS = ["bridal", "festive", "daily"] as const;
export const PRODUCT_BADGES = ["new", "bestseller", "limited"] as const;

/**
 * Strips PostgREST filter syntax characters from free-text search queries so
 * untrusted user search strings cannot alter `.or()` / `.ilike()` expressions.
 */
export function sanitizeSearchTerm(raw: string): string {
  return raw
    .replace(/[,()*%\\'"`;]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const productSlugSchema = z
  .string()
  .trim()
  .min(1, "Product slug is required.")
  .max(120, "Product slug is too long.")
  .regex(SLUG_REGEX, "Invalid product slug format.");

const optionalIntParam = (min: number, max: number) =>
  z.preprocess((val) => {
    if (val === undefined || val === null || val === "") {
      return undefined;
    }
    if (typeof val === "string" && !/^\d+$/.test(val.trim())) {
      return NaN;
    }
    return Number(val);
  }, z.number().int().min(min).max(max).optional());

const optionalBooleanParam = z.preprocess((val) => {
  if (val === undefined || val === null || val === "") {
    return undefined;
  }
  if (val === "true" || val === true) {
    return true;
  }
  if (val === "false" || val === false) {
    return false;
  }
  return val;
}, z.boolean().optional());

export const catalogQuerySchema = z
  .object({
    page: z.preprocess((val) => {
      if (val === undefined || val === null || val === "") {
        return 1;
      }
      if (typeof val === "string" && !/^\d+$/.test(val.trim())) {
        return NaN;
      }
      return Number(val);
    }, z.number().int().min(1).max(MAX_CATALOG_PAGE)),
    pageSize: z.preprocess((val) => {
      if (val === undefined || val === null || val === "") {
        return DEFAULT_CATALOG_PAGE_SIZE;
      }
      if (typeof val === "string" && !/^\d+$/.test(val.trim())) {
        return NaN;
      }
      return Number(val);
    }, z.number().int().min(1).max(MAX_CATALOG_PAGE_SIZE)),
    category: z
      .string()
      .trim()
      .max(120)
      .regex(SLUG_REGEX, "Invalid category slug.")
      .optional(),
    q: z
      .string()
      .trim()
      .max(80, "Search query must be 80 characters or fewer.")
      .transform(sanitizeSearchTerm)
      .refine((val) => val.length > 0, "Search query cannot be empty.")
      .optional(),
    occasion: z.enum(PRODUCT_OCCASIONS).optional(),
    color: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[A-Za-z0-9 -]+$/, "Invalid color filter.")
      .optional(),
    minPricePaise: optionalIntParam(0, MAX_PRICE_PAISE),
    maxPricePaise: optionalIntParam(0, MAX_PRICE_PAISE),
    inStock: optionalBooleanParam,
    badge: z.enum(PRODUCT_BADGES).optional(),
    sort: z.enum(CATALOG_SORT_OPTIONS).default("featured"),
  })
  .refine(
    (data) =>
      data.minPricePaise === undefined ||
      data.maxPricePaise === undefined ||
      data.minPricePaise <= data.maxPricePaise,
    {
      message: "minPricePaise cannot exceed maxPricePaise.",
      path: ["minPricePaise"],
    }
  );

export type CatalogQueryInput = z.infer<typeof catalogQuerySchema>;
