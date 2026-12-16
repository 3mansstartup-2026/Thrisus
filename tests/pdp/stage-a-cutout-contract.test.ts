import { describe, expect, it } from "vitest";
import {
  partitionProductImages,
  resolveTryOnCutoutSource,
} from "../../src/lib/catalog/cutout-contract";

describe("Stage A transparent cutout contract", () => {
  it("separates cutout role from hero, detail, and lifestyle gallery slides", () => {
    const rows = [
      { id: "img-1", role: "hero", url: "https://cdn.example.com/hero.jpg" },
      { id: "img-cutout", role: "cutout", url: "https://cdn.example.com/cutout.png" },
      { id: "img-2", role: "detail", url: "https://cdn.example.com/detail.jpg" },
      { id: "img-3", role: "lifestyle", url: "https://cdn.example.com/lifestyle.jpg" },
    ];

    const { galleryImages, cutoutImage } = partitionProductImages(rows);
    expect(cutoutImage?.id).toBe("img-cutout");
    expect(cutoutImage?.url).toBe("https://cdn.example.com/cutout.png");
    expect(galleryImages.map((g) => g.role)).toEqual(["hero", "detail", "lifestyle"]);
  });

  it("prioritizes pre-extracted cutoutImageUrl over fallback studio photo in VirtualTryOnModal", () => {
    expect(
      resolveTryOnCutoutSource({
        cutoutImageUrl: "https://cdn.example.com/cutout.png",
        productImageUrl: "https://cdn.example.com/hero.jpg",
      })
    ).toEqual({
      sourceUrl: "https://cdn.example.com/cutout.png",
      isPreExtracted: true,
    });

    expect(
      resolveTryOnCutoutSource({
        cutoutImageUrl: null,
        productImageUrl: "https://cdn.example.com/hero.jpg",
      })
    ).toEqual({
      sourceUrl: "https://cdn.example.com/hero.jpg",
      isPreExtracted: false,
    });
  });
});
