import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT_DIR = process.cwd();
const T34_MIGRATION_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "migrations",
  "20270105000003_t34_admin_order_operations.sql"
);
const T34_PGTAP_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "tests",
  "10_admin_order_operations_rls.sql"
);

describe("@rls @admin @security T3.4 admin order operations SQL RLS and RPC boundaries", () => {
  it("isolates private internal ops notes from customers and excludes catalog_manager from order PII @rls-static", () => {
    const rawSql = fs.readFileSync(T34_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    assert.match(sql, /ADD COLUMN IF NOT EXISTS is_customer_visible boolean NOT NULL DEFAULT true/i);
    assert.match(sql, /CREATE POLICY orders_owner_or_ops_select[\s\S]+ARRAY\['owner', 'fulfillment', 'support'\]::public\.staff_role\[\]/);
    assert.match(sql, /CREATE POLICY order_status_history_owner_or_ops_select[\s\S]+is_customer_visible = true/);
  });

  it("locks apply_admin_order_action_atomic strictly to service_role and blocks post-pickup cancels @rls-static", () => {
    const rawSql = fs.readFileSync(T34_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    const fnSig = "apply_admin_order_action_atomic(uuid, text, uuid, public.staff_role, text)";
    const escaped = fnSig.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(
      sql,
      new RegExp(
        `REVOKE ALL ON FUNCTION public\\.${escaped} FROM PUBLIC, anon, authenticated;\\s*GRANT EXECUTE ON FUNCTION public\\.${escaped} TO service_role;`
      )
    );
    assert.match(sql, /SHIPMENT_ALREADY_DISPATCHED/);
    assert.match(sql, /CANCELLED_CAPTURED_PAYMENT_REFUND_PENDING/);
  });

  it("provides 12-assertion pgTAP tests covering all 4 staff roles, ops_note privacy, and cancel stock restore @rls-static", () => {
    const pgTapSql = fs.readFileSync(T34_PGTAP_PATH, "utf8");
    assert.ok(pgTapSql.includes("SELECT plan(12);"));
    assert.ok(pgTapSql.includes("apply_admin_order_action_atomic"));
    assert.ok(pgTapSql.includes("Customer A cannot read private internal ops notes via RLS"));
    assert.ok(pgTapSql.includes("Catalog Manager sees zero customer orders via restricted RLS"));
    assert.ok(pgTapSql.includes("Support role cannot advance fulfilment processing"));
    assert.ok(pgTapSql.includes("Fulfillment role cannot cancel order"));
  });
});
