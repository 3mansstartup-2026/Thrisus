import type {
  PublicProductDetailDTO,
  PublicProductVariantDTO,
} from "../../lib/catalog/types";

/**
 * Seed-aligned `PublicProductDetailDTO` fixtures for local/CI Worker preview
 * when live Supabase catalog environment variables are unconfigured.
 */
export const PREVIEW_PRODUCT_DETAILS: Record<string, PublicProductDetailDTO> = {
  "synthetic-haram-set": {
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
    description:
      "Regal temple-style long haram necklace paired with coordinated drops, sculpted for comfortable festive and ceremony wear.",
    materialDisclosure: "Copper-zinc alloy base (synthetic sample)",
    platingDisclosure:
      "Gold-tone decorative finish (synthetic sample; pending client verification)",
    careInstructions:
      "Wipe gently with a soft dry cloth after wear and store in a closed pouch away from moisture.",
    weightGrams: 85,
    dimensionsText: "Length: 42 cm adjustable dori cord",
    cutoutImageUrl: "/images/thrisus/cutouts/cutout-haram-set.png",
    images: [],
    variants: [
      {
        id: "var-active-std",
        sku: "TH-SEED-001-STD",
        sizeLabel: "Standard",
        colorLabel: "Antique Gold",
        effectivePricePaise: 249900,
        inStock: true,
      },
    ],
  },
  "synthetic-bridal-choker-suite": {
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
    description:
      "Structured bridal choker and matching earring suite accented with ruby-toned glass stones and cushioned dori backing.",
    materialDisclosure: "Brass-alloy base with synthetic stones (sample)",
    platingDisclosure:
      "Matte antique-tone finish (synthetic sample; pending client verification)",
    careInstructions:
      "Keep away from perfume and water; store flat in a lined keepsake box.",
    weightGrams: 120,
    dimensionsText: "Choker width: 4.5 cm; adjustable dori fit",
    cutoutImageUrl: "/images/thrisus/cutouts/cutout-bridal-choker.png",
    images: [],
    variants: [
      {
        id: "var-bridal-1",
        sku: "TH-SEED-003-RUB",
        sizeLabel: "Adjustable",
        colorLabel: "Ruby Gold",
        effectivePricePaise: 429900,
        inStock: true,
      },
    ],
  },
  "synthetic-jhumka-pair": {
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
    description:
      "Lightweight bell-drop jhumka earrings finished with faux pearl clusters for effortless festive and daytime pairing.",
    materialDisclosure: "Metal alloy with faux pearl drops (synthetic sample)",
    platingDisclosure: "Antique gold-tone finish (synthetic sample)",
    careInstructions: "Store in an individual zip pouch after each wear.",
    weightGrams: 24.5,
    dimensionsText: "Drop length: 5 cm; push-back post closure",
    cutoutImageUrl: "/images/thrisus/cutouts/cutout-jhumka-pair.png",
    images: [],
    variants: [
      {
        id: "var-earring-std",
        sku: "TH-SEED-004-STD",
        sizeLabel: "One Size",
        colorLabel: "Pearl Gold",
        effectivePricePaise: 99900,
        inStock: false,
      },
    ],
  },
  "synthetic-kundan-bangle-pair": {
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
    description:
      "Hand-set emerald glass kundan bangle pair engineered for festive stacking and ceremony wear.",
    materialDisclosure: "Brass alloy with glass stones (synthetic sample)",
    platingDisclosure: "Warm gold-tone finish (synthetic sample)",
    careInstructions: "Avoid direct water contact; wipe dry before storing.",
    weightGrams: 56,
    dimensionsText: "Available in 2-4 and 2-6 bangle sizes",
    cutoutImageUrl: "/images/thrisus/cutouts/cutout-kundan-bangles.png",
    images: [],
    variants: [
      {
        id: "var-bangle-24",
        sku: "TH-SEED-005-24",
        sizeLabel: "2-4",
        colorLabel: "Emerald Gold",
        effectivePricePaise: 149900,
        inStock: true,
      },
      {
        id: "var-bangle-26",
        sku: "TH-SEED-005-26",
        sizeLabel: "2-6",
        colorLabel: "Emerald Gold",
        effectivePricePaise: 159900,
        inStock: false,
      },
    ],
  },
};

export interface PincodeCheckResult {
  valid: boolean;
  message: string;
}

/**
 * Validates a 6-digit Indian PIN code and returns a clearly marked estimate stub
 * until live Shiprocket serviceability is integrated in a later milestone.
 */
export function evaluateIndianPincodeStub(rawPin: string): PincodeCheckResult {
  const cleaned = rawPin.trim();
  if (!/^[1-9][0-9]{5}$/.test(cleaned)) {
    return {
      valid: false,
      message: "Enter a valid 6-digit Indian PIN code (e.g., 600001).",
    };
  }

  const metroPrefixes = new Set(["1", "4", "5", "6"]);
  const windowLabel = metroPrefixes.has(cleaned[0] ?? "")
    ? "3–5 business days"
    : "5–7 business days";

  return {
    valid: true,
    message: `Estimated delivery to ${cleaned}: ${windowLabel} (estimate preview — final courier & COD eligibility confirmed at checkout).`,
  };
}

/**
 * Builds Schema.org `Product` structured data strictly from verified
 * `PublicProductDetailDTO` fields without fabricating ratings or promises.
 */
export function buildProductJsonLd(
  product: PublicProductDetailDTO,
  selectedVariant: PublicProductVariantDTO | null
): Record<string, unknown> {
  const effectivePaise =
    selectedVariant?.effectivePricePaise ?? product.pricePaise;
  const inStock = selectedVariant ? selectedVariant.inStock : product.inStock;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    brand: {
      "@type": "Brand",
      name: "THRISHU’S ORNAMENTS",
    },
    sku: selectedVariant?.sku ?? product.sku,
    description:
      product.description ??
      `${product.title} from THRISHU’S ORNAMENTS.`,
    category: product.categoryName ?? undefined,
    offers: {
      "@type": "Offer",
      priceCurrency: product.currency,
      price: (effectivePaise / 100).toFixed(2),
      availability: inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
  };
}
