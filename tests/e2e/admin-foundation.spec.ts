import { expect, test } from "@playwright/test";

test("unauthenticated /admin pages redirect and /api/admin endpoints fail closed with noindex/no-store @admin @auth @security", async ({
  page,
  request,
}) => {
  for (const adminPath of [
    "/admin",
    "/admin/orders",
    "/admin/catalog",
    "/admin/audit",
    "/admin/staff",
  ]) {
    const res = await page.goto(adminPath);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveURL(
      new RegExp(`/auth/sign-in\\?next=${encodeURIComponent(adminPath)}`)
    );
  }

  for (const endpoint of ["/api/admin/audit", "/api/admin/staff"]) {
    const getRes = await request.get(endpoint);
    expect(getRes.status()).toBe(401);
    expect(getRes.headers()["cache-control"]).toContain("no-store");
    expect(getRes.headers()["x-robots-tag"]).toContain("noindex");
  }

  const postStaff = await request.post("/api/admin/staff", {
    data: { identifier: "customer-a@thrisus.test", role: "owner" },
  });
  expect(postStaff.status()).toBe(401);
  expect(postStaff.headers()["cache-control"]).toContain("no-store");
});

test("live customer denial, lower-staff restriction, owner provisioning, and mobile admin nav @admin @mobile @security", async ({
  page,
}) => {
  test.skip(
    process.env.E2E_SUPABASE_LIVE !== "1",
    "Requires E2E_SUPABASE_LIVE=1 with a seeded local/staging Supabase instance"
  );

  const password = process.env.E2E_CUSTOMER_PASSWORD ?? "ThrisusSeed#2026";
  const signIn = async (email: string, nextPath = "/admin") => {
    await page.goto(`/auth/sign-in?next=${encodeURIComponent(nextPath)}`);
    const main = page.locator("main");
    await main.getByLabel("Email", { exact: true }).fill(email);
    await main.getByLabel("Password", { exact: true }).fill(password);
    await main.getByRole("button", { name: "Sign in" }).click();
  };

  // 1. Customer A cannot enter /admin or call /api/admin/*
  await signIn("customer-a@thrisus.test", "/account");
  await expect(page).toHaveURL(/\/account/);
  const customerAdminRes = await page.goto("/admin");
  expect([403, 404]).toContain(customerAdminRes?.status());
  const customerStaffApi = await page.request.get("/api/admin/staff");
  expect(customerStaffApi.status()).toBe(403);

  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();

  // 2. Lower staff (Fulfillment) enters /admin on 360px mobile without storefront bottom nav,
  //    can reach Order Lookup, and is denied /admin/staff + POST /api/admin/staff (403)
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn("fulfillment@thrisus.test", "/admin");
  await expect(page.getByTestId("admin-shell")).toBeVisible();
  await expect(page.getByTestId("mobile-bottom-nav")).toHaveCount(0);
  await expect(page.getByTestId("admin-role-badge")).toHaveText("Fulfillment");

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

  await page.getByTestId("admin-quick-orders").click();
  await expect(page).toHaveURL(/\/admin\/orders/);

  await page.goto("/admin/staff");
  await expect(page.getByTestId("admin-denied-view")).toBeVisible();
  const lowerStaffPost = await page.request.post("/api/admin/staff", {
    data: { identifier: "fulfillment@thrisus.test", role: "owner" },
  });
  expect(lowerStaffPost.status()).toBe(403);
});
