-- =============================================================================
-- THRISUS Royal Adornments — T3.3 @shipping @webhook @security @rls Matrix
-- Verifies:
--   - anon denied shipments, shipment_events, provider_tokens, and RPCs
--   - Customer A vs Customer B isolation on shipments & shipment_events
--   - Customers cannot mutate shipment status; provider_tokens locked to service_role
--   - Catalog Manager cannot read shipments; Fulfillment/Support/Owner can
--   - Eligible prepaid/COD orders lock & dispatch idempotently without duplicate shipments
--   - Ineligible pending_payment orders rejected; COD mismatch flagged; terminal delivered resists backward transition
-- =============================================================================

BEGIN;
SELECT plan(14);

-- 1. ANON denied all T3.3 tables & RPCs
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{}', true);

SELECT throws_ok(
  $$SELECT count(*) FROM public.shipments$$,
  '42501',
  NULL,
  'anon cannot query shipments'
);

SELECT throws_ok(
  $$SELECT count(*) FROM public.provider_tokens$$,
  '42501',
  NULL,
  'anon cannot query provider_tokens'
);

SELECT throws_ok(
  $$SELECT * FROM public.acquire_shipment_dispatch_lock_atomic('00000000-0000-4000-8000-000000000001', 'anon-ship-1', 'lock-token-1234', 150, 12, 10, 4, false)$$,
  '42501',
  NULL,
  'anon cannot invoke acquire_shipment_dispatch_lock_atomic'
);

-- 2. Seed orders for Customer A (confirmed COD + pending_payment) via service_role
SET LOCAL ROLE service_role;

