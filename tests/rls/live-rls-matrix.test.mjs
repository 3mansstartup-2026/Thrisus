import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_TEST_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_TEST_PUBLISHABLE_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;
const SEED_PASSWORD = process.env.SUPABASE_SEED_PASSWORD ?? "ThrisusSeed#2026";

function requireLiveEnv() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      "Live @rls matrix requires SUPABASE_TEST_URL, SUPABASE_TEST_PUBLISHABLE_KEY, and SUPABASE_TEST_SERVICE_ROLE_KEY pointing to a seeded local/staging Supabase instance."
    );
  }
}

async function signInAs(email) {
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password: SEED_PASSWORD,
  });
  assert.equal(error, null, `Failed to sign in seeded fixture ${email}: ${error?.message}`);
  assert.ok(data.user, `No user returned for ${email}`);
  return { client, user: data.user };
}

describe("@rls live Supabase allow/deny matrix", () => {
  it("verifies anon, Customer A/B, Owner, Catalog Manager, Fulfillment, and Support policies against seeded Supabase @rls-live", async () => {
    requireLiveEnv();

    const anonClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 1. Anon: sees active products only; denied profiles/addresses/inventory
    const { data: anonProducts, error: anonProdErr } = await anonClient
      .from("products")
      .select("id, status");
    assert.equal(anonProdErr, null);
    assert.ok(anonProducts.every((p) => p.status === "active"));

    const { data: emptyCategory } = await anonClient
      .from("categories")
      .select("id, slug")
      .eq("slug", "maang-tikka")
      .single();
    assert.ok(emptyCategory?.id);
    const { data: emptyCatProducts } = await anonClient
      .from("products")
      .select("id")
      .eq("category_id", emptyCategory.id);
    assert.deepEqual(emptyCatProducts, []);

    const { data: availRows, error: availErr } = await anonClient
      .from("published_variant_availability")
      .select("variant_id, in_stock");
    assert.equal(availErr, null);
    assert.ok(availRows && availRows.length > 0);
    assert.equal("stock_quantity" in availRows[0], false);

    const { error: anonProfileErr } = await anonClient
      .from("profiles")
      .select("id");
    assert.ok(anonProfileErr, "anon must be denied profiles");

    const { error: anonInvErr } = await anonClient
      .from("product_inventory")
      .select("variant_id");
    assert.ok(anonInvErr, "anon must be denied product_inventory");

    const { error: anonAuditErr } = await anonClient
      .from("audit_log")
      .select("id");
    assert.ok(anonAuditErr, "anon must be denied audit_log");

    // 2. Customer A & Customer B isolation
    const { client: custA, user: userA } = await signInAs("customer-a@thrisus.test");
    const { client: custB, user: userB } = await signInAs("customer-b@thrisus.test");

    const { data: aAddresses } = await custA.from("addresses").select("user_id");
    assert.ok(aAddresses && aAddresses.every((row) => row.user_id === userA.id));

    const { data: aReadsB } = await custA
      .from("addresses")
      .select("id")
      .eq("user_id", userB.id);
    assert.deepEqual(aReadsB, [], "Customer A cannot read Customer B addresses");

    const { error: aRoleEscalation } = await custA
      .from("staff_members")
      .insert({ user_id: userA.id, role: "owner" });
    assert.ok(aRoleEscalation, "Customer A cannot insert into staff_members");

    const { data: bReadsAProfile } = await custB
      .from("profiles")
      .select("id")
      .eq("id", userA.id);
    assert.deepEqual(bReadsAProfile, [], "Customer B cannot read Customer A profile");

    const { data: bReadsAWishlist } = await custB
      .from("wishlist_items")
      .select("id")
      .eq("user_id", userA.id);
    assert.deepEqual(bReadsAWishlist, [], "Customer B cannot read Customer A wishlist items");

    const { data: bUpdatesAAddress } = await custB
      .from("addresses")
      .update({ city: "Tampered" })
      .eq("user_id", userA.id)
      .select("id");
    assert.deepEqual(bUpdatesAAddress, [], "Customer B cannot update Customer A addresses");

    // 3. Staff roles
    const { client: owner } = await signInAs("owner@thrisus.test");
    const { data: ownerStaffList } = await owner.from("staff_members").select("user_id");
    assert.ok(ownerStaffList && ownerStaffList.length >= 4);

    const { client: catalogMgr } = await signInAs("catalog@thrisus.test");
    const { data: catProducts } = await catalogMgr.from("products").select("status");
    assert.ok(catProducts && catProducts.some((p) => p.status === "draft"));

    const { client: fulfillment } = await signInAs("fulfillment@thrisus.test");
    const { error: fulfillCreateProd } = await fulfillment.from("products").insert({
      slug: "blocked-fulfillment-prod",
      sku: "BLK-001",
      title: "Blocked",
      mrp_paise: 100,
      price_paise: 100,
    });
    assert.ok(fulfillCreateProd, "Fulfillment cannot create catalog products");

    const { error: fulfillElevate } = await fulfillment
      .from("staff_members")
      .insert({ user_id: "55555555-5555-4555-8555-555555555555", role: "owner" });
    assert.ok(fulfillElevate, "Fulfillment cannot elevate own role in staff_members");

    const { client: support } = await signInAs("support@thrisus.test");
    const { data: supportReadA } = await support
      .from("profiles")
      .select("id")
      .eq("id", userA.id);
    assert.equal(supportReadA?.length, 1, "Support can read customer profile for support");

    const { error: supportWriteInv } = await support
      .from("product_inventory")
      .update({ stock_quantity: 999 })
      .neq("stock_quantity", -1);
    assert.ok(supportWriteInv, "Support cannot modify inventory");

    // 4. T3.2 Orders, Payments, Refunds & Webhook Events isolation
    const { error: anonOrderErr } = await anonClient.from("orders").select("id");
    assert.ok(anonOrderErr, "anon must be denied orders");
    const { error: anonPayErr } = await anonClient.from("payments").select("id");
    assert.ok(anonPayErr, "anon must be denied payments");
    const { error: anonWhErr } = await anonClient.from("webhook_events").select("id");
    assert.ok(anonWhErr, "anon must be denied webhook_events");

    const { error: custWhErr } = await custA.from("webhook_events").select("id");
    assert.ok(custWhErr, "Customer A cannot read webhook_events");
    const { error: custOrderWriteErr } = await custA
      .from("orders")
      .update({ status: "confirmed", payment_status: "captured" })
      .neq("total_paise", -1);
    assert.ok(custOrderWriteErr, "Customer A cannot mutate order or payment state directly");

    const { error: catWhErr } = await catalogMgr.from("webhook_events").select("id");
    assert.ok(catWhErr, "Catalog Manager cannot read webhook_events directly");

    const { error: ownerWhErr } = await owner.from("webhook_events").select("id");
    assert.equal(ownerWhErr, null, "Owner can read webhook_events");

    // 5. T3.3 Shipments, Shipment Events & Provider Tokens isolation
    const { error: anonShipErr } = await anonClient.from("shipments").select("id");
    assert.ok(anonShipErr, "anon must be denied shipments");
    const { error: anonTokenErr } = await anonClient.from("provider_tokens").select("provider");
    assert.ok(anonTokenErr, "anon must be denied provider_tokens");

    const { error: custTokenErr } = await custA.from("provider_tokens").select("provider");
    assert.ok(custTokenErr, "Customer A cannot read provider_tokens");
    const { error: custShipMutateErr } = await custA
      .from("shipments")
      .update({ status: "delivered" })
      .neq("cod_expected_paise", -1);
    assert.ok(custShipMutateErr, "Customer A cannot update shipments directly");

    const { error: catShipErr } = await catalogMgr.from("shipments").select("id");
    assert.ok(catShipErr, "Catalog Manager cannot read shipments directly");
    const { data: catOrderRows } = await catalogMgr.from("orders").select("id");
    assert.deepEqual(catOrderRows, [], "Catalog Manager cannot read customer orders");
    const { error: catPayErr, data: catPayRows } = await catalogMgr
      .from("payments")
      .select("id");
    assert.ok(
      Boolean(catPayErr) || (catPayRows?.length ?? 0) === 0,
      "Catalog Manager cannot read customer payments"
    );
    const { error: catRefundErr, data: catRefundRows } = await catalogMgr
      .from("refunds")
      .select("id");
    assert.ok(
      Boolean(catRefundErr) || (catRefundRows?.length ?? 0) === 0,
      "Catalog Manager cannot read customer refunds"
    );
    const { error: fulfillShipErr } = await fulfillment.from("shipments").select("id");
    assert.equal(fulfillShipErr, null, "Fulfillment staff can read shipments");

    // 6. T3.1 Cart/Quote/Reservation isolation & cross-role staff write denials
    const { error: anonCartErr } = await anonClient.from("carts").select("id");
    assert.ok(anonCartErr, "anon must be denied carts");
    const { error: anonQuoteErr } = await anonClient
      .from("checkout_quotes")
      .select("id");
    assert.ok(anonQuoteErr, "anon must be denied checkout_quotes");
    const { error: anonResErr } = await anonClient
      .from("inventory_reservations")
      .select("id");
    assert.ok(anonResErr, "anon must be denied inventory_reservations");
    const { error: anonHistErr } = await anonClient
      .from("order_status_history")
      .select("id");
    assert.ok(anonHistErr, "anon must be denied order_status_history");
    const { error: anonRefundErr } = await anonClient.from("refunds").select("id");
    assert.ok(anonRefundErr, "anon must be denied refunds");

    const { data: aReadsBOrders } = await custA
      .from("orders")
      .select("id")
      .eq("user_id", userB.id);
    assert.deepEqual(aReadsBOrders, [], "Customer A cannot read Customer B orders");

    const { data: aReadsBCarts } = await custA
      .from("carts")
      .select("id")
      .eq("user_id", userB.id);
    assert.deepEqual(aReadsBCarts, [], "Customer A cannot read Customer B carts");

    const { data: aReadsBQuotes } = await custA
      .from("checkout_quotes")
      .select("id")
      .eq("user_id", userB.id);
    assert.deepEqual(
      aReadsBQuotes,
      [],
      "Customer A cannot read Customer B checkout_quotes"
    );

    const { error: custAuditErr, data: custAuditRows } = await custA
      .from("audit_log")
      .select("id");
    assert.ok(
      Boolean(custAuditErr) || (custAuditRows?.length ?? 0) === 0,
      "Customer A cannot read staff audit_log"
    );

    const { error: fulfillPromoErr } = await fulfillment.from("promotions").insert({
      code: "BLKFULFILL",
      discount_type: "fixed",
      discount_value: 100,
      max_discount_paise: 100,
      min_order_paise: 1000,
      usage_limit: 1,
      per_user_limit: 1,
      starts_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 86400000).toISOString(),
    });
    assert.ok(fulfillPromoErr, "Fulfillment cannot create promotions");

    const { error: supportOrderUpdateErr } = await support
      .from("orders")
      .update({ status: "cancelled" })
      .neq("total_paise", -1);
    assert.ok(
      supportOrderUpdateErr,
      "Support cannot directly mutate orders via PostgREST"
    );

    const { error: supportPromoErr } = await support.from("promotions").insert({
      code: "BLKSUPPORT",
      discount_type: "fixed",
      discount_value: 100,
      max_discount_paise: 100,
      min_order_paise: 1000,
      usage_limit: 1,
      per_user_limit: 1,
      starts_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 86400000).toISOString(),
    });
    assert.ok(supportPromoErr, "Support cannot create promotions");
  });
});
