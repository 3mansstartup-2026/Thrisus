import { expect, test } from "@playwright/test";

test("catalog and product endpoints reject malicious sort, filter, pageSize, and slug inputs @catalog @security", async ({
  request,
}) => {
  const badSort = await request.get(
    "/api/catalog?sort=price_paise;DROP%20TABLE%20products"
  );
  expect(badSort.status()).toBe(400);
  const badSortBody = (await badSort.json()) as {
    ok: boolean;
    error: { code: string };
  };
  expect(badSortBody.ok).toBe(false);
  expect(badSortBody.error.code).toBe("INVALID_QUERY");

  const hugePageSize = await request.get("/api/catalog?pageSize=500");
  expect(hugePageSize.status()).toBe(400);

  const zeroPage = await request.get("/api/catalog?page=0");
  expect(zeroPage.status()).toBe(400);

  const badCategory = await request.get("/api/catalog?category=../admin");
  expect(badCategory.status()).toBe(400);

  const badSlug = await request.get("/api/products/Bad_Slug!");
  expect(badSlug.status()).toBe(400);
  const badSlugBody = (await badSlug.json()) as {
    ok: boolean;
    error: { code: string };
  };
  expect(badSlugBody.ok).toBe(false);
  expect(badSlugBody.error.code).toBe("INVALID_SLUG");
});
