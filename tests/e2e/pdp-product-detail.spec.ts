import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1280", width: 1280, height: 800 },
] as const;

for (const vp of VIEWPORTS) {
  test(`PDP renders without horizontal overflow and meets >= 44px touch targets at ${vp.name} @mobile @responsive @pdp`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const response = await page.goto("/products/synthetic-haram-set");
    expect(response?.status()).toBe(200);

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    await expect(
      page.getByRole("heading", { level: 1, name: "Temple-Style Haram Necklace Set" })
    ).toBeVisible();
    await expect(page.getByTestId("pdp-live-price")).toContainText("₹2,499");
    await expect(page.getByTestId("pdp-sticky-buy-bar")).toContainText(
      "inclusive of all taxes"
    );

    const controls = [
      page.getByTestId("pdp-back-link"),
      page.getByTestId("pdp-wishlist-toggle"),
      page.getByTestId("pdp-share-button"),
      page.getByTestId("pdp-add-to-bag"),
      page.getByTestId("outfit-tone-emerald"),
    ];

    for (const control of controls) {
      await expect(control).toBeVisible();
      const box = await control.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    await page.screenshot({
      path: `test-results/screenshots/t14-${vp.name}.png`,
      fullPage: true,
    });
  });
}

test("PDP multi-variant price/stock switching, gallery modal, outfit matcher, PIN check, and 404 @smoke @a11y @pdp @catalog", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });

  // Multi-variant switching: synthetic-kundan-bangle-pair
  await page.goto("/products/synthetic-kundan-bangle-pair");
  await expect(page.locator("header")).toHaveCount(1);
  await expect(page.locator("main#main-content")).toHaveCount(1);
  await expect(page.locator("footer")).toHaveCount(1);
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);

  await expect(page.getByTestId("pdp-live-price")).toContainText("₹1,499");
  const addBtn = page.getByTestId("pdp-add-to-bag");
  await expect(addBtn).toBeEnabled();
  await addBtn.click();
  await expect(page.getByTestId("pdp-bag-feedback")).toBeVisible();

  // Switch to out-of-stock 2-6 variant -> price updates to ₹1,599 and CTA disables
  await page.getByTestId("variant-swatch-TH-SEED-005-26").click();
  await expect(page.getByTestId("pdp-live-price")).toContainText("₹1,599");
  await expect(addBtn).toBeDisabled();
  await expect(addBtn).toHaveText("OUT OF STOCK");

  // Gallery zoom dialog opens and closes via Escape returning focus
  const zoomTrigger = page.getByTestId("pdp-zoom-trigger");
  await zoomTrigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("pdp-media-modal")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("pdp-media-modal")).toBeHidden();
  await expect(zoomTrigger).toBeFocused();

  // Outfit Color Matcher updates tone preview label
  await page.getByTestId("outfit-tone-rani").click();
  await expect(page.getByTestId("outfit-selected-label")).toHaveText("Rani Pink");

  // Pincode check validates invalid and valid 6-digit PINs
  await page.getByTestId("pdp-pincode-input").fill("123");
  await page.getByTestId("pdp-pincode-submit").click();
  await expect(page.getByTestId("pdp-pincode-status")).toContainText("valid 6-digit");

  await page.getByTestId("pdp-pincode-input").fill("600001");
  await page.getByTestId("pdp-pincode-submit").click();
  await expect(page.getByTestId("pdp-pincode-status")).toContainText("600001");

  // Unknown slug renders branded THRISUS not-found state cleanly (streamed 200 or 404 with noindex)
  const missingRes = await page.goto("/products/non-existent-slug-999");
  expect([200, 404]).toContain(missingRes?.status());
  await expect(page.getByTestId("pdp-not-found")).toBeVisible();
  expect(
    await page.locator('meta[name="robots"][content="noindex"]').count()
  ).toBeGreaterThanOrEqual(1);
});
