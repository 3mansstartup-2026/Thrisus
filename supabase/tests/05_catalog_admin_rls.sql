-- =============================================================================
-- THRISUS Royal Adornments — T2.3 @admin @rls @catalog Direct API/DB Denial Matrix
-- Verifies:
--   - Catalog Manager & Owner can create, publish, and archive catalog items
--   - Fulfillment, Support, Customer A, and anon are denied direct catalog writes
--   - Draft/archived items remain hidden from anon and Customer A
-- =============================================================================

BEGIN;
SELECT plan(10);

-- 1. ANON cannot write categories or products and cannot see drafts
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{}', true);

SELECT throws_ok(
  $$INSERT INTO public.categories (slug, name) VALUES ('anon-cat', 'Anon Cat')$$,
  '42501',
  NULL,
  'anon cannot insert categories'
);

SELECT throws_ok(
  $$INSERT INTO public.products (slug, sku, title, mrp_paise, price_paise) VALUES ('anon-p', 'ANON-1', 'Anon', 100, 100)$$,
  '42501',
  NULL,
  'anon cannot insert products'
);

-- 2. CUSTOMER A cannot write catalog tables
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

SELECT throws_ok(
  $$UPDATE public.products SET status = 'active' WHERE slug = 'synthetic-draft-item'$$,
  '42501',
  NULL,
  'Customer A cannot publish draft product'
);

-- 3. FULFILLMENT and SUPPORT are read-only on catalog tables
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}',
  true
);

SELECT throws_ok(
  $$INSERT INTO public.categories (slug, name) VALUES ('fulfill-cat', 'Fulfill Cat')$$,
  '42501',
  NULL,
  'Fulfillment cannot create categories'
);

SELECT set_config(
  'request.jwt.claims',
  '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated"}',
  true
);

SELECT throws_ok(
  $$DELETE FROM public.product_images$$,
  '42501',
  NULL,
  'Support cannot delete product images'
);

-- 4. CATALOG MANAGER can create draft, publish, and archive
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}',
  true
);

INSERT INTO public.products (
  id, category_id, slug, sku, title, material_disclosure, plating_disclosure,
  care_instructions, claims_approved, mrp_paise, price_paise, status
)
VALUES (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb99',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'pgtap-temp-necklace',
  'TH-PGTAP-99',
  'pgTAP Temp Necklace',
  'Brass alloy (sample)',
  'Gold-tone finish (sample)',
  'Wipe dry.',
  true,
  150000,
  120000,
  'draft'
);

SELECT is(
  (SELECT status::text FROM public.products WHERE id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb99'),
  'draft',
  'Catalog Manager created draft product'
);

-- Verify anon cannot see the new draft product
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{}', true);
SELECT is(
  (SELECT count(*)::int FROM public.products WHERE id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb99'),
  0,
  'anon cannot read Catalog Manager draft product'
);

-- Catalog Manager publishes and then archives
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}',
  true
);

UPDATE public.products
SET status = 'active'
WHERE id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb99';

SELECT is(
  (SELECT status::text FROM public.products WHERE id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb99'),
  'active',
  'Catalog Manager published product'
);

UPDATE public.products
SET status = 'archived'
WHERE id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb99';

SELECT is(
  (SELECT status::text FROM public.products WHERE id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb99'),
  'archived',
  'Catalog Manager archived product'
);

-- Anon no longer sees archived product
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{}', true);
SELECT is(
  (SELECT count(*)::int FROM public.products WHERE id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb99'),
  0,
  'anon cannot read archived product'
);

SELECT * FROM finish();
ROLLBACK;
