import { Button } from "@/components/ui/Button";
import { CrownCrestIcon } from "@/components/ui/icons";

/**
 * Mid-page dark royal plum banner card featuring a Champagne Gold pill eyebrow,
 * serif display title, and gold action button matching the AI Studio & reference layouts.
 */
export function BridalStylistBanner() {
  return (
    <section
      className="thrisus-home-section"
      aria-labelledby="bridal-stylist-heading"
      data-testid="home-bridal-cta"
    >
      <div className="thrisus-stylist-banner">
        <div className="thrisus-stylist-banner__copy">
          <span className="thrisus-stylist-banner__pill">
            <CrownCrestIcon width={14} height={14} />
            <span>Festive Special • Bridal Edit</span>
          </span>
          <h2 id="bridal-stylist-heading" className="thrisus-stylist-banner__title">
            Curated Jewellery Sets &amp; Bridal Styling
          </h2>
          <p className="thrisus-stylist-banner__desc">
            Share your lehenga or saree palette and receive curated Kundan, Polki,
            and temple pairing suggestions with complimentary royal velvet box
            packaging.
          </p>
        </div>

        <div className="thrisus-stylist-banner__action">
          <Button
            href="/contact?topic=bridal-stylist"
            variant="gold"
            size="lg"
            data-testid="bridal-stylist-cta"
          >
            Request Bridal Styling →
          </Button>
        </div>
      </div>
    </section>
  );
}
