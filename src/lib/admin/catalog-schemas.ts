import { z } from "zod";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKU_REGEX = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
const MAX_PRICE_PAISE = 10_000_000;

export const UNVERIFIED_CLAIM_REGEX =
  /22k\s*micron|hypoallergenic|nickel[\s-]*free|lead[\s-]*free|lifetime\s*(?:polish|replating)|authenticity\s*guarantee/i;

export const adminCatalogListQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(80)
    .transform((v) => v.replace(/[,()*%\\'"`;]/g, " ").replace(/\s+/g, " ").trim())
    .optional(),
  status: z.enum(["all", "draft", "active", "archived"]).default("all"),
  categoryId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).max(100).default(1),
  pageSize: z.coerce.number().int().min(1).max(25).default(10),
});

export const categoryUpsertSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Category name is required.")
      .max(120, "Category name must be 120 characters or fewer."),
    slug: z
      .string()
      .trim()
      .min(1, "Category slug is required.")
      .max(120)
      .regex(SLUG_REGEX, "Slug must be lowercase alphanumeric with hyphens."),
    description: z
      .string()
      .trim()
      .max(500)
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
    displayOrder: z.coerce.number().int().min(0).max(9999).default(0),
    active: z.boolean().default(true),
  })
  .strict();

export const productUpsertSchema = z
  .object({
    categoryId: z.string().uuid("Select a valid category.").nullable().default(null),
    slug: z
      .string()
      .trim()
      .min(1, "Product slug is required.")
      .max(120)
      .regex(SLUG_REGEX, "Slug must be lowercase alphanumeric with hyphens."),
    sku: z
      .string()
      .trim()
      .min(1, "Product SKU is required.")
      .max(64)
      .regex(SKU_REGEX, "SKU must be uppercase alphanumeric with hyphens (e.g. TH-NECK-001)."),
    title: z
      .string()
      .trim()
      .min(1, "Product title is required.")
      .max(180, "Title must be 180 characters or fewer."),
    description: z
      .string()
      .trim()
      .max(2000)
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
    materialDisclosure: z
      .string()
      .trim()
      .max(400)
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
    platingDisclosure: z
      .string()
      .trim()
      .max(400)
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
    careInstructions: z
      .string()
      .trim()
      .max(600)
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
    claimsApproved: z.boolean().default(false),
    mrpPaise: z.coerce
      .number()
      .int("MRP must be integer paise.")
      .min(1, "MRP must be greater than 0.")
      .max(MAX_PRICE_PAISE),
    pricePaise: z.coerce
      .number()
      .int("Selling price must be integer paise.")
      .min(0, "Selling price cannot be negative.")
      .max(MAX_PRICE_PAISE),
    status: z.enum(["draft", "active", "archived"]).default("draft"),
    featuredRank: z
      .preprocess(
        (val) => (val === "" || val === undefined || val === null ? null : Number(val)),
        z.number().int().min(1).max(9999).nullable()
      )
      .default(null),
    occasion: z
      .preprocess(
        (val) => (val === "" || val === undefined ? null : val),
        z.enum(["bridal", "festive", "daily"]).nullable()
      )
      .default(null),
    primaryColor: z
      .string()
      .trim()
      .max(40)
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
    badgeLabel: z
      .preprocess(
        (val) => (val === "" || val === undefined ? null : val),
        z.enum(["new", "bestseller", "limited"]).nullable()
      )
      .default(null),
    weightGrams: z
      .preprocess(
        (val) => (val === "" || val === undefined || val === null ? null : Number(val)),
        z.number().min(0).max(50000).nullable()
      )
      .default(null),
    dimensionsText: z
      .string()
      .trim()
      .max(120)
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
    seoTitle: z
      .string()
      .trim()
      .max(120)
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
    seoDescription: z
      .string()
      .trim()
      .max(320)
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
    sparkleVideoUrl: z
      .string()
      .trim()
      .max(500)
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null)
      .refine((v) => v === null || /^https:\/\//i.test(v), {
        message: "Sparkle video URL must begin with https://.",
      }),
  })
  .strict()
  .refine((data) => data.pricePaise <= data.mrpPaise, {
    message: "Selling price cannot exceed MRP.",
    path: ["pricePaise"],
  });

