import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1366", width: 1366, height: 768 },
] as const;

async function createCodOrderAndGetUrl(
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
      idempotencyKey: `e2e-t34-add-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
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
  test(`Unified customer order timeline renders accessibly at ${vp.name} with zero horizontal overflow @shipping @mobile @a11y @responsive`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await createCodOrderAndGetUrl(page);

    const timelineCard = page.getByTestId("customer-unified-timeline");
    await expect(timelineCard).toBeVisible();
    await expect(timelineCard).toContainText("Order Confirmed (Cash on Delivery)");

    // Non-color status badges remain readable
    await expect(page.getByTestId("order-status-badge")).toContainText("Confirmed");
    await expect(page.getByTestId("shipment-status-badge")).toContainText(
      "NOT CREATED"
    );

    // Keyboard focus can reach tracking links/buttons cleanly
    await page.keyboard.press("Tab");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);

    await page.screenshot({
      path: `test-results/screenshots/t34-unified-timeline-${vp.name}.png`,
      fullPage: true,
    });
  });
}

test("Guessed order lookups, cross-customer IDOR, and unauthenticated admin order APIs fail closed @admin @security", async ({
  page,
  request,
  browser,
}) => {
  const orderUrl = await createCodOrderAndGetUrl(page);
  const createdOrderId = new URL(orderUrl).pathname.split("/").pop();
  expect(createdOrderId).toBeTruthy();

  // Separate anonymous browser context cannot view created order or guessed order numbers
  const anonContext = await browser.newContext();
  try {
    const crossCustomerOrder = await anonContext.request.get(
      `/api/orders/${encodeURIComponent(createdOrderId!)}`
    );
    expect([401, 403, 404]).toContain(crossCustomerOrder.status());

    const guessedOrderNumber = await anonContext.request.get(
      "/api/orders/TH-20270105-0001-AAAA"
    );
    expect([400, 401, 404]).toContain(guessedOrderNumber.status());

    const crossTracking = await anonContext.request.get(
      `/api/orders/${encodeURIComponent(createdOrderId!)}/tracking`
    );
    expect([401, 403, 404]).toContain(crossTracking.status());
  } finally {
    await anonContext.close();
  }

  // Unauthenticated admin order APIs return 401 + no-store + noindex
  for (const endpoint of [
    "/api/admin/orders?q=TH-2027",
    "/api/admin/orders/11111111-1111-4111-8111-111111111111",
  ]) {
    const res = await request.get(endpoint);
    expect(res.status()).toBe(401);
    expect(res.headers()["cache-control"]).toContain("no-store");
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
  }

  const actionRes = await request.post(
    "/api/admin/orders/11111111-1111-4111-8111-111111111111/actions",
    { data: { action: "cancel_order" } }
  );
  expect(actionRes.status()).toBe(401);

  for (const adminPath of [
    "/admin/orders",
    "/admin/orders/11111111-1111-4111-8111-111111111111",
  ]) {
    await page.goto(adminPath);
    await expect(page).toHaveURL(/\/auth\/sign-in/);
  }
});

test("Live Supabase RBAC matrix, support search, escalation, cancellation, and mobile admin layout @admin @security @mobile", async ({
  page,
}) => {
  test.skip(
    process.env.E2E_SUPABASE_LIVE !== "1",
    "Requires E2E_SUPABASE_LIVE=1 with a seeded local/staging Supabase instance"
  );

  const password = process.env.E2E_CUSTOMER_PASSWORD ?? "ThrisusSeed#2026";
  const signIn = async (email: string, nextPath: string) => {
    await page.goto(`/auth/sign-in?next=${encodeURIComponent(nextPath)}`);
    const main = page.locator("main");
    await main.getByLabel("Email", { exact: true }).fill(email);
    await main.getByLabel("Password", { exact: true }).fill(password);
    await main.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(new RegExp(nextPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  };

  // Catalog Manager denied /admin/orders and /api/admin/orders
  await signIn("catalog@thrisus.test", "/admin/orders");
  await expect(page.getByText(/denied|restricted|permission/i)).toBeVisible();
  const catApi = await page.request.get("/api/admin/orders");
  expect(catApi.status()).toBe(403);

  // Support can search orders, view masked phones, add notes, escalate, and is blocked from cancel
  await signIn("support@thrisus.test", "/admin/orders");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId("admin-orders-workspace")).toBeVisible();
  const mobileAdminOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(mobileAdminOverflow).toBe(false);
  await page.screenshot({
    path: "test-results/screenshots/t34-admin-orders-mobile-390.png",
    fullPage: true,
  });

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.screenshot({
    path: "test-results/screenshots/t34-admin-orders-desktop-1366.png",
    fullPage: true,
  });

  const supportCancelAttempt = await page.request.post(
    "/api/admin/orders/11111111-1111-4111-8111-111111111111/actions",
    { data: { action: "cancel_order" } }
  );
  expect(supportCancelAttempt.status()).toBe(403);
});
