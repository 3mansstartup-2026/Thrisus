import { Button } from "@/components/ui/Button";
import { CrownCrestIcon } from "@/components/ui/icons";

/**
 * Bridal Stylist Consultation CTA banner styled in Deep Royal Velvet Plum (#2D0E45)
 * with Champagne Gold (#C6A365) accents linking safely to the inquiry page.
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
          <span className="thrisus-stylist-banner__eyebrow">
            <CrownCrestIcon width={16} height={16} />
            <span>Bespoke Trousseau Guidance</span>
          </span>
          <h2 id="bridal-stylist-heading" className="thrisus-stylist-banner__title">
            Planning a Bridal Look? Consult a THRISUS Stylist
          </h2>
          <p className="thrisus-stylist-banner__desc">
            Share your lehenga or saree palette and receive curated choker,
            haram, and jhumka pairing suggestions tailored to your ceremony.
          </p>
        </div>

        <div className="thrisus-stylist-banner__action">
          <Button
            href="/contact?topic=bridal-stylist"
            variant="gold"
            size="lg"
            data-testid="bridal-stylist-cta"
          >
            Request Bridal Styling
          </Button>
        </div>
      </div>
    </section>
  );
}
