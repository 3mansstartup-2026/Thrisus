import type {
  PublicProductCardDTO,
  PublicProductImageDTO,
} from "@/lib/catalog/types";

export const HERO_EDITORIAL_IMAGE = "/images/thrisus/hero-bridal-editorial.jpg";

export const OCCASION_MEDIA_MAP: Readonly<Record<string, string>> = {
  "bridal-edit": "/images/thrisus/occasion-bridal.jpg",
  "minimal-daily": "/images/thrisus/occasion-daily.jpg",
  "cocktail-soiree": "/images/thrisus/occasion-festive.jpg",
};

const CATEGORY_IMAGE_MAP: Readonly<Record<string, string>> = {
  necklaces: "/images/thrisus/cat-necklaces.jpg",
  bridal: "/images/thrisus/cat-bridal.jpg",
  earrings: "/images/thrisus/cat-earrings.jpg",
  bangles: "/images/thrisus/cat-bangles.jpg",
  "maang-tikka": "/images/thrisus/cat-maang-tikka.jpg",
  "new-arrivals": "/images/thrisus/cat-bridal.jpg",
};

const PRODUCT_SLUG_IMAGE_MAP: Readonly<Record<string, string>> = {
  "synthetic-haram-set": "/images/thrisus/prod-haram-set.jpg",
  "synthetic-bridal-choker-suite": "/images/thrisus/prod-bridal-choker.jpg",
  "synthetic-jhumka-pair": "/images/thrisus/prod-jhumka-pair.jpg",
  "synthetic-kundan-bangle-pair": "/images/thrisus/prod-kundan-bangles.jpg",
};

const REEL_BY_SLUG_MAP: Readonly<Record<string, string>> = {
  "synthetic-haram-set": "/images/thrisus/reel-heritage-drape.jpg",
  "synthetic-bridal-choker-suite": "/images/thrisus/reel-bridal-layering.jpg",
  "synthetic-jhumka-pair": "/images/thrisus/reel-sangeet-sway.jpg",
  "synthetic-kundan-bangle-pair": "/images/thrisus/reel-festive-stack.jpg",
};

const REEL_ORDERED_FALLBACKS: readonly string[] = [
  "/images/thrisus/reel-bridal-layering.jpg",
  "/images/thrisus/reel-sangeet-sway.jpg",
  "/images/thrisus/reel-festive-stack.jpg",
  "/images/thrisus/reel-heritage-drape.jpg",
];

const PRODUCT_SLUG_CUTOUT_MAP: Readonly<Record<string, string>> = {
  "synthetic-haram-set": "/images/thrisus/cutouts/cutout-haram-set.png",
  "synthetic-bridal-choker-suite": "/images/thrisus/cutouts/cutout-bridal-choker.png",
  "synthetic-jhumka-pair": "/images/thrisus/cutouts/cutout-jhumka-pair.png",
  "synthetic-kundan-bangle-pair": "/images/thrisus/cutouts/cutout-kundan-bangles.png",
};

/**
 * Resolves a pre-extracted transparent RGBA PNG cutout for Try-On when a live
 * DB `cutout` image is not yet attached.
 */
export function resolveProductCutoutImageUrl(params: {
  slug?: string | null;
  categorySlug?: string | null;
}): string {
  const s = (params.slug ?? "").toLowerCase();
  if (PRODUCT_SLUG_CUTOUT_MAP[s]) {
    return PRODUCT_SLUG_CUTOUT_MAP[s]!;
  }
  const cat = (params.categorySlug ?? "").toLowerCase();
  if (s.includes("bangle") || s.includes("kada") || cat.includes("bangle")) {
    return "/images/thrisus/cutouts/cutout-kundan-bangles.png";
  }
  if (
    s.includes("jhumka") ||
    s.includes("earring") ||
    s.includes("chandbali") ||
    cat.includes("earring")
  ) {
    return "/images/thrisus/cutouts/cutout-jhumka-pair.png";
  }
  if (s.includes("choker") || s.includes("bridal") || cat.includes("bridal")) {
    return "/images/thrisus/cutouts/cutout-bridal-choker.png";
  }
  return "/images/thrisus/cutouts/cutout-haram-set.png";
}

