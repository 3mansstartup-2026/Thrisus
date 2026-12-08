import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT_DIR = process.cwd();
const T11_MIGRATION_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "migrations",
  "20261208000002_t11_catalog_read_contract.sql"
);
const SEED_PATH = path.join(ROOT_DIR, "supabase", "seed.sql");
const CATALOG_PGTAP_PATH = path.join(
  ROOT_DIR,
  "supabase",
  "tests",
  "02_catalog_rls.sql"
);

describe("@rls and @catalog migration, availability view, and synthetic seed invariants", () => {
  it("defines published_variant_availability without exposing stock counts or supplier notes @rls-static", () => {
    const rawSql = fs.readFileSync(T11_MIGRATION_PATH, "utf8");
    const executableSql = rawSql.replace(/--.*$/gm, "");

    assert.match(
      executableSql,
      /CREATE OR REPLACE VIEW public\.published_variant_availability AS/
    );
    assert.match(executableSql, /WHERE p\.status = 'active'\s+AND pv\.active = true/);
    assert.match(
      executableSql,
      /REVOKE ALL ON TABLE public\.published_variant_availability FROM PUBLIC, anon, authenticated;\s*GRANT SELECT ON TABLE public\.published_variant_availability TO anon, authenticated;/
    );

    // Ensure the SELECT list of the view projects only variant_id and boolean in_stock
    const viewSelectMatch = executableSql.match(
      /CREATE OR REPLACE VIEW public\.published_variant_availability AS([\s\S]*?)FROM public\.product_variants/
    );
    assert.ok(viewSelectMatch?.[1], "View projection missing");
    assert.doesNotMatch(viewSelectMatch[1], /supplier_notes/i);
    assert.doesNotMatch(viewSelectMatch[1], /\bAS stock_quantity\b/i);
    assert.doesNotMatch(viewSelectMatch[1], /\bAS reserved_quantity\b/i);
  });

  it("seeds published, draft, archived, multi-variant, and empty-category fixtures without fabricated claims @catalog", () => {
    const seedSql = fs.readFileSync(SEED_PATH, "utf8");

    assert.ok(seedSql.includes("'active'"));
    assert.ok(seedSql.includes("'draft'"));
    assert.ok(seedSql.includes("'archived'"));
    assert.ok(seedSql.includes("'maang-tikka'"));
    assert.ok(seedSql.includes("'hidden-category'"));

    // Guardrail against unapproved marketing/material claims in synthetic seed
    assert.doesNotMatch(
      seedSql,
      /22K micron|hypoallergenic|nickel-free|lead-free|lifetime polish/i
    );
  });

  it("provides pgTAP coverage for published vs draft/archived, empty category, and private inventory @rls-static", () => {
    const pgTapSql = fs.readFileSync(CATALOG_PGTAP_PATH, "utf8");

    assert.ok(pgTapSql.includes("maang-tikka"));
    assert.ok(pgTapSql.includes("published_variant_availability"));
    assert.ok(pgTapSql.includes("product_inventory"));
    assert.ok(pgTapSql.includes("draft"));
    assert.ok(pgTapSql.includes("archived"));
  });
});
