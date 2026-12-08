import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT_DIR = process.cwd();
const T23_MIGRATION_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "migrations",
  "20261209000002_t23_catalog_seo_and_claims_guardrail.sql"
);
const PGTAP_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "tests",
  "05_catalog_admin_rls.sql"
);

describe("@rls and @admin catalog SEO/claims migration and pgTAP matrix invariants", () => {
  it("adds SEO fields and fail-closed claims_approved default to public.products @rls-static", () => {
    const rawSql = fs.readFileSync(T23_MIGRATION_PATH, "utf8");
    const sql = rawSql.replace(/--.*$/gm, "");

    assert.match(sql, /ADD COLUMN IF NOT EXISTS seo_title/);
    assert.match(sql, /ADD COLUMN IF NOT EXISTS seo_description/);
    assert.match(
      sql,
      /ADD COLUMN IF NOT EXISTS claims_approved boolean NOT NULL DEFAULT false/
    );
  });

  it("provides pgTAP matrix for Catalog Manager create/publish/archive and Fulfillment/Support/Customer denial @rls-static", () => {
    const pgTap = fs.readFileSync(PGTAP_PATH, "utf8");

    assert.ok(pgTap.includes("ANON"));
    assert.ok(pgTap.includes("CUSTOMER A"));
    assert.ok(pgTap.includes("FULFILLMENT and SUPPORT"));
    assert.ok(pgTap.includes("CATALOG MANAGER"));
    assert.ok(pgTap.includes("archived"));
  });
});
