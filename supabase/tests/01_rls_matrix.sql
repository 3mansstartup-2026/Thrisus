-- =============================================================================
-- THRISUS Royal Adornments — @rls Allow/Deny Matrix (pgTAP)
-- Identities verified:
--   1. anon
--   2. Customer A (11111111-1111-4111-8111-111111111111)
--   3. Customer B (22222222-2222-4222-8222-222222222222)
--   4. Owner (33333333-3333-4333-8333-333333333333)
--   5. Catalog Manager (44444444-4444-4444-8444-444444444444)
--   6. Fulfillment (55555555-5555-4555-8555-555555555555)
--   7. Support (66666666-6666-4666-8666-666666666666)
-- Run locally via: npm run db:test (supabase test db)
-- =============================================================================

BEGIN;
SELECT plan(24);

-- ---------------------------------------------------------------------------
-- 1. ANON
-- ---------------------------------------------------------------------------
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{}', true);

SELECT is(
  (SELECT count(*)::int FROM public.products WHERE status = 'active'),
  4,
  'anon can read active products'
);
SELECT is(
  (SELECT count(*)::int FROM public.products WHERE status <> 'active'),
  0,
  'anon cannot read draft/archived products'
);
SELECT throws_ok(
  $$SELECT count(*) FROM public.profiles$$,
  '42501',
  NULL,
  'anon is denied SELECT on profiles'
);
SELECT throws_ok(
  $$SELECT count(*) FROM public.addresses$$,
  '42501',
  NULL,
  'anon is denied SELECT on addresses'
);
SELECT throws_ok(
  $$SELECT count(*) FROM public.staff_members$$,
  '42501',
  NULL,
  'anon is denied SELECT on staff_members'
);
SELECT throws_ok(
  $$SELECT count(*) FROM public.product_inventory$$,
  '42501',
  NULL,
  'anon is denied SELECT on product_inventory'
);

-- ---------------------------------------------------------------------------
-- 2. CUSTOMER A (with forged user_metadata role claim to prove escalation fails)
-- ---------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","user_metadata":{"role":"owner"}}',
  true
);

SELECT is(
  public.is_staff(),
  false,
  'Customer A user_metadata role=owner does NOT grant staff access'
);
SELECT is(
  (SELECT count(*)::int FROM public.profiles),
  1,
  'Customer A can read only own profile'
);
SELECT is(
  (SELECT count(*)::int FROM public.addresses),
  1,
  'Customer A can read only own addresses'
);
SELECT is(
  (SELECT count(*)::int FROM public.addresses WHERE user_id = '22222222-2222-4222-8222-222222222222'),
  0,
  'Customer A cannot read Customer B addresses'
);
SELECT throws_ok(
  $$INSERT INTO public.staff_members (user_id, role) VALUES ('11111111-1111-4111-8111-111111111111', 'owner')$$,
  '42501',
  NULL,
  'Customer A cannot insert into staff_members'
);
SELECT throws_ok(
  $$INSERT INTO public.products (slug, sku, title, mrp_paise, price_paise) VALUES ('x', 'X1', 'X', 100, 100)$$,
  '42501',
  NULL,
  'Customer A cannot insert into products'
);
SELECT is(
  (SELECT count(*)::int FROM public.product_inventory),
  0,
  'Customer A cannot read product_inventory rows'
);

-- ---------------------------------------------------------------------------
-- 3. CUSTOMER B (cross-user write denial)
-- ---------------------------------------------------------------------------
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT count(*)::int FROM public.profiles WHERE id = '11111111-1111-4111-8111-111111111111'),
  0,
  'Customer B cannot read Customer A profile'
);
SELECT is(
  (SELECT count(*)::int FROM public.addresses WHERE id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1'),
  0,
  'Customer B cannot read Customer A address'
);

-- ---------------------------------------------------------------------------
-- 4. OWNER
-- ---------------------------------------------------------------------------
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}',
  true
);

SELECT is(public.current_staff_role()::text, 'owner', 'Owner staff role resolved');
SELECT is((SELECT count(*)::int FROM public.staff_members), 4, 'Owner can read all staff memberships');
SELECT is((SELECT count(*)::int FROM public.products), 6, 'Owner can read draft, archived, and active products');

-- ---------------------------------------------------------------------------
-- 5. CATALOG MANAGER
-- ---------------------------------------------------------------------------
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}',
  true
);

SELECT is(public.current_staff_role()::text, 'catalog_manager', 'Catalog Manager role resolved');
SELECT is(
  (SELECT count(*)::int FROM public.profiles WHERE id = '11111111-1111-4111-8111-111111111111'),
  0,
  'Catalog Manager cannot read Customer A profile PII'
);
SELECT is(
  (SELECT count(*)::int FROM public.product_inventory),
  8,
  'Catalog Manager can read product_inventory'
);

-- ---------------------------------------------------------------------------
-- 6. FULFILLMENT
-- ---------------------------------------------------------------------------
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}',
  true
);

SELECT throws_ok(
  $$INSERT INTO public.products (slug, sku, title, mrp_paise, price_paise) VALUES ('f', 'F1', 'F', 100, 100)$$,
  '42501',
  NULL,
  'Fulfillment cannot insert products'
);

-- ---------------------------------------------------------------------------
-- 7. SUPPORT
-- ---------------------------------------------------------------------------
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT count(*)::int FROM public.profiles WHERE id = '11111111-1111-4111-8111-111111111111') >= 1,
  true,
  'Support can read customer profile for support lookup'
);
SELECT throws_ok(
  $$UPDATE public.product_inventory SET stock_quantity = 99$$,
  '42501',
  NULL,
  'Support cannot modify product_inventory'
);

SELECT * FROM finish();
ROLLBACK;
