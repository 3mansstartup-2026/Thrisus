import { expect, test, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1280", width: 1280, height: 800 },
] as const;

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    overflow.scrollWidth,
    `${label} overflowed horizontally (${overflow.scrollWidth} > ${overflow.innerWidth})`
  ).toBeLessThanOrEqual(overflow.innerWidth);
}

async function assertStorefrontLandmarksAndNoAdmin(page: Page) {
  await expect(page.locator("header")).toHaveCount(1);
  await expect(page.locator("main#main-content")).toHaveCount(1);
  await expect(page.locator("footer")).toHaveCount(1);
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
}

async function assertMinTouchTarget(locator: import("@playwright/test").Locator) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
}

for (const vp of [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
]) {
  test(`end-to-end customer journey (Home -> Bridal -> PDP -> Cart -> Checkout -> Order Tracking) passes on ${vp.name} @mobile @smoke @a11y`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });

    // 1. Home
    await page.goto("/");
    await assertNoHorizontalOverflow(page, `Home (${vp.name})`);
    await assertStorefrontLandmarksAndNoAdmin(page);
    await page.screenshot({
      path: `test-results/screenshots/t42-uat-home-${vp.width}.png`,
      fullPage: true,
    });

    // 2. Navigate to Bridal Collection
    await page.getByTestId("hero-primary-cta").click();
    await expect(page).toHaveURL(/\/collections\/bridal/);
    await expect(page.getByTestId("catalog-listing-view")).toBeVisible();
    await assertNoHorizontalOverflow(page, `Bridal Collection (${vp.name})`);
    await assertStorefrontLandmarksAndNoAdmin(page);

    // 3. Open Royal Bridal Choker Suite PDP
    await page
      .getByTestId("catalog-view-synthetic-bridal-choker-suite")
      .click();
    await expect(page).toHaveURL(/\/products\/synthetic-bridal-choker-suite/);
    const addToBagBtn = page.getByTestId("pdp-add-to-bag");
    await assertMinTouchTarget(addToBagBtn);
    await assertNoHorizontalOverflow(page, `PDP (${vp.name})`);
    await assertStorefrontLandmarksAndNoAdmin(page);

    await addToBagBtn.click();

    const viewBagLink = page.getByTestId("pdp-view-bag-link");
    await assertMinTouchTarget(viewBagLink);
    await viewBagLink.click();

    // 4. Shopping Bag (/cart)
    await expect(page).toHaveURL(/\/cart/);
    await expect(page.getByTestId("cart-item-TH-SEED-003-RUB")).toBeVisible();
    await assertNoHorizontalOverflow(page, `Cart (${vp.name})`);
    await assertStorefrontLandmarksAndNoAdmin(page);
    await page.screenshot({
      path: `test-results/screenshots/t42-uat-cart-${vp.width}.png`,
      fullPage: true,
    });

    const proceedBtn = page.getByTestId("cart-proceed-checkout");
    await assertMinTouchTarget(proceedBtn);
    await proceedBtn.click();

    // 5. Express Checkout (/checkout) — 3-Step Guided Wizard
    await expect(page).toHaveURL(/\/checkout/);
    await expect(page.getByTestId("checkout-bag-summary")).toBeVisible();
    await assertNoHorizontalOverflow(page, `Checkout Step 1 (${vp.name})`);
    await assertStorefrontLandmarksAndNoAdmin(page);

    const bagStepBtn = page.getByTestId("checkout-step-tab-1");
    await assertMinTouchTarget(bagStepBtn);

    const step1NextBtn = page.getByTestId("checkout-step1-next");
    await assertMinTouchTarget(step1NextBtn);
    await step1NextBtn.click();

    await expect(page.getByTestId("checkout-address-form")).toBeVisible();
    await assertNoHorizontalOverflow(page, `Checkout Step 2 (${vp.name})`);

    await page.locator("#chk-recipient").fill("Ananya Iyer");
    await page.locator("#chk-phone").fill("+919876543210");
    await page.locator("#chk-line1").fill("42 Mylapore Tank Road");
    await page.locator("#chk-city").fill("Chennai");
    await page.locator("#chk-state").fill("Tamil Nadu");
    await page.getByTestId("checkout-pin-input").fill("600001");
    await page.getByTestId("checkout-calculate-quote").click();

    await expect(page.getByTestId("checkout-quote-summary")).toBeVisible();
    await expect(
      page.getByRole("radiogroup", { name: "Choose payment method" })
    ).toBeVisible();
    await page.getByTestId("checkout-method-cod").check();
    await expect(page.getByTestId("quote-cod-fee")).toContainText("₹49");
    await assertNoHorizontalOverflow(page, `Checkout Step 3 (${vp.name})`);
    await page.screenshot({
      path: `test-results/screenshots/t42-uat-checkout-${vp.width}.png`,
      fullPage: true,
    });

    const confirmCodBtn = page.getByTestId("checkout-confirm-cod-btn");
    await assertMinTouchTarget(confirmCodBtn);
    await confirmCodBtn.click();

    // 6. Order Confirmation & Unified Tracking (/orders/[orderId])
    await expect(page).toHaveURL(/\/orders\/.+/);
    await expect(page.getByTestId("order-confirmed-banner")).toBeVisible();
    await expect(page.getByTestId("shipment-tracking-card")).toBeVisible();
    await expect(page.getByTestId("customer-unified-timeline")).toBeVisible();
    await assertNoHorizontalOverflow(page, `Order Confirmation (${vp.name})`);
    await assertStorefrontLandmarksAndNoAdmin(page);
    await page.screenshot({
      path: `test-results/screenshots/t42-uat-order-${vp.width}.png`,
      fullPage: true,
    });
  });
}

