import Image from "next/image";
import Link from "next/link";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ChevronRightIcon } from "@/components/ui/icons";
import { formatInrFromPaise } from "@/components/home/formatters";
import { resolveReelLookImage } from "@/lib/catalog/fallback-media";
import type { PublicProductCardDTO } from "@/lib/catalog/types";

export interface SparkleReelSectionProps {
  products: readonly PublicProductCardDTO[];
}

interface ReelLookItem {
  id: string;
  moodLabel: string;
  caption: string;
  productTitle: string;
  pricePaise: number;
  href: string;
  imageUrl: string;
}

const DEFAULT_REEL_LOOKS: readonly ReelLookItem[] = [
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

/**
 * "@ThrisusJewels" / Sparkle in Motion 9:16 editorial lookbook reels
 * with curated AI Studio imagery and direct shoppable product links.
 */
export function SparkleReelSection({ products }: SparkleReelSectionProps) {
  const looks: readonly ReelLookItem[] =
    products.length > 0
      ? products.slice(0, 4).map((prod, idx) => {
          const meta = resolveReelCopy(prod, idx);
          return {
            id: `reel-${prod.id}`,
            moodLabel: meta.moodLabel,
            caption: meta.caption,
            productTitle: prod.title,
            pricePaise: prod.pricePaise,
            href: `/products/${encodeURIComponent(prod.slug)}`,
            imageUrl: resolveReelLookImage(prod.slug, idx),
          };
        })
      : DEFAULT_REEL_LOOKS;

  return (
    <section
      className="thrisus-home-section"
      aria-labelledby="sparkle-motion-heading"
      data-testid="home-sparkle-reels"
    >
      <SectionHeading
        id="sparkle-motion-heading"
        title="@ThrisusJewels"
        subtitle="Tag #ThrisusStyle to be featured"
        action={
          <Link href="/collections/new-arrivals" className="thrisus-follow-pill">
            Follow
          </Link>
        }
      />

      <div className="thrisus-reel-strip">
        {looks.map((look) => (
          <article key={look.id} className="thrisus-reel-card">
            <Image
              src={look.imageUrl}
              alt=""
              fill
              loading="eager"
              unoptimized
              sizes="(max-width: 767px) 220px, 24vw"
              className="thrisus-reel-card__media"
            />
            <div className="thrisus-reel-card__scrim" aria-hidden="true" />

            <div className="thrisus-reel-card__visual" aria-hidden="true">
              <div className="thrisus-reel-card__top-row">
                <span className="thrisus-reel-card__badge">{look.moodLabel}</span>
                <span className="thrisus-reel-card__play-pill">▶ Lookbook</span>
              </div>
              <p className="thrisus-reel-card__caption">{look.caption}</p>
            </div>

            <Link
              href={look.href}
              className="thrisus-reel-card__tag"
              aria-label={`Shop ${look.productTitle}, ${formatInrFromPaise(look.pricePaise)}`}
            >
              <span className="thrisus-reel-card__tag-text">
                <span className="thrisus-reel-card__tag-title">
                  {look.productTitle}
                </span>
                <span className="thrisus-reel-card__tag-price thrisus-tabular">
                  {formatInrFromPaise(look.pricePaise)}
                </span>
              </span>
              <span className="thrisus-reel-card__tag-arrow" aria-hidden="true">
                <ChevronRightIcon width={16} height={16} />
              </span>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
