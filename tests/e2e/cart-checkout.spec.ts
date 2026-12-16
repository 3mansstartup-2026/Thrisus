import { expect, test } from "@playwright/test";

const MOBILE_VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
] as const;

for (const vp of MOBILE_VIEWPORTS) {
  test(`cart and single-column checkout render cleanly without overflow and satisfy >= 44px touch targets at ${vp.name} @cart @checkout @mobile @responsive`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });

    // Add Emerald Kundan Bangle Pair (size 2-4, in stock at ₹1,499) from PDP
    await page.goto("/products/synthetic-kundan-bangle-pair");
    await page.getByTestId("pdp-add-to-bag").click();
    await expect(page.getByTestId("pdp-view-bag-link")).toBeVisible();
    await page.getByTestId("pdp-view-bag-link").click();

    await expect(page).toHaveURL(/\/cart/);
    await expect(page.getByTestId("cart-item-TH-SEED-005-24")).toBeVisible();

    const cartOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(cartOverflow).toBe(false);

    const checkoutCta = page.getByTestId("cart-proceed-checkout");
    const ctaBox = await checkoutCta.boundingBox();
    expect(ctaBox).not.toBeNull();
    expect(ctaBox!.height).toBeGreaterThanOrEqual(44);
    await checkoutCta.click();

    await expect(page).toHaveURL(/\/checkout/);
    await expect(page.getByTestId("checkout-progress")).toBeVisible();
    await expect(page.getByTestId("checkout-bag-summary")).toBeVisible();

    const checkoutOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(checkoutOverflow).toBe(false);

    // Step 1 -> Step 2 (Delivery) & verify autofill attributes on delivery fields
    await page.getByTestId("checkout-step1-next").click();
    await expect(page.getByTestId("checkout-address-form")).toBeVisible();
    const step2Overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(step2Overflow).toBe(false);

    await expect(page.locator("#chk-recipient")).toHaveAttribute("autocomplete", "name");
    await expect(page.locator("#chk-phone")).toHaveAttribute("autocomplete", "tel");
    await expect(page.locator("#chk-line1")).toHaveAttribute("autocomplete", "address-line1");
    await expect(page.locator("#chk-pin")).toHaveAttribute("autocomplete", "postal-code");
  });
}

