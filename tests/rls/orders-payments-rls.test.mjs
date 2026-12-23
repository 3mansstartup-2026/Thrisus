import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT_DIR = process.cwd();
const T32_MIGRATION_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "migrations",
  "20270105000001_t32_orders_payments_webhooks.sql"
);
const T32_PGTAP_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "tests",
  "08_orders_payments_rls.sql"
);

const T32_TABLES = [
  "public.orders",
  "public.order_items",
  "public.order_status_history",
  "public.payments",
  "public.refunds",
  "public.webhook_events",
];

describe("@rls @checkout @payments @webhook @security T3.2 orders, payments, and webhook SQL invariants", () => {
  it("enables RLS, revokes public/anon, and restricts authenticated to SELECT only @rls-static", () => {
    const rawSql = fs.readFileSync(T32_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    for (const table of T32_TABLES) {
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
      assert.doesNotMatch(
        sql,
        new RegExp(`GRANT[^;]+ON TABLE ${table.replace(".", "\\.")} TO [^;]*anon`, "i"),
        `anon must have zero grants on ${table}`
      );
      assert.doesNotMatch(
        sql,
        new RegExp(`GRANT[^;]*(INSERT|UPDATE|DELETE)[^;]*ON TABLE ${table.replace(".", "\\.")} TO authenticated`, "i"),
        `authenticated must not write directly to ${table}`
      );
    }
  });

  it("never creates card PAN/CVV/expiry columns in payments and locks RPCs to service_role only @rls-static", () => {
    const rawSql = fs.readFileSync(T32_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    const paymentsDdl = sql.match(
      /CREATE TABLE IF NOT EXISTS public\.payments\s*\(([\s\S]*?)\);/i
    );
    assert.ok(paymentsDdl?.[1], "payments DDL missing");
    assert.doesNotMatch(
      paymentsDdl[1],
      /card_number|card_pan|cvv|expiry_month|expiry_year|raw_payload/i
    );

    for (const fnSig of [
      "create_order_from_quote_atomic(uuid, text, uuid, text, text)",
      "bind_razorpay_order_atomic(uuid, text, integer, text)",
      "apply_payment_outcome_atomic(uuid, text, text, text, integer, text, boolean, text, text, text, text)",
      "prepare_order_payment_retry_atomic(uuid, uuid, text)",
      "record_refund_event_atomic(uuid, uuid, text, integer, text, public.refund_status, text)",
    ]) {
      const escaped = fnSig.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      assert.match(
        sql,
        new RegExp(
          `REVOKE ALL ON FUNCTION public\\.${escaped} FROM PUBLIC, anon, authenticated;\\s*GRANT EXECUTE ON FUNCTION public\\.${escaped} TO service_role;`
        ),
        `service_role-only grant required on ${fnSig}`
      );
    }
  });

  it("provides 14-assertion pgTAP coverage for anon denial, A/B isolation, COD, Razorpay capture, and out-of-order replay @rls-static", () => {
    const pgTapSql = fs.readFileSync(T32_PGTAP_PATH, "utf8");
    assert.ok(pgTapSql.includes("SELECT plan(14);"));
    assert.ok(pgTapSql.includes("create_order_from_quote_atomic"));
    assert.ok(pgTapSql.includes("QUOTE_EXPIRED"));
    assert.ok(pgTapSql.includes("ignored_out_of_order"));
    assert.ok(pgTapSql.includes("Customer B sees zero orders belonging to Customer A"));
  });

  it("qualifies ambiguous PL/pgSQL table columns in forward fix migration (prevents 42702) @rls-static", () => {
    const fixMigrationPath = path.join(
      ROOT_DIR,
      "supabase",
      "migrations",
      "20270106000008_fix_ambiguous_plpgsql_columns.sql"
    );
    const fixSql = fs.readFileSync(fixMigrationPath, "utf8").replace(/--.*$/gm, "");
    assert.match(fixSql, /UPDATE public\.carts c\s+SET status = 'converted'\s+WHERE c\.id = v_quote\.cart_id\s+AND c\.status = 'active';/i);
    assert.match(fixSql, /UPDATE public\.orders o\s+SET payment_status = 'authorized'\s+WHERE o\.id = v_order\.id\s+AND o\.payment_status = 'unpaid';/i);
    assert.match(fixSql, /REVOKE ALL ON FUNCTION public\.create_order_from_quote_atomic\([^)]+\) FROM PUBLIC, anon, authenticated;/i);
    assert.match(fixSql, /GRANT EXECUTE ON FUNCTION public\.create_order_from_quote_atomic\([^)]+\) TO service_role;/i);
    assert.match(fixSql, /REVOKE ALL ON FUNCTION public\.apply_payment_outcome_atomic\([^)]+\) FROM PUBLIC, anon, authenticated;/i);
    assert.match(fixSql, /GRANT EXECUTE ON FUNCTION public\.apply_payment_outcome_atomic\([^)]+\) TO service_role;/i);
  });
});
