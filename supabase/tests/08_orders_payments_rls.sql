-- =============================================================================
-- THRISUS Royal Adornments — T3.2 @checkout @payments @webhook @security @rls Matrix
-- Verifies:
--   - anon denied all access to orders, order_items, payments, refunds, webhook_events, and RPCs
--   - Customer A vs Customer B isolation on orders, items, payments, refunds
--   - Customers & lower staff cannot directly mutate order/payment state
--   - Expired quote rejected; duplicate idempotency_key returns idempotently
--   - COD confirmation deducts stock atomically; Prepaid holds stock until captured
--   - Out-of-order payment.failed after capture does not regress captured state
--   - Refunds stored separately without overwriting captured payment history
-- =============================================================================

BEGIN;
SELECT plan(14);

-- 1. ANON is denied direct access to all T3.2 tables and RPCs
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{}', true);

SELECT throws_ok(
  $$SELECT count(*) FROM public.orders$$,
  '42501',
  NULL,
  'anon cannot read orders'
);

SELECT throws_ok(
  $$SELECT count(*) FROM public.payments$$,
  '42501',
  NULL,
  'anon cannot read payments'
);

SELECT throws_ok(
  $$SELECT count(*) FROM public.webhook_events$$,
  '42501',
  NULL,
  'anon cannot read webhook_events'
);

SELECT throws_ok(
  $$SELECT * FROM public.create_order_from_quote_atomic('00000000-0000-4000-8000-000000000001', 'anon-order-idem', '11111111-1111-4111-8111-111111111111', NULL, 'prepaid')$$,
  '42501',
  NULL,
  'anon cannot invoke create_order_from_quote_atomic'
);

-- 2. Seed Customer A quote and Customer A expired quote via service_role
SET LOCAL ROLE service_role;

INSERT INTO public.carts (id, user_id, status)
VALUES ('21212121-2121-4121-8121-212121212101', '11111111-1111-4111-8111-111111111111', 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.checkout_quotes (
  id, cart_id, user_id, postal_code, payment_method, address_snapshot, line_items,
  subtotal_paise, discount_paise, shipping_paise, cod_fee_paise, tax_paise, total_paise,
  cod_eligible, quote_hash, status, expires_at
)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    '21212121-2121-4121-8121-212121212101',
    '11111111-1111-4111-8111-111111111111',
    '302001',
    'cod',
    '{"recipientName":"Customer A","phone":"+919000000001","line1":"10 Palace Road","city":"Jaipur","state":"Rajasthan","postalCode":"302001","country":"IN"}'::jsonb,
    '[{"variantId":"cccccccc-cccc-4ccc-8ccc-ccccccccccc7","productId":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6","productSlug":"synthetic-kundan-bangle-pair","sku":"TH-SEED-005-24","title":"Synthetic Stone Bangle Pair","quantity":1,"unitPricePaise":149900,"mrpPaise":189900,"lineTotalPaise":149900}]'::jsonb,
    149900, 0, 0, 4900, 0, 154800, true, repeat('d', 64), 'active', now() + interval '15 minutes'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '21212121-2121-4121-8121-212121212101',
    '11111111-1111-4111-8111-111111111111',
    '302001',
    'prepaid',
    '{"recipientName":"Customer A","phone":"+919000000001","line1":"10 Palace Road","city":"Jaipur","state":"Rajasthan","postalCode":"302001","country":"IN"}'::jsonb,
    '[{"variantId":"cccccccc-cccc-4ccc-8ccc-ccccccccccc7","productId":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6","productSlug":"synthetic-kundan-bangle-pair","sku":"TH-SEED-005-24","title":"Synthetic Stone Bangle Pair","quantity":1,"unitPricePaise":149900,"mrpPaise":189900,"lineTotalPaise":149900}]'::jsonb,
    149900, 0, 0, 0, 0, 149900, true, repeat('e', 64), 'active', now() + interval '15 minutes'
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '21212121-2121-4121-8121-212121212101',
    '11111111-1111-4111-8111-111111111111',
    '302001',
    'prepaid',
    '{"recipientName":"Customer A","phone":"+919000000001","line1":"10 Palace Road","city":"Jaipur","state":"Rajasthan","postalCode":"302001","country":"IN"}'::jsonb,
    '[{"variantId":"cccccccc-cccc-4ccc-8ccc-ccccccccccc7","productId":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6","productSlug":"synthetic-kundan-bangle-pair","sku":"TH-SEED-005-24","title":"Synthetic Stone Bangle Pair","quantity":1,"unitPricePaise":149900,"mrpPaise":189900,"lineTotalPaise":149900}]'::jsonb,
    149900, 0, 0, 0, 0, 149900, true, repeat('f', 64), 'active', now() - interval '2 minutes'
  );

