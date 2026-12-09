import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1366", width: 1366, height: 768 },
] as const;

async function signInRole(
  browser: Browser,
  email: string,
  nextPath: string
): Promise<{ context: BrowserContext; page: Page }> {
  const password = process.env.E2E_CUSTOMER_PASSWORD ?? "ThrisusSeed#2026";
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`/auth/sign-in?next=${encodeURIComponent(nextPath)}`);
  const main = page.locator("main");
  await main.getByLabel("Email", { exact: true }).fill(email);
  await main.getByLabel("Password", { exact: true }).fill(password);
  await main.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(
    new RegExp(nextPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
  );
  return { context, page };
}

test("@monitoring @admin @security @smoke unauthenticated monitoring routes fail closed and health exposes readiness without secrets", async ({
  page,
  request,
}) => {
  const healthRes = await request.get("/api/health");
  expect(healthRes.status()).toBe(200);
  expect(healthRes.headers()["x-request-id"]).toBeTruthy();
  const healthBody = (await healthRes.json()) as {
    ok: boolean;
    integrations?: Record<string, boolean>;
  };
  expect(healthBody.ok).toBe(true);
  expect(typeof healthBody.integrations?.supabaseConfigured).toBe("boolean");
  expect(typeof healthBody.integrations?.razorpayConfigured).toBe("boolean");
  expect(typeof healthBody.integrations?.shiprocketConfigured).toBe("boolean");

  const getMonitoring = await request.get("/api/admin/monitoring");
  expect(getMonitoring.status()).toBe(401);
  expect(getMonitoring.headers()["cache-control"]).toContain("no-store");
  expect(getMonitoring.headers()["x-robots-tag"]).toContain("noindex");

  const postSim = await request.post("/api/admin/monitoring/simulate", {
    data: { scenario: "staging_error" },
  });
  expect(postSim.status()).toBe(401);
  expect(postSim.headers()["cache-control"]).toContain("no-store");
  expect(postSim.headers()["x-robots-tag"]).toContain("noindex");

  await page.goto("/admin/monitoring");
  await expect(page).toHaveURL(/\/auth\/sign-in/);
});

test("@monitoring @admin @security @mobile @responsive live monitoring RBAC matrix, staging simulation canary redaction, and 360/390/768/1366 responsive check", async ({
  browser,
}) => {
  test.skip(
    process.env.E2E_SUPABASE_LIVE !== "1",
    "Requires E2E_SUPABASE_LIVE=1 with a seeded local/staging Supabase instance"
  );

  // 1. Customer A denied /admin/monitoring and APIs
  const custA = await signInRole(browser, "customer-a@thrisus.test", "/account");
  try {
    const pageRes = await custA.page.goto("/admin/monitoring");
    expect([403, 404]).toContain(pageRes?.status() ?? 0);
    expect((await custA.page.request.get("/api/admin/monitoring")).status()).toBe(403);
    expect(
      (
        await custA.page.request.post("/api/admin/monitoring/simulate", {
          data: { scenario: "staging_error" },
        })
      ).status()
    ).toBe(403);
  } finally {
    await custA.context.close();
  }

  // 2. Catalog Manager scoped to stock & readiness only; denied orders/webhooks & simulate
  const cat = await signInRole(browser, "catalog@thrisus.test", "/admin/monitoring");
  try {
    const catMonRes = await cat.page.request.get("/api/admin/monitoring");
    expect(catMonRes.status()).toBe(200);
    const catJson = (await catMonRes.json()) as {
      ok: boolean;
      snapshot: {
        cards: { ordersTodayCount: number | null; failedWebhooksCount: number | null };
        failedWebhooks: unknown[];
      };
    };
    expect(catJson.snapshot.cards.ordersTodayCount).toBeNull();
    expect(catJson.snapshot.cards.failedWebhooksCount).toBeNull();
    expect(catJson.snapshot.failedWebhooks).toHaveLength(0);
    expect(
      (
        await cat.page.request.post("/api/admin/monitoring/simulate", {
          data: { scenario: "staging_error" },
        })
      ).status()
    ).toBe(403);
  } finally {
    await cat.context.close();
  }

  // 3. Fulfillment & Support denied simulation endpoint
  for (const staffEmail of ["fulfillment@thrisus.test", "support@thrisus.test"]) {
    const staff = await signInRole(browser, staffEmail, "/admin/monitoring");
    try {
      expect((await staff.page.request.get("/api/admin/monitoring")).status()).toBe(200);
      expect(
        (
          await staff.page.request.post("/api/admin/monitoring/simulate", {
            data: { scenario: "staging_error" },
          })
        ).status()
      ).toBe(403);
    } finally {
      await staff.context.close();
    }
  }

  // 4. Owner verifies full monitoring dashboard, staging canary simulation, and 360/390/768/1366 viewports
  const owner = await signInRole(browser, "owner@thrisus.test", "/admin/monitoring");
  try {
    await expect(owner.page.getByTestId("admin-monitoring-workspace")).toBeVisible();
    await expect(owner.page.getByTestId("monitoring-alerts-section")).toBeVisible();

    await owner.page.getByTestId("monitoring-simulate-btn").click();
    const simOut = owner.page.getByTestId("monitoring-simulate-output");
    await expect(simOut).toBeVisible();
    const text = await simOut.innerText();
    expect(text).toContain('"canaryRedacted": true');
    expect(text).not.toContain("canary-shopper@example.com");
    expect(text).not.toContain("9876543210");
    expect(text).not.toContain("rzp_test_canarySecret123456");

    for (const vp of VIEWPORTS) {
      await owner.page.setViewportSize({ width: vp.width, height: vp.height });
      const overflow = await owner.page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow).toBe(false);
      await owner.page.screenshot({
        path: `test-results/screenshots/t43-monitoring-${vp.name}.png`,
        fullPage: true,
      });
    }
  } finally {
    await owner.context.close();
  }
});
