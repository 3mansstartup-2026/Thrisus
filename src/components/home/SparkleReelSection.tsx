import Image from "next/image";
import Link from "next/link";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ChevronRightIcon } from "@/components/ui/icons";
import { formatInrFromPaise } from "@/components/home/formatters";
import { buildSparkleReelItems } from "@/lib/catalog/sparkle-reels";
import type { PublicProductCardDTO } from "@/lib/catalog/types";

export interface SparkleReelSectionProps {
  products: readonly PublicProductCardDTO[];
}

/**
 * "@ThrisusJewels" / Sparkle in Motion 9:16 editorial lookbook reels
 * with live Cloudinary 9:16 video support and curated AI Studio fallbacks.
 */
export function SparkleReelSection({ products }: SparkleReelSectionProps) {
  const looks = buildSparkleReelItems(products);

  return (
    <section
      className="thrisus-home-section"
      aria-labelledby="sparkle-motion-heading"
      data-testid="home-sparkle-reels"
    >
      <SectionHeading
        id="sparkle-motion-heading"
        title="@ThrishusOrnaments"
        subtitle="Tag #ThrishusOrnaments to be featured"
        action={
          <Link href="/collections/new-arrivals" className="thrisus-follow-pill">
            Follow
          </Link>
        }
      />

      <div className="thrisus-reel-strip">
        {looks.map((look) => (
          <article key={look.id} className="thrisus-reel-card">
            {look.videoUrl ? (
              <video
                src={look.videoUrl}
                poster={look.imageUrl}
                autoPlay
                muted
                loop
                playsInline
                aria-label={look.productTitle}
                className="thrisus-reel-card__media"
              />
            ) : (
              <Image
                src={look.imageUrl}
                alt=""
                fill
                loading="eager"
                unoptimized
                sizes="(max-width: 767px) 220px, 24vw"
                className="thrisus-reel-card__media"
              />
            )}
            <div className="thrisus-reel-card__scrim" aria-hidden="true" />

            <div className="thrisus-reel-card__visual" aria-hidden="true">
              <div className="thrisus-reel-card__top-row">
                <span className="thrisus-reel-card__badge">{look.moodLabel}</span>
                <span className="thrisus-reel-card__play-pill">
                  {look.videoUrl ? "▶ 9:16 Reel" : "▶ Lookbook"}
                </span>
              </div>
              <p className="thrisus-reel-card__caption">{look.caption}</p>
            </div>

            <Link
              href={look.href}
              className="thrisus-reel-card__tag"
              aria-label={`Shop ${look.productTitle}, ${formatInrFromPaise(look.pricePaise)}`}
            >
              <span className="thrisus-reel-card__tag-text">
                <span className="thrisus-reel-card__tag-title">
                  {look.productTitle}
                </span>
                <span className="thrisus-reel-card__tag-price thrisus-tabular">
                  {formatInrFromPaise(look.pricePaise)}
                </span>
              </span>
              <span className="thrisus-reel-card__tag-arrow" aria-hidden="true">
                <ChevronRightIcon width={16} height={16} />
              </span>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
