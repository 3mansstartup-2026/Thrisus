import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT_DIR = process.cwd();
const T24_MIGRATION_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "migrations",
  "20261209000003_t24_operations_inventory_promos_reviews.sql"
);
const T24_PGTAP_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "tests",
  "06_operations_rls.sql"
);
const SEED_PATH = path.join(ROOT_DIR, "supabase", "seed.sql");

describe("@admin @rls @catalog T2.4 operations SQL invariants", () => {
  it("keeps inventory_movements append-only and locks stock rows atomically @rls-static", () => {
    const rawSql = fs.readFileSync(T24_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.inventory_movements/i);
    assert.match(sql, /ALTER TABLE public\.inventory_movements ENABLE ROW LEVEL SECURITY;/i);
    assert.match(
      sql,
      /GRANT SELECT, INSERT ON TABLE public\.inventory_movements TO authenticated;/i
    );
    assert.doesNotMatch(
      sql,
      /GRANT[^;]*(UPDATE|DELETE)[^;]*ON TABLE public\.inventory_movements/i
    );
    assert.match(sql, /FOR UPDATE;/);
    assert.match(
      sql,
      /v_new_stock < 0 OR v_new_stock < v_inv\.reserved_quantity/
    );
  });

  it("enforces mandatory promo caps, non-stackable default, and service_role-only atomic redemption @rls-static", () => {
    const rawSql = fs.readFileSync(T24_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    assert.match(sql, /max_discount_paise integer NOT NULL CHECK \(max_discount_paise > 0 AND max_discount_paise <= 500000\)/);
    assert.match(sql, /usage_limit integer NOT NULL CHECK \(usage_limit > 0 AND usage_limit <= 100000\)/);
    assert.match(sql, /stackable boolean NOT NULL DEFAULT false/);
    assert.match(
      sql,
      /REVOKE ALL ON FUNCTION public\.redeem_promotion_atomic\(text, integer, text, text, uuid\) FROM PUBLIC, anon, authenticated;\s*GRANT EXECUTE ON FUNCTION public\.redeem_promotion_atomic\(text, integer, text, text, uuid\) TO service_role;/
    );
  });

  it("enforces verified_purchase lock on customer reviews and staff moderation roles @rls-static", () => {
    const rawSql = fs.readFileSync(T24_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    assert.match(sql, /CREATE POLICY reviews_public_approved_read/i);
    assert.match(sql, /USING \(moderation_state = 'approved'\)/i);
    assert.match(sql, /verified_purchase = false\s+AND moderation_state = 'pending'/i);
    assert.match(
      sql,
      /ARRAY\['owner', 'catalog_manager', 'support'\]::public\.staff_role\[\]/
    );
  });

  it("provides synthetic promo/review seeds and 10-assertion pgTAP operations RLS coverage @rls-static", () => {
    const seedSql = fs.readFileSync(SEED_PATH, "utf8");
    assert.ok(seedSql.includes("'FESTIVE10'"));
    assert.ok(seedSql.includes("'EXPIRED20'"));
    assert.ok(seedSql.includes("13131313-1313-4131-8131-131313131301"));
    assert.doesNotMatch(
      seedSql,
      /22K micron|hypoallergenic|nickel-free|lead-free|lifetime polish/i
    );

    const pgTapSql = fs.readFileSync(T24_PGTAP_PATH, "utf8");
    assert.ok(pgTapSql.includes("SELECT plan(10);"));
    assert.ok(pgTapSql.includes("adjust_variant_stock"));
    assert.ok(pgTapSql.includes("redeem_promotion_atomic"));
    assert.ok(pgTapSql.includes("PROMO_EXPIRED"));
  });
});