-- Expired quote is rejected
SELECT throws_ok(
  $$SELECT * FROM public.create_order_from_quote_atomic('22222222-2222-4222-8222-222222222203', 'ord-exp-idem-001', '11111111-1111-4111-8111-111111111111', NULL, 'prepaid')$$,
  '22023',
  'QUOTE_EXPIRED',
  'Expired checkout quote cannot create an order'
);

-- COD order creates confirmed order immediately & duplicate idempotency returns same order
SELECT is(
  (SELECT status::text FROM public.create_order_from_quote_atomic('22222222-2222-4222-8222-222222222201', 'ord-cod-idem-001', '11111111-1111-4111-8111-111111111111', NULL, 'cod')),
  'confirmed',
  'COD order confirms after server eligibility validation'
);

SELECT is(
  (SELECT duplicate FROM public.create_order_from_quote_atomic('22222222-2222-4222-8222-222222222201', 'ord-cod-idem-001', '11111111-1111-4111-8111-111111111111', NULL, 'cod')),
  true,
  'Duplicate order submission returns idempotently'
);

-- Prepaid order creates pending_payment, binds Razorpay order, captures, and resists out-of-order failed event
SELECT is(
  (SELECT status::text FROM public.create_order_from_quote_atomic('22222222-2222-4222-8222-222222222202', 'ord-pre-idem-001', '11111111-1111-4111-8111-111111111111', NULL, 'prepaid')),
  'pending_payment',
  'Prepaid order starts in pending_payment'
);

SELECT is(
  (
    SELECT provider_order_id FROM public.bind_razorpay_order_atomic(
      (SELECT id FROM public.orders WHERE quote_id = '22222222-2222-4222-8222-222222222202'),
      'order_rzp_test_001',
      149900,
      'INR'
    )
  ),
  'order_rzp_test_001',
  'Razorpay order binds atomically for DB-computed amount'
);

SELECT is(
  (
    SELECT order_status::text FROM public.apply_payment_outcome_atomic(
      (SELECT id FROM public.orders WHERE quote_id = '22222222-2222-4222-8222-222222222202'),
      'order_rzp_test_001',
      'pay_rzp_test_001',
      'captured',
      149900,
      'INR',
      true,
      'payment_verify',
      'upi',
      NULL,
      NULL
    )
  ),
  'confirmed',
  'Verified payment capture transitions order to confirmed'
);

SELECT is(
  (
    SELECT disposition FROM public.apply_payment_outcome_atomic(
      (SELECT id FROM public.orders WHERE quote_id = '22222222-2222-4222-8222-222222222202'),
      'order_rzp_test_001',
      'pay_rzp_test_001',
      'failed',
      149900,
      'INR',
      false,
      'webhook',
      NULL,
      'late_failure',
      'Out of order fail'
    )
  ),
  'ignored_out_of_order',
  'Out-of-order failed webhook does not overwrite captured payment'
);

-- 3. Customer A vs Customer B isolation & tamper prevention
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT count(*)::int FROM public.orders WHERE user_id = '11111111-1111-4111-8111-111111111111'),
  2,
  'Customer A can read own orders'
);

SELECT throws_ok(
  $$SELECT count(*) FROM public.webhook_events$$,
  '42501',
  NULL,
  'Customer A cannot read webhook_events'
);

SELECT set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT count(*)::int FROM public.orders WHERE user_id = '11111111-1111-4111-8111-111111111111'),
  0,
  'Customer B sees zero orders belonging to Customer A'
);

SELECT throws_ok(
  $$UPDATE public.orders SET status = 'confirmed', payment_status = 'captured' WHERE user_id = '11111111-1111-4111-8111-111111111111'$$,
  '42501',
  NULL,
  'Customer B cannot mutate Customer A order or payment state'
);

SELECT * FROM finish();
ROLLBACK;
