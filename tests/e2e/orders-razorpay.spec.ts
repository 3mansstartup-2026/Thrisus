import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1366", width: 1366, height: 768 },
] as const;

async function addBangleToBagAndGoToCheckout(page: import("@playwright/test").Page) {
  const variantId =
    process.env.E2E_SUPABASE_LIVE === "1"
      ? "cccccccc-cccc-4ccc-8ccc-ccccccccccc7"
      : "var-bangle-24";

  const addRes = await page.request.post("/api/cart/items", {
    data: {
      variantId,
      quantity: 1,
      idempotencyKey: `e2e-t32-add-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    },
  });
  expect(addRes.status()).toBe(200);
  await page.goto("/checkout");
  await page.getByTestId("checkout-step1-next").click();
  await expect(page.getByTestId("checkout-address-form")).toBeVisible();
}

async function fillValidCheckoutAddress(page: import("@playwright/test").Page, pin = "600001") {
  await page.locator("#chk-recipient").fill("Ananya Iyer");
  await page.locator("#chk-phone").fill("+919876543210");
  await page.locator("#chk-line1").fill("42 Mylapore Tank Road");
  await page.locator("#chk-city").fill("Chennai");
  await page.locator("#chk-state").fill("Tamil Nadu");
  await page.getByTestId("checkout-pin-input").fill(pin);
}

for (const vp of [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
]) {
  test(`COD order creation confirms cleanly on ${vp.name} with zero overflow and >= 44px touch targets @checkout @mobile @responsive`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await addBangleToBagAndGoToCheckout(page);
    await fillValidCheckoutAddress(page, "600001");
    await page.getByTestId("checkout-calculate-quote").click();

    await expect(page.getByTestId("checkout-quote-summary")).toBeVisible();
    await page.getByTestId("checkout-method-cod").check();
    await expect(page.getByTestId("quote-cod-fee")).toContainText("₹49");
    await expect(page.getByTestId("quote-total")).toContainText("₹1,548");

    const codBtn = page.getByTestId("checkout-confirm-cod-btn");
    const box = await codBtn.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);

    const checkoutOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(checkoutOverflow).toBe(false);

    await codBtn.click();
    await expect(page).toHaveURL(/\/orders\/.+/);
    await expect(page.getByTestId("order-confirmed-banner")).toContainText(
      "Cash on Delivery Order Confirmed"
    );
    await expect(page.getByTestId("order-total")).toContainText("₹1,548");

    const confirmOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(confirmOverflow).toBe(false);

    await page.screenshot({
      path: `test-results/screenshots/t32-cod-confirmed-${vp.name}.png`,
      fullPage: true,
    });
  });
}

test("Razorpay test-mode payment handles failure, cancel, retry, signature validation, and confirmation without trusting redirect @checkout @payments @security @mobile", async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await addBangleToBagAndGoToCheckout(page);
  await fillValidCheckoutAddress(page, "600001");
  await page.getByTestId("checkout-calculate-quote").click();

  await expect(page.getByTestId("checkout-quote-summary")).toBeVisible();
  await page.getByTestId("checkout-method-prepaid").check();
  await expect(page.getByTestId("quote-total")).toContainText("₹1,499");

  await page.getByTestId("checkout-pay-razorpay-btn").click();
  await expect(page.getByTestId("razorpay-preview-modal")).toBeVisible();

  // 1. Simulate failure -> order transitions to payment_failed and retry is offered
  await page.getByTestId("razorpay-preview-fail").click();
  await expect(page.getByTestId("checkout-payment-failed")).toBeVisible();
  await expect(page.getByTestId("checkout-retry-payment-btn")).toBeVisible();

  // 2. Retry -> Cancel checkout -> still recoverable
  await page.getByTestId("checkout-retry-payment-btn").click();
  await expect(page.getByTestId("razorpay-preview-modal")).toBeVisible();
  await page.getByTestId("razorpay-preview-cancel").click();
  await expect(page.getByTestId("checkout-payment-failed")).toContainText("cancelled");

  // 3. Retry -> Simulate success -> server verifies signature & confirms order
  await page.getByTestId("checkout-retry-payment-btn").click();
  await expect(page.getByTestId("razorpay-preview-modal")).toBeVisible();
  await page.getByTestId("razorpay-preview-success").click();

  await expect(page).toHaveURL(/\/orders\/.+/);
  const confirmedUrl = page.url();
  const orderId = confirmedUrl.split("/orders/")[1]!.split("?")[0]!;

  await expect(page.getByTestId("order-confirmed-banner")).toContainText(
    "Prepaid Payment Verified & Order Confirmed"
  );
  await expect(page.getByTestId("order-payment-badge")).toContainText("Paid (Captured)");

  // 4. Reject invalid Razorpay signature & wrong provider order ID via API
  const badVerifyRes = await page.request.post("/api/payments/razorpay/verify", {
    data: {
      orderId,
      razorpayOrderId: "order_wrong_999",
      razorpayPaymentId: "pay_wrong_999",
      razorpaySignature: "a".repeat(64),
    },
  });
  expect(badVerifyRes.status()).toBe(400);

  // 5. Cross-customer / unauthenticated access to /api/orders and /orders/[orderId] is denied
  const anonContext = await browser.newContext();
  const anonOrdersGet = await anonContext.request.get("/api/orders");
  expect(anonOrdersGet.status()).toBe(401);

  const anonOrderDetail = await anonContext.request.get(
    `/api/orders/${encodeURIComponent(orderId)}`
  );
  expect([401, 403, 404]).toContain(anonOrderDetail.status());

  const anonPage = await anonContext.newPage();
  await anonPage.goto(`/orders/${encodeURIComponent(orderId)}`);
  await expect(anonPage.getByTestId("order-access-denied")).toBeVisible();
  await anonContext.close();

  // 6. Verify confirmation page renders cleanly across mobile, tablet & desktop viewports
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
    await page.screenshot({
      path: `test-results/screenshots/t32-razorpay-confirmed-${vp.name}.png`,
      fullPage: true,
    });
  }
});

test("rejects tampered order totals, invalid quote tokens, duplicate order idempotency, and unauthenticated webhooks @checkout @payments @webhook @security", async ({
  page,
}) => {
  // Tampered order creation payload rejected (400)
  const tamperedOrder = await page.request.post("/api/orders", {
    data: {
      quoteId: "quote-00000000-0000-4000-8000-000000000001",
      idempotencyKey: `tamper-ord-${Date.now()}`,
      totalPaise: 1,
      status: "confirmed",
    },
  });
  expect(tamperedOrder.status()).toBe(400);

  // Invalid/expired quote token rejected (409)
  const staleOrder = await page.request.post("/api/orders", {
    data: {
      quoteId: "quote-00000000-0000-4000-8000-000000000001",
      idempotencyKey: `stale-ord-${Date.now()}`,
      quoteToken: "tampered.signature",
    },
  });
  expect([404, 409]).toContain(staleOrder.status());

  // Duplicate order submission with same idempotencyKey returns single order
  await addBangleToBagAndGoToCheckout(page);
  const quoteRes = await page.request.post("/api/checkout/quote", {
    data: {
      address: {
        recipientName: "Ananya Iyer",
        phone: "+919876543210",
        line1: "42 Mylapore Tank Road",
        city: "Chennai",
        state: "Tamil Nadu",
        postalCode: "600001",
      },
      paymentMethod: "cod",
    },
  });
  expect(quoteRes.status()).toBe(200);
  const quoteJson = (await quoteRes.json()) as {
    quote: { quoteId: string; quoteToken?: string };
  };

  const idemKey = `dup-ord-${Date.now()}`;
  const firstOrderRes = await page.request.post("/api/orders", {
    data: {
      quoteId: quoteJson.quote.quoteId,
      idempotencyKey: idemKey,
      paymentMethod: "cod",
      ...(quoteJson.quote.quoteToken ? { quoteToken: quoteJson.quote.quoteToken } : {}),
    },
  });
  expect(firstOrderRes.status()).toBe(201);
  const firstOrderJson = (await firstOrderRes.json()) as {
    order: { id: string; orderNumber: string };
    duplicate: boolean;
  };
  expect(firstOrderJson.duplicate).toBe(false);

  const dupOrderRes = await page.request.post("/api/orders", {
    data: {
      quoteId: quoteJson.quote.quoteId,
      idempotencyKey: idemKey,
      paymentMethod: "cod",
      ...(quoteJson.quote.quoteToken ? { quoteToken: quoteJson.quote.quoteToken } : {}),
    },
  });
  expect(dupOrderRes.status()).toBe(200);
  const dupOrderJson = (await dupOrderRes.json()) as {
    order: { id: string; orderNumber: string };
    duplicate: boolean;
  };
  expect(dupOrderJson.duplicate).toBe(true);
  expect(dupOrderJson.order.id).toBe(firstOrderJson.order.id);

  // Webhook endpoint rejects invalid signature / missing secret (never 200)
  const webhookRes = await page.request.post("/api/webhooks/razorpay", {
    headers: {
      "Content-Type": "application/json",
      "x-razorpay-signature": "b".repeat(64),
      "x-razorpay-event-id": `evt_e2e_${Date.now()}`,
    },
    data: JSON.stringify({ event: "payment.captured", payload: {} }),
  });
  expect([400, 401, 503]).toContain(webhookRes.status());
});
