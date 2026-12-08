-- =============================================================================
-- THRISUS Royal Adornments — T2.4 Operations Baseline Migration
-- Scope:
--   - Append-only public.inventory_movements + atomic public.adjust_variant_stock RPC
--   - Capped, expiring public.promotions & public.promotion_redemptions + atomic redeem RPC
--   - Verified-purchase public.reviews with moderation workflow & strict RLS
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Append-only Inventory Movements & Atomic Stock Adjustment
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
  delta_quantity integer NOT NULL CHECK (delta_quantity <> 0),
  reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 3 AND 200),
  actor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  order_ref text CHECK (order_ref IS NULL OR char_length(trim(order_ref)) <= 80),
  idempotency_key text NOT NULL UNIQUE CHECK (char_length(trim(idempotency_key)) BETWEEN 8 AND 128),
  balance_after integer NOT NULL CHECK (balance_after >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_variant_created
  ON public.inventory_movements (variant_id, created_at DESC);

ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.inventory_movements FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.inventory_movements TO authenticated;

CREATE POLICY inventory_movements_staff_read
  ON public.inventory_movements FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE POLICY inventory_movements_staff_insert
  ON public.inventory_movements FOR INSERT TO authenticated
  WITH CHECK (
    public.is_staff(ARRAY['owner', 'catalog_manager', 'fulfillment']::public.staff_role[])
    AND actor_user_id = (SELECT auth.uid())
  );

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

  -- Lock inventory row (or initialize safely if missing for an existing variant)
  INSERT INTO public.product_inventory (variant_id, stock_quantity, reserved_quantity)
  VALUES (p_variant_id, 0, 0)
  ON CONFLICT (variant_id) DO NOTHING;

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

  UPDATE public.product_inventory
  SET stock_quantity = v_new_stock
  WHERE product_inventory.variant_id = p_variant_id;

  INSERT INTO public.inventory_movements (
    variant_id, delta_quantity, reason, actor_user_id, order_ref, idempotency_key, balance_after
  )
  VALUES (
    p_variant_id, p_delta, trim(p_reason), v_uid, NULLIF(trim(COALESCE(p_order_ref, '')), ''), trim(p_idempotency_key), v_new_stock
  )
  RETURNING id INTO v_movement_id;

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

-- -----------------------------------------------------------------------------
-- 2. Promotions & Atomic Redemption Ledger (No unlimited promos)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_-]{3,32}$'),
  description text CHECK (description IS NULL OR char_length(trim(description)) <= 240),
  discount_type text NOT NULL CHECK (discount_type IN ('percent', 'fixed_paise')),
  discount_value integer NOT NULL CHECK (discount_value > 0),
  max_discount_paise integer NOT NULL CHECK (max_discount_paise > 0 AND max_discount_paise <= 500000),
  min_order_paise integer NOT NULL DEFAULT 0 CHECK (min_order_paise >= 0),
  usage_limit integer NOT NULL CHECK (usage_limit > 0 AND usage_limit <= 100000),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0 AND used_count <= usage_limit),
  per_user_limit integer NOT NULL DEFAULT 1 CHECK (per_user_limit >= 1 AND per_user_limit <= 10),
  stackable boolean NOT NULL DEFAULT false,
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (discount_type <> 'percent' OR discount_value <= 80),
  CHECK (expires_at > starts_at)
);

CREATE TRIGGER trg_promotions_updated_at
  BEFORE UPDATE ON public.promotions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.promotion_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promotion_id uuid NOT NULL REFERENCES public.promotions(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  order_reference text NOT NULL CHECK (char_length(trim(order_reference)) BETWEEN 2 AND 100),
  idempotency_key text NOT NULL UNIQUE CHECK (char_length(trim(idempotency_key)) BETWEEN 8 AND 128),
  discount_paise integer NOT NULL CHECK (discount_paise >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (promotion_id, order_reference)
);

ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotion_redemptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.promotions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.promotions TO authenticated;

CREATE POLICY promotions_staff_read
  ON public.promotions FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE POLICY promotions_staff_insert
  ON public.promotions FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

CREATE POLICY promotions_staff_update
  ON public.promotions FOR UPDATE TO authenticated
  USING (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]))
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

REVOKE ALL ON TABLE public.promotion_redemptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.promotion_redemptions TO authenticated;

