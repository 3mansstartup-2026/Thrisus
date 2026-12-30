import { expect, test, type Page } from "@playwright/test";
import { FOOTER_CARE_LINKS } from "../../src/components/layout/navigation-data";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1366", width: 1366, height: 768 },
] as const;

async function assertNoOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    overflow.scrollWidth,
    `${label} overflowed horizontally (${overflow.scrollWidth} > ${overflow.innerWidth})`
  ).toBeLessThanOrEqual(overflow.innerWidth);
}

for (const vp of VIEWPORTS) {
  test(`footer policy/contact routes render cleanly without broken links or overflow at ${vp.name} @smoke @mobile @responsive`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });

    for (const link of FOOTER_CARE_LINKS) {
      const response = await page.goto(link.href);
      expect(response?.status(), `Failed loading ${link.href}`).toBe(200);
      await expect(page.locator("header")).toHaveCount(1);
      await expect(page.locator("main#main-content")).toHaveCount(1);
      await expect(page.locator("footer")).toHaveCount(1);
      await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
      await expect(
        page.getByText(/grievance@thrishusornament\.com/i).first()
      ).toBeVisible();
      await expect(page.locator("main#main-content")).not.toContainText(
        /Draft Storefront Notice|\[[A-Z_ ]+\]/
      );
      await assertNoOverflow(page, `${link.href} (${vp.name})`);
    }
  });
}

test("crawler endpoints and unauthenticated admin/webhook gates enforce non-prod isolation and signature rejection @smoke @admin @monitoring @payments @shipping", async ({
  page,
  request,
}) => {
  // 1. robots.txt blocks indexing outside production
  const robotsRes = await request.get("/robots.txt");
  expect(robotsRes.status()).toBe(200);
  const robotsText = await robotsRes.text();
  expect(robotsText).toContain("Disallow: /");

  // 2. sitemap.xml contains public catalog URLs only (never /admin, /api, /checkout, /account)
  const sitemapRes = await request.get("/sitemap.xml");
  expect(sitemapRes.status()).toBe(200);
  const sitemapXml = await sitemapRes.text();
  expect(sitemapXml).toContain("<urlset");
  expect(sitemapXml).toContain("/collections");
  expect(sitemapXml).not.toMatch(/\/(admin|api|checkout|account)(\b|\/|<)/);

  // 3. Health & fail-closed admin monitoring boundary
  const healthRes = await request.get("/api/health");
  expect(healthRes.status()).toBe(200);
  const healthJson = (await healthRes.json()) as { ok?: boolean; service?: string };
  expect(healthJson.ok).toBe(true);
  expect(healthJson.service).toBe("thrisus-storefront");

  for (const adminPath of ["/api/admin/monitoring", "/api/admin/orders", "/api/admin/audit"]) {
    const adminApiRes = await request.get(adminPath);
    expect([401, 403]).toContain(adminApiRes.status());
    expect(adminApiRes.headers()["cache-control"]).toContain("no-store");
    expect(adminApiRes.headers()["x-robots-tag"]).toContain("noindex");
  }

  await page.goto("/admin/monitoring");
  await expect(page).toHaveURL(/\/auth\/sign-in/);

  // 4. Invalid Razorpay & Shiprocket webhook authentication fails closed
  const badRazorpayWebhook = await request.post("/api/webhooks/razorpay", {
    headers: { "x-razorpay-signature": "invalid-signature-value" },
    data: { event: "payment.captured", payload: {} },
  });
  expect([400, 401, 403, 503]).toContain(badRazorpayWebhook.status());

  const badShippingWebhook = await request.post("/api/webhooks/logistics", {
    headers: { "x-api-key": "invalid-webhook-token" },
    data: { awb: "AWB_INVALID_000", current_status: "DELIVERED" },
  });
  expect([400, 401, 403, 503]).toContain(badShippingWebhook.status());
});

test("release-candidate mobile prepaid checkout smoke supports Razorpay retry and signature confirmation @smoke @mobile @payments", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });

  const variantId =
    process.env.E2E_SUPABASE_LIVE === "1"
      ? "cccccccc-cccc-4ccc-8ccc-ccccccccccc7"
      : "var-bangle-24";

  const addPrepaidRes = await page.request.post("/api/cart/items", {
    data: {
      variantId,
      quantity: 1,
      idempotencyKey: `t44-prepaid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    },
  });
  expect(addPrepaidRes.status()).toBe(200);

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
  await page.getByTestId("checkout-method-prepaid").check();
  await page.getByTestId("checkout-pay-razorpay-btn").click();
  await expect(page.getByTestId("razorpay-preview-modal")).toBeVisible();
  await page.getByTestId("razorpay-preview-fail").click();
  await expect(page.getByTestId("checkout-payment-failed")).toBeVisible();
  await page.getByTestId("checkout-retry-payment-btn").click();
  await page.getByTestId("razorpay-preview-success").click();

  await expect(page).toHaveURL(/\/orders\/.+/);
  await expect(page.getByTestId("order-confirmed-banner")).toContainText(
    "Prepaid Payment Verified & Order Confirmed"
  );
  await expect(page.getByTestId("shipment-tracking-card")).toBeVisible();
  await assertNoOverflow(page, "Prepaid order confirmation (390px)");
  await page.screenshot({
    path: "test-results/screenshots/t44-prepaid-confirmed-390.png",
    fullPage: true,
  });
});

test("release-candidate mobile COD checkout smoke confirms order and shipment card @smoke @mobile @shipping", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });

  const variantId =
    process.env.E2E_SUPABASE_LIVE === "1"
      ? "cccccccc-cccc-4ccc-8ccc-ccccccccccc7"
      : "var-bangle-24";

  const addCodRes = await page.request.post("/api/cart/items", {
    data: {
      variantId,
      quantity: 1,
      idempotencyKey: `t44-cod-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    },
  });
  expect(addCodRes.status()).toBe(200);

  await page.goto("/checkout");
  await page.getByTestId("checkout-step1-next").click();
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
  await expect(page.getByTestId("order-confirmed-banner")).toContainText(
    "Cash on Delivery Order Confirmed"
  );
  await expect(page.getByTestId("shipment-status-badge")).toContainText(
    "NOT CREATED"
  );
  await assertNoOverflow(page, "COD order confirmation (390px)");
  await page.screenshot({
    path: "test-results/screenshots/t44-cod-confirmed-390.png",
    fullPage: true,
  });
});
