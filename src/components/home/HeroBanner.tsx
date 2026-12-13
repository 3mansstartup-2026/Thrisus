"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/components/layout/LanguageContext";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { HERO_EDITORIAL_IMAGE } from "@/lib/catalog/fallback-media";

/**
 * Full-bleed edge-to-edge Deep Royal Velvet Plum (#250045) editorial hero banner
 * with blended campaign photography, Champagne Gold CTA pill, and reference H1 copy.
 */
export function HeroBanner() {
  const { t } = useLanguage();

  return (
    <section
      className="thrisus-hero thrisus-hero--bleed"
      aria-labelledby="thrisus-hero-heading"
      data-testid="home-hero"
    >
      <div className="thrisus-hero__backdrop" aria-hidden="true">
        <Image
          src={HERO_EDITORIAL_IMAGE}
          alt=""
          fill
          priority
          unoptimized
          sizes="100vw"
          className="thrisus-hero__bg-photo"
        />
        <div className="thrisus-hero__bg-scrim" />
      </div>

      <Container className="thrisus-hero__inner">
        <div className="thrisus-hero__content">
          <span className="thrisus-hero__pill">
            <span className="thrisus-hero__pill-dot" aria-hidden="true" />
            <span>{t.hero.pill}</span>
          </span>

          <h1 id="thrisus-hero-heading" className="thrisus-hero__title">
            {t.hero.title}
          </h1>

          <p className="thrisus-hero__subtitle">{t.hero.subtitle}</p>

          <div className="thrisus-hero__actions">
            <Button
              href="/collections/bridal"
              variant="gold"
              size="lg"
              className="thrisus-hero__cta-primary"
              data-testid="hero-primary-cta"
            >
              {t.hero.primaryCta}
            </Button>

            <Link
              href="/collections/bridal"
              className="thrisus-hero__cta-link"
              data-testid="hero-secondary-cta"
            >
              {t.hero.secondaryCta}
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
