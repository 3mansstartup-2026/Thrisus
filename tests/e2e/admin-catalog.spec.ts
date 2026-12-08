import { expect, test } from "@playwright/test";

test("unauthenticated media upload signer and admin catalog APIs fail closed with 401 @admin @security", async ({
  request,
}) => {
  const signRes = await request.post("/api/media/sign-upload", {
    data: {
      filename: "hero.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 1024,
    },
  });
  expect(signRes.status()).toBe(401);
  expect(signRes.headers()["cache-control"]).toContain("no-store");
  expect(signRes.headers()["x-robots-tag"]).toContain("noindex");

  const prodGet = await request.get("/api/admin/catalog/products");
  expect(prodGet.status()).toBe(401);

  const prodPost = await request.post("/api/admin/catalog/products", {
    data: {
      title: "Unauth Product",
      slug: "unauth-product",
      sku: "TH-UNAUTH-1",
      mrpPaise: 1000,
      pricePaise: 900,
    },
  });
  expect(prodPost.status()).toBe(401);

  const catPost = await request.post("/api/admin/catalog/categories", {
    data: { name: "Unauth Cat", slug: "unauth-cat" },
  });
  expect(catPost.status()).toBe(401);
});

test("live Catalog Manager CRUD lifecycle, Fulfillment denial, public draft isolation, and audit trail @admin @catalog @security @a11y", async ({
  page,
}) => {
  test.skip(
    process.env.E2E_SUPABASE_LIVE !== "1",
    "Requires E2E_SUPABASE_LIVE=1 with a seeded local/staging Supabase instance"
  );

  const password = process.env.E2E_CUSTOMER_PASSWORD ?? "ThrisusSeed#2026";
  const signIn = async (email: string) => {
    await page.goto("/auth/sign-in?next=%2Fadmin%2Fcatalog");
    const main = page.locator("main");
    await main.getByLabel("Email", { exact: true }).fill(email);
    await main.getByLabel("Password", { exact: true }).fill(password);
    await main.getByRole("button", { name: "Sign in" }).click();
  };

  // 1. Fulfillment is read-only: denied on POST /api/admin/catalog/products and /api/media/sign-upload
  await signIn("fulfillment@thrisus.test");
  await expect(page).toHaveURL(/\/admin\/catalog/);
  const fulfillProdPost = await page.request.post("/api/admin/catalog/products", {
    data: {
      title: "Denied",
      slug: "denied-item",
      sku: "TH-DENY-1",
      mrpPaise: 1000,
      pricePaise: 900,
    },
  });
  expect(fulfillProdPost.status()).toBe(403);

  const fulfillSign = await page.request.post("/api/media/sign-upload", {
    data: { filename: "x.jpg", mimeType: "image/jpeg", sizeBytes: 1024 },
  });
  expect(fulfillSign.status()).toBe(403);

  await page.getByRole("button", { name: "Sign out" }).click();

  // 2. Catalog Manager creates draft -> hidden publicly -> attaches variant & image -> publishes -> archives
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn("catalog@thrisus.test");
  await expect(page).toHaveURL(/\/admin\/catalog/);

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

  const uniqueSlug = `e2e-choker-${Date.now()}`;
  const uniqueSku = `TH-E2E-${Date.now().toString().slice(-6)}`;

  const createRes = await page.request.post("/api/admin/catalog/products", {
    data: {
      categoryId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
      slug: uniqueSlug,
      sku: uniqueSku,
      title: "E2E Admin Draft Choker",
      materialDisclosure: "Brass alloy (sample)",
      platingDisclosure: "Gold-tone finish (sample)",
      careInstructions: "Wipe dry.",
      claimsApproved: true,
      mrpPaise: 250000,
      pricePaise: 199900,
      status: "draft",
    },
  });
  expect(createRes.status()).toBe(201);
  const createdJson = (await createRes.json()) as {
    product: { id: string };
  };
  const productId = createdJson.product.id;

  // Draft must NOT be publicly visible
  const publicDraftRes = await page.request.get(`/api/products/${uniqueSlug}`);
  expect(publicDraftRes.status()).toBe(404);

  // Add variant + validated Cloudinary asset
  const varRes = await page.request.post(
    `/api/admin/catalog/products/${productId}/variants`,
    { data: { sku: `${uniqueSku}-STD`, initialStockQuantity: 3 } }
  );
  expect(varRes.status()).toBe(201);

  const imgRes = await page.request.post(
    `/api/admin/catalog/products/${productId}/images`,
    {
      data: {
        cloudinaryPublicId: "thrisus/dev/products/e2e-sample",
        secureUrl: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
        altText: "E2E choker front view",
        role: "hero",
      },
    }
  );
  expect(imgRes.status()).toBe(201);

  // Publish -> visible publicly -> Archive -> hidden publicly
  const pubRes = await page.request.patch(
    `/api/admin/catalog/products/${productId}`,
    { data: { status: "active" } }
  );
  expect(pubRes.status()).toBe(200);
  const publicLiveRes = await page.request.get(`/api/products/${uniqueSlug}`);
  expect(publicLiveRes.status()).toBe(200);

  const archRes = await page.request.patch(
    `/api/admin/catalog/products/${productId}`,
    { data: { status: "archived" } }
  );
  expect(archRes.status()).toBe(200);
  const publicArchivedRes = await page.request.get(`/api/products/${uniqueSlug}`);
  expect(publicArchivedRes.status()).toBe(404);

  // Audit entries recorded for Catalog Manager
  const auditRes = await page.request.get("/api/admin/audit?limit=10");
  expect(auditRes.status()).toBe(200);
  const auditJson = (await auditRes.json()) as {
    events: Array<{ action: string; targetId: string | null }>;
  };
  expect(
    auditJson.events.some(
      (ev) => ev.targetId === productId && ev.action === "product.status_archived"
    )
  ).toBe(true);
});
