import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { FOOTER_CARE_LINKS } from "../../src/components/layout/navigation-data.ts";
import { buildRobotsRules } from "../../src/lib/seo/robots-rules.ts";
import {
  getStorefrontPolicy,
  listStorefrontPolicies,
  STOREFRONT_POLICY_SLUGS,
} from "../../src/lib/seo/storefront-policies.ts";

const ROOT_DIR = process.cwd();

const LAUNCH_READINESS_DOCS = [
  "docs/T4.4-uat-report.md",
  "docs/T4.4-client-signoff-and-policies.md",
  "docs/T4.4-production-release-checklist.md",
  "docs/T4.4-release-notes-and-handover.md",
];

describe("@smoke @security T4.4 release readiness contracts, footer integrity, and non-deployment guardrails", () => {
  it("disallows crawlers on non-production runtimes and protects private/draft routes in production @security @smoke", () => {
    assert.deepEqual(buildRobotsRules("local", "https://thrisus.example"), {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    });

    assert.deepEqual(buildRobotsRules("staging", "https://staging.thrisus.example"), {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    });

    const prodRobots = buildRobotsRules("production", "https://thrisus.example");
    assert.equal(prodRobots.sitemap, "https://thrisus.example/sitemap.xml");
    assert.ok(Array.isArray(prodRobots.rules.disallow));
    for (const protectedPath of [
      "/admin/",
      "/api/",
      "/account/",
      "/auth/",
      "/cart",
      "/checkout",
      "/orders/",
      "/wishlist",
      "/contact",
      "/policies/",
    ]) {
      assert.equal(
        prodRobots.rules.disallow.includes(protectedPath),
        true,
        `Production robots.txt must disallow ${protectedPath}`
      );
    }
  });

  it("resolves every footer care/policy link and avoids fabricated claims or contact info @smoke @security", () => {
    for (const item of FOOTER_CARE_LINKS) {
      if (item.href === "/contact") {
        assert.equal(
          fs.existsSync(path.join(ROOT_DIR, "src", "app", "contact", "page.tsx")),
          true
        );
        continue;
      }

      assert.ok(
        item.href.startsWith("/policies/"),
        `Unexpected footer care link href: ${item.href}`
      );
      const slug = item.href.replace("/policies/", "");
      assert.equal(
        STOREFRONT_POLICY_SLUGS.includes(slug),
        true,
        `Missing policy entry for footer link ${item.href}`
      );
      const policy = getStorefrontPolicy(slug);
      assert.ok(policy);
      assert.match(policy.badgeLabel, /(Effective|Updated)/i);
      if (slug !== "care") {
        assert.equal(policy.indexable, true);
      }
    }

    assert.equal(getStorefrontPolicy("non-existent-policy"), null);

    const contactSource = fs.readFileSync(
      path.join(ROOT_DIR, "src", "app", "contact", "page.tsx"),
      "utf8"
    );
    assert.match(contactSource, /index:\s*true/);

    const combinedText = [
      contactSource,
      ...listStorefrontPolicies().flatMap((p) => [
        p.title,
        p.summary,
        ...p.sections.flatMap((s) => [s.heading, ...s.points]),
      ]),
    ].join("\n");

    assert.doesNotMatch(combinedText, /Draft Storefront Notice|\[[A-Z_ ]+\]/);
    assert.doesNotMatch(combinedText, /22K|24K|BIS Hallmark|100% Gold/i);
  });

  it("keeps production environment undeployed in wrangler.jsonc and ships secret-free launch readiness docs @security @monitoring", () => {
    const wranglerRaw = fs.readFileSync(
      path.join(ROOT_DIR, "wrangler.jsonc"),
      "utf8"
    );
    const wranglerConfig = JSON.parse(wranglerRaw);

    assert.equal(wranglerConfig.env?.production, undefined);
    assert.equal(wranglerConfig.upload_source_maps, true);
    assert.equal(wranglerConfig.observability?.redact_query_string, true);
    assert.equal(wranglerConfig.observability?.logs?.enabled, true);

    for (const relDoc of LAUNCH_READINESS_DOCS) {
      const absDoc = path.join(ROOT_DIR, relDoc);
      assert.equal(fs.existsSync(absDoc), true, `Missing T4.4 deliverable: ${relDoc}`);
      const content = fs.readFileSync(absDoc, "utf8");
      assert.doesNotMatch(
        content,
        /(rzp_live_[A-Za-z0-9]+|sk_live_[A-Za-z0-9]+|eyJhbGciOi[A-Za-z0-9_.-]+)/,
        `Potential secret pattern detected in ${relDoc}`
      );
    }
  });
});
