-- =============================================================================
-- THRISUS Royal Adornments — T3.4 Admin Order Operations & Customer Support Lookup
-- Additive migration adding:
--   - order_status_history.is_customer_visible boolean (keeps private ops notes & escalations out of customer queries)
--   - Fast lookup indexes for order_number prefix and postal_code search
--   - Tightened least-privilege RLS on orders, order_items & order_status_history (owner/fulfillment/support)
--   - Atomic service_role-only RPC apply_admin_order_action_atomic(...) for validated processing, cancellation, notes & escalations
-- =============================================================================

ALTER TABLE public.order_status_history
  ADD COLUMN IF NOT EXISTS is_customer_visible boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_orders_postal_created
  ON public.orders (postal_code, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_order_number_upper
  ON public.orders (upper(order_number) text_pattern_ops);

CREATE INDEX IF NOT EXISTS idx_order_status_history_customer_vis
  ON public.order_status_history (order_id, is_customer_visible, created_at ASC);

-- -----------------------------------------------------------------------------
-- Restrict staff reads of private order/customer delivery snapshots to ops roles
-- (owner, fulfillment, support). Excludes catalog_manager per least-privilege Plan §6A.
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS orders_owner_or_staff_select ON public.orders;
CREATE POLICY orders_owner_or_ops_select
  ON public.orders FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.is_staff(ARRAY['owner', 'fulfillment', 'support']::public.staff_role[])
  );

DROP POLICY IF EXISTS order_items_owner_or_staff_select ON public.order_items;
CREATE POLICY order_items_owner_or_ops_select
  ON public.order_items FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND (
          o.user_id = (SELECT auth.uid())
          OR public.is_staff(ARRAY['owner', 'fulfillment', 'support']::public.staff_role[])
        )
    )
  );

DROP POLICY IF EXISTS order_status_history_owner_or_staff_select ON public.order_status_history;
CREATE POLICY order_status_history_owner_or_ops_select
  ON public.order_status_history FOR SELECT TO authenticated
  USING (
    (
      is_customer_visible = true
      AND EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = order_status_history.order_id
          AND o.user_id = (SELECT auth.uid())
      )
    )
    OR public.is_staff(ARRAY['owner', 'fulfillment', 'support']::public.staff_role[])
  );

