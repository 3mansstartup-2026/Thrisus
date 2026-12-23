-- =============================================================================
-- THRISUS Royal Adornments — Fix ambiguous PL/pgSQL column references (42702)
-- Forward migration (does not modify deployed 20270105000001).
-- Fixes:
--   1. public.create_order_from_quote_atomic: qualify carts.status in WHERE
--      (was colliding with RETURNS TABLE column `status`).
--   2. public.apply_payment_outcome_atomic: qualify orders.payment_status in
--      WHERE (was colliding with RETURNS TABLE column `payment_status`).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.create_order_from_quote_atomic(
  p_quote_id uuid,
  p_idempotency_key text,
  p_user_id uuid DEFAULT NULL,
  p_guest_token_hash text DEFAULT NULL,
  p_payment_method text DEFAULT NULL
)
RETURNS TABLE (
  order_id uuid,
  order_number text,
  status public.order_status,
  payment_status public.payment_status,
  payment_method public.order_payment_method,
  total_paise integer,
  currency text,
  duplicate boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_idem_key text := trim(COALESCE(p_idempotency_key, ''));
  v_existing public.orders%ROWTYPE;
  v_quote public.checkout_quotes%ROWTYPE;
  v_item record;
  v_inv public.product_inventory%ROWTYPE;
  v_existing_res public.inventory_reservations%ROWTYPE;
  v_variant record;
  v_live_price integer;
  v_subtotal_paise integer := 0;
  v_discount_paise integer := 0;
  v_shipping_paise integer := 0;
  v_cod_fee_paise integer := 0;
  v_total_paise integer := 0;
  v_promo public.promotions%ROWTYPE;
  v_user_redemptions integer := 0;
  v_order_id uuid;
  v_order_number text;
  v_initial_status public.order_status;
  v_payment_method public.order_payment_method;
  v_hold_expires_at timestamptz := now() + interval '30 minutes';
  v_new_stock integer;
  v_item_count integer := 0;
BEGIN
  IF char_length(v_idem_key) < 8 OR char_length(v_idem_key) > 128 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Valid idempotency key is required' USING ERRCODE = '22023';
  END IF;

  IF p_user_id IS NULL AND (p_guest_token_hash IS NULL OR char_length(p_guest_token_hash) <> 64) THEN
    RAISE EXCEPTION 'FORBIDDEN: Caller identity is required' USING ERRCODE = '42501';
  END IF;

  -- Clean up expired holds before validating stock
  PERFORM public.release_expired_inventory_reservations();

  -- Idempotency check (must belong to same caller identity)
  SELECT * INTO v_existing
  FROM public.orders o
  WHERE o.idempotency_key = v_idem_key;

  IF FOUND THEN
    IF NOT (
      (p_user_id IS NOT NULL AND v_existing.user_id = p_user_id)
      OR (p_user_id IS NULL AND p_guest_token_hash IS NOT NULL AND v_existing.guest_token_hash = p_guest_token_hash)
    ) THEN
      RAISE EXCEPTION 'FORBIDDEN: Idempotency key belongs to another customer' USING ERRCODE = '42501';
    END IF;

    RETURN QUERY SELECT
      v_existing.id,
      v_existing.order_number,
      v_existing.status,
      v_existing.payment_status,
      v_existing.payment_method,
      v_existing.total_paise,
      v_existing.currency,
      true;
    RETURN;
  END IF;

  SELECT * INTO v_quote
  FROM public.checkout_quotes cq
  WHERE cq.id = p_quote_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'QUOTE_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    (p_user_id IS NOT NULL AND v_quote.user_id = p_user_id)
    OR (p_user_id IS NULL AND v_quote.user_id IS NULL AND p_guest_token_hash IS NOT NULL AND v_quote.guest_token_hash = p_guest_token_hash)
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN: Quote belongs to another shopper' USING ERRCODE = '42501';
  END IF;

  IF v_quote.status = 'consumed' THEN
    -- Handle duplicate submit against same quote gracefully if caller already has an order on this quote
    SELECT * INTO v_existing FROM public.orders o WHERE o.quote_id = p_quote_id;
    IF FOUND AND v_existing.idempotency_key = v_idem_key THEN
      RETURN QUERY SELECT
        v_existing.id,
        v_existing.order_number,
        v_existing.status,
        v_existing.payment_status,
        v_existing.payment_method,
        v_existing.total_paise,
        v_existing.currency,
        true;
      RETURN;
    END IF;
    RAISE EXCEPTION 'QUOTE_ALREADY_CONSUMED' USING ERRCODE = '22023';
  END IF;

  IF v_quote.status = 'expired' OR v_quote.expires_at <= now() THEN
    RAISE EXCEPTION 'QUOTE_EXPIRED' USING ERRCODE = '22023';
  END IF;

  IF p_payment_method IS NOT NULL AND p_payment_method <> v_quote.payment_method THEN
    RAISE EXCEPTION 'PAYMENT_METHOD_MISMATCH' USING ERRCODE = '22023';
  END IF;

  v_payment_method := v_quote.payment_method::public.order_payment_method;

  -- Revalidate PIN serviceability & COD policy (using approved T3.1 baseline rules)
  IF v_quote.postal_code LIKE '9%' OR v_quote.postal_code !~ '^[1-9][0-9]{5}$' THEN
    RAISE EXCEPTION 'UNSERVICEABLE_PIN' USING ERRCODE = '22023';
  END IF;

  IF v_payment_method = 'cod' THEN
    IF NOT v_quote.cod_eligible
       OR v_quote.postal_code LIKE '744%'
       OR v_quote.postal_code LIKE '68255%'
       OR v_quote.postal_code LIKE '796%'
       OR v_quote.postal_code LIKE '797%'
       OR v_quote.postal_code LIKE '798%' THEN
      RAISE EXCEPTION 'COD_INELIGIBLE' USING ERRCODE = '22023';
    END IF;
  END IF;

  v_order_number := public.generate_thrisus_order_number();
  v_initial_status := CASE WHEN v_payment_method = 'cod' THEN 'confirmed'::public.order_status ELSE 'pending_payment'::public.order_status END;

  -- Deterministic variant lock ordering prevents deadlocks under concurrent orders
  FOR v_item IN
    SELECT x."variantId" AS variant_id, x.quantity, x."unitPricePaise" AS unit_price_paise
    FROM jsonb_to_recordset(v_quote.line_items) AS x(
      "variantId" uuid,
      quantity integer,
      "unitPricePaise" integer
    )
    ORDER BY x."variantId" ASC
  LOOP
    SELECT
      pv.id AS variant_id,
      pv.product_id,
      pv.sku AS variant_sku,
      pv.size_label,
      pv.color_label,
      pv.price_override_paise,
      pv.active AS variant_active,
      p.slug AS product_slug,
      p.title AS product_title,
      p.price_paise AS product_price_paise,
      p.mrp_paise AS product_mrp_paise,
      p.status AS product_status
    INTO v_variant
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE pv.id = v_item.variant_id;

    IF NOT FOUND OR NOT v_variant.variant_active OR v_variant.product_status <> 'active' THEN
      RAISE EXCEPTION 'ITEM_UNAVAILABLE' USING ERRCODE = '22023';
    END IF;

    v_live_price := COALESCE(v_variant.price_override_paise, v_variant.product_price_paise);
    IF v_live_price <> v_item.unit_price_paise THEN
      RAISE EXCEPTION 'PRICE_CHANGED' USING ERRCODE = '22023';
    END IF;

    IF v_item.quantity < 1 OR v_item.quantity > 10 THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Invalid item quantity' USING ERRCODE = '22023';
    END IF;

    v_subtotal_paise := v_subtotal_paise + (v_live_price * v_item.quantity);

    SELECT * INTO v_inv
    FROM public.product_inventory pi
    WHERE pi.variant_id = v_item.variant_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_existing_res
    FROM public.inventory_reservations ir
    WHERE ir.quote_id = p_quote_id
      AND ir.variant_id = v_item.variant_id
    FOR UPDATE;

    IF FOUND AND v_existing_res.status = 'active' AND v_existing_res.expires_at > now() THEN
      IF v_existing_res.quantity <> v_item.quantity THEN
        RAISE EXCEPTION 'STALE_QUOTE' USING ERRCODE = '22023';
      END IF;

      IF v_payment_method = 'cod' THEN
        IF v_inv.stock_quantity < v_item.quantity THEN
          RAISE EXCEPTION 'INSUFFICIENT_STOCK' USING ERRCODE = '22023';
        END IF;
        v_new_stock := v_inv.stock_quantity - v_item.quantity;
        UPDATE public.product_inventory pi
        SET stock_quantity = v_new_stock,
            reserved_quantity = GREATEST(0, pi.reserved_quantity - v_item.quantity)
        WHERE pi.variant_id = v_item.variant_id;

        UPDATE public.inventory_reservations ir
        SET status = 'consumed', released_at = now()
        WHERE ir.id = v_existing_res.id;

        INSERT INTO public.inventory_movements (
          variant_id, delta_quantity, reason, actor_user_id, order_ref, idempotency_key, balance_after
        )
        VALUES (
          v_item.variant_id, -v_item.quantity, 'order_confirmed_cod', p_user_id, v_order_number,
          'ord:' || v_order_number || ':' || v_item.variant_id::text, v_new_stock
        );
      ELSE
        UPDATE public.inventory_reservations ir
        SET expires_at = GREATEST(ir.expires_at, v_hold_expires_at)
        WHERE ir.id = v_existing_res.id;
      END IF;
    ELSE
      IF (v_inv.stock_quantity - v_inv.reserved_quantity) < v_item.quantity THEN
        RAISE EXCEPTION 'INSUFFICIENT_STOCK' USING ERRCODE = '22023';
      END IF;

      IF v_payment_method = 'cod' THEN
        v_new_stock := v_inv.stock_quantity - v_item.quantity;
        UPDATE public.product_inventory pi
        SET stock_quantity = v_new_stock
        WHERE pi.variant_id = v_item.variant_id;

        INSERT INTO public.inventory_reservations (
          quote_id, variant_id, quantity, idempotency_key, status, expires_at, released_at
        )
        VALUES (
          p_quote_id, v_item.variant_id, v_item.quantity, v_idem_key, 'consumed', now(), now()
        )
        ON CONFLICT (quote_id, variant_id) DO UPDATE
          SET status = 'consumed', released_at = now(), idempotency_key = EXCLUDED.idempotency_key;

        INSERT INTO public.inventory_movements (
          variant_id, delta_quantity, reason, actor_user_id, order_ref, idempotency_key, balance_after
        )
        VALUES (
          v_item.variant_id, -v_item.quantity, 'order_confirmed_cod', p_user_id, v_order_number,
          'ord:' || v_order_number || ':' || v_item.variant_id::text, v_new_stock
        );
      ELSE
        UPDATE public.product_inventory pi
        SET reserved_quantity = pi.reserved_quantity + v_item.quantity
        WHERE pi.variant_id = v_item.variant_id;

        INSERT INTO public.inventory_reservations (
          quote_id, variant_id, quantity, idempotency_key, status, expires_at
        )
        VALUES (
          p_quote_id, v_item.variant_id, v_item.quantity, v_idem_key, 'active', v_hold_expires_at
        )
        ON CONFLICT (quote_id, variant_id) DO UPDATE
          SET status = 'active', expires_at = v_hold_expires_at, released_at = NULL, idempotency_key = EXCLUDED.idempotency_key;
      END IF;
    END IF;

    v_item_count := v_item_count + 1;
  END LOOP;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'EMPTY_CART' USING ERRCODE = '22023';
  END IF;

  IF v_subtotal_paise <> v_quote.subtotal_paise THEN
    RAISE EXCEPTION 'PRICE_CHANGED' USING ERRCODE = '22023';
  END IF;

  -- Revalidate & redeem/reserve promo code atomically
  IF v_quote.promo_code IS NOT NULL THEN
    SELECT * INTO v_promo
    FROM public.promotions p
    WHERE p.code = upper(trim(v_quote.promo_code))
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'PROMO_NOT_FOUND' USING ERRCODE = 'P0002';
    END IF;
    IF NOT v_promo.active THEN
      RAISE EXCEPTION 'PROMO_INACTIVE' USING ERRCODE = '22023';
    END IF;
    IF now() < v_promo.starts_at THEN
      RAISE EXCEPTION 'PROMO_NOT_STARTED' USING ERRCODE = '22023';
    END IF;
    IF now() >= v_promo.expires_at THEN
      RAISE EXCEPTION 'PROMO_EXPIRED' USING ERRCODE = '22023';
    END IF;
    IF v_subtotal_paise < v_promo.min_order_paise THEN
      RAISE EXCEPTION 'MIN_ORDER_NOT_MET' USING ERRCODE = '22023';
    END IF;
    IF v_promo.used_count >= v_promo.usage_limit THEN
      RAISE EXCEPTION 'PROMO_CAP_REACHED' USING ERRCODE = '22023';
    END IF;

    IF p_user_id IS NOT NULL THEN
      SELECT count(*)::int INTO v_user_redemptions
      FROM public.promotion_redemptions pr
      WHERE pr.promotion_id = v_promo.id
        AND pr.user_id = p_user_id
        AND pr.status <> 'released';

      IF v_user_redemptions >= v_promo.per_user_limit THEN
        RAISE EXCEPTION 'PROMO_USER_LIMIT_REACHED' USING ERRCODE = '22023';
      END IF;
    END IF;

    IF v_promo.discount_type = 'percent' THEN
      v_discount_paise := FLOOR((v_subtotal_paise::numeric * v_promo.discount_value) / 100)::integer;
    ELSE
      v_discount_paise := v_promo.discount_value;
    END IF;
    v_discount_paise := LEAST(v_discount_paise, v_promo.max_discount_paise, v_subtotal_paise);

    UPDATE public.promotions p
    SET used_count = p.used_count + 1
    WHERE p.id = v_promo.id;

    INSERT INTO public.promotion_redemptions (
      promotion_id, user_id, order_reference, idempotency_key, discount_paise, status
    )
    VALUES (
      v_promo.id,
      p_user_id,
      v_order_number,
      'ord-promo:' || v_order_number,
      v_discount_paise,
      CASE WHEN v_payment_method = 'cod' THEN 'applied' ELSE 'reserved' END
    );
  END IF;

  IF v_discount_paise <> v_quote.discount_paise THEN
    RAISE EXCEPTION 'PRICE_CHANGED' USING ERRCODE = '22023';
  END IF;

  v_shipping_paise := CASE WHEN (v_subtotal_paise - v_discount_paise) >= 149900 THEN 0 ELSE 9900 END;
  IF v_payment_method = 'cod' THEN
    IF ((v_subtotal_paise - v_discount_paise) + v_shipping_paise) < 49900
       OR ((v_subtotal_paise - v_discount_paise) + v_shipping_paise) > 1000000 THEN
      RAISE EXCEPTION 'COD_INELIGIBLE' USING ERRCODE = '22023';
    END IF;
    v_cod_fee_paise := 4900;
  ELSE
    v_cod_fee_paise := 0;
  END IF;

  v_total_paise := (v_subtotal_paise - v_discount_paise) + v_shipping_paise + v_cod_fee_paise;
  IF v_shipping_paise <> v_quote.shipping_paise
     OR v_cod_fee_paise <> v_quote.cod_fee_paise
     OR v_total_paise <> v_quote.total_paise THEN
    RAISE EXCEPTION 'PRICE_CHANGED' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.orders (
    order_number, quote_id, cart_id, user_id, guest_token_hash, idempotency_key,
    payment_method, status, payment_status, currency,
    subtotal_paise, discount_paise, shipping_paise, cod_fee_paise, tax_paise, total_paise,
    promo_code, postal_code, address_snapshot, quote_hash,
    cod_verified_at, confirmed_at
  )
  VALUES (
    v_order_number, p_quote_id, v_quote.cart_id, p_user_id,
    CASE WHEN p_user_id IS NULL THEN p_guest_token_hash ELSE NULL END,
    v_idem_key,
    v_payment_method, v_initial_status, 'unpaid', 'INR',
    v_subtotal_paise, v_discount_paise, v_shipping_paise, v_cod_fee_paise, 0, v_total_paise,
    v_quote.promo_code, v_quote.postal_code, v_quote.address_snapshot, v_quote.quote_hash,
    CASE WHEN v_payment_method = 'cod' THEN now() ELSE NULL END,
    CASE WHEN v_payment_method = 'cod' THEN now() ELSE NULL END
  )
  RETURNING id INTO v_order_id;

  INSERT INTO public.order_items (
    order_id, product_id, variant_id, product_slug, sku, product_title,
    size_label, color_label, unit_price_paise, mrp_paise, quantity, line_total_paise
  )
  SELECT
    v_order_id,
    pv.product_id,
    pv.id,
    p.slug,
    pv.sku,
    p.title,
    pv.size_label,
    pv.color_label,
    COALESCE(pv.price_override_paise, p.price_paise),
    p.mrp_paise,
    x.quantity,
    COALESCE(pv.price_override_paise, p.price_paise) * x.quantity
  FROM jsonb_to_recordset(v_quote.line_items) AS x("variantId" uuid, quantity integer)
  JOIN public.product_variants pv ON pv.id = x."variantId"
  JOIN public.products p ON p.id = pv.product_id;

  INSERT INTO public.order_status_history (
    order_id, from_status, to_status, source, reason_code, note, actor_user_id
  )
  VALUES (
    v_order_id,
    NULL,
    v_initial_status,
    'checkout',
    CASE WHEN v_payment_method = 'cod' THEN 'cod_eligibility_verified' ELSE 'awaiting_razorpay_payment' END,
    CASE WHEN v_payment_method = 'cod' THEN 'Order confirmed for Cash on Delivery.' ELSE 'Order created; awaiting Razorpay payment.' END,
    p_user_id
  );

  IF v_payment_method = 'cod' THEN
    INSERT INTO public.payments (
      order_id, provider, amount_paise, currency, status, attempt_number, signature_verified, payment_method_type
    )
    VALUES (
      v_order_id, 'cod', v_total_paise, 'INR', 'unpaid', 1, false, 'cod'
    );
  END IF;

  UPDATE public.checkout_quotes cq
  SET status = 'consumed'
  WHERE cq.id = p_quote_id;

  IF v_quote.cart_id IS NOT NULL THEN
    -- Qualified alias avoids PL/pgSQL 42702 ambiguity with RETURNS TABLE column `status`
    UPDATE public.carts c
    SET status = 'converted'
    WHERE c.id = v_quote.cart_id
      AND c.status = 'active';
  END IF;

  RETURN QUERY SELECT
    v_order_id,
    v_order_number,
    v_initial_status,
    'unpaid'::public.payment_status,
    v_payment_method,
    v_total_paise,
    'INR'::text,
    false;
END;
$$;

REVOKE ALL ON FUNCTION public.create_order_from_quote_atomic(uuid, text, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_order_from_quote_atomic(uuid, text, uuid, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.apply_payment_outcome_atomic(
  p_order_id uuid,
  p_provider_order_id text,
  p_provider_payment_id text,
  p_outcome text,
  p_amount_paise integer,
  p_currency text,
  p_signature_verified boolean,
  p_source text,
  p_payment_method_type text DEFAULT NULL,
  p_safe_error_code text DEFAULT NULL,
  p_safe_error_message text DEFAULT NULL
)
RETURNS TABLE (
  order_id uuid,
  order_status public.order_status,
  payment_status public.payment_status,
  applied boolean,
  disposition text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_payment public.payments%ROWTYPE;
  v_latest_payment_id uuid;
  v_item record;
  v_inv public.product_inventory%ROWTYPE;
  v_res public.inventory_reservations%ROWTYPE;
  v_all_available boolean := true;
  v_new_stock integer;
  v_promo public.promotions%ROWTYPE;
  v_redemption public.promotion_redemptions%ROWTYPE;
BEGIN
  IF p_outcome NOT IN ('authorized', 'captured', 'failed') THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_OUTCOME' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order
  FROM public.orders o
  WHERE o.id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.payment_method <> 'prepaid' THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_METHOD' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_payment
  FROM public.payments p
  WHERE p.order_id = p_order_id
    AND p.provider_order_id = trim(p_provider_order_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROVIDER_ORDER_MISMATCH' USING ERRCODE = 'P0002';
  END IF;

  IF p_amount_paise <> v_order.total_paise OR p_amount_paise <> v_payment.amount_paise OR p_currency <> v_order.currency THEN
    RAISE EXCEPTION 'PAYMENT_AMOUNT_MISMATCH' USING ERRCODE = '22023';
  END IF;

  -- Never regress already-captured payment
  IF v_payment.status = 'captured' OR v_order.payment_status = 'captured' THEN
    IF p_outcome = 'captured' AND (
      v_payment.provider_payment_id IS NULL
      OR v_payment.provider_payment_id = p_provider_payment_id
    ) THEN
      RETURN QUERY SELECT v_order.id, v_order.status, v_order.payment_status, false, 'already_captured'::text;
      RETURN;
    END IF;

    IF p_outcome IN ('authorized', 'failed') THEN
      RETURN QUERY SELECT v_order.id, v_order.status, v_order.payment_status, false, 'ignored_out_of_order'::text;
      RETURN;
    END IF;

    UPDATE public.orders o
    SET needs_reconciliation = true,
        reconciliation_reason = 'duplicate_or_conflicting_capture_event'
    WHERE o.id = v_order.id;

    RETURN QUERY SELECT v_order.id, v_order.status, v_order.payment_status, false, 'reconciliation_required'::text;
    RETURN;
  END IF;

  IF p_outcome = 'authorized' THEN
    IF v_payment.status IN ('authorized', 'failed') OR v_order.status IN ('cancelled', 'refunded', 'returned') THEN
      RETURN QUERY SELECT v_order.id, v_order.status, v_order.payment_status, false, 'ignored_out_of_order'::text;
      RETURN;
    END IF;

    UPDATE public.payments p
    SET status = 'authorized',
        provider_payment_id = COALESCE(p.provider_payment_id, NULLIF(trim(COALESCE(p_provider_payment_id, '')), '')),
        signature_verified = p.signature_verified OR p_signature_verified,
        payment_method_type = COALESCE(p_payment_method_type, p.payment_method_type),
        authorized_at = COALESCE(p.authorized_at, now())
    WHERE p.id = v_payment.id;

    -- Qualified alias avoids PL/pgSQL 42702 ambiguity with RETURNS TABLE column `payment_status`
    UPDATE public.orders o
    SET payment_status = 'authorized'
    WHERE o.id = v_order.id
      AND o.payment_status = 'unpaid';

    INSERT INTO public.order_status_history (
      order_id, from_status, to_status, source, reason_code, note
    )
    VALUES (
      v_order.id, v_order.status, v_order.status, p_source, 'payment_authorized',
      'Razorpay payment authorized; awaiting capture.'
    );

    RETURN QUERY SELECT v_order.id, v_order.status, 'authorized'::public.payment_status, true, 'authorized'::text;
    RETURN;
  END IF;

  IF p_outcome = 'captured' THEN
    IF p_provider_payment_id IS NULL OR char_length(trim(p_provider_payment_id)) = 0 THEN
      RAISE EXCEPTION 'PAYMENT_ID_REQUIRED' USING ERRCODE = '22023';
    END IF;

    -- Do not auto-confirm orders already cancelled/refunded/returned; flag reconciliation instead
    IF v_order.status IN ('cancelled', 'refunded', 'returned') THEN
      UPDATE public.payments p
      SET status = 'captured',
          provider_payment_id = trim(p_provider_payment_id),
          signature_verified = p.signature_verified OR p_signature_verified,
          payment_method_type = COALESCE(p_payment_method_type, p.payment_method_type),
          captured_at = COALESCE(p.captured_at, now())
      WHERE p.id = v_payment.id;

      UPDATE public.orders o
      SET payment_status = 'captured',
          needs_reconciliation = true,
          reconciliation_reason = 'captured_after_cancelled_or_terminal'
      WHERE o.id = v_order.id;

      RETURN QUERY SELECT v_order.id, v_order.status, 'captured'::public.payment_status, true, 'reconciliation_required'::text;
      RETURN;
    END IF;

    -- Verify/deduct inventory deterministically
    FOR v_item IN
      SELECT oi.variant_id, oi.quantity
      FROM public.order_items oi
      WHERE oi.order_id = v_order.id
      ORDER BY oi.variant_id ASC
    LOOP
      SELECT * INTO v_inv
      FROM public.product_inventory pi
      WHERE pi.variant_id = v_item.variant_id
      FOR UPDATE;

      SELECT * INTO v_res
      FROM public.inventory_reservations ir
      WHERE ir.quote_id = v_order.quote_id
        AND ir.variant_id = v_item.variant_id
      FOR UPDATE;

      IF FOUND AND v_res.status = 'active' THEN
        IF v_inv.stock_quantity < v_item.quantity THEN
          v_all_available := false;
        END IF;
      ELSE
        IF NOT FOUND OR (v_inv.stock_quantity - v_inv.reserved_quantity) < v_item.quantity THEN
          v_all_available := false;
        END IF;
      END IF;
    END LOOP;

    IF NOT v_all_available THEN
      UPDATE public.payments p
      SET status = 'captured',
          provider_payment_id = trim(p_provider_payment_id),
          signature_verified = p.signature_verified OR p_signature_verified,
          payment_method_type = COALESCE(p_payment_method_type, p.payment_method_type),
          captured_at = COALESCE(p.captured_at, now())
      WHERE p.id = v_payment.id;

      UPDATE public.orders o
      SET payment_status = 'captured',
          needs_reconciliation = true,
          reconciliation_reason = 'late_capture_insufficient_stock'
      WHERE o.id = v_order.id;

      INSERT INTO public.order_status_history (
        order_id, from_status, to_status, source, reason_code, note
      )
      VALUES (
        v_order.id, v_order.status, v_order.status, p_source, 'late_capture_stock_shortage',
        'Payment captured after reservation expiry; flagged for manual reconciliation.'
      );

      RETURN QUERY SELECT v_order.id, v_order.status, 'captured'::public.payment_status, true, 'reconciliation_required'::text;
      RETURN;
    END IF;

    -- Consume active holds or deduct available stock atomically
    FOR v_item IN
      SELECT oi.variant_id, oi.quantity
      FROM public.order_items oi
      WHERE oi.order_id = v_order.id
      ORDER BY oi.variant_id ASC
    LOOP
      SELECT * INTO v_inv
      FROM public.product_inventory pi
      WHERE pi.variant_id = v_item.variant_id
      FOR UPDATE;

      SELECT * INTO v_res
      FROM public.inventory_reservations ir
      WHERE ir.quote_id = v_order.quote_id
        AND ir.variant_id = v_item.variant_id
      FOR UPDATE;

      v_new_stock := v_inv.stock_quantity - v_item.quantity;

      IF FOUND AND v_res.status = 'active' THEN
        UPDATE public.product_inventory pi
        SET stock_quantity = v_new_stock,
            reserved_quantity = GREATEST(0, pi.reserved_quantity - v_item.quantity)
        WHERE pi.variant_id = v_item.variant_id;

        UPDATE public.inventory_reservations ir
        SET status = 'consumed', released_at = now()
        WHERE ir.id = v_res.id;
      ELSE
        UPDATE public.product_inventory pi
        SET stock_quantity = v_new_stock
        WHERE pi.variant_id = v_item.variant_id;

        IF FOUND THEN
          UPDATE public.inventory_reservations ir
          SET status = 'consumed', released_at = now()
          WHERE ir.id = v_res.id;
        END IF;
      END IF;

      INSERT INTO public.inventory_movements (
        variant_id, delta_quantity, reason, actor_user_id, order_ref, idempotency_key, balance_after
      )
      VALUES (
        v_item.variant_id, -v_item.quantity, 'order_confirmed_razorpay', v_order.user_id, v_order.order_number,
        'ord-cap:' || v_order.order_number || ':' || v_item.variant_id::text, v_new_stock
      )
      ON CONFLICT (idempotency_key) DO NOTHING;
    END LOOP;

    -- Commit promotion redemption if present
    IF v_order.promo_code IS NOT NULL THEN
      SELECT * INTO v_redemption
      FROM public.promotion_redemptions pr
      WHERE pr.order_reference = v_order.order_number
      FOR UPDATE;

      IF FOUND THEN
        IF v_redemption.status = 'released' THEN
          SELECT * INTO v_promo FROM public.promotions p WHERE p.id = v_redemption.promotion_id FOR UPDATE;
          IF FOUND AND v_promo.used_count < v_promo.usage_limit THEN
            UPDATE public.promotions p SET used_count = p.used_count + 1 WHERE p.id = v_promo.id;
          END IF;
        END IF;
        UPDATE public.promotion_redemptions pr SET status = 'applied' WHERE pr.id = v_redemption.id;
      END IF;
    END IF;

    UPDATE public.payments p
    SET status = 'captured',
        provider_payment_id = trim(p_provider_payment_id),
        signature_verified = p.signature_verified OR p_signature_verified,
        payment_method_type = COALESCE(p_payment_method_type, p.payment_method_type),
        captured_at = COALESCE(p.captured_at, now())
    WHERE p.id = v_payment.id;

    UPDATE public.orders o
    SET payment_status = 'captured',
        status = 'confirmed',
        confirmed_at = COALESCE(o.confirmed_at, now()),
        needs_reconciliation = false,
        reconciliation_reason = NULL
    WHERE o.id = v_order.id;

    INSERT INTO public.order_status_history (
      order_id, from_status, to_status, source, reason_code, note
    )
    VALUES (
      v_order.id, v_order.status, 'confirmed', p_source, 'payment_captured',
      'Razorpay payment verified and captured; order confirmed.'
    );

    RETURN QUERY SELECT v_order.id, 'confirmed'::public.order_status, 'captured'::public.payment_status, true, 'captured'::text;
    RETURN;
  END IF;

  -- p_outcome = 'failed'
  SELECT p.id INTO v_latest_payment_id
  FROM public.payments p
  WHERE p.order_id = v_order.id
  ORDER BY p.attempt_number DESC
  LIMIT 1;

  UPDATE public.payments p
  SET status = 'failed',
      provider_payment_id = COALESCE(p.provider_payment_id, NULLIF(trim(COALESCE(p_provider_payment_id, '')), '')),
      safe_error_code = COALESCE(p_safe_error_code, p.safe_error_code),
      safe_error_message = COALESCE(p_safe_error_message, p.safe_error_message),
      failed_at = COALESCE(p.failed_at, now())
  WHERE p.id = v_payment.id;

  -- Ignore failure from an older payment attempt if a newer attempt is pending
  IF v_latest_payment_id IS NOT NULL AND v_latest_payment_id <> v_payment.id THEN
    RETURN QUERY SELECT v_order.id, v_order.status, v_order.payment_status, false, 'ignored_stale_attempt'::text;
    RETURN;
  END IF;

  IF v_order.status <> 'pending_payment' THEN
    RETURN QUERY SELECT v_order.id, v_order.status, v_order.payment_status, false, 'ignored_out_of_order'::text;
    RETURN;
  END IF;

  -- Release active inventory holds for this quote
  WITH released_rows AS (
    UPDATE public.inventory_reservations ir
    SET status = 'released', released_at = now()
    WHERE ir.quote_id = v_order.quote_id
      AND ir.status = 'active'
    RETURNING ir.variant_id, ir.quantity
  ),
  agg AS (
    SELECT variant_id, SUM(quantity)::integer AS release_qty
    FROM released_rows
    GROUP BY variant_id
  )
  UPDATE public.product_inventory pi
  SET reserved_quantity = GREATEST(0, pi.reserved_quantity - agg.release_qty)
  FROM agg
  WHERE pi.variant_id = agg.variant_id;

  -- Release reserved promotion slot on failure so customer can retry or reuse
  IF v_order.promo_code IS NOT NULL THEN
    SELECT * INTO v_redemption
    FROM public.promotion_redemptions pr
    WHERE pr.order_reference = v_order.order_number
      AND pr.status = 'reserved'
    FOR UPDATE;

    IF FOUND THEN
      UPDATE public.promotion_redemptions pr SET status = 'released' WHERE pr.id = v_redemption.id;
      UPDATE public.promotions p
      SET used_count = GREATEST(0, p.used_count - 1)
      WHERE p.id = v_redemption.promotion_id;
    END IF;
  END IF;

  UPDATE public.orders o
  SET payment_status = 'failed',
      status = 'payment_failed'
  WHERE o.id = v_order.id;

  INSERT INTO public.order_status_history (
    order_id, from_status, to_status, source, reason_code, note
  )
  VALUES (
    v_order.id, v_order.status, 'payment_failed', p_source,
    COALESCE(p_safe_error_code, 'payment_failed'),
    COALESCE(p_safe_error_message, 'Payment did not complete; inventory hold released.')
  );

  RETURN QUERY SELECT v_order.id, 'payment_failed'::public.order_status, 'failed'::public.payment_status, true, 'failed'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_payment_outcome_atomic(uuid, text, text, text, integer, text, boolean, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_payment_outcome_atomic(uuid, text, text, text, integer, text, boolean, text, text, text, text) TO service_role;
