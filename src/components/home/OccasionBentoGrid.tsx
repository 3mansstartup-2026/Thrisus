import Link from "next/link";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ChevronRightIcon } from "@/components/ui/icons";

interface OccasionCardItem {
  id: string;
  title: string;
  eyebrow: string;
  description: string;
  href: string;
  featured?: boolean;
}

const OCCASION_ITEMS: readonly OccasionCardItem[] = [
  {
    id: "bridal-edit",
    eyebrow: "Muhurtham & Reception",
    title: "The Bridal Edit",
    description:
      "Regal chokers, layered temple harams, and coordinated bridal suites crafted for heirloom photographs.",
    href: "/collections?occasion=bridal",
    featured: true,
  },
  {
    id: "minimal-daily",
    eyebrow: "9-to-5 Minimal",
    title: "Everyday Whisper",
    description:
      "Feather-light studs, sleek pendants, and subtle gold-tone bangles built for workdays.",
    href: "/collections?occasion=daily",
  },
  {
    id: "cocktail-soiree",
    eyebrow: "Sangeet & Evening",
    title: "Cocktail Soirée",
    description:
      "Statement chandbalis and jewel-toned kundan drops that catch every evening light.",
    href: "/collections?occasion=festive",
  },
] as const;

/**
 * Responsive "Shop by Occasion" bento grid: stacked single column at 360px/390px,
 * transitioning to a two-column asymmetric bento layout at tablet and desktop.
 */
export function OccasionBentoGrid() {
  return (
    <section
      className="thrisus-home-section"
      aria-labelledby="shop-by-occasion-heading"
      data-testid="home-occasion-bento"
    >
      <SectionHeading
        id="shop-by-occasion-heading"
        eyebrow="Dressed by Moment"
        title="Shop by Occasion"
        subtitle="Curated moods from grand wedding mandaps to understated weekday elegance."
      />

      <div className="thrisus-bento-grid">
        {OCCASION_ITEMS.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className={`thrisus-bento-card${
              item.featured ? " thrisus-bento-card--featured" : ""
            }`}
            data-testid={`occasion-card-${item.id}`}
          >
            <div className="thrisus-bento-card__content">
              <span className="thrisus-bento-card__eyebrow">{item.eyebrow}</span>
              <h3 className="thrisus-bento-card__title">{item.title}</h3>
              <p className="thrisus-bento-card__desc">{item.description}</p>
            </div>
            <span className="thrisus-bento-card__cta">
              <span>Explore Edit</span>
              <ChevronRightIcon />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
