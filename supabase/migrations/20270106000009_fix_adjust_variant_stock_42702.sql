-- =============================================================================
-- Forward-only fix for PostgreSQL 42702 (ambiguous column reference "variant_id")
-- in public.adjust_variant_stock(...) where RETURNS TABLE declares variant_id.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.adjust_variant_stock(
  p_variant_id uuid,
  p_delta integer,
  p_reason text,
  p_idempotency_key text,
  p_order_ref text DEFAULT NULL
)
RETURNS TABLE (
  movement_id uuid,
  variant_id uuid,
  stock_quantity integer,
  reserved_quantity integer,
  duplicate boolean
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_existing public.inventory_movements%ROWTYPE;
  v_inv public.product_inventory%ROWTYPE;
  v_new_stock integer;
  v_movement_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT public.is_staff(ARRAY['owner', 'catalog_manager', 'fulfillment']::public.staff_role[]) THEN
    RAISE EXCEPTION 'Forbidden: insufficient role for stock adjustment' USING ERRCODE = '42501';
  END IF;

  IF p_delta = 0 THEN
    RAISE EXCEPTION 'Stock delta cannot be zero' USING ERRCODE = '22023';
  END IF;

  IF char_length(trim(COALESCE(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Adjustment reason must be at least 3 characters' USING ERRCODE = '22023';
  END IF;

  IF char_length(trim(COALESCE(p_idempotency_key, ''))) < 8 THEN
    RAISE EXCEPTION 'Idempotency key is required' USING ERRCODE = '22023';
  END IF;

  -- Return idempotently if this exact key was already applied
  SELECT * INTO v_existing
  FROM public.inventory_movements im
  WHERE im.idempotency_key = trim(p_idempotency_key);

  IF FOUND THEN
    SELECT * INTO v_inv
    FROM public.product_inventory pi
    WHERE pi.variant_id = v_existing.variant_id;

    RETURN QUERY SELECT
      v_existing.id,
      v_existing.variant_id,
      COALESCE(v_inv.stock_quantity, v_existing.balance_after),
      COALESCE(v_inv.reserved_quantity, 0),
      true;
    RETURN;
  END IF;

  -- Lock inventory row (or initialize safely if missing for an existing variant).
  -- Use constraint name to avoid 42702 ambiguity with RETURNS TABLE(variant_id).
  INSERT INTO public.product_inventory (variant_id, stock_quantity, reserved_quantity)
  VALUES (p_variant_id, 0, 0)
  ON CONFLICT ON CONSTRAINT product_inventory_pkey DO NOTHING;

  SELECT * INTO v_inv
  FROM public.product_inventory pi
  WHERE pi.variant_id = p_variant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Variant inventory record not found' USING ERRCODE = 'P0002';
  END IF;

  v_new_stock := v_inv.stock_quantity + p_delta;
  IF v_new_stock < 0 OR v_new_stock < v_inv.reserved_quantity THEN
    RAISE EXCEPTION 'Insufficient unreserved stock for adjustment' USING ERRCODE = '22023';
  END IF;

  UPDATE public.product_inventory pi
  SET stock_quantity = v_new_stock
  WHERE pi.variant_id = p_variant_id;

  INSERT INTO public.inventory_movements (
    variant_id, delta_quantity, reason, actor_user_id, order_ref, idempotency_key, balance_after
  )
  VALUES (
    p_variant_id, p_delta, trim(p_reason), v_uid, NULLIF(trim(COALESCE(p_order_ref, '')), ''), trim(p_idempotency_key), v_new_stock
  )
  RETURNING inventory_movements.id INTO v_movement_id;

  RETURN QUERY SELECT
    v_movement_id,
    p_variant_id,
    v_new_stock,
    v_inv.reserved_quantity,
    false;
END;
$$;

REVOKE ALL ON FUNCTION public.adjust_variant_stock(uuid, integer, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adjust_variant_stock(uuid, integer, text, text, text) TO authenticated;
