import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT_DIR = process.cwd();
const T22_MIGRATION_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "migrations",
  "20261209000001_t22_audit_log_and_staff_rls.sql"
);
const PGTAP_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "tests",
  "04_admin_audit_rls.sql"
);

describe("@rls and @admin audit_log migration and pgTAP matrix invariants", () => {
  it("enforces append-only SELECT/INSERT grants and actor binding on audit_log @rls-static", () => {
    const rawSql = fs.readFileSync(T22_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    assert.match(sql, /ALTER TABLE public\.audit_log ENABLE ROW LEVEL SECURITY;/);
    assert.match(
      sql,
      /REVOKE ALL ON TABLE public\.audit_log FROM PUBLIC, anon, authenticated;\s*GRANT SELECT, INSERT ON TABLE public\.audit_log TO authenticated;/
    );
    assert.doesNotMatch(
      sql,
      /GRANT[^;]*(UPDATE|DELETE)[^;]*ON TABLE public\.audit_log/i
    );
    assert.match(sql, /actor_user_id\s*=\s*\(SELECT auth\.uid\(\)\)/);
    assert.match(sql, /actor_role\s*=\s*public\.current_staff_role\(\)/);
  });

  it("provides pgTAP coverage for anon, Customer A, lower staff, and Owner on audit_log @rls-static", () => {
    const pgTap = fs.readFileSync(PGTAP_PATH, "utf8");

    assert.ok(pgTap.includes("ANON"));
    assert.ok(pgTap.includes("CUSTOMER A"));
    assert.ok(pgTap.includes("CATALOG MANAGER"));
    assert.ok(pgTap.includes("FULFILLMENT"));
    assert.ok(pgTap.includes("OWNER"));
    assert.ok(pgTap.includes("staff_members"));
    assert.ok(pgTap.includes("audit_log"));
  });
});
