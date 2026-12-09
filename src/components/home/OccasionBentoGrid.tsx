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
  href: string;
}

const OCCASION_ITEMS: readonly OccasionCardItem[] = [
  {
    id: "bridal-edit",
    eyebrow: "Muhurtham & Reception",
    title: "The Bridal Edit",
    href: "/collections?occasion=bridal",
  },
  {
    id: "minimal-daily",
    eyebrow: "9-to-5 Minimal",
    title: "Everyday Whisper",
    href: "/collections?occasion=daily",
  },
  {
    id: "cocktail-soiree",
    eyebrow: "Sangeet & Evening",
    title: "Cocktail Soirée",
    href: "/collections?occasion=festive",
  },
] as const;

/**
 * Reference "Shop by Budget" 2x2 white card grid with gold "Explore ->" row,
 * paired cleanly with occasion quick-links below.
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

      <div className="thrisus-occasion-strip" aria-label="Shop by occasion">
        {OCCASION_ITEMS.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className="thrisus-occasion-pill-card"
            data-testid={`occasion-card-${item.id}`}
          >
            <div>
              <span className="thrisus-occasion-pill-card__eyebrow">{item.eyebrow}</span>
              <span className="thrisus-occasion-pill-card__title">{item.title}</span>
            </div>
            <ChevronRightIcon width={16} height={16} />
          </Link>
        ))}
      </div>
    </section>
  );
}