-- -----------------------------------------------------------------------------
-- Atomic Admin Order Operations RPC (service_role ONLY)
-- Supported p_action:
--   - 'advance_processing': confirmed -> processing (owner, fulfillment)
--   - 'add_note': appends private ops note without altering state (owner, fulfillment, support)
--   - 'escalate_refund_or_cancel': flags reconciliation & appends escalation record (owner, support)
--   - 'cancel_order': cancels eligible pre-shipment order, releases/restores inventory & promo (owner only)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.apply_admin_order_action_atomic(
  p_order_id uuid,
  p_action text,
  p_actor_user_id uuid,
  p_actor_role public.staff_role,
  p_note text DEFAULT NULL
)
RETURNS TABLE (
  order_id uuid,
  previous_status public.order_status,
  new_status public.order_status,
  needs_reconciliation boolean,
  applied boolean,
  disposition text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_shipment public.shipments%ROWTYPE;
  v_has_shipment boolean := false;
  v_clean_note text := NULLIF(trim(COALESCE(p_note, '')), '');
  v_item record;
  v_inv public.product_inventory%ROWTYPE;
  v_res record;
  v_redemption public.promotion_redemptions%ROWTYPE;
  v_idem_key text;
  v_new_stock integer;
  v_needs_reconcile boolean;
  v_reconcile_reason text;
BEGIN
  IF p_actor_user_id IS NULL THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF p_action NOT IN ('advance_processing', 'add_note', 'escalate_refund_or_cancel', 'cancel_order') THEN
    RAISE EXCEPTION 'INVALID_ORDER_ACTION' USING ERRCODE = '22023';
  END IF;

  IF p_actor_role = 'catalog_manager' THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order
  FROM public.orders o
  WHERE o.id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_shipment
  FROM public.shipments s
  WHERE s.order_id = v_order.id
  FOR UPDATE;
  v_has_shipment := FOUND;

  -- Action 1: Operational note (owner, fulfillment, support)
  IF p_action = 'add_note' THEN
    IF p_actor_role NOT IN ('owner', 'fulfillment', 'support') THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    IF v_clean_note IS NULL OR char_length(v_clean_note) < 3 THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Operational note must be at least 3 characters.' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.order_status_history (
      order_id, from_status, to_status, source, reason_code, note, actor_user_id, is_customer_visible
    )
    VALUES (
      v_order.id, v_order.status, v_order.status, 'admin', 'ops_note',
      left(v_clean_note, 300), p_actor_user_id, false
    );

    RETURN QUERY SELECT v_order.id, v_order.status, v_order.status, v_order.needs_reconciliation, true, 'note_added'::text;
    RETURN;
  END IF;

  -- Action 2: Escalate refund or cancellation (owner, support) - never auto-refunds
  IF p_action = 'escalate_refund_or_cancel' THEN
    IF p_actor_role NOT IN ('owner', 'support') THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    IF v_clean_note IS NULL OR char_length(v_clean_note) < 5 THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Escalation reason must be at least 5 characters.' USING ERRCODE = '22023';
    END IF;

    UPDATE public.orders
    SET needs_reconciliation = true,
        reconciliation_reason = COALESCE(NULLIF(reconciliation_reason, ''), 'REFUND_OR_CANCEL_ESCALATION')
    WHERE id = v_order.id;

    INSERT INTO public.order_status_history (
      order_id, from_status, to_status, source, reason_code, note, actor_user_id, is_customer_visible
    )
    VALUES (
      v_order.id, v_order.status, v_order.status, 'admin', 'refund_cancel_escalation',
      left(v_clean_note, 300), p_actor_user_id, false
    );

    RETURN QUERY SELECT v_order.id, v_order.status, v_order.status, true, true, 'escalated'::text;
    RETURN;
  END IF;

  -- Action 3: Advance processing (confirmed -> processing; owner, fulfillment)
  IF p_action = 'advance_processing' THEN
    IF p_actor_role NOT IN ('owner', 'fulfillment') THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;

    IF v_order.status = 'processing' THEN
      RETURN QUERY SELECT v_order.id, v_order.status, v_order.status, v_order.needs_reconciliation, false, 'already_processing'::text;
      RETURN;
    END IF;

    IF v_order.status <> 'confirmed' THEN
      RAISE EXCEPTION 'INVALID_STATE_TRANSITION' USING ERRCODE = '22023';
    END IF;

    IF v_order.payment_method = 'prepaid' AND v_order.payment_status <> 'captured' THEN
      RAISE EXCEPTION 'PAYMENT_NOT_CAPTURED' USING ERRCODE = '22023';
    END IF;

    UPDATE public.orders
    SET status = 'processing'
    WHERE id = v_order.id;

    INSERT INTO public.order_status_history (
      order_id, from_status, to_status, source, reason_code, note, actor_user_id, is_customer_visible
    )
    VALUES (
      v_order.id, v_order.status, 'processing', 'admin', 'fulfilment_processing',
      COALESCE(left(v_clean_note, 280), 'Order moved to fulfilment preparation.'), p_actor_user_id, true
    );

    RETURN QUERY SELECT v_order.id, v_order.status, 'processing'::public.order_status, v_order.needs_reconciliation, true, 'processing_started'::text;
    RETURN;
  END IF;

  -- Action 4: Cancel order safely (owner only, pre-dispatch/pre-delivery)
  IF p_actor_role <> 'owner' THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF v_order.status = 'cancelled' THEN
    RETURN QUERY SELECT v_order.id, v_order.status, v_order.status, v_order.needs_reconciliation, false, 'already_cancelled'::text;
    RETURN;
  END IF;

  IF v_order.status NOT IN ('draft', 'pending_payment', 'payment_failed', 'confirmed', 'processing') THEN
    RAISE EXCEPTION 'CANCELLATION_NOT_ALLOWED_IN_STATE' USING ERRCODE = '22023';
  END IF;

  IF v_has_shipment AND v_shipment.status IN ('pickup_scheduled', 'in_transit', 'delivered', 'rto') THEN
    RAISE EXCEPTION 'SHIPMENT_ALREADY_DISPATCHED' USING ERRCODE = '22023';
  END IF;

  -- Restore / release stock deterministically
  IF v_order.status IN ('draft', 'pending_payment', 'payment_failed') THEN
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
  ELSE
    -- confirmed or processing orders already deducted stock_quantity at confirmation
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

      v_idem_key := 'ord-cancel:' || v_order.order_number || ':' || v_item.variant_id::text;
      IF FOUND AND NOT EXISTS (
        SELECT 1 FROM public.inventory_movements im WHERE im.idempotency_key = v_idem_key
      ) THEN
        v_new_stock := v_inv.stock_quantity + v_item.quantity;
        UPDATE public.product_inventory
        SET stock_quantity = v_new_stock
        WHERE variant_id = v_item.variant_id;

        INSERT INTO public.inventory_movements (
          variant_id, delta_quantity, reason, actor_user_id, order_ref, idempotency_key, balance_after
        )
        VALUES (
          v_item.variant_id, v_item.quantity, 'admin_order_cancelled', p_actor_user_id,
          v_order.order_number, v_idem_key, v_new_stock
        );
      END IF;
    END LOOP;
  END IF;

  -- Release promo hold/application if present
  IF v_order.promo_code IS NOT NULL THEN
    SELECT * INTO v_redemption
    FROM public.promotion_redemptions pr
    WHERE pr.order_reference = v_order.order_number
    FOR UPDATE;

    IF FOUND AND v_redemption.status IN ('reserved', 'applied') THEN
      UPDATE public.promotion_redemptions SET status = 'released' WHERE id = v_redemption.id;
      UPDATE public.promotions
      SET used_count = GREATEST(0, used_count - 1)
      WHERE id = v_redemption.promotion_id;
    END IF;
  END IF;

  -- Never overwrite captured payments; flag pending manual refund reconciliation if paid
  v_needs_reconcile := v_order.needs_reconciliation;
  v_reconcile_reason := v_order.reconciliation_reason;
  IF v_order.payment_status = 'captured' THEN
    v_needs_reconcile := true;
    v_reconcile_reason := 'CANCELLED_CAPTURED_PAYMENT_REFUND_PENDING';
  END IF;

  UPDATE public.orders
  SET status = 'cancelled',
      cancelled_at = COALESCE(cancelled_at, now()),
      needs_reconciliation = v_needs_reconcile,
      reconciliation_reason = v_reconcile_reason
  WHERE id = v_order.id;

  INSERT INTO public.order_status_history (
    order_id, from_status, to_status, source, reason_code, note, actor_user_id, is_customer_visible
  )
  VALUES (
    v_order.id, v_order.status, 'cancelled', 'admin', 'admin_cancelled',
    COALESCE(left(v_clean_note, 280), 'Order cancelled by administrator.'), p_actor_user_id, true
  );

  RETURN QUERY SELECT v_order.id, v_order.status, 'cancelled'::public.order_status, v_needs_reconcile, true, 'cancelled'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_admin_order_action_atomic(uuid, text, uuid, public.staff_role, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_admin_order_action_atomic(uuid, text, uuid, public.staff_role, text) TO service_role;
