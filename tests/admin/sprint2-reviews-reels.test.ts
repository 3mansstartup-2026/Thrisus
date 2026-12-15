import { describe, expect, it } from "vitest";
import { hasAdminPermission } from "../../src/lib/admin/permissions";
import {
  buildSparkleReelItems,
  DEFAULT_REEL_LOOKS,
} from "../../src/lib/catalog/sparkle-reels";
import type { PublicProductCardDTO } from "../../src/lib/catalog/types";

const BASE_PRODUCT: PublicProductCardDTO = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "royal-kundan-choker",
  sku: "TH-KND-01",
  title: "Royal Kundan Choker",
  categorySlug: "bridal",
  categoryName: "Bridal Sets",
  mrpPaise: 349900,
  pricePaise: 249900,
  currency: "INR",
  badgeLabel: null,
  occasion: "bridal",
  primaryColor: "Gold",
  heroImage: null,
  sparkleVideoUrl: null,
  inStock: true,
};

describe("reviews_moderate RBAC gating", () => {
  it("allows owner, catalog_manager, digital_marketing, and support; denies fulfillment", () => {
    expect(hasAdminPermission("owner", "reviews_moderate")).toBe(true);
    expect(hasAdminPermission("catalog_manager", "reviews_moderate")).toBe(true);
    expect(hasAdminPermission("digital_marketing", "reviews_moderate")).toBe(true);
    expect(hasAdminPermission("support", "reviews_moderate")).toBe(true);
    expect(hasAdminPermission("fulfillment", "reviews_moderate")).toBe(false);
  });
});

describe("SparkleReelSection live video & fallback behavior", () => {
  it("falls back to DEFAULT_REEL_LOOKS when 0 products exist", () => {
    const reels = buildSparkleReelItems([]);
    expect(reels).toHaveLength(DEFAULT_REEL_LOOKS.length);
    expect(reels[0]?.imageUrl).toContain("/images/thrisus/reel-");
  });

  it("prioritizes products with sparkleVideoUrl and builds shoppable links", () => {
    const withoutVideo: PublicProductCardDTO = {
      ...BASE_PRODUCT,
      id: "00000000-0000-4000-8000-000000000002",
      slug: "no-video-piece",
      title: "No Video Piece",
      sparkleVideoUrl: null,
    };
    const withVideo: PublicProductCardDTO = {
      ...BASE_PRODUCT,
      id: "00000000-0000-4000-8000-000000000003",
      slug: "live-reel-piece",
      title: "Live Sparkle Choker",
      pricePaise: 199900,
      sparkleVideoUrl: "https://res.cloudinary.com/demo/video/upload/reel.mp4",
    };

    const reels = buildSparkleReelItems([withoutVideo, withVideo]);
    expect(reels).toHaveLength(1);
    expect(reels[0]?.productTitle).toBe("Live Sparkle Choker");
    expect(reels[0]?.pricePaise).toBe(199900);
    expect(reels[0]?.href).toBe("/products/live-reel-piece");
    expect(reels[0]?.videoUrl).toBe(
      "https://res.cloudinary.com/demo/video/upload/reel.mp4"
    );
  });
});
