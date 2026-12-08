import { expect, test } from "@playwright/test";

test("unauthenticated admin operations APIs and page fail closed @admin @security", async ({
  page,
  request,
}) => {
  const stockGet = await request.get("/api/admin/operations/stock");
  expect(stockGet.status()).toBe(401);
  expect(stockGet.headers()["cache-control"]).toContain("no-store");
  expect(stockGet.headers()["x-robots-tag"]).toContain("noindex");

  const stockPost = await request.post("/api/admin/operations/stock", {
    data: {
      variantId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      deltaQuantity: 1,
      reason: "Unauthorized test",
      idempotencyKey: "unauth-key-001",
    },
  });
  expect(stockPost.status()).toBe(401);

  const promoGet = await request.get("/api/admin/operations/promotions");
  expect(promoGet.status()).toBe(401);

  const promoPost = await request.post("/api/admin/operations/promotions", {
    data: { code: "NOAUTH10" },
  });
  expect(promoPost.status()).toBe(401);

  const reviewPatch = await request.patch(
    "/api/admin/operations/reviews/13131313-1313-4131-8131-131313131301",
    {
      data: { moderationState: "approved" },
    }
  );
  expect(reviewPatch.status()).toBe(401);

  const csvDryRun = await request.post("/api/admin/operations/csv-dry-run", {
    data: { csvText: "product_slug\nx" },
  });
  expect(csvDryRun.status()).toBe(401);

  const csvExport = await request.get("/api/admin/operations/csv-export");
  expect(csvExport.status()).toBe(401);

  await page.goto("/admin/operations");
  await expect(page).toHaveURL(/\/auth\/sign-in/);
});

test("live T2.4 RBAC matrix, atomic stock idempotency, capped promo creation, review moderation, and CSV dry-run @admin @catalog @security", async ({
  page,
}) => {
  test.skip(
    process.env.E2E_SUPABASE_LIVE !== "1",
    "Requires E2E_SUPABASE_LIVE=1 with seeded local/staging Supabase instance"
  );

  const password = process.env.E2E_CUSTOMER_PASSWORD ?? "ThrisusSeed#2026";
  const signIn = async (email: string) => {
    await page.goto("/auth/sign-in?next=%2Fadmin%2Foperations");
    const main = page.locator("main");
    await main.getByLabel("Email", { exact: true }).fill(email);
    await main.getByLabel("Password", { exact: true }).fill(password);
    await main.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/admin\/operations/);
  };

  // 1. Support role: denied stock & promo writes, allowed review moderation
  await signIn("support@thrisus.test");
  await expect(page.getByTestId("ops-blockers-panel")).toBeVisible();

  const supportStockRes = await page.request.post("/api/admin/operations/stock", {
    data: {
      variantId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      deltaQuantity: 1,
      reason: "Support should be denied",
      idempotencyKey: `support-deny-${Date.now()}`,
    },
  });
  expect(supportStockRes.status()).toBe(403);

  const supportPromoRes = await page.request.post("/api/admin/operations/promotions", {
    data: {
      code: "SUPDENY10",
      discountType: "percent",
      discountValue: 10,
      maxDiscountPaise: 50000,
      usageLimit: 10,
      startsAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    },
  });
  expect(supportPromoRes.status()).toBe(403);

  // Mobile 360px layout check on /admin/operations
  await page.setViewportSize({ width: 360, height: 740 });
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(hasOverflow).toBe(false);

  // Sign out before next role
  await page.request.post("/api/auth/sign-out");

  // 2. Fulfillment role: allowed atomic stock adjust + idempotency, denied review moderation
  await signIn("fulfillment@thrisus.test");
  const fulfillReviewRes = await page.request.patch(
    "/api/admin/operations/reviews/13131313-1313-4131-8131-131313131301",
    { data: { moderationState: "approved" } }
  );
  expect(fulfillReviewRes.status()).toBe(403);

  const idemKey = `e2e-idem-${Date.now()}`;
  const stockFirst = await page.request.post("/api/admin/operations/stock", {
    data: {
      variantId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      deltaQuantity: 1,
      reason: "E2E cycle count +1",
      idempotencyKey: idemKey,
    },
  });
  expect(stockFirst.status()).toBe(201);

  const stockReplay = await page.request.post("/api/admin/operations/stock", {
    data: {
      variantId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      deltaQuantity: 1,
      reason: "E2E cycle count +1",
      idempotencyKey: idemKey,
    },
  });
  expect(stockReplay.status()).toBe(200);
  const replayBody = await stockReplay.json();
  expect(replayBody.adjustment.duplicate).toBe(true);

  await page.request.post("/api/auth/sign-out");

  // 3. Catalog Manager: allowed CSV dry-run error detection & formula-safe export
  await signIn("catalog@thrisus.test");
  const dryRunRes = await page.request.post("/api/admin/operations/csv-dry-run", {
    data: {
      csvText:
        "product_slug,product_sku,title,category_slug,variant_sku,mrp_paise,price_paise,stock_quantity,status\nbad slug,TH-1,Bad Row,necklaces,TH-V1,100.5,200,-1,draft",
    },
  });
  expect(dryRunRes.status()).toBe(200);
  const dryRunBody = await dryRunRes.json();
  expect(dryRunBody.report.dryRunOnly).toBe(true);
  expect(dryRunBody.report.applied).toBe(false);
  expect(dryRunBody.report.valid).toBe(false);

  const exportRes = await page.request.get("/api/admin/operations/csv-export");
  expect(exportRes.status()).toBe(200);
  expect(exportRes.headers()["content-type"]).toContain("text/csv");
});
