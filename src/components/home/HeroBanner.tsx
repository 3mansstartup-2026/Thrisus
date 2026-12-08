import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CrownCrestIcon } from "@/components/ui/icons";

/**
 * Mobile-first editorial hero banner for THRISUS Royal Adornments.
 * Stacks cleanly at 360px/390px and splits into an editorial two-column layout
 * at tablet/desktop viewports with an explicit 4:5 portrait showcase frame.
 */
export function HeroBanner() {
  return (
    <section
      className="thrisus-hero"
      aria-labelledby="thrisus-hero-heading"
      data-testid="home-hero"
    >
      <div className="thrisus-hero__copy">
        <Badge tone="gold" className="thrisus-hero__eyebrow">
          <CrownCrestIcon width={14} height={14} />
          <span>The Royal Bridal &amp; Festive Edit</span>
        </Badge>

        <h1 id="thrisus-hero-heading" className="thrisus-hero__title">
          Heirloom Splendor, Crafted for Modern Royalty
        </h1>

        <p className="thrisus-hero__subtitle">
          Discover lightweight kundan chokers, temple-inspired harams, and
          champagne-gold toned accents designed for weddings, sangeet nights, and
          effortless everyday grace.
        </p>

        <div className="thrisus-hero__actions">
          <Button
            href="/collections/bridal"
            variant="primary"
            size="lg"
            data-testid="hero-primary-cta"
          >
            Explore Bridal Edit
          </Button>
          <Button
            href="#featured-adornments"
            variant="secondary"
            size="lg"
            data-testid="hero-secondary-cta"
          >
            Shop Bestsellers
          </Button>
        </div>
      </div>

      <div className="thrisus-hero__visual" aria-label="Featured bridal jewelry silhouette">
        <div className="thrisus-hero__frame">
          <div className="thrisus-hero__ornament" aria-hidden="true">
            <svg
              viewBox="0 0 320 400"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="thrisus-hero__svg"
            >
              <defs>
                <radialGradient id="thrisusGlow" cx="50%" cy="38%" r="55%">
                  <stop offset="0%" stopColor="#F5F0F9" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#2D0E45" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width="320" height="400" fill="#2D0E45" />
              <rect width="320" height="400" fill="url(#thrisusGlow)" />
              <path
                d="M28 372V160C28 87.098 87.098 28 160 28C232.902 28 292 87.098 292 160V372H28Z"
                stroke="#C6A365"
                strokeOpacity="0.55"
                strokeWidth="1.5"
              />
              <path
                d="M84 148C104 206 130 232 160 232C190 232 216 206 236 148"
                stroke="#C6A365"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M98 162C116 212 136 234 160 234C184 234 204 212 222 162"
                stroke="#E9DDF4"
                strokeOpacity="0.85"
                strokeWidth="1.5"
                strokeDasharray="4 6"
              />
              <circle cx="160" cy="248" r="14" stroke="#C6A365" strokeWidth="2.5" />
              <circle cx="160" cy="248" r="5" fill="#C6A365" />
              <path d="M160 262V282" stroke="#C6A365" strokeWidth="2" />
              <circle cx="160" cy="288" r="6" fill="#E9DDF4" />
              <circle cx="122" cy="222" r="5" fill="#C6A365" />
              <circle cx="198" cy="222" r="5" fill="#C6A365" />
              <circle cx="98" cy="184" r="4" fill="#C6A365" />
              <circle cx="222" cy="184" r="4" fill="#C6A365" />
            </svg>
          </div>
          <div className="thrisus-hero__caption">
            <span className="thrisus-hero__caption-tag">Signature Suite</span>
            <p className="thrisus-hero__caption-title">
              Maharani Kundan &amp; Antique Gold Finish
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
