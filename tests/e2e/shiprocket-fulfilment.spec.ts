import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1366", width: 1366, height: 768 },
] as const;

async function createCodOrderAndGetOrderUrl(
  page: import("@playwright/test").Page
): Promise<string> {
  const variantId =
    process.env.E2E_SUPABASE_LIVE === "1"
      ? "cccccccc-cccc-4ccc-8ccc-ccccccccccc7"
      : "var-bangle-24";

  const addRes = await page.request.post("/api/cart/items", {
    data: {
      variantId,
      quantity: 1,
      idempotencyKey: `e2e-t33-add-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    },
  });
  expect(addRes.status()).toBe(200);

  await page.goto("/checkout");
  await page.getByTestId("checkout-step1-next").click();
  await expect(page.getByTestId("checkout-address-form")).toBeVisible();

  await page.locator("#chk-recipient").fill("Ananya Iyer");
  await page.locator("#chk-phone").fill("+919876543210");
  await page.locator("#chk-line1").fill("42 Mylapore Tank Road");
  await page.locator("#chk-city").fill("Chennai");
  await page.locator("#chk-state").fill("Tamil Nadu");
  await page.getByTestId("checkout-pin-input").fill("600001");
  await page.getByTestId("checkout-calculate-quote").click();

  await expect(page.getByTestId("checkout-quote-summary")).toBeVisible();
  await page.getByTestId("checkout-method-cod").check();
  await expect(page.getByTestId("checkout-confirm-cod-btn")).toBeVisible();
  await page.getByTestId("checkout-confirm-cod-btn").click();
  await expect(page).toHaveURL(/\/orders\/.+/);
  return page.url();
}

for (const vp of VIEWPORTS) {
  test(`Customer order page renders shipment tracking section safely on ${vp.name} with zero horizontal overflow @shipping @mobile @responsive`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await createCodOrderAndGetOrderUrl(page);

    const card = page.getByTestId("shipment-tracking-card");
    await expect(card).toBeVisible();
    await expect(page.getByTestId("shipment-status-badge")).toContainText(
      "NOT CREATED"
    );

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);

    await page.screenshot({
      path: `test-results/screenshots/t33-tracking-${vp.name}.png`,
      fullPage: true,
    });
  });
}

test("Logistics webhook, tracking IDOR, and admin shipping endpoints fail closed under invalid auth @shipping @webhook @admin @security", async ({
  page,
  request,
  browser,
}) => {
  const orderUrl = await createCodOrderAndGetOrderUrl(page);
  const createdOrderId = new URL(orderUrl).pathname.split("/").pop();
  expect(createdOrderId).toBeTruthy();

  // Cross-browser / anonymous second session without guest cookie cannot read order tracking (IDOR blocked)
  const freshContext = await browser.newContext();
  try {
    const idorRes = await freshContext.request.get(
      `/api/orders/${encodeURIComponent(createdOrderId!)}/tracking`
    );
    expect([401, 403, 404]).toContain(idorRes.status());
  } finally {
    await freshContext.close();
  }

  // Unauthenticated logistics webhook rejected
  const unauthWebhook = await request.post("/api/webhooks/logistics", {
    headers: {
      "Content-Type": "application/json",
      "x-api-key": "invalid-secret-key",
    },
    data: JSON.stringify({
      awb: "19041234567890",
      current_status: "DELIVERED",
      current_status_id: 7,
    }),
  });
  expect([401, 503]).toContain(unauthWebhook.status());

  // Admin shipping APIs require authenticated ops role
  const unauthDispatch = await request.post("/api/admin/shipments", {
    data: {
      orderId: "ord-1234",
      idempotencyKey: "shp-unauth-test-1",
    },
  });
  expect(unauthDispatch.status()).toBe(401);

  const unauthExceptions = await request.get("/api/admin/shipments/exceptions");
  expect(unauthExceptions.status()).toBe(401);

  // Anonymous browser visiting /admin/shipping fails closed via sign-in redirect
  await page.goto("/admin/shipping");
  await expect(page).toHaveURL(/\/auth\/sign-in/);
});
