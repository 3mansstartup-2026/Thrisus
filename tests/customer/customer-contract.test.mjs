import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { buildSignInRedirectPath } from "../../src/lib/auth/redirects.ts";
import {
  addressIdSchema,
  addressInputSchema,
  wishlistProductSchema,
} from "../../src/lib/customer/schemas.ts";

const ROOT_DIR = process.cwd();

function collectFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("@auth and @security customer account schemas and isolation", () => {
  it("validates Indian PIN codes, phones, and address fields while rejecting malformed inputs @security", () => {
    const valid = addressInputSchema.safeParse({
      recipientName: "Customer A",
      phone: "+919000000001",
      line1: "10 Palace Road",
      line2: "",
      city: "Jaipur",
      state: "Rajasthan",
      postalCode: "302001",
      isDefault: true,
    });
    assert.equal(valid.success, true);
    assert.equal(valid.data.line2, null);

    const badPinLeadingZero = addressInputSchema.safeParse({
      recipientName: "Customer A",
      phone: "+919000000001",
      line1: "10 Palace Road",
      city: "Jaipur",
      state: "Rajasthan",
      postalCode: "002001",
    });
    assert.equal(badPinLeadingZero.success, false);

    const badPhone = addressInputSchema.safeParse({
      recipientName: "Customer A",
      phone: "123",
      line1: "10 Palace Road",
      city: "Jaipur",
      state: "Rajasthan",
      postalCode: "302001",
    });
    assert.equal(badPhone.success, false);

    assert.equal(addressIdSchema.safeParse("not-a-uuid").success, false);
    assert.equal(wishlistProductSchema.safeParse({ productId: "bad" }).success, false);
  });

  it("constructs safe session-expired sign-in redirects without open redirect vulnerabilities @auth @security", () => {
    assert.equal(
      buildSignInRedirectPath("/account/addresses", "session_expired"),
      "/auth/sign-in?next=%2Faccount%2Faddresses&reason=session_expired"
    );
    assert.equal(
      buildSignInRedirectPath("https://evil.example/steal", "session_expired"),
      "/auth/sign-in?next=%2Faccount&reason=session_expired"
    );
  });

  it("ensures customer account/wishlist routes and services never use service-role admin client @security", () => {
    const dirs = [
      path.join(ROOT_DIR, "src", "lib", "customer"),
      path.join(ROOT_DIR, "src", "app", "account"),
      path.join(ROOT_DIR, "src", "app", "wishlist"),
      path.join(ROOT_DIR, "src", "app", "api", "wishlist"),
      path.join(ROOT_DIR, "src", "components", "account"),
    ];

    const files = dirs.flatMap((dir) => collectFiles(dir));
    assert.ok(files.length > 0);

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, "utf8");
      assert.equal(
        content.includes("createSupabaseAdminClient"),
        false,
        `${path.relative(ROOT_DIR, filePath)} must use user-scoped RLS client, never admin client`
      );
      assert.equal(
        content.includes("SUPABASE_SERVICE_ROLE_KEY"),
        false,
        `${path.relative(ROOT_DIR, filePath)} must not reference SUPABASE_SERVICE_ROLE_KEY`
      );
    }
  });
});
