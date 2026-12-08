import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1366", width: 1366, height: 768 },
] as const;

test("root smoke route and health endpoint respond cleanly @smoke", async ({
  page,
  request,
}) => {
  const pageResponse = await page.goto("/");
  expect(pageResponse?.status()).toBe(200);

  await expect(
    page.getByRole("heading", {
      name: "OpenNext on Cloudflare Workers Baseline",
    })
  ).toBeVisible();
  await expect(page.getByTestId("runtime-env")).toBeVisible();
  await expect(page.getByTestId("runtime-adapter")).toBeVisible();

  const healthResponse = await request.get("/api/health");
  expect(healthResponse.status()).toBe(200);
  const payload = (await healthResponse.json()) as {
    ok: boolean;
    service: string;
    runtime: string;
    environment: string;
  };
  expect(payload.ok).toBe(true);
  expect(payload.service).toBe("thrisus-storefront");
  expect(payload.runtime).toBe("opennext-cloudflare");
  expect(payload.environment.length).toBeGreaterThan(0);
});

for (const vp of VIEWPORTS) {
  test(`smoke route has no horizontal overflow and meets touch target size at ${vp.name} @responsive`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);

    const overflow = await page.evaluate(() => {
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      };
    });
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    const actionLink = page.getByTestId("health-link");
    await expect(actionLink).toBeVisible();
    const box = await actionLink.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);

    await page.screenshot({
      path: `test-results/screenshots/${vp.name}.png`,
      fullPage: true,
    });
  });
}
