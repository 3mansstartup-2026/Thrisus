import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  buildFormulaSafeCatalogCsv,
  escapeCsvCell,
  validateCatalogCsvDryRun,
} from "../../src/lib/admin/csv.ts";
import {
  classifyStockHealth,
  computeStockAdjustment,
  evaluatePromoRedemption,
  MAX_DISCOUNT_PAISE_LIMIT,
  MAX_PROMO_PERCENT,
  promotionUpsertSchema,
  reviewModerationSchema,
  stockAdjustmentSchema,
} from "../../src/lib/admin/operations-rules.ts";
import { hasAdminPermission } from "../../src/lib/admin/permissions.ts";

const ROOT_DIR = process.cwd();

describe("@admin @catalog @security T2.4 operations validation, promotions, reviews, and CSV safety", () => {
  it("enforces role permissions across inventory adjustments, promo controls, review moderation, and CSV dry-run @admin", () => {
    assert.equal(hasAdminPermission("owner", "inventory_adjust"), true);
    assert.equal(hasAdminPermission("owner", "promotions_write"), true);
    assert.equal(hasAdminPermission("owner", "reviews_moderate"), true);
    assert.equal(hasAdminPermission("owner", "catalog_write"), true);

    assert.equal(hasAdminPermission("catalog_manager", "inventory_adjust"), true);
    assert.equal(hasAdminPermission("catalog_manager", "promotions_write"), true);
    assert.equal(hasAdminPermission("catalog_manager", "reviews_moderate"), true);
    assert.equal(hasAdminPermission("catalog_manager", "catalog_write"), true);

    assert.equal(hasAdminPermission("fulfillment", "inventory_adjust"), true);
    assert.equal(hasAdminPermission("fulfillment", "promotions_write"), false);
    assert.equal(hasAdminPermission("fulfillment", "reviews_moderate"), false);
    assert.equal(hasAdminPermission("fulfillment", "catalog_write"), false);

    assert.equal(hasAdminPermission("support", "inventory_adjust"), false);
    assert.equal(hasAdminPermission("support", "promotions_write"), false);
    assert.equal(hasAdminPermission("support", "reviews_moderate"), true);
    assert.equal(hasAdminPermission("support", "catalog_write"), false);
  });

  it("enforces low/zero stock classification, non-zero deltas, idempotency keys, and reserved-stock guards @catalog @security", () => {
    assert.equal(classifyStockHealth(10, 0), "in_stock");
    assert.equal(classifyStockHealth(5, 2), "low_stock");
    assert.equal(classifyStockHealth(2, 2), "out_of_stock");
    assert.equal(classifyStockHealth(0, 0), "out_of_stock");

    const zeroDelta = stockAdjustmentSchema.safeParse({
      variantId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      deltaQuantity: 0,
      reason: "Invalid zero delta",
      idempotencyKey: "idem-key-0001",
    });
    assert.equal(zeroDelta.success, false);

    const missingIdempotency = stockAdjustmentSchema.safeParse({
      variantId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      deltaQuantity: -1,
      reason: "Manual count",
      idempotencyKey: "short",
    });
    assert.equal(missingIdempotency.success, false);

    const dropBelowReserved = computeStockAdjustment({
      currentStock: 5,
      reservedQuantity: 3,
      deltaQuantity: -3,
    });
    assert.equal(dropBelowReserved.ok, false);
    if (!dropBelowReserved.ok) {
      assert.equal(dropBelowReserved.code, "INSUFFICIENT_UNRESERVED_STOCK");
    }

    const validDecrease = computeStockAdjustment({
      currentStock: 5,
      reservedQuantity: 3,
      deltaQuantity: -2,
    });
    assert.equal(validDecrease.ok, true);
    if (validDecrease.ok) {
      assert.equal(validDecrease.nextStock, 3);
      assert.equal(validDecrease.availableAfter, 0);
      assert.equal(validDecrease.stockHealth, "out_of_stock");
    }
  });

  it("blocks unlimited, stackable, expired, capped, and oversized promotions server-side @catalog @security", () => {
    const start = "2026-12-01T00:00:00Z";
    const end = "2026-12-31T23:59:59Z";

    const stackableAttempt = promotionUpsertSchema.safeParse({
      code: "STACK10",
      discountType: "percent",
      discountValue: 10,
      maxDiscountPaise: 50000,
      minOrderPaise: 100000,
      usageLimit: 100,
      perUserLimit: 1,
      stackable: true,
      startsAt: start,
      expiresAt: end,
    });
    assert.equal(stackableAttempt.success, false);

    const overPercent = promotionUpsertSchema.safeParse({
      code: "HUGE90",
      discountType: "percent",
      discountValue: MAX_PROMO_PERCENT + 5,
      maxDiscountPaise: 50000,
      usageLimit: 50,
      startsAt: start,
      expiresAt: end,
    });
    assert.equal(overPercent.success, false);

    const overCap = promotionUpsertSchema.safeParse({
      code: "OVERCAP",
      discountType: "fixed_paise",
      discountValue: 10000,
      maxDiscountPaise: MAX_DISCOUNT_PAISE_LIMIT + 1,
      usageLimit: 50,
      startsAt: start,
      expiresAt: end,
    });
    assert.equal(overCap.success, false);

    const expiredEval = evaluatePromoRedemption({
      discountType: "percent",
      discountValue: 10,
      maxDiscountPaise: 50000,
      minOrderPaise: 100000,
      subtotalPaise: 200000,
      startsAt: "2026-11-01T00:00:00Z",
      expiresAt: "2026-11-15T00:00:00Z",
      usedCount: 0,
      usageLimit: 10,
      active: true,
      now: new Date("2026-12-08T00:00:00Z"),
    });
    assert.equal(expiredEval.ok, false);
    if (!expiredEval.ok) assert.equal(expiredEval.code, "PROMO_EXPIRED");

    const cappedEval = evaluatePromoRedemption({
      discountType: "percent",
      discountValue: 10,
      maxDiscountPaise: 50000,
      minOrderPaise: 100000,
      subtotalPaise: 200000,
      startsAt: start,
      expiresAt: end,
      usedCount: 10,
      usageLimit: 10,
      active: true,
      now: new Date("2026-12-08T00:00:00Z"),
    });
    assert.equal(cappedEval.ok, false);
    if (!cappedEval.ok) assert.equal(cappedEval.code, "PROMO_CAP_REACHED");

    const validEval = evaluatePromoRedemption({
      discountType: "percent",
      discountValue: 25,
      maxDiscountPaise: 30000,
      minOrderPaise: 100000,
      subtotalPaise: 250000,
      startsAt: start,
      expiresAt: end,
      usedCount: 2,
      usageLimit: 10,
      active: true,
      now: new Date("2026-12-08T00:00:00Z"),
    });
    assert.equal(validEval.ok, true);
    if (validEval.ok) {
      // 25% of 250,000 = 62,500, capped at maxDiscountPaise = 30,000
      assert.equal(validEval.discountPaise, 30000);
      assert.equal(validEval.finalSubtotalPaise, 220000);
      assert.equal(validEval.remainingUsesAfter, 7);
    }
  });

  it("enforces review moderation schema boundaries without accepting forged verified flags @admin @security", () => {
    const strictReject = reviewModerationSchema.safeParse({
      moderationState: "approved",
      verifiedPurchase: true,
    });
    assert.equal(strictReject.success, false);

    const validApprove = reviewModerationSchema.safeParse({
      moderationState: "approved",
      moderationNotes: "Checked against order ref internally.",
    });
    assert.equal(validApprove.success, true);
  });

  it("reports malformed CSV errors before any apply and neutralizes formula injection in exports @catalog @security", () => {
    const unclosedQuoteReport = validateCatalogCsvDryRun(
      'product_slug,product_sku,title,category_slug,variant_sku,mrp_paise,price_paise,stock_quantity,status\nroyal-haram,TH-HAR-1,"Broken quote,necklaces,TH-HAR-1-G,199900,149900,5,draft'
    );
    assert.equal(unclosedQuoteReport.valid, false);
    assert.equal(unclosedQuoteReport.applied, false);
    assert.ok(unclosedQuoteReport.fatalError?.includes("unclosed quoted field"));

    const rowErrorsCsv = [
      "product_slug,product_sku,title,category_slug,variant_sku,mrp_paise,price_paise,stock_quantity,status,material_disclosure",
      "bad slug!,th-bad,Ok Title,necklaces,TH-V-1,1999.50,250000,-3,published,=CMD|'/C calc'!A0",
      "good-slug,TH-GOOD-1,22k micron bangle,bangles,TH-V-1,199900,149900,4,active,Brass alloy",
      "dup-slug,TH-DUP-1,Royal Necklace,necklaces,TH-V-1,199900,149900,4,draft,Brass alloy",
    ].join("\n");

    const dryRun = validateCatalogCsvDryRun(rowErrorsCsv, {
      categorySlugs: new Set(["necklaces", "bangles"]),
    });
    assert.equal(dryRun.dryRunOnly, true);
    assert.equal(dryRun.applied, false);
    assert.equal(dryRun.valid, false);
    assert.equal(dryRun.totalRows, 3);
    assert.equal(dryRun.errorRows, 3);

    const issueCodes = new Set(dryRun.issues.map((i) => i.code));
    assert.ok(issueCodes.has("INVALID_SLUG"));
    assert.ok(issueCodes.has("INVALID_PRODUCT_SKU"));
    assert.ok(issueCodes.has("INVALID_MRP_PAISE"));
    assert.ok(issueCodes.has("INVALID_STOCK_QUANTITY"));
    assert.ok(issueCodes.has("INVALID_STATUS"));
    assert.ok(issueCodes.has("FORMULA_INJECTION_DETECTED"));
    assert.ok(issueCodes.has("UNVERIFIED_CLAIM_BLOCKED"));
    assert.ok(issueCodes.has("DUPLICATE_VARIANT_SKU"));

    // Formula-injection-safe export escaping (OWASP CSV / CWE-1236)
    assert.equal(escapeCsvCell("=1+1"), `"'=1+1"`);
    assert.equal(escapeCsvCell("+SUM(A1:A2)"), `"'+SUM(A1:A2)"`);
    assert.equal(escapeCsvCell("-cmd|calc"), `"'-cmd|calc"`);
    assert.equal(escapeCsvCell("@HYPERLINK"), `"'@HYPERLINK"`);
    assert.equal(escapeCsvCell("\t=cmd"), `"'\t=cmd"`);

    const exported = buildFormulaSafeCatalogCsv([
      {
        product_slug: "royal-haram",
        product_sku: "TH-HAR-01",
        title: "=HYPERLINK(\"http://evil\",\"Click\")",
        category_slug: "necklaces",
        variant_sku: "TH-HAR-01-V1",
        size_label: null,
        color_label: "+Gold",
        mrp_paise: 199900,
        price_paise: 149900,
        stock_quantity: 12,
        status: "active",
        material_disclosure: "Copper alloy",
        plating_disclosure: "Gold-toned finish",
        care_instructions: "Wipe gently",
      },
    ]);
    assert.ok(exported.includes(`"'=HYPERLINK(""http://evil"",""Click"")"`));
    assert.ok(exported.includes(`"'+Gold"`));
  });

  it("ensures operations service audits mutations without service_role elevation or customer PII @admin @security", () => {
    const serviceSrc = fs.readFileSync(
      path.join(ROOT_DIR, "src", "lib", "admin", "operations-service.ts"),
      "utf8"
    );
    assert.ok(serviceSrc.includes('import "server-only"'));
    assert.ok(serviceSrc.includes("recordAdminAuditEvent"));
    assert.equal(serviceSrc.includes("createSupabaseAdminClient"), false);
    assert.equal(serviceSrc.includes("email"), false);
  });
});
