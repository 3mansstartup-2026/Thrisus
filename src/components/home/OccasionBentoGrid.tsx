import Image from "next/image";
import Link from "next/link";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ChevronRightIcon } from "@/components/ui/icons";
import { OCCASION_MEDIA_MAP } from "@/lib/catalog/fallback-media";

interface BudgetTierItem {
  id: string;
  label: string;
  hint: string;
  href: string;
}

const BUDGET_TIERS: readonly BudgetTierItem[] = [
  {
    id: "under-999",
    label: "Under ₹999",
    hint: "Daily Grace & Essentials",
    href: "/collections?maxPricePaise=99900",
  },
  {
    id: "999-1999",
    label: "₹999 – ₹1,999",
    hint: "Statement Earrings & Bangles",
    href: "/collections?minPricePaise=99900&maxPricePaise=199900",
  },
  {
    id: "2000-3999",
    label: "₹2,000 – ₹3,999",
    hint: "Temple & Occasion Sets",
    href: "/collections?minPricePaise=200000&maxPricePaise=399900",
  },
  {
    id: "4000-above",
    label: "₹4,000 & above",
    hint: "Grand Bridal Suites",
    href: "/collections?minPricePaise=400000",
  },
] as const;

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
      "Layered Kundan chokers, temple harams, and heirloom bridal suites for wedding ceremonies.",
    href: "/collections?occasion=bridal",
    featured: true,
  },
  {
    id: "minimal-daily",
    eyebrow: "9-to-5 Minimal",
    title: "Everyday Whisper",
    description:
      "Lightweight pearl drops and delicate gold-tone silhouettes made for everyday elegance.",
    href: "/collections?occasion=daily",
  },
  {
    id: "cocktail-soiree",
    eyebrow: "Sangeet & Evening",
    title: "Cocktail Soirée",
    description:
      "Sculptural stone cuffs and statement jhumkas catching evening chandelier light.",
    href: "/collections?occasion=festive",
  },
] as const;

/**
 * Reference "Shop by Budget" 2x2 white card grid with gold "Explore ->" row,
 * paired with the AI Studio 2-column visual occasion bento cards below.
 */
export function OccasionBentoGrid() {
  return (
    <section
      className="thrisus-home-section"
      aria-labelledby="shop-by-budget-heading"
      data-testid="home-occasion-bento"
    >
      <div className="thrisus-budget-block">
        <SectionHeading
          id="shop-by-budget-heading"
          title="Shop by Budget"
          subtitle="Luxury within reach for every celebration"
        />
        <div className="thrisus-budget-grid">
          {BUDGET_TIERS.map((tier) => (
            <Link
              key={tier.id}
              href={tier.href}
              className="thrisus-budget-card"
              data-testid={`budget-card-${tier.id}`}
            >
              <div>
                <span className="thrisus-budget-card__label">{tier.label}</span>
                <span className="thrisus-budget-card__hint">{tier.hint}</span>
              </div>
              <span className="thrisus-budget-card__cta">
                <span>Explore</span>
                <span aria-hidden="true">→</span>
              </span>
            </Link>
          ))}
        </div>
      </div>

      <div className="thrisus-bento-grid" aria-label="Shop by occasion">
        {OCCASION_ITEMS.map((item) => {
          const mediaUrl = OCCASION_MEDIA_MAP[item.id];
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`thrisus-bento-card${
                item.featured ? " thrisus-bento-card--featured" : ""
              }`}
              data-testid={`occasion-card-${item.id}`}
            >
              {mediaUrl ? (
                <Image
                  src={mediaUrl}
                  alt=""
                  fill
                  loading="eager"
                  unoptimized
                  sizes="(max-width: 767px) 92vw, 46vw"
                  className="thrisus-bento-card__media"
                />
              ) : null}
              <div className="thrisus-bento-card__scrim" aria-hidden="true" />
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
          );
        })}
      </div>
    </section>
  );
}
