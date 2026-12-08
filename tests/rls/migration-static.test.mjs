import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT_DIR = process.cwd();
const MIGRATION_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "migrations",
  "20261208000001_t02_foundation_auth_rbac_catalog.sql"
);
const SEED_PATH = path.join(ROOT_DIR, "supabase", "seed.sql");
const PGTAP_PATH = path.join(ROOT_DIR, "supabase", "tests", "01_rls_matrix.sql");

const EXPOSED_TABLES = [
  "public.profiles",
  "public.staff_members",
  "public.addresses",
  "public.categories",
  "public.products",
  "public.product_variants",
  "public.product_images",
  "public.product_inventory",
];

describe("@rls migration, seed fixtures, and pgTAP policy matrix invariants", () => {
  it("enables RLS and issues explicit REVOKE ALL on every exposed table @rls-static", () => {
    const sql = fs.readFileSync(MIGRATION_PATH, "utf8");

    for (const table of EXPOSED_TABLES) {
      assert.match(
        sql,
        new RegExp(`ALTER TABLE ${table.replace(".", "\\.")} ENABLE ROW LEVEL SECURITY;`),
        `RLS must be enabled on ${table}`
      );
      assert.match(
        sql,
        new RegExp(`REVOKE ALL ON TABLE ${table.replace(".", "\\.")} FROM PUBLIC, anon, authenticated;`),
        `REVOKE ALL required before grants on ${table}`
      );
    }
  });

  it("never authorizes staff roles from user_metadata or grants client writes on staff_members @rls-static", () => {
    const rawSql = fs.readFileSync(MIGRATION_PATH, "utf8");
    const executableSql = rawSql.replace(/--.*$/gm, "");

    assert.doesNotMatch(
      executableSql,
      /user_metadata|raw_user_meta_data\s*->>\s*'role'/i,
      "RLS and trigger logic must never trust user_metadata role claims"
    );

    // Ensure staff_members only grants SELECT to authenticated
    assert.match(
      executableSql,
      /REVOKE ALL ON TABLE public\.staff_members FROM PUBLIC, anon, authenticated;\s*GRANT SELECT ON TABLE public\.staff_members TO authenticated;/
    );
  });

  it("provides seed fixtures and pgTAP tests for anon, Customer A/B, and all 4 staff roles @rls-static", () => {
    const seedSql = fs.readFileSync(SEED_PATH, "utf8");
    const pgTapSql = fs.readFileSync(PGTAP_PATH, "utf8");

    for (const email of [
      "customer-a@thrisus.test",
      "customer-b@thrisus.test",
      "owner@thrisus.test",
      "catalog@thrisus.test",
      "fulfillment@thrisus.test",
      "support@thrisus.test",
    ]) {
      assert.ok(seedSql.includes(email), `Seed fixture missing ${email}`);
    }

    for (const identityLabel of [
      "ANON",
      "CUSTOMER A",
      "CUSTOMER B",
      "OWNER",
      "CATALOG MANAGER",
      "FULFILLMENT",
      "SUPPORT",
    ]) {
      assert.ok(
        pgTapSql.includes(identityLabel),
        `pgTAP RLS test matrix missing section for ${identityLabel}`
      );
    }
  });
});
