import Link from "next/link";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ChevronRightIcon } from "@/components/ui/icons";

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
    hint: "Everyday & Festive Drops",
    href: "/collections?maxPricePaise=99900",
  },
  {
    id: "under-1999",
    label: "Under ₹1,999",
    hint: "Jhumkas & Kundan Bangles",
    href: "/collections?maxPricePaise=199900",
  },
  {
    id: "under-2999",
    label: "Under ₹2,999",
    hint: "Temple Harams & Chokers",
    href: "/collections?maxPricePaise=299900",
  },
  {
    id: "bridal-splurge",
    label: "Royal Splurge",
    hint: "Complete Bridal Suites",
    href: "/collections?minPricePaise=300000",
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
 * Combined "Shop by Budget" quick-filter cards (AI Studio 2x2 grid) and
 * "Shop by Occasion" bento layout linking directly to validated `/collections` URLs.
 */
export function OccasionBentoGrid() {
  return (
    <section
      className="thrisus-home-section"
      aria-labelledby="shop-by-occasion-heading"
      data-testid="home-occasion-bento"
    >
      <div className="thrisus-budget-block">
        <SectionHeading
          id="shop-by-budget-heading"
          title="Shop by Budget"
          subtitle="Thoughtful INR price tiers across everyday and bridal collections"
        />
        <div className="thrisus-budget-grid">
          {BUDGET_TIERS.map((tier) => (
            <Link
              key={tier.id}
              href={tier.href}
              className="thrisus-budget-card"
              data-testid={`budget-card-${tier.id}`}
            >
              <span className="thrisus-budget-card__label">{tier.label}</span>
              <span className="thrisus-budget-card__hint">{tier.hint}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="thrisus-occasion-block">
        <SectionHeading
          id="shop-by-occasion-heading"
          title="Shop by Occasion"
          subtitle="Curated moods from grand wedding mandaps to understated weekday grace."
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
      </div>
    </section>
  );
}
