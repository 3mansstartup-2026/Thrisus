import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatAuditEventSummary } from "../../src/lib/admin/event-summary.ts";
import { getTranslation } from "../../src/lib/i18n/translations.ts";

describe("@admin @security QA fixes: audit summary formatting and Tamil/English localization", () => {
  it("formats product status audit events without raw JSON @admin", () => {
    assert.equal(
      formatAuditEventSummary("product.status_active", {
        sku: "TH-DEMO-BRD-008",
        previousStatus: "draft",
        nextStatus: "active",
      }),
      "SKU TH-DEMO-BRD-008: status changed from draft to active"
    );

    assert.equal(
      formatAuditEventSummary("product.status_active", {
        sku: "TH-DEMO-BRD-008",
        previousStatus: "active",
        nextStatus: "active",
      }),
      "SKU TH-DEMO-BRD-008: status unchanged (active)"
    );
  });

  it("formats inventory adjustment events cleanly @admin", () => {
    assert.equal(
      formatAuditEventSummary("inventory.adjusted", {
        deltaQuantity: 5,
        stockQuantity: 15,
        reservedQuantity: 2,
      }),
      "Stock adjusted by +5 • on hand: 15 • reserved: 2"
    );
  });

  it("provides non-empty Tamil and English translations for catalog, cart, and checkout", () => {
    const en = getTranslation("en");
    const ta = getTranslation("ta");

    for (const section of ["catalog", "cart", "checkout"]) {
      const enKeys = Object.keys(en[section]);
      assert.ok(enKeys.length > 0, `en.${section} should not be empty`);
      for (const key of enKeys) {
        assert.equal(typeof ta[section][key], "string", `ta.${section}.${key} missing`);
        assert.ok(ta[section][key].trim().length > 0, `ta.${section}.${key} empty`);
        assert.ok(en[section][key].trim().length > 0, `en.${section}.${key} empty`);
      }
    }

    assert.notEqual(ta.cart.title, en.cart.title);
    assert.notEqual(ta.checkout.title, en.checkout.title);
    assert.notEqual(ta.catalog.addToBag, en.catalog.addToBag);
    assert.notEqual(ta.catalog.filters, en.catalog.filters);
  });
});
