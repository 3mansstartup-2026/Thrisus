import { expect, test } from "@playwright/test";

const MOBILE_VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
] as const;

const LARGER_VIEWPORTS = [
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1280", width: 1280, height: 800 },
] as const;

for (const vp of MOBILE_VIEWPORTS) {
  test(`sticky header, drawers, bottom nav, and >= 44px touch targets work at ${vp.name} @mobile @smoke`, async ({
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

    const bottomNav = page.getByTestId("mobile-bottom-nav");
    await expect(bottomNav).toBeVisible();

    const interactiveSelectors = [
      page.getByTestId("header-menu-trigger"),
      page.getByTestId("header-search-trigger"),
      page.getByTestId("header-wishlist-link"),
      page.getByTestId("header-bag-link"),
      bottomNav.getByRole("link", { name: "Home" }),
      bottomNav.getByRole("link", { name: "Shop" }),
      page.getByTestId("bottom-nav-search"),
      bottomNav.getByRole("link", { name: "Wishlist" }),
      bottomNav.getByRole("link", { name: "Account" }),
    ];

    for (const locator of interactiveSelectors) {
      await expect(locator).toBeVisible();
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    await expect(bottomNav.getByRole("link", { name: "Home" })).toHaveAttribute(
      "aria-current",
      "page"
    );

    await page.screenshot({
      path: `test-results/screenshots/t03-${vp.name}.png`,
      fullPage: false,
    });

    // Open and inspect curved-cutout mobile nav drawer
    await page.getByTestId("header-menu-trigger").click();
    const navDrawer = page.getByTestId("mobile-nav-drawer");
    await expect(navDrawer).toBeVisible();
    await expect(navDrawer.locator('a[href^="/admin"]')).toHaveCount(0);

    const drawerClose = page.getByTestId("mobile-nav-close");
    const closeBox = await drawerClose.boundingBox();
    expect(closeBox).not.toBeNull();
    expect(closeBox!.width).toBeGreaterThanOrEqual(44);
    expect(closeBox!.height).toBeGreaterThanOrEqual(44);

    const drawerActiveLink = navDrawer.locator('a[aria-current="page"]');
    await expect(drawerActiveLink).toHaveCount(1);
    const activeLinkBox = await drawerActiveLink.boundingBox();
    expect(activeLinkBox).not.toBeNull();
    expect(activeLinkBox!.height).toBeGreaterThanOrEqual(44);

    const drawerOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(drawerOverflow.scrollWidth).toBeLessThanOrEqual(
      drawerOverflow.innerWidth
    );

    await page.screenshot({
      path: `test-results/screenshots/t03-drawer-${vp.name}.png`,
      fullPage: false,
    });

    await drawerClose.click();
    await expect(navDrawer).toBeHidden();

    // Open and close search drawer from mobile bottom nav (Search active state)
    await page.getByTestId("bottom-nav-search").click();
    const searchDrawer = page.getByTestId("search-drawer");
    await expect(searchDrawer).toBeVisible();
    await expect(page.getByTestId("bottom-nav-search")).toHaveAttribute(
      "data-active",
      "true"
    );
    await page.screenshot({
      path: `test-results/screenshots/t03-bottom-search-${vp.name}.png`,
      fullPage: false,
    });
    await page.getByTestId("search-drawer-close").click();
    await expect(searchDrawer).toBeHidden();

    // Verify Shop active notch state on /collections
    await bottomNav.getByRole("link", { name: "Shop" }).click();
    await expect(page).toHaveURL(/\/collections$/);
    await expect(bottomNav.getByRole("link", { name: "Shop" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    const shopOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(shopOverflow.scrollWidth).toBeLessThanOrEqual(shopOverflow.innerWidth);
    await page.screenshot({
      path: `test-results/screenshots/t03-bottom-shop-${vp.name}.png`,
      fullPage: false,
    });

    // Verify Wishlist active notch state on /wishlist
    await bottomNav.getByRole("link", { name: "Wishlist" }).click();
    await expect(page).toHaveURL(/\/wishlist$/);
    await expect(
      bottomNav.getByRole("link", { name: "Wishlist" })
    ).toHaveAttribute("aria-current", "page");
    const wishlistOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(wishlistOverflow.scrollWidth).toBeLessThanOrEqual(
      wishlistOverflow.innerWidth
    );
    await page.screenshot({
      path: `test-results/screenshots/t03-bottom-wishlist-${vp.name}.png`,
      fullPage: false,
    });

    // Verify Account active notch/medallion on /account -> /auth/sign-in redirect
    await bottomNav.getByRole("link", { name: "Account" }).click();
    await expect(page).toHaveURL(/\/auth\/sign-in/);
    const accountLink = bottomNav.getByRole("link", { name: "Account" });
    await expect(accountLink).toHaveAttribute("data-active", "true");
    await expect(accountLink).toHaveAttribute("aria-current", "page");
    const accountOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(accountOverflow.scrollWidth).toBeLessThanOrEqual(
      accountOverflow.innerWidth
    );
    await page.screenshot({
      path: `test-results/screenshots/t03-bottom-account-${vp.name}.png`,
      fullPage: false,
    });

    // Also inspect open drawer on /auth/sign-in with Account & Orders active
    await page.getByTestId("header-menu-trigger").click();
    await expect(navDrawer).toBeVisible();
    await expect(
      navDrawer.getByRole("link", { name: "Account & Orders" })
    ).toHaveAttribute("aria-current", "page");
    await page.screenshot({
      path: `test-results/screenshots/t03-drawer-account-${vp.name}.png`,
      fullPage: false,
    });
    await drawerClose.click();
    await expect(navDrawer).toBeHidden();
  });
}

for (const vp of LARGER_VIEWPORTS) {
  test(`layout scales cleanly without bottom nav or overflow at ${vp.name} @responsive`, async ({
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

    await expect(page.getByTestId("mobile-bottom-nav")).toBeHidden();
    await expect(page.getByTestId("storefront-footer")).toBeVisible();

    if (vp.width >= 1024) {
      await expect(
        page.getByRole("navigation", { name: "Primary navigation" })
      ).toBeVisible();
      const headerBox = await page.locator("header.thrisus-header").boundingBox();
      expect(headerBox).not.toBeNull();
      expect(headerBox!.height).toBeLessThanOrEqual(80);
    }

    await page.screenshot({
      path: `test-results/screenshots/t03-${vp.name}.png`,
      fullPage: true,
    });
  });
}

test("semantic landmarks, keyboard Escape, focus return, and no /admin exposure @a11y", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.bringToFront();
  await expect(page.getByTestId("header-search-trigger")).toBeVisible();

  // Semantic HTML landmarks
  await expect(page.locator("header")).toHaveCount(1);
  await expect(page.locator("main#main-content")).toHaveCount(1);
  await expect(page.locator("footer")).toHaveCount(1);
  await expect(page.locator("nav")).toHaveCount(4);

  // Reset focus to the top of <body> so the first Tab reliably targets the skip link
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

  // Zero /admin links anywhere in public storefront shell
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);

  // Open search drawer via keyboard, close via Escape, verify focus returns
  const searchTrigger = page.getByTestId("header-search-trigger");
  await searchTrigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("search-drawer")).toBeVisible();
  await expect(page.locator("#thrisus-search-input")).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(page.getByTestId("search-drawer")).toBeHidden();
  await expect(searchTrigger).toBeFocused();
});
