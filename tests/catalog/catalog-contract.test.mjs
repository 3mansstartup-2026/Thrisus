import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mapProductToCardDTO,
  mapProductToDetailDTO,
} from "../../src/lib/catalog/mappers.ts";
import {
  catalogQuerySchema,
  productSlugSchema,
  sanitizeSearchTerm,
  SKU_REGEX,
  SLUG_REGEX,
} from "../../src/lib/catalog/schemas.ts";

describe("@catalog and @security query validation, slug/SKU rules, and DTO mapping", () => {
  it("rejects malicious sort, filter, category, and oversized pageSize inputs @security", () => {
    const badSort = catalogQuerySchema.safeParse({
      sort: "price_paise; DROP TABLE products--",
    });
    assert.equal(badSort.success, false);

    const oversizedPage = catalogQuerySchema.safeParse({ pageSize: "1000" });
    assert.equal(oversizedPage.success, false);

    const zeroPage = catalogQuerySchema.safeParse({ page: "0" });
    assert.equal(zeroPage.success, false);

    const negativePage = catalogQuerySchema.safeParse({ page: "-2" });
    assert.equal(negativePage.success, false);

    const badCategory = catalogQuerySchema.safeParse({
      category: "../admin' OR '1'='1",
    });
    assert.equal(badCategory.success, false);

    const invertedPrices = catalogQuerySchema.safeParse({
      minPricePaise: "500000",
      maxPricePaise: "100000",
    });
    assert.equal(invertedPrices.success, false);

    const badSlug = productSlugSchema.safeParse("INVALID_SLUG!");
    assert.equal(badSlug.success, false);
  });

  it("strips PostgREST filter-injection syntax from search queries @security", () => {
    const cleaned = sanitizeSearchTerm("haram,status.eq.draft*(id)%\\';");
    assert.equal(cleaned.includes(","), false);
    assert.equal(cleaned.includes("("), false);
    assert.equal(cleaned.includes("*"), false);
    assert.equal(cleaned.includes("%"), false);
    assert.equal(cleaned.includes("\\"), false);
    assert.equal(cleaned.includes(";"), false);

    const parsed = catalogQuerySchema.safeParse({
      q: "haram,status.eq.draft",
      page: "1",
      pageSize: "12",
      sort: "featured",
    });
    assert.equal(parsed.success, true);
    assert.equal(parsed.data.q, "haram status.eq.draft");
  });

  it("enforces stable slug and uppercase SKU format rules @catalog", () => {
    assert.equal(SLUG_REGEX.test("synthetic-haram-set"), true);
    assert.equal(SLUG_REGEX.test("Synthetic-Haram"), false);
    assert.equal(SLUG_REGEX.test("bad_slug"), false);

    assert.equal(SKU_REGEX.test("TH-SEED-001"), true);
    assert.equal(SKU_REGEX.test("TH-SEED-005-26"), true);
    assert.equal(SKU_REGEX.test("th-seed-001"), false);
    assert.equal(SKU_REGEX.test("TH SEED"), false);
  });

  it("maps published variants, hero image dimensions, and availability without private stock fields @catalog", () => {
    const product = {
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4",
      category_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
      slug: "synthetic-bridal-choker-suite",
      sku: "TH-SEED-003",
      title: "Synthetic Bridal Choker Suite",
      description: "Synthetic bridal choker set.",
      material_disclosure: "Brass-alloy base (sample)",
      plating_disclosure: "Matte antique-tone finish (sample)",
      care_instructions: "Wipe with a dry cloth.",
      mrp_paise: 499900,
      price_paise: 429900,
      currency: "INR",
      badge_label: "new",
      occasion: "bridal",
      primary_color: "Ruby Gold",
      weight_grams: 120,
      dimensions_text: "Choker width: 4.5 cm",
    };

    const category = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
      slug: "bridal",
      name: "Bridal Sets",
      description: "Bridal",
      image_url: null,
      display_order: 2,
    };

    const images = [
      {
        id: "img-2",
        product_id: product.id,
        variant_id: null,
        cloudinary_public_id: "thrisus/dev/detail",
        secure_url: "https://res.cloudinary.com/demo/image/upload/detail.jpg",
        alt_text: "Detail view",
        sort_order: 1,
        role: "detail",
        width: 800,
        height: 1000,
      },
      {
        id: "img-1",
        product_id: product.id,
        variant_id: "var-active",
        cloudinary_public_id: "thrisus/dev/hero",
        secure_url: "https://res.cloudinary.com/demo/image/upload/hero.jpg",
        alt_text: "Hero view",
        sort_order: 0,
        role: "hero",
        width: 800,
        height: 1000,
      },
    ];

    const variants = [
      {
        id: "var-active",
        product_id: product.id,
        sku: "TH-SEED-003-RUB",
        size_label: "Adjustable",
        color_label: "Ruby Gold",
        price_override_paise: null,
        active: true,
      },
      {
        id: "var-inactive",
        product_id: product.id,
        sku: "TH-SEED-003-HID",
        size_label: "Adjustable",
        color_label: "Hidden",
        price_override_paise: 449900,
        active: false,
      },
    ];

    const availability = new Map([
      ["var-active", true],
      ["var-inactive", false],
    ]);

    const card = mapProductToCardDTO({
      product,
      category,
      images,
      variants,
      availabilityByVariantId: availability,
    });

    assert.equal(card.heroImage?.id, "img-1");
    assert.equal(card.heroImage?.width, 800);
    assert.equal(card.heroImage?.height, 1000);
    assert.equal(card.inStock, true);

    const detail = mapProductToDetailDTO({
      product,
      category,
      images,
      variants,
      availabilityByVariantId: availability,
    });

    assert.equal(detail.variants.length, 1);
    assert.equal(detail.variants[0]?.sku, "TH-SEED-003-RUB");
    assert.equal(detail.variants[0]?.effectivePricePaise, 429900);

    const serialized = JSON.stringify(detail);
    assert.equal(serialized.includes("stock_quantity"), false);
    assert.equal(serialized.includes("reserved_quantity"), false);
    assert.equal(serialized.includes("supplier_notes"), false);
  });
});