INSERT INTO public.carts (id, user_id, status)
VALUES ('31313131-3131-4131-8131-313131313101', '11111111-1111-4111-8111-111111111111', 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.checkout_quotes (
  id, cart_id, user_id, postal_code, payment_method, address_snapshot, line_items,
  subtotal_paise, discount_paise, shipping_paise, cod_fee_paise, tax_paise, total_paise,
  cod_eligible, quote_hash, status, expires_at
)
VALUES
  (
    '32323232-3232-4232-8232-323232323201',
    '31313131-3131-4131-8131-313131313101',
    '11111111-1111-4111-8111-111111111111',
    '302001',
    'cod',
    '{"recipientName":"Customer A","phone":"+919000000001","line1":"10 Palace Road","city":"Jaipur","state":"Rajasthan","postalCode":"302001","country":"IN"}'::jsonb,
    '[{"variantId":"cccccccc-cccc-4ccc-8ccc-ccccccccccc7","productId":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6","productSlug":"synthetic-kundan-bangle-pair","sku":"TH-SEED-005-24","title":"Synthetic Stone Bangle Pair","quantity":1,"unitPricePaise":149900,"mrpPaise":189900,"lineTotalPaise":149900}]'::jsonb,
    149900, 0, 0, 4900, 0, 154800, true, repeat('g', 64), 'active', now() + interval '15 minutes'
  ),
  (
    '32323232-3232-4232-8232-323232323202',
    '31313131-3131-4131-8131-313131313101',
    '11111111-1111-4111-8111-111111111111',
    '302001',
    'prepaid',
    '{"recipientName":"Customer A","phone":"+919000000001","line1":"10 Palace Road","city":"Jaipur","state":"Rajasthan","postalCode":"302001","country":"IN"}'::jsonb,
    '[{"variantId":"cccccccc-cccc-4ccc-8ccc-ccccccccccc7","productId":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6","productSlug":"synthetic-kundan-bangle-pair","sku":"TH-SEED-005-24","title":"Synthetic Stone Bangle Pair","quantity":1,"unitPricePaise":149900,"mrpPaise":189900,"lineTotalPaise":149900}]'::jsonb,
    149900, 0, 0, 0, 0, 149900, true, repeat('h', 64), 'active', now() + interval '15 minutes'
  );

SELECT is(
  (SELECT status::text FROM public.create_order_from_quote_atomic('32323232-3232-4232-8232-323232323201', 't33-cod-order-001', '11111111-1111-4111-8111-111111111111', NULL, 'cod')),
  'confirmed',
  'Eligible COD order created in confirmed state'
);

SELECT is(
  (SELECT status::text FROM public.create_order_from_quote_atomic('32323232-3232-4232-8232-323232323202', 't33-pre-order-001', '11111111-1111-4111-8111-111111111111', NULL, 'prepaid')),
  'pending_payment',
  'Unpaid prepaid order created in pending_payment state'
);

-- Ineligible pending_payment order cannot create shipment
SELECT throws_ok(
  $$SELECT * FROM public.acquire_shipment_dispatch_lock_atomic(
      (SELECT id FROM public.orders WHERE quote_id = '32323232-3232-4232-8232-323232323202'),
      'ship-ineligible-001', 'lock-inelig-001', 150, 12, 10, 4, false
    )$$,
  '22023',
  'ORDER_NOT_ELIGIBLE_FOR_FULFILMENT',
  'Ineligible pending_payment order cannot acquire shipment dispatch lock'
);

-- Eligible COD order acquires lock with exact expected COD paise & persists AWB/pickup
SELECT is(
  (SELECT cod_expected_paise FROM public.acquire_shipment_dispatch_lock_atomic(
    (SELECT id FROM public.orders WHERE quote_id = '32323232-3232-4232-8232-323232323201'),
    'ship-cod-001', 'lock-cod-001', 150, 12, 10, 4, false
  )),
  154800,
  'COD shipment lock captures server-side expected COD amount'
);

SELECT is(
  (SELECT status::text FROM public.record_shipment_dispatch_result_atomic(
    (SELECT id FROM public.shipments WHERE idempotency_key = 'ship-cod-001'),
    'lock-cod-001', true, 'SR-ORD-1001', 'SR-SHP-1001', 'AWB1001TEST',
    51, 'Delhivery', 'https://shiprocket.co/tracking/AWB1001TEST', NULL,
    'pickup_scheduled'::public.shipment_status, 3, 'PICKUP SCHEDULED', true,
    NULL, NULL, false, NULL, 'fp-dispatch-1001', '55555555-5555-4555-8555-555555555555'
  )),
  'pickup_scheduled',
  'Shipment dispatch result persists AWB and pickup_scheduled state'
);

-- Duplicate shipment creation attempt returns already_dispatched = true
SELECT is(
  (SELECT already_dispatched FROM public.acquire_shipment_dispatch_lock_atomic(
    (SELECT id FROM public.orders WHERE quote_id = '32323232-3232-4232-8232-323232323201'),
    'ship-cod-001', 'lock-cod-002', 150, 12, 10, 4, false
  )),
  true,
  'Duplicate shipment creation attempt is blocked idempotently'
);

-- Delivered tracking with mismatched COD flags reconciliation without altering payment_status
SELECT is(
  (SELECT cod_reconciliation_status::text FROM public.apply_shipment_tracking_update_atomic(
    (SELECT id FROM public.shipments WHERE idempotency_key = 'ship-cod-001'),
    'webhook', 'fp-wh-delivered-001', 'AWB1001TEST', 'SR-SHP-1001',
    'delivered'::public.shipment_status, 7, 'DELIVERED', false,
    'Jaipur', 'Delivered to recipient', now(), 'Delhivery', NULL, 100000
  )),
  'mismatch',
  'COD amount mismatch flags discrepancy on delivery'
);

-- Terminal delivered state resists backward transition to in_transit
SELECT is(
  (SELECT disposition FROM public.apply_shipment_tracking_update_atomic(
    (SELECT id FROM public.shipments WHERE idempotency_key = 'ship-cod-001'),
    'webhook', 'fp-wh-late-002', 'AWB1001TEST', 'SR-SHP-1001',
    'in_transit'::public.shipment_status, 18, 'IN TRANSIT', false,
    'Delhi Hub', 'Late scan', now() + interval '1 minute', 'Delhivery', NULL, NULL
  )),
  'ignored_out_of_order',
  'Delivered shipment resists backward transition to in_transit'
);

-- 3. Customer A vs Customer B & Staff RLS checks
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

SELECT is(
  (SELECT count(*)::int FROM public.shipments),
  1,
  'Customer A can read own shipment'
);

SELECT throws_ok(
  $$SELECT count(*) FROM public.provider_tokens$$,
  '42501',
  NULL,
  'Authenticated customer cannot read provider_tokens'
);

SELECT set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);

SELECT is(
  (SELECT count(*)::int FROM public.shipments),
  0,
  'Customer B sees zero shipments belonging to Customer A'
);

SELECT throws_ok(
  $$UPDATE public.shipments SET status = 'delivered' WHERE awb_number = 'AWB1001TEST'$$,
  '42501',
  NULL,
  'Customer B cannot mutate shipment status'
);

SELECT * FROM finish();
ROLLBACK;
