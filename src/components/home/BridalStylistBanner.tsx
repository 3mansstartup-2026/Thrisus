import { Button } from "@/components/ui/Button";

/**
 * Mid-page dark royal plum banner card featuring a satin gold pill eyebrow,
 * serif display title, and gold action button matching the promotional block in the reference.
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
          <span className="thrisus-stylist-banner__pill">FESTIVE CONCIERGE</span>
          <h2 id="bridal-stylist-heading" className="thrisus-stylist-banner__title">
            Curated Jewellery Sets &amp; Bridal Styling
          </h2>
          <p className="thrisus-stylist-banner__desc">
            Pair our royal chokers, temple harams, and jhumkas to match your
            ceremony palette — delivered with velvet keepsake packaging.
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
