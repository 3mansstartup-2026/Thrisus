import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT_DIR = process.cwd();
const SRC_DIR = path.join(ROOT_DIR, "src");

function collectSourceFiles(dirPath) {
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("@security server-only service-role boundary", () => {
  it("guards admin client and server env modules with server-only @security", () => {
    const serverOnlyModules = [
      path.join(SRC_DIR, "lib", "env.server.ts"),
      path.join(SRC_DIR, "lib", "supabase", "admin.ts"),
      path.join(SRC_DIR, "lib", "supabase", "server.ts"),
      path.join(SRC_DIR, "lib", "auth", "session.ts"),
      path.join(SRC_DIR, "lib", "admin", "audit.ts"),
      path.join(SRC_DIR, "lib", "admin", "guards.ts"),
      path.join(SRC_DIR, "lib", "admin", "staff-service.ts"),
      path.join(SRC_DIR, "lib", "admin", "catalog-service.ts"),
      path.join(SRC_DIR, "lib", "admin", "operations-service.ts"),
      path.join(SRC_DIR, "lib", "admin", "order-operations-service.ts"),
      path.join(SRC_DIR, "lib", "catalog", "service.ts"),
      path.join(SRC_DIR, "lib", "customer", "service.ts"),
      path.join(SRC_DIR, "lib", "checkout", "guest-token.ts"),
      path.join(SRC_DIR, "lib", "checkout", "service.ts"),
      path.join(SRC_DIR, "lib", "media", "cloudinary.ts"),
      path.join(SRC_DIR, "lib", "orders", "service.ts"),
      path.join(SRC_DIR, "lib", "observability", "service.ts"),
      path.join(SRC_DIR, "lib", "payments", "razorpay.ts"),
      path.join(SRC_DIR, "lib", "seo", "runtime-site.ts"),
      path.join(SRC_DIR, "lib", "shipping", "shiprocket.ts"),
      path.join(SRC_DIR, "lib", "shipping", "service.ts"),
    ];

    for (const filePath of serverOnlyModules) {
      const content = fs.readFileSync(filePath, "utf8");
      assert.match(
        content,
        /import\s+["']server-only["']/,
        `${path.relative(ROOT_DIR, filePath)} must import "server-only"`
      );
    }
  });

  it("prevents client components from importing server-only modules or referencing SUPABASE_SERVICE_ROLE_KEY @security", () => {
    const files = collectSourceFiles(SRC_DIR);
    const forbiddenClientLiterals = [
      "SUPABASE_SERVICE_ROLE_KEY",
      "CLOUDINARY_API_SECRET",
      "RAZORPAY_KEY_SECRET",
      "RAZORPAY_WEBHOOK_SECRET",
      "SHIPROCKET_API_EMAIL",
      "SHIPROCKET_API_PASSWORD",
      "SHIPROCKET_WEBHOOK_SECRET",
      "CART_SIGNING_SECRET",
      "PREVIEW_TEST_KEY_SECRET",
      "createSupabaseAdminClient",
      "createSignedCloudinaryUpload",
      "executeWithShiprocketToken",
    ];

    const forbiddenServerModuleImports = [
      "@/lib/supabase/admin",
      "@/lib/env.server",
      "@/lib/supabase/server",
      "@/lib/auth/session",
      "@/lib/admin/audit",
      "@/lib/admin/guards",
      "@/lib/admin/staff-service",
      "@/lib/admin/catalog-service",
      "@/lib/admin/operations-service",
      "@/lib/admin/order-operations-service",
      "@/lib/catalog/service",
      "@/lib/customer/service",
      "@/lib/checkout/guest-token",
      "@/lib/checkout/service",
      "@/lib/media/cloudinary",
      "@/lib/orders/service",
      "@/lib/observability/service",
      "@/lib/payments/razorpay",
      "@/lib/shipping/shiprocket",
      "@/lib/shipping/service",
    ];

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, "utf8");
      const isClientComponent = /^\s*["']use client["'];?/m.test(content);
      if (isClientComponent) {
        for (const marker of forbiddenClientLiterals) {
          assert.equal(
            content.includes(marker),
            false,
            `Client component ${path.relative(ROOT_DIR, filePath)} must not reference ${marker}`
          );
        }

        // Compile-time type imports are erased by TypeScript; scan remaining runtime code
        const runtimeContent = content.replace(
          /import\s+type\s+[A-Za-z0-9_$,\s{}*]+\s+from\s+["'][^"']+["'];?/g,
          ""
        );
        for (const modPath of forbiddenServerModuleImports) {
          assert.equal(
            runtimeContent.includes(modPath),
            false,
            `Client component ${path.relative(ROOT_DIR, filePath)} must not runtime-import ${modPath}`
          );
        }
      }
    }
  });

  it("never derives staff roles from Supabase user_metadata in application source @security", () => {
    const files = collectSourceFiles(SRC_DIR);

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, "utf8");
      assert.doesNotMatch(
        content,
        /user_metadata\s*\.\s*role|user_metadata\s*\[\s*["']role["']\s*\]/,
        `Application code in ${path.relative(ROOT_DIR, filePath)} must never read role from user_metadata`
      );
    }
  });
});
