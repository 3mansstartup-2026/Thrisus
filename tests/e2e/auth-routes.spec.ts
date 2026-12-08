import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1366", width: 1366, height: 768 },
] as const;

test("unauthenticated requests to /account and /admin redirect to /auth/sign-in @auth", async ({
  page,
}) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Faccount/);

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fadmin/);
});

for (const vp of VIEWPORTS) {
  test(`sign-in and sign-up forms are accessible and overflow-free at ${vp.name} @auth @responsive`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });

    for (const route of ["/auth/sign-in", "/auth/sign-up"]) {
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

      const submitBtn = page.locator('main button[type="submit"]');
      await expect(submitBtn).toBeVisible();
      const box = await submitBtn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
  });
}

test("live sign-in, session persistence, and profile update flow @auth", async ({
  page,
}) => {
  test.skip(
    process.env.E2E_SUPABASE_LIVE !== "1",
    "Requires E2E_SUPABASE_LIVE=1 with a seeded local/staging Supabase instance"
  );

  const email = process.env.E2E_CUSTOMER_EMAIL ?? "customer-a@thrisus.test";
  const password = process.env.E2E_CUSTOMER_PASSWORD ?? "ThrisusSeed#2026";

  await page.goto("/auth/sign-in?next=%2Faccount");
  const main = page.locator("main");
  await main.getByLabel("Email", { exact: true }).fill(email);
  await main.getByLabel("Password", { exact: true }).fill(password);
  await main.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/account/);
  await expect(page.getByTestId("account-role-badge")).toHaveText("Customer");

  await page.reload();
  await expect(page).toHaveURL(/\/account/);

  await page.getByLabel("Display name").fill("Customer A Verified");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile updated.")).toBeVisible();
});
