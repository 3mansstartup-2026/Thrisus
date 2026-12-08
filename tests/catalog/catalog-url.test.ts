import { describe, expect, it } from "vitest";
import {
  buildCatalogHref,
  countActiveFilters,
  getActiveFilterChips,
  parseCatalogUrlParams,
} from "../../src/components/catalog/catalog-url";
import {
  filterPreviewCatalog,
  formatInrFromPaise,
  PREVIEW_CATEGORIES,
} from "../../src/components/catalog/formatters";

describe("@catalog URL state, filter chips, and preview filter pipeline", () => {
  it("parses valid filter params and omits defaults when serializing href", () => {
    const parsed = parseCatalogUrlParams({
      category: "bridal",
      occasion: "bridal",
      minPricePaise: "150000",
      maxPricePaise: "500000",
      inStock: "true",
      sort: "price_asc",
      page: "1",
    });

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const href = buildCatalogHref("/collections", parsed.state);
    expect(href).toBe(
      "/collections?category=bridal&occasion=bridal&minPricePaise=150000&maxPricePaise=500000&inStock=true&sort=price_asc"
    );

    const chips = getActiveFilterChips(parsed.state, PREVIEW_CATEGORIES);
    expect(chips.map((c) => c.key)).toEqual([
      "category",
      "occasion",
      "price",
      "inStock",
    ]);
    expect(countActiveFilters(parsed.state)).toBe(4);
  });

  it("rejects malformed or inverted price/sort parameters cleanly", () => {
    const badSort = parseCatalogUrlParams({ sort: "price_paise;DROP" });
    expect(badSort.ok).toBe(false);

    const invertedPrice = parseCatalogUrlParams({
      minPricePaise: "500000",
      maxPricePaise: "100000",
    });
    expect(invertedPrice.ok).toBe(false);

    const badCategory = parseCatalogUrlParams({ category: "../admin" });
    expect(badCategory.ok).toBe(false);
  });

  it("filters and sorts synthetic preview fixtures deterministically", () => {
    const res = filterPreviewCatalog({
      page: 1,
      pageSize: 12,
      occasion: "festive",
      inStock: true,
      sort: "price_asc",
    });

    expect(res.items.map((item) => item.slug)).toEqual([
      "synthetic-kundan-bangle-pair",
      "synthetic-haram-set",
    ]);
    expect(formatInrFromPaise(res.items[0]!.pricePaise)).toBe("₹1,499");
  });
});
