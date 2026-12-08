import { describe, expect, it } from "vitest";
import {
  buildProductJsonLd,
  evaluateIndianPincodeStub,
  PREVIEW_PRODUCT_DETAILS,
} from "../../src/components/pdp/preview-fixtures";

describe("@pdp @catalog PDP helpers, PIN stub validation, and JSON-LD", () => {
  it("validates 6-digit Indian PIN codes and rejects malformed inputs", () => {
    const validMetro = evaluateIndianPincodeStub("600001");
    expect(validMetro.valid).toBe(true);
    expect(validMetro.message).toContain("600001");
    expect(validMetro.message).toContain("estimate preview");

    const invalidShort = evaluateIndianPincodeStub("6000");
    expect(invalidShort.valid).toBe(false);

    const invalidLeadingZero = evaluateIndianPincodeStub("012345");
    expect(invalidLeadingZero.valid).toBe(false);
  });

  it("builds Product JSON-LD strictly from selected variant price and availability", () => {
    const bangle = PREVIEW_PRODUCT_DETAILS["synthetic-kundan-bangle-pair"]!;
    const inStockVariant = bangle.variants[0]!;
    const outOfStockVariant = bangle.variants[1]!;

    const jsonInStock = buildProductJsonLd(bangle, inStockVariant) as {
      sku: string;
      offers: { price: string; availability: string; priceCurrency: string };
    };
    expect(jsonInStock.sku).toBe("TH-SEED-005-24");
    expect(jsonInStock.offers.price).toBe("1499.00");
    expect(jsonInStock.offers.priceCurrency).toBe("INR");
    expect(jsonInStock.offers.availability).toBe("https://schema.org/InStock");

    const jsonOos = buildProductJsonLd(bangle, outOfStockVariant) as {
      sku: string;
      offers: { price: string; availability: string };
    };
    expect(jsonOos.sku).toBe("TH-SEED-005-26");
    expect(jsonOos.offers.price).toBe("1599.00");
    expect(jsonOos.offers.availability).toBe("https://schema.org/OutOfStock");
  });
});
