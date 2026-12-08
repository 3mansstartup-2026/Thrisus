import { describe, expect, it } from "vitest";
import {
  computeDiscountPercent,
  formatInrFromPaise,
  formatProductBadgeLabel,
  PREVIEW_CATEGORIES,
  PREVIEW_PRODUCTS,
} from "../../src/components/home/formatters";

describe("@catalog home formatting and fixture invariants", () => {
  it("formats integer paise amounts deterministically in Indian Rupee grouping", () => {
    expect(formatInrFromPaise(0)).toBe("₹0");
    expect(formatInrFromPaise(99900)).toBe("₹999");
    expect(formatInrFromPaise(249900)).toBe("₹2,499");
    expect(formatInrFromPaise(12499900)).toBe("₹1,24,999");
    expect(formatInrFromPaise(149950)).toBe("₹1,499.50");
  });

  it("computes discount percentage only when MRP strictly exceeds price", () => {
    expect(computeDiscountPercent(299900, 249900)).toBe(17);
    expect(computeDiscountPercent(249900, 249900)).toBeNull();
    expect(computeDiscountPercent(100000, 120000)).toBeNull();
    expect(computeDiscountPercent(0, 10000)).toBeNull();
  });

  it("maps product badge enums to editorial labels and excludes hidden category fixtures", () => {
    expect(formatProductBadgeLabel("bestseller")).toBe("Bestseller");
    expect(formatProductBadgeLabel("new")).toBe("New Arrival");
    expect(formatProductBadgeLabel("limited")).toBe("Limited Edit");
    expect(formatProductBadgeLabel(null)).toBeNull();

    expect(
      PREVIEW_CATEGORIES.some((cat) => cat.slug === "hidden-category")
    ).toBe(false);
    expect(PREVIEW_PRODUCTS.every((item) => item.pricePaise > 0)).toBe(true);
  });
});
