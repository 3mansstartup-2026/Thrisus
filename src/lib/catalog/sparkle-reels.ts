import { resolveReelLookImage } from "./fallback-media.ts";
import type { PublicProductCardDTO } from "./types.ts";

export interface ReelLookItem {
  id: string;
  moodLabel: string;
  caption: string;
  productTitle: string;
  pricePaise: number;
  href: string;
  imageUrl: string;
  videoUrl?: string | null;
}

export const DEFAULT_REEL_LOOKS: readonly ReelLookItem[] = [
  {
    id: "reel-1",
    moodLabel: "Heritage Drape",
    caption: "Antique gold-tone haram for Kanjeevaram silk",
    productTitle: "Temple-Style Haram Necklace Set",
    pricePaise: 249900,
    href: "/products/synthetic-haram-set",
    imageUrl: "/images/thrisus/reel-heritage-drape.jpg",
  },
  {
    id: "reel-2",
    moodLabel: "Bridal Layering",
    caption: "Pairing a choker with a long temple haram",
    productTitle: "Royal Bridal Choker Suite",
    pricePaise: 429900,
    href: "/products/synthetic-bridal-choker-suite",
    imageUrl: "/images/thrisus/reel-bridal-layering.jpg",
  },
  {
    id: "reel-3",
    moodLabel: "Sangeet Sway",
    caption: "Pearl-drop jhumkas styled with pastel silk",
    productTitle: "Festive Pearl-Drop Jhumka Pair",
    pricePaise: 99900,
    href: "/products/synthetic-jhumka-pair",
    imageUrl: "/images/thrisus/reel-sangeet-sway.jpg",
  },
  {
    id: "reel-4",
    moodLabel: "Festive Stack",
    caption: "Emerald kundan bangles under warm chandeliers",
    productTitle: "Emerald Kundan Stone Bangle Pair",
    pricePaise: 149900,
    href: "/products/synthetic-kundan-bangle-pair",
    imageUrl: "/images/thrisus/reel-festive-stack.jpg",
  },
] as const;

const REEL_META_BY_SLUG: Readonly<
  Record<string, { moodLabel: string; caption: string }>
> = {
  "synthetic-haram-set": {
    moodLabel: "Heritage Drape",
    caption: "Antique gold-tone haram for Kanjeevaram silk",
  },
  "synthetic-bridal-choker-suite": {
    moodLabel: "Bridal Layering",
    caption: "Pairing a choker with a long temple haram",
  },
  "synthetic-jhumka-pair": {
    moodLabel: "Sangeet Sway",
    caption: "Pearl-drop jhumkas styled with pastel silk",
  },
  "synthetic-kundan-bangle-pair": {
    moodLabel: "Festive Stack",
    caption: "Emerald kundan bangles under warm chandeliers",
  },
};

function resolveReelCopy(
  prod: PublicProductCardDTO,
  idx: number
): { moodLabel: string; caption: string } {
  const bySlug = REEL_META_BY_SLUG[prod.slug];
  if (bySlug) {
    return bySlug;
  }
  const fallback = DEFAULT_REEL_LOOKS[idx];
  return {
    moodLabel: fallback?.moodLabel ?? "Editorial Look",
    caption:
      fallback?.caption ??
      `Styled from the ${prod.categoryName ?? "Royal"} edit`,
  };
}

export function buildSparkleReelItems(
  products: readonly PublicProductCardDTO[]
): readonly ReelLookItem[] {
  const videoProducts = products.filter(
    (p) => typeof p.sparkleVideoUrl === "string" && p.sparkleVideoUrl.trim().length > 0
  );
  const source = videoProducts.length > 0 ? videoProducts : products;
  if (source.length === 0) {
    return DEFAULT_REEL_LOOKS;
  }

  return source.slice(0, 4).map((prod, idx) => {
    const meta = resolveReelCopy(prod, idx);
    return {
      id: `reel-${prod.id}`,
      moodLabel: meta.moodLabel,
      caption: meta.caption,
      productTitle: prod.title,
      pricePaise: prod.pricePaise,
      href: `/products/${encodeURIComponent(prod.slug)}`,
      imageUrl: prod.heroImage?.url ?? resolveReelLookImage(prod.slug, idx),
      videoUrl: prod.sparkleVideoUrl ?? null,
    };
  });
}
