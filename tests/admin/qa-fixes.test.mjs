import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { formatAuditEventSummary } from "../../src/lib/admin/event-summary.ts";
import { getTranslation } from "../../src/lib/i18n/translations.ts";

const ROOT_DIR = process.cwd();

describe("@admin @security QA fixes: audit summary formatting, i18n, coupons, reviews, and UI", () => {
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

  it("provides non-empty Tamil and English translations for catalog, cart, checkout, and auth", () => {
    const en = getTranslation("en");
    const ta = getTranslation("ta");

    for (const section of ["catalog", "cart", "checkout", "auth"]) {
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
    assert.notEqual(ta.auth.signInBtn, en.auth.signInBtn);
    assert.notEqual(ta.auth.createAccountBtn, en.auth.createAccountBtn);
    assert.notEqual(ta.auth.phoneOtpTab, en.auth.phoneOtpTab);
    assert.notEqual(ta.auth.sendPhoneOtp, en.auth.sendPhoneOtp);
  });

  it("supports public.coupons inside create_order_from_quote_atomic with service_role-only grants (QA-02)", () => {
    const sqlPath = path.join(
      ROOT_DIR,
      "supabase",
      "migrations",
      "20270106000010_support_coupons_in_order_rpc.sql"
    );
    const sql = fs.readFileSync(sqlPath, "utf8").replace(/--.*$/gm, "");
    assert.match(sql, /FROM public\.coupons c/i);
    assert.match(sql, /INSERT INTO public\.coupon_redemptions/i);
    assert.match(sql, /PROMO_PREPAID_ONLY/);
    assert.match(sql, /PROMO_FIRST_ORDER_ONLY/);
    assert.match(
      sql,
      /UPDATE public\.carts c\s+SET status = 'converted'\s+WHERE c\.id = v_quote\.cart_id\s+AND c\.status = 'active';/i
    );
    assert.match(
      sql,
      /REVOKE ALL ON FUNCTION public\.create_order_from_quote_atomic\([^)]+\) FROM PUBLIC, anon, authenticated;\s*GRANT EXECUTE ON FUNCTION public\.create_order_from_quote_atomic\([^)]+\) TO service_role;/i
    );
  });

  it("maps UI 'published' review state to DB 'approved' and labels coupons column Status (QA-03 & QA-05)", () => {
    const reviewsSrc = fs.readFileSync(
      path.join(ROOT_DIR, "src", "lib", "admin", "reviews-service.ts"),
      "utf8"
    );
    assert.match(reviewsSrc, /toDbModerationState/);
    assert.match(reviewsSrc, /value === "published" \|\| value === "approved" \? "approved" : value/);
    assert.match(reviewsSrc, /if \(value === "approved" \|\| value === "published"\)/);

    const offersSrc = fs.readFileSync(
      path.join(ROOT_DIR, "src", "components", "admin", "AdminOffersWorkspace.tsx"),
      "utf8"
    );
    assert.match(offersSrc, /<th>Status<\/th>/);
    assert.doesNotMatch(offersSrc, /<th>Active<\/th>/);
  });
});