test("cart persistence across reload, quantity updates, duplicate submit idempotency, quote validation, tampered price denial, and oversell protection @cart @checkout @security @smoke", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const targetVariantId =
    process.env.E2E_SUPABASE_LIVE === "1"
      ? "cccccccc-cccc-4ccc-8ccc-ccccccccccc7"
      : "var-bangle-24";

  // 1. Add item twice with identical idempotencyKey -> quantity must stay 1
  const addIdem = `e2e-add-idem-${Date.now()}`;
  const addFirst = await page.request.post("/api/cart/items", {
    data: { variantId: targetVariantId, quantity: 1, idempotencyKey: addIdem },
  });
  expect(addFirst.status()).toBe(200);
  const firstJson = (await addFirst.json()) as {
    ok: boolean;
    cart: { totalQuantity: number };
  };
  expect(firstJson.cart.totalQuantity).toBe(1);

  const addDuplicate = await page.request.post("/api/cart/items", {
    data: { variantId: "var-bangle-24", quantity: 1, idempotencyKey: addIdem },
  });
  expect(addDuplicate.status()).toBe(200);
  const dupJson = (await addDuplicate.json()) as {
    cart: { totalQuantity: number; duplicate?: boolean };
  };
  expect(dupJson.cart.duplicate).toBe(true);
  expect(dupJson.cart.totalQuantity).toBe(1);

  // 2. Cart reload persistence & UI increment
  await page.goto("/cart");
  await expect(page.getByTestId("cart-qty-TH-SEED-005-24")).toHaveText("1");
  await expect(page.getByTestId("cart-subtotal")).toContainText("₹1,499");

  await page.getByTestId("cart-inc-TH-SEED-005-24").click();
  await expect(page.getByTestId("cart-qty-TH-SEED-005-24")).toHaveText("2");
  await expect(page.getByTestId("cart-subtotal")).toContainText("₹2,998");

  await page.reload();
  await expect(page.getByTestId("cart-qty-TH-SEED-005-24")).toHaveText("2");

  // 3. Reject tampered client price / discount / total fields cleanly (400)
  const tamperedAdd = await page.request.post("/api/cart/items", {
    data: { variantId: targetVariantId, quantity: 1, pricePaise: 1 },
  });
  expect(tamperedAdd.status()).toBe(400);

  const tamperedQuote = await page.request.post("/api/checkout/quote", {
    data: {
      address: {
        recipientName: "Test Buyer",
        phone: "+919876543210",
        line1: "12 Palace Road",
        city: "Chennai",
        state: "Tamil Nadu",
        postalCode: "600001",
      },
      paymentMethod: "prepaid",
      totalPaise: 100,
    },
  });
  expect(tamperedQuote.status()).toBe(400);

  // 4. Checkout UI inline field errors, invalid PIN, COD-ineligible PIN, and valid capped quote + atomic reservation
  await page.goto("/checkout");
  await page.getByTestId("checkout-promo-input").fill("FESTIVE10");
  await page.getByTestId("checkout-step1-next").click();

  await page.getByTestId("checkout-calculate-quote").click();
  await expect(page.getByTestId("checkout-error-recipientName")).toBeVisible();
  await expect(page.getByTestId("checkout-error-postalCode")).toBeVisible();

  await page.locator("#chk-recipient").fill("Ananya Iyer");
  await page.locator("#chk-phone").fill("+919876543210");
  await page.locator("#chk-line1").fill("42 Mylapore Tank Road");
  await page.locator("#chk-city").fill("Chennai");
  await page.locator("#chk-state").fill("Tamil Nadu");

  // Restricted APS PIN 900001 rejected
  await page.getByTestId("checkout-pin-input").fill("900001");
  await page.getByTestId("checkout-calculate-quote").click();
  await expect(page.getByTestId("checkout-error-postalCode")).toContainText("unavailable");

  // Island COD-ineligible PIN 744101 advances to Step 3 with prepaid, then rejects COD switch
  await page.getByTestId("checkout-pin-input").fill("744101");
  await page.getByTestId("checkout-calculate-quote").click();
  await expect(page.getByTestId("checkout-quote-summary")).toBeVisible();
  await page.getByTestId("checkout-method-cod").check();
  await expect(page.getByTestId("checkout-error-paymentMethod")).toContainText("Cash on Delivery is unavailable");

  // Edit address back to valid metro PIN 600001 + FESTIVE10 promo + COD -> verifies discount & ₹49 COD fee
  await page.getByTestId("checkout-edit-address").click();
  await page.getByTestId("checkout-pin-input").fill("600001");
  await page.getByTestId("checkout-calculate-quote").click();
  await expect(page.getByTestId("checkout-quote-summary")).toBeVisible();
  await page.getByTestId("checkout-method-cod").check();

  // Subtotal ₹2,998 (299,800 paise) - 10% (₹299.80 = 29,980 paise) + Free ship (₹0) + COD ₹49 (4,900 paise) = ₹2,747.20
  await expect(page.getByTestId("quote-subtotal")).toContainText("₹2,998");
  await expect(page.getByTestId("quote-discount")).toContainText("₹299.80");
  await expect(page.getByTestId("quote-cod-fee")).toContainText("₹49");
  await expect(page.getByTestId("quote-total")).toContainText("₹2,747.20");

  // Reserve atomically + verify stale quote & oversell protection via API
  await page.getByTestId("checkout-reserve-btn").click();
  await expect(page.getByTestId("checkout-reservation-confirmed")).toBeVisible();

  const staleReserve = await page.request.post("/api/checkout/quote/reserve", {
    data: {
      quoteId: "00000000-0000-4000-8000-000000000099",
      idempotencyKey: `stale-key-${Date.now()}`,
      quoteToken: "tampered.token",
    },
  });
  expect([404, 409]).toContain(staleReserve.status());

  // Oversell check: 2 units of bangle variant (stock 4) already held; trying to quote 3 more exceeds remaining 2
  await page.request.patch(`/api/cart/items/${targetVariantId}`, { data: { quantity: 3 } });
  const oversellQuoteRes = await page.request.post("/api/checkout/quote", {
    data: {
      address: {
        recipientName: "Ananya Iyer",
        phone: "+919876543210",
        line1: "42 Mylapore Tank Road",
        city: "Chennai",
        state: "Tamil Nadu",
        postalCode: "600001",
      },
      paymentMethod: "prepaid",
    },
  });
  expect(oversellQuoteRes.status()).toBe(409);
});
