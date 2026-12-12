-- =============================================================================
-- Phase B: Coupons & Offers Engine (coupons + coupon_redemptions)
-- Forward-only migration; preserves all T0-T3 tables and RLS contracts.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code = upper(code) AND char_length(code) BETWEEN 3 AND 32),
  title text NOT NULL,
  discount_type text NOT NULL CHECK (discount_type IN ('percent', 'flat_paise')),
  discount_value integer NOT NULL CHECK (discount_value > 0),
  max_discount_paise integer NOT NULL DEFAULT 0 CHECK (max_discount_paise >= 0),
  min_order_paise integer NOT NULL DEFAULT 0 CHECK (min_order_paise >= 0),
  payment_scope text NOT NULL DEFAULT 'ALL' CHECK (payment_scope IN ('ALL', 'PREPAID_ONLY')),
  first_order_only boolean NOT NULL DEFAULT false,
  usage_limit integer NOT NULL DEFAULT 0 CHECK (usage_limit >= 0),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  discount_paise integer NOT NULL CHECK (discount_paise >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coupons_active_code
  ON public.coupons (is_active, code);

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon_user
  ON public.coupon_redemptions (coupon_id, user_id);

ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.coupons FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.coupon_redemptions FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.coupons TO authenticated;
GRANT SELECT ON TABLE public.coupon_redemptions TO authenticated;

CREATE POLICY coupons_staff_read
  ON public.coupons FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE POLICY coupons_staff_insert
  ON public.coupons FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

CREATE POLICY coupons_staff_update
  ON public.coupons FOR UPDATE TO authenticated
  USING (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]))
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

CREATE POLICY coupon_redemptions_staff_read
  ON public.coupon_redemptions FOR SELECT TO authenticated
  USING (public.is_staff());
