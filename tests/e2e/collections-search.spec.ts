import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1280", width: 1280, height: 800 },
] as const;

for (const vp of VIEWPORTS) {
  test(`collections PLP renders cleanly without horizontal overflow at ${vp.name} @mobile @responsive @catalog`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const response = await page.goto("/collections");
    expect(response?.status()).toBe(200);

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    const filterBtn = page.getByTestId("open-filter-sheet");
    const sortSelect = page.getByTestId("catalog-sort-select");
    await expect(filterBtn).toBeVisible();
    await expect(sortSelect).toBeVisible();

    for (const control of [filterBtn, sortSelect]) {
      const box = await control.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    await expect(
      page.getByTestId("catalog-price-synthetic-haram-set")
    ).toContainText("₹2,499");

    await page.screenshot({
      path: `test-results/screenshots/t13-${vp.name}.png`,
      fullPage: true,
    });
  });
}

test("mobile filter sheet, active chips, sort URL sync, back button, and Escape focus @mobile @a11y @catalog", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/collections");

  const filterTrigger = page.getByTestId("open-filter-sheet");
  await filterTrigger.click();

  const sheet = page.getByTestId("mobile-filter-sheet");
  await expect(sheet).toBeVisible();
  await expect(page.getByTestId("filter-sheet-close")).toBeFocused();

  // Select Occasion = Festive and expand Availability & Edit accordion for In Stock Only
  await sheet.getByLabel("Festive").check();
  await sheet.getByText("Availability & Edit").click();
  await sheet.getByLabel("In Stock Only").check();

  const applyBtn = page.getByTestId("filter-sheet-apply");
  await expect(applyBtn).toContainText("Show 2 Products");
  await applyBtn.click();

  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/occasion=festive/);
  await expect(page).toHaveURL(/inStock=true/);
  await expect(page.getByTestId("active-filter-count")).toHaveText("2");
  await expect(page.getByTestId("active-filter-chips")).toBeVisible();

  // Remove In Stock filter via swipeable chip
  await page.getByTestId("remove-filter-inStock").click();
  await expect(page).toHaveURL(/occasion=festive/);
  await expect(page).not.toHaveURL(/inStock=true/);

  // Sort low-to-high updates URL and orders bangle (₹1,499) before haram (₹2,499)
  await page.getByTestId("catalog-sort-select").selectOption("price_asc");
  await expect(page).toHaveURL(/sort=price_asc/);
  const cardTestIds = await page
    .locator('[data-testid^="catalog-card-"]')
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-testid")));
  expect(cardTestIds).toEqual([
    "catalog-card-synthetic-kundan-bangle-pair",
    "catalog-card-synthetic-haram-set",
  ]);

  // Back navigation restores previous URL state
  await page.goBack();
  await expect(page).not.toHaveURL(/sort=price_asc/);
  await expect(page).toHaveURL(/occasion=festive/);

  // Keyboard Escape closes filter sheet and restores focus to trigger
  await filterTrigger.click();
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(filterTrigger).toBeFocused();
});

test("category routes, empty category, search results, and malformed query recovery @smoke @catalog @security", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });

  // Category landing route
  const bridalRes = await page.goto("/collections/bridal");
  expect(bridalRes?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { level: 1, name: "Bridal Sets" })
  ).toBeVisible();
  await expect(
    page.getByTestId("catalog-card-synthetic-bridal-choker-suite")
  ).toBeVisible();

  // Active empty category renders clean zero-results state
  const emptyCatRes = await page.goto("/collections/maang-tikka");
  expect(emptyCatRes?.status()).toBe(200);
  await expect(page.getByTestId("catalog-zero-results")).toBeVisible();

  // Search results route
  const searchRes = await page.goto("/search?q=haram");
  expect(searchRes?.status()).toBe(200);
  await expect(
    page.getByTestId("catalog-card-synthetic-haram-set")
  ).toBeVisible();

  // Malformed/unbounded query params recover safely without /admin exposure
  const malformedRes = await page.goto(
    "/collections?sort=DROP_TABLE&page=0&category=../admin"
  );
  expect(malformedRes?.status()).toBe(200);
  await expect(page.getByTestId("catalog-validation-alert")).toBeVisible();
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
});