CREATE POLICY promotion_redemptions_staff_read
  ON public.promotion_redemptions FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE OR REPLACE FUNCTION public.redeem_promotion_atomic(
  p_code text,
  p_subtotal_paise integer,
  p_order_reference text,
  p_idempotency_key text,
  p_user_id uuid DEFAULT NULL
)
RETURNS TABLE (
  redemption_id uuid,
  promotion_id uuid,
  discount_paise integer,
  remaining_uses integer,
  duplicate boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_promo public.promotions%ROWTYPE;
  v_existing public.promotion_redemptions%ROWTYPE;
  v_user_redemptions integer;
  v_computed_discount integer;
  v_redemption_id uuid;
BEGIN
  IF p_subtotal_paise <= 0 THEN
    RAISE EXCEPTION 'Order subtotal must be positive' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_existing
  FROM public.promotion_redemptions pr
  WHERE pr.idempotency_key = trim(p_idempotency_key);

  IF FOUND THEN
    SELECT * INTO v_promo FROM public.promotions p WHERE p.id = v_existing.promotion_id;
    RETURN QUERY SELECT
      v_existing.id,
      v_existing.promotion_id,
      v_existing.discount_paise,
      GREATEST(0, COALESCE(v_promo.usage_limit - v_promo.used_count, 0)),
      true;
    RETURN;
  END IF;

  SELECT * INTO v_promo
  FROM public.promotions p
  WHERE p.code = upper(trim(p_code))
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

  IF p_subtotal_paise < v_promo.min_order_paise THEN
    RAISE EXCEPTION 'MIN_ORDER_NOT_MET' USING ERRCODE = '22023';
  END IF;

  IF v_promo.used_count >= v_promo.usage_limit THEN
    RAISE EXCEPTION 'PROMO_CAP_REACHED' USING ERRCODE = '22023';
  END IF;

  IF p_user_id IS NOT NULL THEN
    SELECT count(*)::int INTO v_user_redemptions
    FROM public.promotion_redemptions pr
    WHERE pr.promotion_id = v_promo.id
      AND pr.user_id = p_user_id;

    IF v_user_redemptions >= v_promo.per_user_limit THEN
      RAISE EXCEPTION 'PROMO_USER_LIMIT_REACHED' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF v_promo.discount_type = 'percent' THEN
    v_computed_discount := FLOOR((p_subtotal_paise::numeric * v_promo.discount_value) / 100)::integer;
  ELSE
    v_computed_discount := v_promo.discount_value;
  END IF;

  v_computed_discount := LEAST(v_computed_discount, v_promo.max_discount_paise, p_subtotal_paise);

  UPDATE public.promotions
  SET used_count = used_count + 1
  WHERE id = v_promo.id;

  INSERT INTO public.promotion_redemptions (
    promotion_id, user_id, order_reference, idempotency_key, discount_paise
  )
  VALUES (
    v_promo.id, p_user_id, trim(p_order_reference), trim(p_idempotency_key), v_computed_discount
  )
  RETURNING id INTO v_redemption_id;

  RETURN QUERY SELECT
    v_redemption_id,
    v_promo.id,
    v_computed_discount,
    (v_promo.usage_limit - (v_promo.used_count + 1)),
    false;
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_promotion_atomic(text, integer, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_promotion_atomic(text, integer, text, text, uuid) TO service_role;

-- -----------------------------------------------------------------------------
-- 3. Product Reviews & Moderation Workflow
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  author_display_name text NOT NULL CHECK (char_length(trim(author_display_name)) BETWEEN 1 AND 80),
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title text CHECK (title IS NULL OR char_length(trim(title)) <= 120),
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 5 AND 1200),
  verified_purchase boolean NOT NULL DEFAULT false,
  order_reference text CHECK (order_reference IS NULL OR char_length(trim(order_reference)) <= 80),
  moderation_state text NOT NULL DEFAULT 'pending' CHECK (moderation_state IN ('pending', 'approved', 'rejected')),
  moderated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  moderated_at timestamptz,
  moderation_notes text CHECK (moderation_notes IS NULL OR char_length(trim(moderation_notes)) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reviews_product_moderation
  ON public.reviews (product_id, moderation_state, created_at DESC);

CREATE TRIGGER trg_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.reviews FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.reviews TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.reviews TO authenticated;

CREATE POLICY reviews_public_approved_read
  ON public.reviews FOR SELECT TO anon, authenticated
  USING (moderation_state = 'approved');

CREATE POLICY reviews_owner_read
  ON public.reviews FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY reviews_staff_read
  ON public.reviews FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE POLICY reviews_customer_insert_pending
  ON public.reviews FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND verified_purchase = false
    AND moderation_state = 'pending'
    AND moderated_by IS NULL
  );

CREATE POLICY reviews_staff_moderate
  ON public.reviews FOR UPDATE TO authenticated
  USING (public.is_staff(ARRAY['owner', 'catalog_manager', 'support']::public.staff_role[]))
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager', 'support']::public.staff_role[]));
