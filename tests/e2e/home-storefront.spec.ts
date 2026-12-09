import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1280", width: 1280, height: 800 },
] as const;

for (const vp of VIEWPORTS) {
  test(`home storefront sections render without horizontal overflow at ${vp.name} @mobile @responsive @catalog`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    await expect(page.getByTestId("home-hero")).toBeVisible();
    await expect(page.getByTestId("home-categories")).toBeVisible();
    await expect(page.getByTestId("home-featured-products")).toBeVisible();
    await expect(page.getByTestId("home-occasion-bento")).toBeVisible();
    await expect(page.getByTestId("home-sparkle-reels")).toBeVisible();
    await expect(page.getByTestId("home-trust-ribbon")).toBeVisible();
    await expect(page.getByTestId("home-bridal-cta")).toBeVisible();
    await expect(page.getByTestId("home-new-arrivals")).toBeVisible();
    await expect(page.getByTestId("home-testimonials")).toBeVisible();
    await expect(page.getByTestId("home-promise-card")).toBeVisible();

    // Verify deterministic INR paise pricing and >= 44px Quick Add touch target
    const firstQuickAdd = page.getByTestId("quick-add-synthetic-haram-set");
    await expect(firstQuickAdd).toBeVisible();
    const box = await firstQuickAdd.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);

    await expect(
      page.getByTestId("product-price-synthetic-haram-set")
    ).toContainText("₹2,499");

    await page.screenshot({
      path: `test-results/screenshots/t12-${vp.name}.png`,
      fullPage: true,
    });
  });
}

test("home catalog quick-add preview feedback, landmarks, and links satisfy accessibility @smoke @a11y @catalog", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  // Verify category link and product link targets
  await expect(page.getByTestId("category-link-bridal")).toHaveAttribute(
    "href",
    "/collections/bridal"
  );
  await expect(page.getByTestId("bridal-stylist-cta")).toHaveAttribute(
    "href",
    "/contact?topic=bridal-stylist"
  );
  await expect(page.getByTestId("budget-card-under-999")).toHaveAttribute(
    "href",
    "/collections?maxPricePaise=99900"
  );

  // Quick Add preview updates live bag count badge on header
  const bagLink = page.getByTestId("header-bag-link");
  await expect(bagLink).toHaveAttribute("aria-label", "Shopping bag (0 items)");
  await page.getByTestId("quick-add-synthetic-haram-set").click();
  await expect(bagLink).toHaveAttribute("aria-label", "Shopping bag (1 items)");

  // Out-of-stock item button remains disabled
  await expect(
    page.getByTestId("quick-add-synthetic-jhumka-pair")
  ).toBeDisabled();

  // No staff /admin links exposed anywhere on storefront home
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
});
