import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT_DIR = process.cwd();
const T31_MIGRATION_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "migrations",
  "20261209000004_t31_carts_quotes_and_reservations.sql"
);
const T31_PGTAP_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "tests",
  "07_cart_quote_rls.sql"
);

const T31_TABLES = [
  "public.carts",
  "public.cart_items",
  "public.cart_mutation_idempotency",
  "public.checkout_quotes",
  "public.inventory_reservations",
  "public.checkout_reservation_idempotency",
];

describe("@rls @cart @checkout @security T3.1 carts, quotes, and reservation SQL invariants", () => {
  it("enables RLS, revokes public/anon, and omits client prices from cart_items @rls-static", () => {
    const rawSql = fs.readFileSync(T31_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    for (const table of T31_TABLES) {
      assert.match(
        sql,
        new RegExp(`ALTER TABLE ${table.replace(".", "\\.")} ENABLE ROW LEVEL SECURITY;`),
        `RLS must be enabled on ${table}`
      );
      assert.match(
        sql,
        new RegExp(`REVOKE ALL ON TABLE ${table.replace(".", "\\.")} FROM PUBLIC, anon, authenticated;`),
        `REVOKE ALL required on ${table}`
      );
    }

    assert.doesNotMatch(
      sql,
      /GRANT[^;]+ON TABLE public\.(carts|cart_items|checkout_quotes|inventory_reservations) TO [^;]*anon/i
    );

    const cartItemsCreate = sql.match(
      /CREATE TABLE IF NOT EXISTS public\.cart_items\s*\(([\s\S]*?)\);/i
    );
    assert.ok(cartItemsCreate?.[1], "cart_items DDL missing");
    assert.doesNotMatch(cartItemsCreate[1], /price_paise|discount_paise|total_paise/i);
  });

  it("defines deadlock-ordered FOR UPDATE reservations, expiry cleanup, and service_role-only grants @rls-static", () => {
    const rawSql = fs.readFileSync(T31_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    assert.match(sql, /CREATE OR REPLACE FUNCTION public\.reserve_quote_inventory_atomic/i);
    assert.match(sql, /CREATE OR REPLACE FUNCTION public\.release_expired_inventory_reservations/i);
    assert.match(sql, /ORDER BY x\."variantId" ASC/i);
    assert.match(sql, /WHERE pi\.variant_id = v_item\.variant_id\s+FOR UPDATE;/i);
    assert.match(sql, /INSUFFICIENT_STOCK/);
    assert.match(sql, /QUOTE_EXPIRED/);
    assert.match(sql, /PRICE_CHANGED/);

    assert.match(
      sql,
      /REVOKE ALL ON FUNCTION public\.reserve_quote_inventory_atomic\(uuid, text, integer\) FROM PUBLIC, anon, authenticated;\s*GRANT EXECUTE ON FUNCTION public\.reserve_quote_inventory_atomic\(uuid, text, integer\) TO service_role;/
    );
  });

  it("provides 10-assertion pgTAP coverage for anon denial, A/B isolation, oversell, and expiry @rls-static", () => {
    const pgTapSql = fs.readFileSync(T31_PGTAP_PATH, "utf8");
    assert.ok(pgTapSql.includes("SELECT plan(10);"));
    assert.ok(pgTapSql.includes("reserve_quote_inventory_atomic"));
    assert.ok(pgTapSql.includes("INSUFFICIENT_STOCK"));
    assert.ok(pgTapSql.includes("QUOTE_EXPIRED"));
  });
});
