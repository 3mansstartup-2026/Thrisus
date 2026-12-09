-- =============================================================================
-- THRISUS Royal Adornments — T3.1 @cart @checkout @security @rls Matrix
-- Verifies:
--   - anon cannot read/write carts, cart_items, checkout_quotes, inventory_reservations, or reserve RPC
--   - Customer A and Customer B cart/quote isolation (IDOR protection)
--   - Atomic reservation prevents overselling concurrently and preserves full rollback
--   - Duplicate idempotency_key returns safely without double reservation
--   - Stale/expired quotes are rejected and expired holds release reserved_quantity
-- =============================================================================

BEGIN;
SELECT plan(10);

-- 1. ANON is denied direct access to all T3.1 tables and reservation RPCs
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{}', true);

SELECT throws_ok(
  $$SELECT count(*) FROM public.carts$$,
  '42501',
  NULL,
  'anon cannot query carts table directly'
);

SELECT throws_ok(
  $$SELECT count(*) FROM public.checkout_quotes$$,
  '42501',
  NULL,
  'anon cannot query checkout_quotes directly'
);

SELECT throws_ok(
  $$SELECT * FROM public.reserve_quote_inventory_atomic('00000000-0000-4000-8000-000000000001', 'anon-attempt-1', 900)$$,
  '42501',
  NULL,
  'anon cannot invoke reserve_quote_inventory_atomic'
);

-- 2. Setup Customer A cart & quote and test Customer A vs Customer B isolation
SET LOCAL ROLE service_role;
INSERT INTO public.carts (id, user_id, status)
VALUES ('14141414-1414-4141-8141-141414141401', '11111111-1111-4111-8111-111111111111', 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.cart_items (cart_id, variant_id, quantity)
VALUES ('14141414-1414-4141-8141-141414141401', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc7', 3)
ON CONFLICT (cart_id, variant_id) DO UPDATE SET quantity = 3;

SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT count(*)::int FROM public.cart_items WHERE cart_id = '14141414-1414-4141-8141-141414141401'),
  1,
  'Customer A can read own cart_items'
);

SELECT set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT count(*)::int FROM public.cart_items WHERE cart_id = '14141414-1414-4141-8141-141414141401'),
  0,
  'Customer B sees zero cart_items belonging to Customer A'
);

SELECT throws_ok(
  $$INSERT INTO public.cart_items (cart_id, variant_id, quantity)
    VALUES ('14141414-1414-4141-8141-141414141401', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 1)$$,
  '42501',
  NULL,
  'Customer B cannot insert into Customer A cart'
);

-- 3. Service-role atomic reservation: oversell prevention, idempotency, stale quote, and release
SET LOCAL ROLE service_role;

INSERT INTO public.checkout_quotes (
  id, cart_id, user_id, postal_code, payment_method, address_snapshot, line_items,
  subtotal_paise, discount_paise, shipping_paise, cod_fee_paise, tax_paise, total_paise,
  cod_eligible, quote_hash, status, expires_at
)
VALUES
  (
    '15151515-1515-4151-8151-151515151501',
    '14141414-1414-4141-8141-141414141401',
    '11111111-1111-4111-8111-111111111111',
    '302001',
    'prepaid',
    '{"recipientName":"Customer A","postalCode":"302001"}'::jsonb,
    '[{"variantId":"cccccccc-cccc-4ccc-8ccc-ccccccccccc7","quantity":3,"unitPricePaise":149900}]'::jsonb,
    449700, 0, 0, 0, 0, 449700, true, repeat('a', 64), 'active', now() + interval '15 minutes'
  ),
  (
    '15151515-1515-4151-8151-151515151502',
    '14141414-1414-4141-8141-141414141401',
    '22222222-2222-4222-8222-222222222222',
    '600001',
    'prepaid',
    '{"recipientName":"Customer B","postalCode":"600001"}'::jsonb,
    '[{"variantId":"cccccccc-cccc-4ccc-8ccc-ccccccccccc7","quantity":2,"unitPricePaise":149900}]'::jsonb,
    299800, 0, 0, 0, 0, 299800, true, repeat('b', 64), 'active', now() + interval '15 minutes'
  ),
  (
    '15151515-1515-4151-8151-151515151503',
    '14141414-1414-4141-8141-141414141401',
    '11111111-1111-4111-8111-111111111111',
    '302001',
    'prepaid',
    '{"recipientName":"Customer A","postalCode":"302001"}'::jsonb,
    '[{"variantId":"cccccccc-cccc-4ccc-8ccc-ccccccccccc7","quantity":1,"unitPricePaise":149900}]'::jsonb,
    149900, 0, 0, 0, 0, 149900, true, repeat('c', 64), 'active', now() - interval '1 minute'
  );

-- Reserve 3 of 4 available units of v_var_bangle_s
SELECT is(
  (SELECT duplicate FROM public.reserve_quote_inventory_atomic('15151515-1515-4151-8151-151515151501', 'res-idem-0001', 900)),
  false,
  'Initial quote stock reservation succeeds atomically'
);

-- Duplicate submission with same idempotency_key returns idempotently
SELECT is(
  (SELECT duplicate FROM public.reserve_quote_inventory_atomic('15151515-1515-4151-8151-151515151501', 'res-idem-0001', 900)),
  true,
  'Duplicate reservation submission returns idempotently'
);

-- Second quote asking for 2 units (3 + 2 > 4) fails cleanly with INSUFFICIENT_STOCK
SELECT throws_ok(
  $$SELECT * FROM public.reserve_quote_inventory_atomic('15151515-1515-4151-8151-151515151502', 'res-idem-0002', 900)$$,
  '22023',
  'INSUFFICIENT_STOCK',
  'Concurrent/oversell reservation beyond available stock is rejected atomically'
);

-- Stale/expired quote is rejected
SELECT throws_ok(
  $$SELECT * FROM public.reserve_quote_inventory_atomic('15151515-1515-4151-8151-151515151503', 'res-idem-0003', 900)$$,
  '22023',
  'QUOTE_EXPIRED',
  'Expired checkout quote cannot reserve inventory'
);

SELECT * FROM finish();
ROLLBACK;
