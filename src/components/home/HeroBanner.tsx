import Link from "next/link";
import { Button } from "@/components/ui/Button";

/**
 * Mobile-first royal editorial hero banner framed in Deep Imperial Plum (#250045)
 * with Satin Gold (#FDD177) primary CTA and clean bottom gradient overlay matching
 * the reference visual hierarchy while staying visible above both mobile & desktop folds.
 */
export function HeroBanner() {
  return (
    <section
      className="thrisus-hero"
      aria-labelledby="thrisus-hero-heading"
      data-testid="home-hero"
    >
      <div className="thrisus-hero__backdrop" aria-hidden="true">
        <svg
          viewBox="0 0 640 520"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="thrisus-hero__art"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <radialGradient id="thrisusHeroGlow" cx="65%" cy="35%" r="55%">
              <stop offset="0%" stopColor="#FDD177" stopOpacity="0.30" />
              <stop offset="45%" stopColor="#5B2A82" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#250045" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="thrisusHeroArch" x1="320" y1="36" x2="320" y2="480" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFDF9F" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#FDD177" stopOpacity="0.12" />
            </linearGradient>
          </defs>
          <rect width="640" height="520" fill="#250045" />
          <rect width="640" height="520" fill="url(#thrisusHeroGlow)" />
          <path
            d="M190 488V210C190 118.32 264.32 44 356 44C447.68 44 522 118.32 522 210V488"
            stroke="url(#thrisusHeroArch)"
            strokeWidth="1.75"
          />
          <path
            d="M222 488V216C222 142 282 82 356 82C430 82 490 142 490 216V488"
            stroke="#FFDF9F"
            strokeOpacity="0.24"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
          <path
            d="M276 196C296 266 324 294 356 294C388 294 416 266 436 196"
            stroke="#FDD177"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M294 214C312 272 332 296 356 296C380 296 400 272 418 214"
            stroke="#FDF9F2"
            strokeOpacity="0.72"
            strokeWidth="1.5"
            strokeDasharray="4 5"
          />
          <circle cx="356" cy="316" r="18" stroke="#FDD177" strokeWidth="2.5" />
          <circle cx="356" cy="316" r="7" fill="#FDD177" />
          <path d="M356 334V360" stroke="#FDD177" strokeWidth="2" />
          <circle cx="356" cy="368" r="6" fill="#FFDF9F" />
          <circle cx="316" cy="276" r="5" fill="#FDD177" />
          <circle cx="396" cy="276" r="5" fill="#FDD177" />
          <circle cx="290" cy="236" r="4" fill="#FFDF9F" />
          <circle cx="422" cy="236" r="4" fill="#FFDF9F" />
        </svg>
      </div>

      <div className="thrisus-hero__scrim" aria-hidden="true" />

      <div className="thrisus-hero__content">
        <span className="thrisus-hero__pill">
          <span className="thrisus-hero__pill-dot" aria-hidden="true" />
          <span>Festive &amp; Bridal Edit</span>
        </span>

        <h1 id="thrisus-hero-heading" className="thrisus-hero__title">
          Heirloom Splendor, Crafted for Modern Royalty
        </h1>

        <p className="thrisus-hero__subtitle">
          Discover lightweight kundan chokers, temple-inspired harams, and
          champagne-gold accents handcrafted for weddings and festive grace.
        </p>

        <div className="thrisus-hero__actions">
          <Button
            href="/collections/bridal"
            variant="gold"
            size="lg"
            data-testid="hero-primary-cta"
          >
            Explore Bridal Edit
          </Button>
          <Link
            href="#featured-adornments"
            className="thrisus-hero__text-cta"
            data-testid="hero-secondary-cta"
          >
            Shop Bestsellers
          </Link>
        </div>
      </div>
    </section>
  );
}
