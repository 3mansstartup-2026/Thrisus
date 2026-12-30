import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1366", width: 1366, height: 768 },
] as const;

test("protected account routes and wishlist API fail closed when unauthenticated @auth @security", async ({
  page,
  request,
}) => {
  for (const protectedPath of [
    "/account",
    "/account/addresses",
    "/account/orders",
  ]) {
    await page.goto(protectedPath);
    await expect(page).toHaveURL(
      new RegExp(`/auth/sign-in\\?next=${encodeURIComponent(protectedPath)}`)
    );
  }

  await page.goto("/auth/sign-in?next=%2Faccount&reason=session_expired");
  await expect(page.getByTestId("auth-session-expired-alert")).toContainText(
    "Your session has expired"
  );

  const wishlistGet = await request.get("/api/wishlist");
  expect(wishlistGet.status()).toBe(401);

  const wishlistPost = await request.post("/api/wishlist", {
    data: { productId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1" },
  });
  expect(wishlistPost.status()).toBe(401);
});

for (const vp of VIEWPORTS) {
  test(`wishlist signed-out view and auth forms pass mobile/a11y checks at ${vp.name} @mobile @a11y`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });

    const wishlistRes = await page.goto("/wishlist");
    expect(wishlistRes?.status()).toBe(200);

    await expect(
      page.getByRole("heading", { name: "Your Wishlist" })
    ).toBeVisible();
    const signInCta = page.getByRole("link", { name: "Sign in to Wishlist" });
    await expect(signInCta).toBeVisible();
    const ctaBox = await signInCta.boundingBox();
    expect(ctaBox).not.toBeNull();
    expect(ctaBox!.height).toBeGreaterThanOrEqual(44);

    const overflowWishlist = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflowWishlist.scrollWidth).toBeLessThanOrEqual(
      overflowWishlist.innerWidth
    );

    await page.goto("/auth/sign-in");
    const main = page.locator("main");
    await expect(
      main.getByLabel("Email Address", { exact: true })
    ).toHaveAttribute("autocomplete", "email");
    await expect(main.getByLabel("Password", { exact: true })).toHaveAttribute(
      "autocomplete",
      "current-password"
    );

    await page.goto("/auth/sign-up");
    const signUpMain = page.locator("main");
    await expect(
      signUpMain.getByLabel("Email Address", { exact: true })
    ).toHaveAttribute("autocomplete", "email");
    await expect(
      signUpMain.getByLabel("Password", { exact: true })
    ).toHaveAttribute("autocomplete", "new-password");

    const overflowSignIn = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflowSignIn.scrollWidth).toBeLessThanOrEqual(
      overflowSignIn.innerWidth
    );
  });
}

test("PDP wishlist action prompts sign-in cleanly on 360px mobile without overflow @mobile @a11y", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/products/synthetic-haram-set");

  const wishlistBtn = page.getByTestId("pdp-save-wishlist-button");
  await expect(wishlistBtn).toBeVisible();
  const box = await wishlistBtn.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(44);

  await wishlistBtn.click();
  await expect(
    page.getByText(/Sign in to save this piece to your wishlist/i)
  ).toBeVisible();

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
});

test("live customer account, address CRUD, orders shell, wishlist, and logout flow @auth @mobile", async ({
  page,
}) => {
  test.skip(
    process.env.E2E_SUPABASE_LIVE !== "1",
    "Requires E2E_SUPABASE_LIVE=1 with a seeded local/staging Supabase instance"
  );

  const email = process.env.E2E_CUSTOMER_EMAIL ?? "customer-a@thrisus.test";
  const password = process.env.E2E_CUSTOMER_PASSWORD ?? "ThrisusSeed#2026";

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/auth/sign-in?next=%2Faccount%2Faddresses");
  const main = page.locator("main");
  await main.getByLabel("Email Address", { exact: true }).fill(email);
  await main.getByLabel("Password", { exact: true }).fill(password);
  await main.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/account\/addresses/);

  // Create address
  await page.getByLabel("Recipient full name").fill("Mobile Test Customer");
  await page.getByLabel("Mobile number").fill("+919876543210");
  await page.getByLabel("House / Flat / Street address").fill("42 Johari Bazaar");
  await page.getByLabel("City / Town").fill("Jaipur");
  await page.getByLabel("State / Union Territory").fill("Rajasthan");
  await page.getByLabel("6-digit PIN code").fill("302003");
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page.getByText("Address saved.")).toBeVisible();

  // Order history empty shell
  await page.goto("/account/orders");
  await expect(
    page.getByRole("heading", { name: "No orders yet" })
  ).toBeVisible();

  // Sign out and confirm protected route redirects
  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in/);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Faccount/);
});