export type ProductUpsertInput = z.infer<typeof productUpsertSchema>;

export const variantUpsertSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(1, "Variant SKU is required.")
      .max(64)
      .regex(SKU_REGEX, "Variant SKU must be uppercase alphanumeric with hyphens."),
    sizeLabel: z
      .string()
      .trim()
      .max(60)
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
    colorLabel: z
      .string()
      .trim()
      .max(60)
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .default(null),
    priceOverridePaise: z
      .preprocess(
        (val) => (val === "" || val === undefined || val === null ? null : Number(val)),
        z.number().int().min(0).max(MAX_PRICE_PAISE).nullable()
      )
      .default(null),
    initialStockQuantity: z.coerce.number().int().min(0).max(100_000).default(0),
    active: z.boolean().default(true),
  })
  .strict();

export const productImageAttachSchema = z
  .object({
    cloudinaryPublicId: z.string().trim().min(3).max(200),
    secureUrl: z.string().trim().url(),
    altText: z
      .string()
      .trim()
      .min(2, "Alt text is required for accessibility.")
      .max(200),
    role: z.enum(["hero", "detail", "lifestyle", "cutout"]).default("detail"),
    width: z.coerce.number().int().min(1).max(10000).nullable().optional().default(null),
    height: z.coerce.number().int().min(1).max(10000).nullable().optional().default(null),
    bytes: z.coerce.number().int().min(1).max(5 * 1024 * 1024).nullable().optional().default(null),
    variantId: z.string().uuid().nullable().optional().default(null),
  })
  .strict();

export const productImageReorderSchema = z
  .object({
    imageIds: z
      .array(z.string().uuid())
      .min(1, "Provide at least one image ID to reorder.")
      .max(30),
  })
  .strict();

export function validateProductPublishReadiness(params: {
  categoryId: string | null;
  mrpPaise: number;
  pricePaise: number;
  title: string;
  description: string | null;
  materialDisclosure: string | null;
  platingDisclosure: string | null;
  careInstructions: string | null;
  claimsApproved: boolean;
  activeVariantCount: number;
  imageCount: number;
}): { ok: true } | { ok: false; reasons: string[] } {
  const reasons: string[] = [];

  if (!params.categoryId) {
    reasons.push("Assign a category before publishing.");
  }
  if (params.mrpPaise <= 0 || params.pricePaise > params.mrpPaise) {
    reasons.push("Price must be valid and cannot exceed MRP.");
  }
  if (!params.materialDisclosure?.trim()) {
    reasons.push("Material disclosure is required before publishing.");
  }
  if (!params.platingDisclosure?.trim()) {
    reasons.push("Plating/finish disclosure is required before publishing.");
  }
  if (!params.careInstructions?.trim()) {
    reasons.push("Care instructions are required before publishing.");
  }
  if (!params.claimsApproved) {
    reasons.push(
      "Client-approved product claims confirmation is required before publishing."
    );
  }
  const combinedText = [
    params.title,
    params.description ?? "",
    params.materialDisclosure ?? "",
    params.platingDisclosure ?? "",
  ].join(" ");
  if (!params.claimsApproved && UNVERIFIED_CLAIM_REGEX.test(combinedText)) {
    reasons.push("Unverified product claim copy detected without approval.");
  }
  if (params.activeVariantCount < 1) {
    reasons.push("At least one active variant is required before publishing.");
  }
  if (params.imageCount < 1) {
    reasons.push("At least one product image is required before publishing.");
  }

  return reasons.length === 0 ? { ok: true } : { ok: false, reasons };
}