for (const vp of VIEWPORTS) {
  test(`all public storefront routes and branded 404 pass layout/a11y audit at ${vp.name} @responsive @a11y`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });

    const routes = [
      "/",
      "/collections",
      "/search?q=haram",
      "/products/synthetic-haram-set",
      "/cart",
      "/wishlist",
      "/auth/sign-in",
    ];

    for (const route of routes) {
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
      await assertNoHorizontalOverflow(page, `${route} (${vp.name})`);
      await assertStorefrontLandmarksAndNoAdmin(page);
    }

    // Branded global 404 check (no raw stack traces)
    const notFoundRes = await page.goto("/non-existent-uat-route");
    expect([200, 404]).toContain(notFoundRes?.status());
    await expect(page.getByTestId("storefront-not-found")).toBeVisible();
    await assertNoHorizontalOverflow(page, `404 (${vp.name})`);
    await assertStorefrontLandmarksAndNoAdmin(page);
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toMatch(/TypeError|ReferenceError|at Object\./);
  });
}

test("keyboard navigation, skip link, drawer Escape focus return, and wishlist CTA touch targets @a11y @mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.bringToFront();
  await expect(page.getByTestId("header-menu-trigger")).toBeVisible();

  await page.evaluate(() => {
    document.body.tabIndex = -1;
    document.body.focus();
  });
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to main content" })
  ).toBeFocused();
  await page.evaluate(() => {
    document.body.removeAttribute("tabindex");
  });

  // Mobile nav drawer keyboard open/close
  const menuTrigger = page.getByTestId("header-menu-trigger");
  await menuTrigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("mobile-nav-drawer")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("mobile-nav-drawer")).toBeHidden();
  await expect(menuTrigger).toBeFocused();

  // Wishlist guest entry CTAs meet >= 44px
  await page.goto("/wishlist");
  await assertMinTouchTarget(
    page.getByRole("link", { name: "Sign in to Wishlist" })
  );
  await assertMinTouchTarget(
    page.getByRole("link", { name: "Browse Collections" })
  );
});
