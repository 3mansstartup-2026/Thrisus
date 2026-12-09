import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

const ADMIN_GET_ENDPOINTS = [
  "/api/admin/audit",
  "/api/admin/staff",
  "/api/admin/catalog/categories",
  "/api/admin/catalog/products",
  "/api/admin/operations/stock",
  "/api/admin/operations/promotions",
  "/api/admin/operations/csv-export",
  "/api/admin/orders",
  "/api/admin/orders/11111111-1111-4111-8111-111111111111",
  "/api/admin/shipments/exceptions",
] as const;

const ADMIN_MUTATION_ENDPOINTS = [
  {
    method: "POST",
    path: "/api/admin/staff",
    data: { identifier: "customer-a@thrisus.test", role: "owner" },
  },
  {
    method: "POST",
    path: "/api/admin/catalog/categories",
    data: { slug: "unauth-cat", name: "Unauthorized" },
  },
  {
    method: "POST",
    path: "/api/admin/catalog/products",
    data: { slug: "unauth-prod", sku: "UNA-1", title: "Unauthorized" },
  },
  {
    method: "POST",
    path: "/api/admin/operations/stock",
    data: {
      variantId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      deltaQuantity: 1,
      reason: "Unauthorized adjustment",
      idempotencyKey: "sec-unauth-stock-1",
    },
  },
  {
    method: "POST",
    path: "/api/admin/operations/promotions",
    data: { code: "NOAUTH10" },
  },
  {
    method: "PATCH",
    path: "/api/admin/operations/reviews/13131313-1313-4131-8131-131313131301",
    data: { moderationState: "approved" },
  },
  {
    method: "POST",
    path: "/api/admin/operations/csv-dry-run",
    data: { csvText: "product_slug\nx" },
  },
  {
    method: "POST",
    path: "/api/admin/orders/11111111-1111-4111-8111-111111111111/actions",
    data: { action: "cancel_order" },
  },
  {
    method: "POST",
    path: "/api/admin/shipments",
    data: {
      orderId: "11111111-1111-4111-8111-111111111111",
      idempotencyKey: "sec-unauth-ship-1",
    },
  },
  {
    method: "POST",
    path: "/api/admin/shipments/11111111-1111-4111-8111-111111111111/sync",
    data: {},
  },
] as const;

