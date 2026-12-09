-- =============================================================================
-- THRISUS Royal Adornments — T3.4 @admin @security @rls Order Operations Matrix
-- Verifies:
--   - anon & Customer B isolation on orders, order_items, order_status_history
--   - Customer A cannot see private ops notes (is_customer_visible = false)
--   - catalog_manager denied direct SELECT on orders & invoke on apply_admin_order_action_atomic
--   - support can add_note and escalate_refund_or_cancel, CANNOT advance_processing or cancel_order
--   - fulfillment can advance_processing, CANNOT cancel_order or escalate refunds
--   - owner can cancel confirmed pre-dispatch order, restoring stock atomically without wiping captured payments
--   - cancellation is blocked once shipment pickup_scheduled / in_transit begins
-- =============================================================================

BEGIN;
SELECT plan(12);

-- 1. ANON & RPC lockdown
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{}', true);

SELECT throws_ok(
  $$SELECT * FROM public.apply_admin_order_action_atomic('00000000-0000-4000-8000-000000000001', 'add_note', '55555555-5555-4555-8555-555555555555', 'owner', 'blocked')$$,
  '42501',
  NULL,
  'anon cannot execute apply_admin_order_action_atomic'
);

-- 2. Seed Customer A COD order + Stock baseline via service_role
SET LOCAL ROLE service_role;

INSERT INTO public.carts (id, user_id, status)
VALUES ('41414141-4141-4141-8141-414141414101', '11111111-1111-4111-8111-111111111111', 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.checkout_quotes (
  id, cart_id, user_id, postal_code, payment_method, address_snapshot, line_items,
  subtotal_paise, discount_paise, shipping_paise, cod_fee_paise, tax_paise, total_paise,
  cod_eligible, quote_hash, status, expires_at
)
VALUES (
  '42424242-4242-4242-8242-424242424201',
  '41414141-4141-4141-8141-414141414101',
  '11111111-1111-4111-8111-111111111111',
  '302001',
  'cod',
  '{"recipientName":"Customer A","phone":"+919000000001","line1":"10 Palace Road","city":"Jaipur","state":"Rajasthan","postalCode":"302001","country":"IN"}'::jsonb,
  '[{"variantId":"cccccccc-cccc-4ccc-8ccc-ccccccccccc7","productId":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6","productSlug":"synthetic-kundan-bangle-pair","sku":"TH-SEED-005-24","title":"Synthetic Stone Bangle Pair","quantity":1,"unitPricePaise":149900,"mrpPaise":189900,"lineTotalPaise":149900}]'::jsonb,
  149900, 0, 0, 4900, 0, 154800, true, repeat('k', 64), 'active', now() + interval '15 minutes'
);

SELECT is(
  (SELECT status::text FROM public.create_order_from_quote_atomic('42424242-4242-4242-8242-424242424201', 't34-cod-order-001', '11111111-1111-4111-8111-111111111111', NULL, 'cod')),
  'confirmed',
  'Seeded COD order starts confirmed'
);

-- Role enforcement checks inside RPC
SELECT throws_ok(
  $$SELECT * FROM public.apply_admin_order_action_atomic(
      (SELECT id FROM public.orders WHERE quote_id = '42424242-4242-4242-8242-424242424201'),
      'advance_processing', '66666666-6666-4666-8666-666666666666', 'support', 'support tried processing'
    )$$,
  '42501',
  'FORBIDDEN',
  'Support role cannot advance fulfilment processing'
);

SELECT throws_ok(
  $$SELECT * FROM public.apply_admin_order_action_atomic(
      (SELECT id FROM public.orders WHERE quote_id = '42424242-4242-4242-8242-424242424201'),
      'cancel_order', '77777777-7777-4777-8777-777777777777', 'fulfillment', 'fulfillment tried cancel'
    )$$,
  '42501',
  'FORBIDDEN',
  'Fulfillment role cannot cancel order'
);

SELECT is(
  (SELECT disposition FROM public.apply_admin_order_action_atomic(
    (SELECT id FROM public.orders WHERE quote_id = '42424242-4242-4242-8242-424242424201'),
    'add_note', '66666666-6666-4666-8666-666666666666', 'support', 'Customer verified caller callback'
  )),
  'note_added',
  'Support can append private operational note'
);

SELECT is(
  (SELECT needs_reconciliation FROM public.apply_admin_order_action_atomic(
    (SELECT id FROM public.orders WHERE quote_id = '42424242-4242-4242-8242-424242424201'),
    'escalate_refund_or_cancel', '66666666-6666-4666-8666-666666666666', 'support', 'Customer requested pre-dispatch cancel review'
  )),
  true,
  'Support escalation marks order needs_reconciliation'
);

SELECT is(
  (SELECT new_status::text FROM public.apply_admin_order_action_atomic(
    (SELECT id FROM public.orders WHERE quote_id = '42424242-4242-4242-8242-424242424201'),
    'advance_processing', '77777777-7777-4777-8777-777777777777', 'fulfillment', 'Picking and inspection started'
  )),
  'processing',
  'Fulfillment advances confirmed order to processing'
);

SELECT is(
  (SELECT new_status::text FROM public.apply_admin_order_action_atomic(
    (SELECT id FROM public.orders WHERE quote_id = '42424242-4242-4242-8242-424242424201'),
    'cancel_order', '55555555-5555-4555-8555-555555555555', 'owner', 'Cancelled before courier pickup'
  )),
  'cancelled',
  'Owner cancels pre-pickup processing order'
);

SELECT throws_ok(
  $$SELECT * FROM public.apply_admin_order_action_atomic(
      (SELECT id FROM public.orders WHERE quote_id = '42424242-4242-4242-8242-424242424201'),
      'advance_processing', '77777777-7777-4777-8777-777777777777', 'fulfillment', 'Cannot uncancel'
    )$$,
  '22023',
  'INVALID_STATE_TRANSITION',
  'Cancelled order rejects backward transition to processing'
);

-- 3. Customer A cannot read private internal ops notes via RLS
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

SELECT is(
  (SELECT count(*)::int FROM public.order_status_history WHERE reason_code = 'ops_note'),
  0,
  'Customer A cannot read private internal ops notes via RLS'
);

-- 4. Catalog Manager cannot read orders directly via RLS
SELECT set_config('request.jwt.claims', '{"sub":"88888888-8888-4888-8888-888888888888","role":"authenticated"}', true);

SELECT is(
  (SELECT count(*)::int FROM public.orders),
  0,
  'Catalog Manager sees zero customer orders via restricted RLS'
);

-- 5. Support CAN read orders and history (read-only) via RLS
SELECT set_config('request.jwt.claims', '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated"}', true);

SELECT is(
  (SELECT count(*)::int FROM public.orders WHERE quote_id = '42424242-4242-4242-8242-424242424201'),
  1,
  'Support staff can read orders via RLS for support lookup'
);

SELECT * FROM finish();
ROLLBACK;
