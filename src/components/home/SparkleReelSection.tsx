import Link from "next/link";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { formatInrFromPaise } from "@/components/home/formatters";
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
}

const DEFAULT_REEL_LOOKS: readonly ReelLookItem[] = [
  {
    id: "reel-1",
    moodLabel: "Bridal Layering",
    caption: "Pairing a choker with a long temple haram",
    productTitle: "Royal Bridal Choker Suite",
    pricePaise: 429900,
    href: "/products/synthetic-bridal-choker-suite",
  },
  {
    id: "reel-2",
    moodLabel: "Sangeet Sway",
    caption: "Pearl-drop jhumkas styled with pastel silk",
    productTitle: "Festive Pearl-Drop Jhumka Pair",
    pricePaise: 99900,
    href: "/products/synthetic-jhumka-pair",
  },
  {
    id: "reel-3",
    moodLabel: "Festive Stack",
    caption: "Emerald kundan bangles under warm chandeliers",
    productTitle: "Emerald Kundan Stone Bangle Pair",
    pricePaise: 149900,
    href: "/products/synthetic-kundan-bangle-pair",
  },
  {
    id: "reel-4",
    moodLabel: "Heritage Drape",
    caption: "Antique gold-tone haram for Kanjeevaram silk",
    productTitle: "Temple-Style Haram Necklace Set",
    pricePaise: 249900,
    href: "/products/synthetic-haram-set",
  },
] as const;

/**
 * "Sparkle in Motion" 9:16 vertical lookbook cards with floating shoppable
 * product tags. Uses contained CSS scroll-snap on mobile and 4 columns on desktop.
 */
export function SparkleReelSection({ products }: SparkleReelSectionProps) {
  const looks: readonly ReelLookItem[] =
    products.length > 0
      ? products.slice(0, 4).map((prod, idx) => ({
          id: `reel-${prod.id}`,
          moodLabel: DEFAULT_REEL_LOOKS[idx]?.moodLabel ?? "Editorial Look",
          caption:
            DEFAULT_REEL_LOOKS[idx]?.caption ??
            `Styled from the ${prod.categoryName ?? "Royal"} edit`,
          productTitle: prod.title,
          pricePaise: prod.pricePaise,
          href: `/products/${encodeURIComponent(prod.slug)}`,
        }))
      : DEFAULT_REEL_LOOKS;

  return (
    <section
      className="thrisus-home-section"
      aria-labelledby="sparkle-motion-heading"
      data-testid="home-sparkle-reels"
    >
      <SectionHeading
        id="sparkle-motion-heading"
        eyebrow="Lookbook Stories"
        title="Sparkle in Motion"
        subtitle="See how our signature silhouettes drape and catch the light across festive ensembles."
      />

      <div className="thrisus-reel-strip">
        {looks.map((look) => (
          <article key={look.id} className="thrisus-reel-card">
            <div className="thrisus-reel-card__visual" aria-hidden="true">
              <span className="thrisus-reel-card__badge">{look.moodLabel}</span>
              <div className="thrisus-reel-card__motif">
                <svg
                  width="56"
                  height="56"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#C6A365"
                  strokeWidth="1.25"
                >
                  <polygon points="12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9 12 2" />
                </svg>
              </div>
              <p className="thrisus-reel-card__caption">{look.caption}</p>
            </div>

            <Link
              href={look.href}
              className="thrisus-reel-card__tag"
              aria-label={`Shop ${look.productTitle}, ${formatInrFromPaise(look.pricePaise)}`}
            >
              <span className="thrisus-reel-card__tag-title">
                {look.productTitle}
              </span>
              <span className="thrisus-reel-card__tag-price thrisus-tabular">
                {formatInrFromPaise(look.pricePaise)}
              </span>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
