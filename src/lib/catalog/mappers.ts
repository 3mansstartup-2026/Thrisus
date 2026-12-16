import type {
  ImageRole,
  ProductBadge,
  ProductOccasion,
} from "@/types/database.types";
import type {
  PublicCategoryDTO,
  PublicProductCardDTO,
  PublicProductDetailDTO,
  PublicProductImageDTO,
  PublicProductVariantDTO,
} from "./types.ts";
import { partitionProductImages } from "./cutout-contract.ts";

export interface RawCategoryRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  display_order: number;
}

export interface RawProductImageRow {
  id: string;
  product_id: string;
  variant_id: string | null;
  cloudinary_public_id: string;
  secure_url: string;
  alt_text: string;
  sort_order: number;
  role: ImageRole;
  width: number | null;
  height: number | null;
}

export interface RawProductVariantRow {
  id: string;
  product_id: string;
  sku: string;
  size_label: string | null;
  color_label: string | null;
  price_override_paise: number | null;
  active: boolean;
}

export interface RawProductRow {
  id: string;
  category_id: string | null;
  slug: string;
  sku: string;
  title: string;
  description: string | null;
  material_disclosure: string | null;
  plating_disclosure: string | null;
  care_instructions: string | null;
  mrp_paise: number;
  price_paise: number;
  currency: string;
  badge_label: ProductBadge | null;
  occasion: ProductOccasion | null;
  primary_color: string | null;
  weight_grams: number | null;
  dimensions_text: string | null;
  sparkle_video_url?: string | null;
}

export function mapCategoryRowToDTO(row: RawCategoryRow): PublicCategoryDTO {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    imageUrl: row.image_url,
    displayOrder: row.display_order,
  };
}

export function mapImageRowToDTO(row: RawProductImageRow): PublicProductImageDTO {
  return {
    id: row.id,
    url: row.secure_url,
    cloudinaryPublicId: row.cloudinary_public_id,
    altText: row.alt_text,
    role: row.role,
    width: row.width,
    height: row.height,
    sortOrder: row.sort_order,
    variantId: row.variant_id,
  };
}

export function pickHeroImage(
  images: readonly PublicProductImageDTO[]
): PublicProductImageDTO | null {
  if (images.length === 0) {
    return null;
  }
  const sorted = [...images].sort((a, b) => a.sortOrder - b.sortOrder);
  return sorted.find((img) => img.role === "hero") ?? sorted[0] ?? null;
}

export function mapVariantRowsToDTO(
  variants: readonly RawProductVariantRow[],
  basePricePaise: number,
  availabilityByVariantId: ReadonlyMap<string, boolean>
): PublicProductVariantDTO[] {
  return variants
    .filter((variant) => variant.active)
    .map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      sizeLabel: variant.size_label,
      colorLabel: variant.color_label,
      effectivePricePaise: variant.price_override_paise ?? basePricePaise,
      inStock: availabilityByVariantId.get(variant.id) ?? false,
    }));
}

export function mapProductToCardDTO(params: {
  product: RawProductRow;
  category: RawCategoryRow | null;
  images: readonly RawProductImageRow[];
  variants: readonly RawProductVariantRow[];
  availabilityByVariantId: ReadonlyMap<string, boolean>;
}): PublicProductCardDTO {
  const { galleryImages } = partitionProductImages(
    params.images.map(mapImageRowToDTO)
  );
  const mappedVariants = mapVariantRowsToDTO(
    params.variants,
    params.product.price_paise,
    params.availabilityByVariantId
  );

  return {
    id: params.product.id,
    slug: params.product.slug,
    sku: params.product.sku,
    title: params.product.title,
    categorySlug: params.category?.slug ?? null,
    categoryName: params.category?.name ?? null,
    mrpPaise: params.product.mrp_paise,
    pricePaise: params.product.price_paise,
    currency: params.product.currency,
    badgeLabel: params.product.badge_label,
    occasion: params.product.occasion,
    primaryColor: params.product.primary_color,
    heroImage: pickHeroImage(galleryImages),
    sparkleVideoUrl: params.product.sparkle_video_url ?? null,
    inStock: mappedVariants.some((variant) => variant.inStock),
  };
}

export function mapProductToDetailDTO(params: {
  product: RawProductRow;
  category: RawCategoryRow | null;
  images: readonly RawProductImageRow[];
  variants: readonly RawProductVariantRow[];
  availabilityByVariantId: ReadonlyMap<string, boolean>;
}): PublicProductDetailDTO {
  const sortedImages = [...params.images]
    .map(mapImageRowToDTO)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const { galleryImages, cutoutImage } = partitionProductImages(sortedImages);
  const mappedVariants = mapVariantRowsToDTO(
    params.variants,
    params.product.price_paise,
    params.availabilityByVariantId
  );

  return {
    ...mapProductToCardDTO(params),
    description: params.product.description,
    materialDisclosure: params.product.material_disclosure,
    platingDisclosure: params.product.plating_disclosure,
    careInstructions: params.product.care_instructions,
    weightGrams: params.product.weight_grams,
    dimensionsText: params.product.dimensions_text,
    cutoutImageUrl: cutoutImage?.url ?? null,
    images: galleryImages,
    variants: mappedVariants,
  };
}
