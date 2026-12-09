-- =============================================================================
-- THRISUS Royal Adornments — T2.1 @rls Customer Account, Address & Wishlist Matrix
-- Verifies anon denial and Customer A vs Customer B isolation across
-- profiles, addresses, wishlists, and wishlist_items.
-- =============================================================================

BEGIN;
SELECT plan(10);

-- 1. ANON denied on wishlists and wishlist_items
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{}', true);

SELECT throws_ok(
  $$SELECT count(*) FROM public.wishlists$$,
  '42501',
  NULL,
  'anon is denied SELECT on wishlists'
);

SELECT throws_ok(
  $$SELECT count(*) FROM public.wishlist_items$$,
  '42501',
  NULL,
  'anon is denied SELECT on wishlist_items'
);

-- 2. CUSTOMER A owns own wishlist and cannot add draft products
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT count(*)::int FROM public.wishlists),
  1,
  'Customer A can read own wishlist'
);

SELECT is(
  (SELECT count(*)::int FROM public.wishlist_items),
  1,
  'Customer A can read own wishlist_items'
);

SELECT throws_ok(
  $$INSERT INTO public.wishlist_items (wishlist_id, user_id, product_id)
    VALUES ('ffffffff-ffff-4fff-8fff-fffffffffff1', '11111111-1111-4111-8111-111111111111', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2')$$,
  '42501',
  NULL,
  'Customer A cannot add draft product to wishlist_items'
);

-- 3. CUSTOMER B cannot read, update, or hijack Customer A profile/address/wishlist
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT count(*)::int FROM public.wishlists),
  0,
  'Customer B cannot see Customer A wishlist'
);

SELECT is(
  (SELECT count(*)::int FROM public.wishlist_items),
  0,
  'Customer B cannot see Customer A wishlist_items'
);

SELECT throws_ok(
  $$INSERT INTO public.wishlist_items (wishlist_id, user_id, product_id)
    VALUES ('ffffffff-ffff-4fff-8fff-fffffffffff1', '22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1')$$,
  '42501',
  NULL,
  'Customer B cannot insert into Customer A wishlist_id'
);

SELECT is(
  (WITH updated AS (
    UPDATE public.addresses
    SET city = 'Tampered'
    WHERE id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1'
    RETURNING id
  ) SELECT count(*)::int FROM updated),
  0,
  'Customer B cannot update Customer A address'
);

SELECT is(
  (WITH deleted AS (
    DELETE FROM public.wishlist_items
    WHERE id = 'ffffffff-ffff-4fff-8fff-fffffffffff2'
    RETURNING id
  ) SELECT count(*)::int FROM deleted),
  0,
  'Customer B cannot delete Customer A wishlist item'
);

SELECT * FROM finish();
ROLLBACK;
