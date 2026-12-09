import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT_DIR = process.cwd();
const T33_MIGRATION_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "migrations",
  "20270105000002_t33_shiprocket_fulfilment.sql"
);
const T33_PGTAP_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "tests",
  "09_shiprocket_rls.sql"
);

describe("@rls @shipping @webhook @security T3.3 Shiprocket SQL RLS and token isolation invariants", () => {
  it("enables RLS, locks provider_tokens completely, and limits shipments/events to SELECT only @rls-static", () => {
    const rawSql = fs.readFileSync(T33_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    for (const table of [
      "public.provider_tokens",
      "public.shipments",
      "public.shipment_events",
    ]) {
      assert.match(
        sql,
        new RegExp(`ALTER TABLE ${table.replace(".", "\\.")} ENABLE ROW LEVEL SECURITY;`),
        `RLS must be enabled on ${table}`
      );
      assert.match(
        sql,
        new RegExp(
          `REVOKE ALL ON TABLE ${table.replace(".", "\\.")} FROM PUBLIC, anon, authenticated;`
        ),
        `REVOKE ALL required on ${table}`
      );
      assert.doesNotMatch(
        sql,
        new RegExp(`GRANT[^;]+ON TABLE ${table.replace(".", "\\.")} TO [^;]*anon`, "i"),
        `anon must have zero grants on ${table}`
      );
      assert.doesNotMatch(
        sql,
        new RegExp(
          `GRANT[^;]*(INSERT|UPDATE|DELETE)[^;]*ON TABLE ${table.replace(".", "\\.")} TO authenticated`,
          "i"
        ),
        `authenticated must never write directly to ${table}`
      );
    }

    // provider_tokens must NEVER grant even SELECT to authenticated users
    assert.doesNotMatch(
      sql,
      /GRANT[^;]+ON TABLE public\.provider_tokens TO authenticated/i
    );

    // Ops staff RLS allows owner, fulfillment, support (not catalog_manager)
    assert.match(
      sql,
      /public\.is_staff\(ARRAY\['owner', 'fulfillment', 'support'\]::public\.staff_role\[\]\)/
    );
  });

  it("restricts shipment dispatch and tracking RPCs exclusively to service_role @rls-static", () => {
    const rawSql = fs.readFileSync(T33_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    for (const fnSig of [
      "acquire_shipment_dispatch_lock_atomic(uuid, text, text, integer, numeric, numeric, numeric, boolean)",
      "record_shipment_dispatch_result_atomic(uuid, text, boolean, text, text, text, integer, text, text, text, public.shipment_status, integer, text, boolean, text, text, boolean, text, text, uuid)",
      "apply_shipment_tracking_update_atomic(uuid, text, text, text, text, public.shipment_status, integer, text, boolean, text, text, timestamptz, text, text, integer)",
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

  it("provides 14-assertion pgTAP tests covering A/B isolation, COD mismatch, backward regression, and provider_tokens @rls-static", () => {
    const pgTapSql = fs.readFileSync(T33_PGTAP_PATH, "utf8");
    assert.ok(pgTapSql.includes("SELECT plan(14);"));
    assert.ok(pgTapSql.includes("acquire_shipment_dispatch_lock_atomic"));
    assert.ok(pgTapSql.includes("ORDER_NOT_ELIGIBLE_FOR_FULFILMENT"));
    assert.ok(pgTapSql.includes("'mismatch'"));
    assert.ok(pgTapSql.includes("ignored_out_of_order"));
    assert.ok(pgTapSql.includes("provider_tokens"));
    assert.ok(pgTapSql.includes("Customer B sees zero shipments belonging to Customer A"));
  });
});
