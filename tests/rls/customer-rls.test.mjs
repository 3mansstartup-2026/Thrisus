import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT_DIR = process.cwd();
const T21_MIGRATION_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "migrations",
  "20261208000003_t21_wishlists_and_address_defaults.sql"
);
const PGTAP_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "tests",
  "03_customer_account_rls.sql"
);

describe("@rls and @security customer wishlists and address default migration invariants", () => {
  it("enables RLS, revokes public/anon, and enforces owner + active-product checks on wishlists @rls-static", () => {
    const rawSql = fs.readFileSync(T21_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    for (const table of ["public.wishlists", "public.wishlist_items"]) {
      assert.match(
        sql,
        new RegExp(`ALTER TABLE ${table.replace(".", "\\.")} ENABLE ROW LEVEL SECURITY;`)
      );
      assert.match(
        sql,
        new RegExp(`REVOKE ALL ON TABLE ${table.replace(".", "\\.")} FROM PUBLIC, anon, authenticated;`)
      );
    }

    assert.match(sql, /p\.status\s*=\s*'active'/);
    assert.match(sql, /w\.user_id\s*=\s*\(SELECT auth\.uid\(\)\)/);
    assert.match(sql, /CREATE OR REPLACE FUNCTION public\.set_default_address[\s\S]*SECURITY INVOKER/);
  });

  it("provides pgTAP Customer A vs Customer B isolation tests for addresses and wishlists @rls-static", () => {
    const pgTap = fs.readFileSync(PGTAP_PATH, "utf8");

    assert.ok(pgTap.includes("ANON"));
    assert.ok(pgTap.includes("CUSTOMER A"));
    assert.ok(pgTap.includes("CUSTOMER B"));
    assert.ok(pgTap.includes("wishlists"));
    assert.ok(pgTap.includes("wishlist_items"));
    assert.ok(pgTap.includes("addresses"));
  });
});
