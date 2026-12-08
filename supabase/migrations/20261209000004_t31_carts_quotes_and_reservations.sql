-- =============================================================================
-- THRISUS Royal Adornments — T3.1 Cart, Server Quote & Atomic Reservation Schema
-- Scope:
--   - Persistent carts & cart_items (user_id OR signed guest_token_hash; NO client price columns)
--   - Cart mutation idempotency ledger
--   - Server-computed checkout_quotes with expiry, hash, shipping/COD eligibility & integer paise totals
--   - Atomic inventory_reservations with deadlock-safe lock order, idempotency, and expiry release RPCs
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Carts & Cart Items (Strict separation from client-supplied pricing)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  guest_token_hash text CHECK (guest_token_hash IS NULL OR char_length(guest_token_hash) = 64),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'merged', 'converted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (user_id IS NOT NULL OR guest_token_hash IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_carts_active_user
  ON public.carts (user_id)
  WHERE status = 'active' AND user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_carts_active_guest
  ON public.carts (guest_token_hash)
  WHERE status = 'active' AND guest_token_hash IS NOT NULL;

CREATE TRIGGER trg_carts_updated_at
  BEFORE UPDATE ON public.carts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cart_id, variant_id)
);

CREATE INDEX IF NOT EXISTS idx_cart_items_cart_id ON public.cart_items (cart_id);

CREATE TRIGGER trg_cart_items_updated_at
  BEFORE UPDATE ON public.cart_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.cart_mutation_idempotency (
  idempotency_key text PRIMARY KEY CHECK (char_length(trim(idempotency_key)) BETWEEN 8 AND 128),
  cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_mutation_idempotency ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.carts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.cart_items FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.cart_mutation_idempotency FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.carts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cart_items TO authenticated;
GRANT SELECT, INSERT ON TABLE public.cart_mutation_idempotency TO authenticated;

CREATE POLICY carts_owner_all
  ON public.carts FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND guest_token_hash IS NULL);

CREATE POLICY cart_items_owner_all
  ON public.cart_items FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.carts c
      WHERE c.id = cart_items.cart_id
        AND c.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.carts c
      WHERE c.id = cart_items.cart_id
        AND c.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY cart_mutation_idempotency_owner_all
  ON public.cart_mutation_idempotency FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.carts c
      WHERE c.id = cart_mutation_idempotency.cart_id
        AND c.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.carts c
      WHERE c.id = cart_mutation_idempotency.cart_id
        AND c.user_id = (SELECT auth.uid())
    )
  );

-- -----------------------------------------------------------------------------
-- 2. Server-Computed Checkout Quotes & Atomic Inventory Reservations
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.checkout_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_token_hash text CHECK (guest_token_hash IS NULL OR char_length(guest_token_hash) = 64),
  postal_code text NOT NULL CHECK (postal_code ~ '^[1-9][0-9]{5}$'),
  payment_method text NOT NULL CHECK (payment_method IN ('prepaid', 'cod')),
  address_snapshot jsonb NOT NULL,
  line_items jsonb NOT NULL,
  promo_code text,
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  subtotal_paise integer NOT NULL CHECK (subtotal_paise >= 0),
  discount_paise integer NOT NULL DEFAULT 0 CHECK (discount_paise >= 0 AND discount_paise <= subtotal_paise),
  shipping_paise integer NOT NULL DEFAULT 0 CHECK (shipping_paise >= 0),
  cod_fee_paise integer NOT NULL DEFAULT 0 CHECK (cod_fee_paise >= 0),
  tax_paise integer NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),
  total_paise integer NOT NULL CHECK (total_paise >= 0),
  cod_eligible boolean NOT NULL DEFAULT false,
  cod_ineligible_reason text,
  quote_hash text NOT NULL CHECK (char_length(quote_hash) = 64),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'reserved', 'consumed', 'expired')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (user_id IS NOT NULL OR guest_token_hash IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_checkout_quotes_cart ON public.checkout_quotes (cart_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_checkout_quotes_expires ON public.checkout_quotes (status, expires_at);

CREATE TRIGGER trg_checkout_quotes_updated_at
  BEFORE UPDATE ON public.checkout_quotes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.inventory_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES public.checkout_quotes(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  idempotency_key text NOT NULL CHECK (char_length(trim(idempotency_key)) BETWEEN 8 AND 128),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'released', 'expired', 'consumed')),
  expires_at timestamptz NOT NULL,
  released_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (quote_id, variant_id)
);

