import type {
  ImageRole,
  ProductBadge,
  ProductOccasion,
} from "@/types/database.types";

export interface PublicCategoryDTO {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  displayOrder: number;
}

export interface PublicProductImageDTO {
  id: string;
  url: string;
  cloudinaryPublicId: string;
  altText: string;
  role: ImageRole;
  width: number | null;
  height: number | null;
  sortOrder: number;
  variantId: string | null;
}

export interface PublicProductVariantDTO {
  id: string;
  sku: string;
  sizeLabel: string | null;
  colorLabel: string | null;
  effectivePricePaise: number;
  inStock: boolean;
}

export interface PublicProductCardDTO {
  id: string;
  slug: string;
  sku: string;
  title: string;
  categorySlug: string | null;
  categoryName: string | null;
  mrpPaise: number;
  pricePaise: number;
  currency: string;
  badgeLabel: ProductBadge | null;
  occasion: ProductOccasion | null;
  primaryColor: string | null;
  heroImage: PublicProductImageDTO | null;
  sparkleVideoUrl?: string | null;
  inStock: boolean;
}

export interface PublicProductDetailDTO extends PublicProductCardDTO {
  description: string | null;
  materialDisclosure: string | null;
  platingDisclosure: string | null;
  careInstructions: string | null;
  weightGrams: number | null;
  dimensionsText: string | null;
  cutoutImageUrl?: string | null;
  images: PublicProductImageDTO[];
  variants: PublicProductVariantDTO[];
}

export interface CatalogPaginationDTO {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface CatalogAppliedFiltersDTO {
  category: string | null;
  q: string | null;
  occasion: ProductOccasion | null;
  color: string | null;
  minPricePaise: number | null;
  maxPricePaise: number | null;
  inStock: boolean | null;
  badge: ProductBadge | null;
  sort: "featured" | "newest" | "price_asc" | "price_desc";
}

export interface PublicOfferDTO {
  code: string;
  title: string;
  discountType: "percent" | "flat_paise";
  discountValue: number;
  maxDiscountPaise: number;
  minOrderPaise: number;
  paymentScope: "ALL" | "PREPAID_ONLY";
  firstOrderOnly: boolean;
}

export interface CatalogListResponseDTO {
  items: PublicProductCardDTO[];
  categories: PublicCategoryDTO[];
  pagination: CatalogPaginationDTO;
  appliedFilters: CatalogAppliedFiltersDTO;
}