function matchProductStudioImage(slug?: string | null, categorySlug?: string | null): string {
  const s = (slug ?? "").toLowerCase();
  if (PRODUCT_SLUG_IMAGE_MAP[s]) {
    return PRODUCT_SLUG_IMAGE_MAP[s]!;
  }
  const cat = (categorySlug ?? "").toLowerCase();
  if (s.includes("bangle") || s.includes("kada") || cat.includes("bangle")) {
    return "/images/thrisus/prod-kundan-bangles.jpg";
  }
  if (
    s.includes("jhumka") ||
    s.includes("earring") ||
    s.includes("chandbali") ||
    cat.includes("earring")
  ) {
    return "/images/thrisus/prod-jhumka-pair.jpg";
  }
  if (s.includes("choker") || s.includes("bridal") || cat.includes("bridal")) {
    return "/images/thrisus/prod-bridal-choker.jpg";
  }
  if (s.includes("tikka") || cat.includes("tikka")) {
    return "/images/thrisus/cat-maang-tikka.jpg";
  }
  return "/images/thrisus/prod-haram-set.jpg";
}

/**
 * Resolves curated studio photography for category medallions, preferring live
 * category `imageUrl` when configured and falling back deterministically by slug.
 */
export function resolveCategoryImageUrl(
  slug: string,
  explicitUrl?: string | null
): string {
  if (explicitUrl && explicitUrl.trim().length > 0) {
    return explicitUrl;
  }
  const normalized = slug.toLowerCase();
  if (CATEGORY_IMAGE_MAP[normalized]) {
    return CATEGORY_IMAGE_MAP[normalized]!;
  }
  if (normalized.includes("bangle") || normalized.includes("kada")) {
    return "/images/thrisus/cat-bangles.jpg";
  }
  if (normalized.includes("earring") || normalized.includes("jhumka")) {
    return "/images/thrisus/cat-earrings.jpg";
  }
  if (normalized.includes("tikka")) {
    return "/images/thrisus/cat-maang-tikka.jpg";
  }
  if (normalized.includes("necklace") || normalized.includes("haram")) {
    return "/images/thrisus/cat-necklaces.jpg";
  }
  return "/images/thrisus/cat-bridal.jpg";
}

/**
 * Returns curated fallback photography URL and alt text for Home/PLP 4:5 cards.
 */
export function resolveProductFallbackImage(
  product: Pick<PublicProductCardDTO, "slug" | "categorySlug" | "title">
): Pick<PublicProductImageDTO, "url" | "altText"> {
  return {
    url: matchProductStudioImage(product.slug, product.categorySlug),
    altText: `${product.title} — studio view`,
  };
}

/**
 * Resolves 9:16 editorial lookbook photography for Sparkle in Motion reel cards.
 */
export function resolveReelLookImage(slug?: string | null, index = 0): string {
  const s = (slug ?? "").toLowerCase();
  if (REEL_BY_SLUG_MAP[s]) {
    return REEL_BY_SLUG_MAP[s]!;
  }
  if (s.includes("bangle") || s.includes("kada")) {
    return "/images/thrisus/reel-festive-stack.jpg";
  }
  if (s.includes("earring") || s.includes("jhumka")) {
    return "/images/thrisus/reel-sangeet-sway.jpg";
  }
  if (s.includes("choker") || s.includes("bridal")) {
    return "/images/thrisus/reel-bridal-layering.jpg";
  }
  return (
    REEL_ORDERED_FALLBACKS[index % REEL_ORDERED_FALLBACKS.length] ??
    "/images/thrisus/reel-bridal-layering.jpg"
  );
}

export interface PdpGallerySlide {
  id: string;
  url: string;
  alt: string;
  caption: string;
}

/**
 * Builds crisp 4:5 gallery slides for PDP when database product images are
 * empty, pairing the signature studio view with a goldsmith craft macro and
 * styled ceremony drape frame.
 */
export function resolvePdpFallbackSlides(params: {
  slug?: string | null;
  categorySlug?: string | null;
  categoryName?: string | null;
  title: string;
}): readonly PdpGallerySlide[] {
  const primaryUrl = matchProductStudioImage(params.slug, params.categorySlug);
  const drapeUrl = resolveReelLookImage(params.slug ?? params.categorySlug, 0);

  return [
    {
      id: "slide-hero",
      url: primaryUrl,
      alt: `${params.title} studio front silhouette`,
      caption: `${params.categoryName ?? "Heritage"} • Studio Front View`,
    },
    {
      id: "slide-detail",
      url: "/images/thrisus/prod-detail-macro.jpg",
      alt: `${params.title} handcrafted antique gold craft detail`,
      caption: "Antique Finish & Craftsmanship Detail",
    },
    {
      id: "slide-drape",
      url: drapeUrl,
      alt: `${params.title} ceremony styling drape`,
      caption: "Ceremony Drape & Proportion Lookbook",
    },
  ];
}
