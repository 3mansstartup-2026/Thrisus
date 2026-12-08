-- =============================================================================
-- THRISUS Royal Adornments — T2.1 Customer Wishlists & Address Defaults
-- Additive migration adding:
--   - public.wishlists and public.wishlist_items with strict owner-only RLS
--   - Single-default address constraint + atomic SECURITY INVOKER helper
-- =============================================================================

-- 1. Single default address per customer + atomic default switcher
CREATE UNIQUE INDEX IF NOT EXISTS idx_addresses_one_default_per_user
  ON public.addresses (user_id)
  WHERE is_default = true;

CREATE OR REPLACE FUNCTION public.set_default_address(p_address_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.addresses a
    WHERE a.id = p_address_id
      AND a.user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Address not found' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.addresses
  SET is_default = false
  WHERE user_id = v_uid
    AND is_default = true
    AND id <> p_address_id;

  UPDATE public.addresses
  SET is_default = true
  WHERE id = p_address_id
    AND user_id = v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.set_default_address(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_default_address(uuid) TO authenticated;

-- 2. Customer wishlists & wishlist items
CREATE TABLE IF NOT EXISTS public.wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_wishlists_updated_at
  BEFORE UPDATE ON public.wishlists
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.wishlist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wishlist_id uuid NOT NULL REFERENCES public.wishlists(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlist_items_user_created
  ON public.wishlist_items (user_id, created_at DESC);

-- 3. Deliberate Least-Privilege Grants & Row Level Security
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.wishlists FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.wishlists TO authenticated;

CREATE POLICY wishlists_owner_select
  ON public.wishlists FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY wishlists_owner_insert
  ON public.wishlists FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY wishlists_owner_update
  ON public.wishlists FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY wishlists_owner_delete
  ON public.wishlists FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

REVOKE ALL ON TABLE public.wishlist_items FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.wishlist_items TO authenticated;

CREATE POLICY wishlist_items_owner_select
  ON public.wishlist_items FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.wishlists w
      WHERE w.id = wishlist_items.wishlist_id
        AND w.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY wishlist_items_owner_insert
  ON public.wishlist_items FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.wishlists w
      WHERE w.id = wishlist_items.wishlist_id
        AND w.user_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = wishlist_items.product_id
        AND p.status = 'active'
    )
  );

CREATE POLICY wishlist_items_owner_delete
  ON public.wishlist_items FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.wishlists w
      WHERE w.id = wishlist_items.wishlist_id
        AND w.user_id = (SELECT auth.uid())
    )
  );