async function signInIsolated(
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

test("@security @admin @checkout @payments @webhook @smoke unauthenticated trust boundaries fail closed across admin, customer, payment, and webhook routes", async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  // 1. Every admin GET route rejects unauthenticated requests with 401 + no-store + noindex
  for (const endpoint of ADMIN_GET_ENDPOINTS) {
    const res = await request.get(endpoint);
    expect(res.status(), `Expected 401 for GET ${endpoint}`).toBe(401);
    expect(res.headers()["cache-control"]).toContain("no-store");
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
  }

  // 2. Every admin mutation route rejects unauthenticated requests with 401 + no-store + noindex
  for (const item of ADMIN_MUTATION_ENDPOINTS) {
    const res =
      item.method === "PATCH"
        ? await request.patch(item.path, { data: item.data })
        : await request.post(item.path, { data: item.data });
    expect(res.status(), `Expected 401 for ${item.method} ${item.path}`).toBe(401);
    expect(res.headers()["cache-control"]).toContain("no-store");
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
  }

  const signUploadRes = await request.post("/api/media/sign-upload", {
    data: { folder: "products", resourceType: "image" },
  });
  expect(signUploadRes.status()).toBe(401);

  // 3. Unauthenticated admin UI pages redirect to /auth/sign-in
  for (const adminPage of [
    "/admin",
    "/admin/catalog",
    "/admin/operations",
    "/admin/orders",
    "/admin/shipping",
    "/admin/staff",
    "/admin/audit",
  ]) {
    await page.goto(adminPage);
    await expect(page).toHaveURL(/\/auth\/sign-in/);
  }

  // 4. Customer, order, tracking, and payment routes reject unauthenticated access
  expect((await request.get("/api/wishlist")).status()).toBe(401);
  expect(
    (
      await request.post("/api/wishlist", {
        data: { productId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1" },
      })
    ).status()
  ).toBe(401);
  expect(
    (
      await request.delete(
        "/api/wishlist?productId=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"
      )
    ).status()
  ).toBe(401);

  expect((await request.get("/api/orders")).status()).toBe(401);
  expect(
    [401, 403, 404].includes(
      (await request.get("/api/orders/11111111-1111-4111-8111-111111111111")).status()
    )
  ).toBe(true);
  expect(
    [401, 403, 404].includes(
      (
        await request.get(
          "/api/orders/11111111-1111-4111-8111-111111111111/tracking"
        )
      ).status()
    )
  ).toBe(true);

  for (const paymentCheck of [
    {
      path: "/api/payments/razorpay/order",
      data: { orderId: "11111111-1111-4111-8111-111111111111" },
    },
    {
      path: "/api/payments/razorpay/verify",
      data: {
        orderId: "11111111-1111-4111-8111-111111111111",
        razorpayOrderId: "order_test_123456",
        razorpayPaymentId: "pay_test_123456",
        razorpaySignature: "a".repeat(64),
      },
    },
    {
      path: "/api/payments/razorpay/fail",
      data: {
        orderId: "11111111-1111-4111-8111-111111111111",
        razorpayOrderId: "order_test_123456",
        reason: "cancelled",
      },
    },
  ]) {
    const res = await request.post(paymentCheck.path, { data: paymentCheck.data });
    expect([400, 401, 403, 404]).toContain(res.status());
  }

  // 5. Razorpay & Logistics webhooks reject missing/forged signatures/keys and never 2xx
  const rzpMissingSig = await request.post("/api/webhooks/razorpay", {
    headers: { "Content-Type": "application/json" },
    data: JSON.stringify({ event: "payment.captured", payload: {} }),
  });
  expect([400, 401, 503]).toContain(rzpMissingSig.status());

  const rzpForgedSig = await request.post("/api/webhooks/razorpay", {
    headers: {
      "Content-Type": "application/json",
      "x-razorpay-signature": "f".repeat(64),
      "x-razorpay-event-id": `evt_forged_${Date.now()}`,
    },
    data: JSON.stringify({ event: "payment.captured", payload: {} }),
  });
  expect([400, 401, 503]).toContain(rzpForgedSig.status());

  const srMissingKey = await request.post("/api/webhooks/logistics", {
    headers: { "Content-Type": "application/json" },
    data: JSON.stringify({ awb: "19041234567890", current_status: "DELIVERED" }),
  });
  expect([401, 503]).toContain(srMissingKey.status());

  const srForgedKey = await request.post("/api/webhooks/logistics", {
    headers: {
      "Content-Type": "application/json",
      "x-api-key": "forged-webhook-secret",
    },
    data: JSON.stringify({ awb: "19041234567890", current_status: "DELIVERED" }),
  });
  expect([401, 503]).toContain(srForgedKey.status());

  // 6. Malicious catalog pagination parameters fail validation (400)
  expect((await request.get("/api/catalog?pageSize=500")).status()).toBe(400);
  expect((await request.get("/api/catalog?page=101")).status()).toBe(400);
});

test("@security @admin @checkout @payments @rls live multi-role RBAC allow/deny and Customer A/B IDOR matrix", async ({
  browser,
}) => {
  test.skip(
    process.env.E2E_SUPABASE_LIVE !== "1",
    "Requires E2E_SUPABASE_LIVE=1 with a seeded local/staging Supabase instance"
  );

  // 1. Customer A creates a real COD order & cannot access /admin or /api/admin/*
  const custA = await signInIsolated(browser, "customer-a@thrisus.test", "/account");
  let createdOrderId = "";
  try {
    expect((await custA.page.request.get("/api/wishlist")).status()).toBe(200);
    expect((await custA.page.request.get("/api/orders")).status()).toBe(200);

    const adminPageRes = await custA.page.goto("/admin");
    expect([403, 404]).toContain(adminPageRes?.status() ?? 0);
    expect((await custA.page.request.get("/api/admin/orders")).status()).toBe(403);
    expect((await custA.page.request.get("/api/admin/audit")).status()).toBe(403);
    expect(
      (
        await custA.page.request.post("/api/admin/staff", {
          data: { identifier: "customer-a@thrisus.test", role: "owner" },
        })
      ).status()
    ).toBe(403);

    const addCart = await custA.page.request.post("/api/cart/items", {
      data: {
        variantId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc7",
        quantity: 1,
        idempotencyKey: `e2e-t41-cart-${Date.now()}`,
      },
    });
    expect(addCart.status()).toBe(200);

    const quoteRes = await custA.page.request.post("/api/checkout/quote", {
      data: {
        address: {
          recipientName: "Customer Alpha",
          phone: "+919876543210",
          line1: "42 Mylapore Tank Road",
          city: "Chennai",
          state: "Tamil Nadu",
          postalCode: "600001",
        },
        paymentMethod: "cod",
      },
    });
    expect(quoteRes.status()).toBe(200);
    const quoteBody = (await quoteRes.json()) as {
      quote: { quoteId: string; quoteToken?: string };
    };

    const orderRes = await custA.page.request.post("/api/orders", {
      data: {
        quoteId: quoteBody.quote.quoteId,
        idempotencyKey: `e2e-t41-order-${Date.now()}`,
        paymentMethod: "cod",
        ...(quoteBody.quote.quoteToken
          ? { quoteToken: quoteBody.quote.quoteToken }
          : {}),
      },
    });
    expect(orderRes.status()).toBe(201);
    const orderBody = (await orderRes.json()) as { order: { id: string } };
    createdOrderId = orderBody.order.id;
    expect(createdOrderId).toBeTruthy();
  } finally {
    await custA.context.close();
  }

  // 2. Customer B cannot read Customer A's order, tracking, or initiate payment for it (IDOR blocked)
  const custB = await signInIsolated(browser, "customer-b@thrisus.test", "/account");
  try {
    expect([403, 404]).toContain(
      (
        await custB.page.request.get(`/api/orders/${encodeURIComponent(createdOrderId)}`)
      ).status()
    );
    expect([403, 404]).toContain(
      (
        await custB.page.request.get(
          `/api/orders/${encodeURIComponent(createdOrderId)}/tracking`
        )
      ).status()
    );
    expect([403, 404]).toContain(
      (
        await custB.page.request.post("/api/payments/razorpay/order", {
          data: { orderId: createdOrderId },
        })
      ).status()
    );
  } finally {
    await custB.context.close();
  }

  // 3. Catalog Manager: allowed catalog/stock; denied orders/shipments/staff & Order Lookup card
  const catalogMgr = await signInIsolated(browser, "catalog@thrisus.test", "/admin");
  try {
    await expect(
      catalogMgr.page.getByRole("link", { name: "Open Order Lookup" })
    ).toHaveCount(0);
    expect(
      (await catalogMgr.page.request.get("/api/admin/catalog/products")).status()
    ).toBe(200);
    expect(
      (await catalogMgr.page.request.get("/api/admin/operations/stock")).status()
    ).toBe(200);

    expect((await catalogMgr.page.request.get("/api/admin/orders")).status()).toBe(403);
    expect(
      (
        await catalogMgr.page.request.get(
          `/api/admin/orders/${encodeURIComponent(createdOrderId)}`
        )
      ).status()
    ).toBe(403);
    expect(
      (
        await catalogMgr.page.request.post(
          `/api/admin/orders/${encodeURIComponent(createdOrderId)}/actions`,
          { data: { action: "add_note", note: "Denied" } }
        )
      ).status()
    ).toBe(403);
    expect((await catalogMgr.page.request.get("/api/admin/shipments/exceptions")).status()).toBe(
      403
    );
    expect(
      (
        await catalogMgr.page.request.post("/api/admin/shipments", {
          data: { orderId: createdOrderId, idempotencyKey: `cat-deny-${Date.now()}` },
        })
      ).status()
    ).toBe(403);
    expect(
      (
        await catalogMgr.page.request.post("/api/admin/staff", {
          data: { identifier: "catalog@thrisus.test", role: "owner" },
        })
      ).status()
    ).toBe(403);
  } finally {
    await catalogMgr.context.close();
  }

  // 4. Fulfillment: allowed orders/shipments read; denied catalog writes, promos, escalations, cancel, staff
  const fulfillment = await signInIsolated(browser, "fulfillment@thrisus.test", "/admin");
  try {
    expect((await fulfillment.page.request.get("/api/admin/orders")).status()).toBe(200);
    expect((await fulfillment.page.request.get("/api/admin/shipments/exceptions")).status()).toBe(
      200
    );

    expect(
      (
        await fulfillment.page.request.post("/api/admin/catalog/products", {
          data: { slug: "fulfill-deny", sku: "FUL-1", title: "Denied" },
        })
      ).status()
    ).toBe(403);
    expect(
      (
        await fulfillment.page.request.post("/api/admin/operations/promotions", {
          data: { code: "FULFILL10" },
        })
      ).status()
    ).toBe(403);
    expect(
      (
        await fulfillment.page.request.post(
          `/api/admin/orders/${encodeURIComponent(createdOrderId)}/actions`,
          { data: { action: "escalate_refund_or_cancel", note: "Denied" } }
        )
      ).status()
    ).toBe(403);
    expect(
      (
        await fulfillment.page.request.post(
          `/api/admin/orders/${encodeURIComponent(createdOrderId)}/actions`,
          { data: { action: "cancel_order", note: "Denied" } }
        )
      ).status()
    ).toBe(403);
    expect(
      (
        await fulfillment.page.request.post("/api/admin/staff", {
          data: { identifier: "fulfillment@thrisus.test", role: "owner" },
        })
      ).status()
    ).toBe(403);
  } finally {
    await fulfillment.context.close();
  }

  // 5. Support: allowed order read; denied stock, promos, catalog writes, dispatch/sync, advance_processing, cancel, staff
  const support = await signInIsolated(browser, "support@thrisus.test", "/admin");
  try {
    expect((await support.page.request.get("/api/admin/orders")).status()).toBe(200);
    expect(
      (
        await support.page.request.get(
          `/api/admin/orders/${encodeURIComponent(createdOrderId)}`
        )
      ).status()
    ).toBe(200);

    expect(
      (
        await support.page.request.post("/api/admin/operations/stock", {
          data: {
            variantId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
            deltaQuantity: 1,
            reason: "Denied",
            idempotencyKey: `sup-stock-${Date.now()}`,
          },
        })
      ).status()
    ).toBe(403);
    expect(
      (
        await support.page.request.post("/api/admin/shipments", {
          data: { orderId: createdOrderId, idempotencyKey: `sup-ship-${Date.now()}` },
        })
      ).status()
    ).toBe(403);
    expect(
      (
        await support.page.request.post(
          "/api/admin/shipments/11111111-1111-4111-8111-111111111111/sync",
          { data: {} }
        )
      ).status()
    ).toBe(403);
    expect(
      (
        await support.page.request.post(
          `/api/admin/orders/${encodeURIComponent(createdOrderId)}/actions`,
          { data: { action: "advance_processing", note: "Denied" } }
        )
      ).status()
    ).toBe(403);
    expect(
      (
        await support.page.request.post(
          `/api/admin/orders/${encodeURIComponent(createdOrderId)}/actions`,
          { data: { action: "cancel_order", note: "Denied" } }
        )
      ).status()
    ).toBe(403);
    expect(
      (
        await support.page.request.post("/api/admin/staff", {
          data: { identifier: "support@thrisus.test", role: "owner" },
        })
      ).status()
    ).toBe(403);
  } finally {
    await support.context.close();
  }

  // 6. Owner: allowed staff, audit, orders, shipments, catalog
  const owner = await signInIsolated(browser, "owner@thrisus.test", "/admin");
  try {
    for (const endpoint of [
      "/api/admin/staff",
      "/api/admin/audit",
      "/api/admin/orders",
      "/api/admin/shipments/exceptions",
      "/api/admin/catalog/products",
    ]) {
      expect((await owner.page.request.get(endpoint)).status()).toBe(200);
    }
  } finally {
    await owner.context.close();
  }
});
