import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  calculateServerQuote,
  cartAddItemSchema,
  cartUpdateItemSchema,
  checkoutAddressSchema,
  checkoutQuoteRequestSchema,
  checkoutReserveRequestSchema,
  COD_HANDLING_FEE_PAISE,
  evaluatePinDeliveryPolicy,
  FREE_SHIPPING_THRESHOLD_PAISE,
  MAX_CART_LINE_QUANTITY,
  MIN_COD_ORDER_PAISE,
  STANDARD_SHIPPING_FEE_PAISE,
} from "../../src/lib/checkout/pricing.ts";

const ROOT_DIR = process.cwd();

describe("@cart @checkout @security @catalog T3.1 integer-paise quote calculator, schemas, and tamper defenses", () => {
  it("rejects client-supplied price, discount, shipping, stock, and negative/oversized quantities @security @cart @checkout", () => {
    const tamperedAdd = cartAddItemSchema.safeParse({
      variantId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      quantity: 1,
      pricePaise: 1,
    });
    assert.equal(tamperedAdd.success, false);

    const oversizedQty = cartAddItemSchema.safeParse({
      variantId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      quantity: MAX_CART_LINE_QUANTITY + 1,
    });
    assert.equal(oversizedQty.success, false);

    const negativeQty = cartUpdateItemSchema.safeParse({
      quantity: -1,
    });
    assert.equal(negativeQty.success, false);

    const tamperedQuote = checkoutQuoteRequestSchema.safeParse({
      address: {
        recipientName: "Test Shopper",
        phone: "+919876543210",
        line1: "12 Palace Road",
        city: "Chennai",
        state: "Tamil Nadu",
        postalCode: "600001",
      },
      paymentMethod: "prepaid",
      totalPaise: 1,
      shippingPaise: 0,
      discountPaise: 500000,
    });
    assert.equal(tamperedQuote.success, false);

    const tamperedReserve = checkoutReserveRequestSchema.safeParse({
      quoteId: "quote-1234",
      idempotencyKey: "idem-key-0001",
      totalPaise: 1,
    });
    assert.equal(tamperedReserve.success, false);
  });

  it("validates Indian address fields and surfaces field-level errors @checkout", () => {
    const invalidAddress = checkoutAddressSchema.safeParse({
      recipientName: "",
      phone: "123",
      line1: "",
      city: "",
      state: "",
      postalCode: "000000",
    });
    assert.equal(invalidAddress.success, false);
    if (!invalidAddress.success) {
      const paths = new Set(invalidAddress.error.issues.map((i) => String(i.path[0])));
      assert.ok(paths.has("recipientName"));
      assert.ok(paths.has("phone"));
      assert.ok(paths.has("line1"));
      assert.ok(paths.has("postalCode"));
    }

    const validAddress = checkoutAddressSchema.safeParse({
      recipientName: "Ananya Iyer",
      phone: "+919876543210",
      line1: "42 Mylapore Tank Road",
      line2: "",
      city: "Chennai",
      state: "Tamil Nadu",
      postalCode: "600004",
    });
    assert.equal(validAddress.success, true);
  });

  it("computes integer-paise subtotal, capped promo discount, free shipping threshold, and COD eligibility/fees @checkout @catalog", () => {
    // 1. Sub-threshold after 10% promo on ₹1,499 item -> triggers ₹99 shipping + optional ₹49 COD fee
    const singleBangle = [
      {
        variantId: "var-bangle-24",
        productId: "prod-bangle",
        productSlug: "synthetic-kundan-bangle-pair",
        sku: "TH-SEED-005-24",
        title: "Emerald Kundan Stone Bangle Pair",
        sizeLabel: "2-4",
        colorLabel: "Emerald Gold",
        unitPricePaise: 149_900,
        mrpPaise: 189_900,
        quantity: 1,
        availableQuantity: 4,
        variantActive: true,
        productStatus: "active",
      },
    ];

    const promo = {
      id: "promo-1",
      code: "FESTIVE10",
      discountType: "percent",
      discountValue: 10,
      maxDiscountPaise: 50_000,
      minOrderPaise: 100_000,
      startsAt: "2026-01-01T00:00:00Z",
      expiresAt: "2027-01-01T00:00:00Z",
      usedCount: 0,
      usageLimit: 50,
      perUserLimit: 1,
      userRedemptionsCount: 0,
      active: true,
    };

    const codQuote = calculateServerQuote({
      items: singleBangle,
      postalCode: "600001",
      paymentMethod: "cod",
      requestedPromoCode: "FESTIVE10",
      promoRecord: promo,
      now: new Date("2026-12-08T00:00:00Z"),
    });

    assert.equal(codQuote.ok, true);
    if (codQuote.ok) {
      assert.equal(codQuote.quote.subtotalPaise, 149_900);
      assert.equal(codQuote.quote.discountPaise, 14_990);
      // After discount: 134,910 < FREE_SHIPPING_THRESHOLD_PAISE (149,900) => ₹99 shipping
      assert.equal(codQuote.quote.shippingPaise, STANDARD_SHIPPING_FEE_PAISE);
      assert.equal(codQuote.quote.codFeePaise, COD_HANDLING_FEE_PAISE);
      assert.equal(codQuote.quote.totalPaise, 149_900 - 14_990 + 9_900 + 4_900);
      assert.equal(codQuote.quote.codEligible, true);
      assert.equal(codQuote.quote.taxPaise, 0);
    }

    // 2. Without promo: ₹1,499 meets free shipping threshold cleanly
    const freeShipPrepaid = calculateServerQuote({
      items: singleBangle,
      postalCode: "600001",
      paymentMethod: "prepaid",
      requestedPromoCode: null,
      promoRecord: null,
      now: new Date("2026-12-08T00:00:00Z"),
    });
    assert.equal(freeShipPrepaid.ok, true);
    if (freeShipPrepaid.ok) {
      assert.equal(freeShipPrepaid.quote.subtotalPaise, FREE_SHIPPING_THRESHOLD_PAISE);
      assert.equal(freeShipPrepaid.quote.shippingPaise, 0);
      assert.equal(freeShipPrepaid.quote.codFeePaise, 0);
      assert.equal(freeShipPrepaid.quote.totalPaise, FREE_SHIPPING_THRESHOLD_PAISE);
    }
  });

  it("blocks restricted/unserviceable PINs, remote COD-ineligible PINs, below-min COD orders, expired promos, and overselling @checkout @security", () => {
    const baseItem = [
      {
        variantId: "var-active-std",
        productId: "prod-active",
        productSlug: "synthetic-haram-set",
        sku: "TH-SEED-001-STD",
        title: "Temple-Style Haram Necklace Set",
        sizeLabel: "Standard",
        colorLabel: "Antique Gold",
        unitPricePaise: 249_900,
        mrpPaise: 299_900,
        quantity: 2,
        availableQuantity: 2,
        variantActive: true,
        productStatus: "active",
      },
    ];

    assert.equal(evaluatePinDeliveryPolicy("000001").validFormat, false);
    assert.equal(evaluatePinDeliveryPolicy("900001").serviceable, false);
    assert.equal(evaluatePinDeliveryPolicy("744101").codEligible, false);
    assert.equal(evaluatePinDeliveryPolicy("744101").serviceable, true);

    const militaryPin = calculateServerQuote({
      items: baseItem,
      postalCode: "900001",
      paymentMethod: "prepaid",
      requestedPromoCode: null,
      promoRecord: null,
    });
    assert.equal(militaryPin.ok, false);
    if (!militaryPin.ok) assert.equal(militaryPin.code, "UNSERVICEABLE_PIN");

    const remoteCod = calculateServerQuote({
      items: baseItem,
      postalCode: "744101",
      paymentMethod: "cod",
      requestedPromoCode: null,
      promoRecord: null,
    });
    assert.equal(remoteCod.ok, false);
    if (!remoteCod.ok) assert.equal(remoteCod.code, "COD_INELIGIBLE");

    const lowOrderCod = calculateServerQuote({
      items: [
        {
          ...baseItem[0],
          unitPricePaise: 30_000,
          quantity: 1,
        },
      ],
      postalCode: "600001",
      paymentMethod: "cod",
      requestedPromoCode: null,
      promoRecord: null,
    });
    // 30,000 + 9,900 = 39,900 < MIN_COD_ORDER_PAISE (49,900)
    assert.equal(lowOrderCod.ok, false);
    if (!lowOrderCod.ok) {
      assert.ok(39_900 < MIN_COD_ORDER_PAISE);
      assert.equal(lowOrderCod.code, "COD_INELIGIBLE");
    }

    const oversell = calculateServerQuote({
      items: [{ ...baseItem[0], quantity: 3, availableQuantity: 2 }],
      postalCode: "600001",
      paymentMethod: "prepaid",
      requestedPromoCode: null,
      promoRecord: null,
    });
    assert.equal(oversell.ok, false);
    if (!oversell.ok) assert.equal(oversell.code, "INSUFFICIENT_STOCK");

    const expiredPromo = calculateServerQuote({
      items: baseItem,
      postalCode: "600001",
      paymentMethod: "prepaid",
      requestedPromoCode: "EXPIRED20",
      promoRecord: {
        id: "p-exp",
        code: "EXPIRED20",
        discountType: "percent",
        discountValue: 20,
        maxDiscountPaise: 50_000,
        minOrderPaise: 100_000,
        startsAt: "2026-01-01T00:00:00Z",
        expiresAt: "2026-02-01T00:00:00Z",
        usedCount: 0,
        usageLimit: 10,
        perUserLimit: 1,
        active: true,
      },
      now: new Date("2026-12-08T00:00:00Z"),
    });
    assert.equal(expiredPromo.ok, false);
    if (!expiredPromo.ok) assert.equal(expiredPromo.code, "PROMO_EXPIRED");
  });

  it("ensures server-only guards protect checkout token and service modules without payment calls @security", () => {
    const tokenSrc = fs.readFileSync(
      path.join(ROOT_DIR, "src", "lib", "checkout", "guest-token.ts"),
      "utf8"
    );
    const serviceSrc = fs.readFileSync(
      path.join(ROOT_DIR, "src", "lib", "checkout", "service.ts"),
      "utf8"
    );

    assert.ok(tokenSrc.includes('import "server-only"'));
    assert.ok(serviceSrc.includes('import "server-only"'));
    assert.equal(serviceSrc.includes("api.razorpay.com"), false);
    assert.equal(serviceSrc.includes("RAZORPAY_KEY_SECRET"), false);
  });
});
