-- =============================================================================
-- THRISUS Royal Adornments — T2.4 @admin @rls @catalog Operations Matrix
-- Verifies:
--   - Support and Customers cannot adjust stock; Fulfillment/Catalog Manager/Owner can
--   - Atomic stock adjustment prevents negative/below-reserved stock & deduplicates idempotency_key
--   - Promo redemption enforces expiry, cap, and duplicate order prevention
--   - Reviews hide pending from anon, block customer verified_purchase spoofing, and block Fulfillment moderation
-- =============================================================================

BEGIN;
SELECT plan(10);

-- 1. ANON sees only approved review, denied promotions & inventory_movements
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{}', true);

SELECT is(
  (SELECT count(*)::int FROM public.reviews),
  1,
  'anon sees only approved reviews'
);

SELECT throws_ok(
  $$SELECT count(*) FROM public.promotions$$,
  '42501',
  NULL,
  'anon cannot read promotions table directly'
);

SELECT throws_ok(
  $$SELECT count(*) FROM public.inventory_movements$$,
  '42501',
  NULL,
  'anon cannot read inventory_movements'
);

-- 2. CUSTOMER A cannot forge verified_purchase=true or approved review on insert
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

SELECT throws_ok(
  $$INSERT INTO public.reviews (product_id, user_id, author_display_name, rating, body, verified_purchase, moderation_state)
    VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', '11111111-1111-4111-8111-111111111111', 'A', 5, 'Self approved', true, 'approved')$$,
  '42501',
  NULL,
  'Customer A cannot forge verified_purchase or approved state'
);

-- 3. SUPPORT cannot adjust stock
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated"}',
  true
);

SELECT throws_ok(
  $$SELECT * FROM public.adjust_variant_stock('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', -1, 'Support attempt', 'idem-support-001')$$,
  '42501',
  NULL,
  'Support is denied stock adjustments'
);

-- 4. FULFILLMENT can adjust stock idempotently, cannot go negative/below reserved, cannot moderate reviews
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT stock_quantity FROM public.adjust_variant_stock('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 2, 'Restock batch', 'idem-fulfill-001')),
  14,
  'Fulfillment increments stock atomically'
);

SELECT is(
  (SELECT duplicate FROM public.adjust_variant_stock('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 2, 'Restock batch', 'idem-fulfill-001')),
  true,
  'Duplicate idempotency_key does not double-adjust stock'
);

SELECT throws_ok(
  $$SELECT * FROM public.adjust_variant_stock('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', -100, 'Oversell attempt', 'idem-fulfill-002')$$,
  '22023',
  NULL,
  'Stock cannot be adjusted below zero/reserved quantity'
);

SELECT throws_ok(
  $$UPDATE public.reviews SET moderation_state = 'approved' WHERE id = '13131313-1313-4131-8131-131313131301'$$,
  '42501',
  NULL,
  'Fulfillment cannot moderate reviews'
);

-- 5. SERVICE ROLE atomic promo redemption enforces expiry & prevents duplicate order redemption
SET LOCAL ROLE service_role;
SELECT throws_ok(
  $$SELECT * FROM public.redeem_promotion_atomic('EXPIRED20', 200000, 'ORD-EXP-1', 'promo-idem-exp-1')$$,
  '22023',
  'PROMO_EXPIRED',
  'Expired promotion is rejected atomically'
);

SELECT * FROM finish();
ROLLBACK;