CREATE INDEX IF NOT EXISTS idx_inventory_reservations_active_exp
  ON public.inventory_reservations (status, expires_at);

CREATE TABLE IF NOT EXISTS public.checkout_reservation_idempotency (
  idempotency_key text PRIMARY KEY CHECK (char_length(trim(idempotency_key)) BETWEEN 8 AND 128),
  quote_id uuid NOT NULL REFERENCES public.checkout_quotes(id) ON DELETE CASCADE,
  item_count integer NOT NULL CHECK (item_count >= 1),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.checkout_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkout_reservation_idempotency ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.checkout_quotes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.inventory_reservations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.checkout_reservation_idempotency FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.checkout_quotes TO authenticated;
GRANT SELECT ON TABLE public.inventory_reservations TO authenticated;

CREATE POLICY checkout_quotes_owner_select
  ON public.checkout_quotes FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_staff());

CREATE POLICY inventory_reservations_owner_select
  ON public.inventory_reservations FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.checkout_quotes cq
      WHERE cq.id = inventory_reservations.quote_id
        AND cq.user_id = (SELECT auth.uid())
    )
    OR public.is_staff()
  );

-- -----------------------------------------------------------------------------
-- 3. Atomic Expiry Release & Reservation Functions (service_role only)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.release_expired_inventory_reservations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_released_count integer := 0;
BEGIN
  WITH expired_rows AS (
    UPDATE public.inventory_reservations ir
    SET status = 'expired',
        released_at = now()
    WHERE ir.status = 'active'
      AND ir.expires_at <= now()
    RETURNING ir.id, ir.variant_id, ir.quantity
  ),
  agg AS (
    SELECT variant_id, SUM(quantity)::integer AS release_qty
    FROM expired_rows
    GROUP BY variant_id
  ),
  inv_dec AS (
    UPDATE public.product_inventory pi
    SET reserved_quantity = GREATEST(0, pi.reserved_quantity - agg.release_qty)
    FROM agg
    WHERE pi.variant_id = agg.variant_id
    RETURNING pi.variant_id
  )
  SELECT COALESCE((SELECT count(*)::integer FROM expired_rows), 0) INTO v_released_count;

  UPDATE public.checkout_quotes cq
  SET status = 'expired'
  WHERE cq.status IN ('active', 'reserved')
    AND cq.expires_at <= now()
    AND NOT EXISTS (
      SELECT 1 FROM public.inventory_reservations ir2
      WHERE ir2.quote_id = cq.id
        AND ir2.status = 'active'
        AND ir2.expires_at > now()
    );

  RETURN v_released_count;
END;
$$;

REVOKE ALL ON FUNCTION public.release_expired_inventory_reservations() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_expired_inventory_reservations() TO service_role;

