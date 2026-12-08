-- =============================================================================
-- THRISUS Royal Adornments — T1.1 @catalog & @rls pgTAP Matrix
-- Verifies published vs draft/archived visibility, empty category behavior,
-- inactive variant exclusion, and private inventory protection.
-- =============================================================================

BEGIN;
SELECT plan(10);

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{}', true);

SELECT is(
  (SELECT count(*)::int FROM public.products),
  4,
  'anon sees only the 4 active published products (excludes draft and archived)'
);

SELECT is(
  (SELECT count(*)::int FROM public.products WHERE status IN ('draft', 'archived')),
  0,
  'anon sees zero draft or archived products'
);

SELECT is(
  (SELECT count(*)::int FROM public.categories),
  5,
  'anon sees only the 5 active categories (excludes inactive category)'
);

SELECT is(
  (
    SELECT count(*)::int
    FROM public.products p
    JOIN public.categories c ON c.id = p.category_id
    WHERE c.slug = 'maang-tikka'
  ),
  0,
  'empty published category maang-tikka returns 0 products cleanly'
);

SELECT is(
  (SELECT count(*)::int FROM public.product_variants WHERE product_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4'),
  1,
  'anon sees only active variants of active products (inactive bridal variant excluded)'
);

SELECT is(
  (SELECT count(*)::int FROM public.published_variant_availability),
  5,
  'published_variant_availability exposes only the 5 active variants of active products'
);

SELECT is(
  (SELECT in_stock FROM public.published_variant_availability WHERE variant_id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc6'),
  false,
  'out-of-stock active variant reports in_stock = false without leaking counts'
);

SELECT throws_ok(
  $$SELECT stock_quantity, supplier_notes FROM public.product_inventory$$,
  '42501',
  NULL,
  'anon is denied stock_quantity and supplier_notes on product_inventory'
);

-- Customer A sees the same published read boundary as anon (no draft/archived/inventory)
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT count(*)::int FROM public.products),
  4,
  'authenticated customer sees only the 4 active published products'
);

SELECT is(
  (SELECT count(*)::int FROM public.product_inventory),
  0,
  'authenticated customer cannot read product_inventory'
);

SELECT * FROM finish();
ROLLBACK;