CREATE OR REPLACE FUNCTION public.reserve_quote_inventory_atomic(
  p_quote_id uuid,
  p_idempotency_key text,
  p_ttl_seconds integer DEFAULT 900
)
RETURNS TABLE (
  quote_id uuid,
  reserved_expires_at timestamptz,
  item_count integer,
  duplicate boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_idem_key text := trim(COALESCE(p_idempotency_key, ''));
  v_existing public.checkout_reservation_idempotency%ROWTYPE;
  v_quote public.checkout_quotes%ROWTYPE;
  v_item record;
  v_inv public.product_inventory%ROWTYPE;
  v_live_price integer;
  v_item_count integer := 0;
  v_res_expires_at timestamptz;
BEGIN
  IF p_ttl_seconds < 60 OR p_ttl_seconds > 1800 THEN
    RAISE EXCEPTION 'Reservation TTL must be between 60 and 1800 seconds' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_idem_key) < 8 OR char_length(v_idem_key) > 128 THEN
    RAISE EXCEPTION 'Valid idempotency key is required' USING ERRCODE = '22023';
  END IF;

  -- Free expired holds first so transient checkout abandonment never orphans stock
  PERFORM public.release_expired_inventory_reservations();

  SELECT * INTO v_existing
  FROM public.checkout_reservation_idempotency cri
  WHERE cri.idempotency_key = v_idem_key;

  IF FOUND THEN
    RETURN QUERY SELECT
      v_existing.quote_id,
      v_existing.expires_at,
      v_existing.item_count,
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

  IF v_quote.status = 'consumed' THEN
    RAISE EXCEPTION 'QUOTE_ALREADY_CONSUMED' USING ERRCODE = '22023';
  END IF;

  IF v_quote.status = 'expired' OR v_quote.expires_at <= now() THEN
    UPDATE public.checkout_quotes SET status = 'expired' WHERE id = p_quote_id;
    RAISE EXCEPTION 'QUOTE_EXPIRED' USING ERRCODE = '22023';
  END IF;

  IF v_quote.status = 'reserved' THEN
    RAISE EXCEPTION 'QUOTE_ALREADY_RESERVED' USING ERRCODE = '23505';
  END IF;

  v_res_expires_at := LEAST(v_quote.expires_at, now() + make_interval(secs => p_ttl_seconds));

  -- Deterministic variant_id ascending lock order prevents deadlocks under concurrency
  FOR v_item IN
    SELECT x."variantId" AS variant_id, x.quantity, x."unitPricePaise" AS unit_price_paise
    FROM jsonb_to_recordset(v_quote.line_items) AS x(
      "variantId" uuid,
      quantity integer,
      "unitPricePaise" integer
    )
    ORDER BY x."variantId" ASC
  LOOP
    SELECT COALESCE(pv.price_override_paise, p.price_paise)
    INTO v_live_price
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE pv.id = v_item.variant_id
      AND pv.active = true
      AND p.status = 'active';

    IF NOT FOUND THEN
      RAISE EXCEPTION 'ITEM_UNAVAILABLE' USING ERRCODE = '22023';
    END IF;

    IF v_live_price <> v_item.unit_price_paise THEN
      RAISE EXCEPTION 'PRICE_CHANGED' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_inv
    FROM public.product_inventory pi
    WHERE pi.variant_id = v_item.variant_id
    FOR UPDATE;

    IF NOT FOUND OR (v_inv.stock_quantity - v_inv.reserved_quantity) < v_item.quantity THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK' USING ERRCODE = '22023';
    END IF;

    UPDATE public.product_inventory
    SET reserved_quantity = reserved_quantity + v_item.quantity
    WHERE variant_id = v_item.variant_id;

    INSERT INTO public.inventory_reservations (
      quote_id, variant_id, quantity, idempotency_key, status, expires_at
    )
    VALUES (
      p_quote_id, v_item.variant_id, v_item.quantity, v_idem_key, 'active', v_res_expires_at
    );

    v_item_count := v_item_count + 1;
  END LOOP;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'EMPTY_QUOTE' USING ERRCODE = '22023';
  END IF;

  UPDATE public.checkout_quotes
  SET status = 'reserved'
  WHERE id = p_quote_id;

  INSERT INTO public.checkout_reservation_idempotency (
    idempotency_key, quote_id, item_count, expires_at
  )
  VALUES (
    v_idem_key, p_quote_id, v_item_count, v_res_expires_at
  );

  RETURN QUERY SELECT
    p_quote_id,
    v_res_expires_at,
    v_item_count,
    false;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_quote_inventory_atomic(uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_quote_inventory_atomic(uuid, text, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.release_quote_reservations(p_quote_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_released_count integer := 0;
BEGIN
  WITH released_rows AS (
    UPDATE public.inventory_reservations ir
    SET status = 'released',
        released_at = now()
    WHERE ir.quote_id = p_quote_id
      AND ir.status = 'active'
    RETURNING ir.id, ir.variant_id, ir.quantity
  ),
  agg AS (
    SELECT variant_id, SUM(quantity)::integer AS release_qty
    FROM released_rows
    GROUP BY variant_id
  ),
  inv_dec AS (
    UPDATE public.product_inventory pi
    SET reserved_quantity = GREATEST(0, pi.reserved_quantity - agg.release_qty)
    FROM agg
    WHERE pi.variant_id = agg.variant_id
    RETURNING pi.variant_id
  )
  SELECT COALESCE((SELECT count(*)::integer FROM released_rows), 0) INTO v_released_count;

  UPDATE public.checkout_quotes
  SET status = 'expired'
  WHERE id = p_quote_id
    AND status = 'reserved';

  RETURN v_released_count;
END;
$$;

REVOKE ALL ON FUNCTION public.release_quote_reservations(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_quote_reservations(uuid) TO service_role;
