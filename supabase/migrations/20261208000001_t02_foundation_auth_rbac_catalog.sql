-- =============================================================================
-- THRISUS Royal Adornments — T0.2 Foundation Migration
-- Scope: Profiles, server-managed staff RBAC, customer addresses, and initial
--        public catalog read model with deliberate grants and strict RLS.
-- Security rules:
--   - RLS enabled on every exposed table.
--   - REVOKE ALL before explicit least-privilege GRANTs.
--   - Staff roles live exclusively in public.staff_members; never trust
--     user-editable auth.users.raw_user_meta_data for authorization.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- -----------------------------------------------------------------------------
-- 1. Domain Enums
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'staff_role' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.staff_role AS ENUM ('owner', 'catalog_manager', 'fulfillment', 'support');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'catalog_status' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.catalog_status AS ENUM ('draft', 'active', 'archived');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'image_role' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.image_role AS ENUM ('hero', 'detail', 'lifestyle');
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 2. Shared Timestamp Trigger
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. Profiles & Staff Membership Tables
-- -----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Customer' CHECK (char_length(trim(display_name)) BETWEEN 1 AND 120),
  phone text CHECK (phone IS NULL OR phone ~ '^\+?[0-9]{10,15}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.staff_members (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.staff_role NOT NULL,
  active boolean NOT NULL DEFAULT true,
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_staff_members_active_role ON public.staff_members (active, role);

CREATE TRIGGER trg_staff_members_updated_at
  BEFORE UPDATE ON public.staff_members
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Trusted RBAC Helper Functions (never read user_metadata)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_staff(required_roles public.staff_role[] DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_members sm
    WHERE sm.user_id = (SELECT auth.uid())
      AND sm.active = true
      AND (required_roles IS NULL OR sm.role = ANY(required_roles))
  );
$$;

CREATE OR REPLACE FUNCTION public.current_staff_role()
RETURNS public.staff_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT sm.role
  FROM public.staff_members sm
  WHERE sm.user_id = (SELECT auth.uid())
    AND sm.active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.is_staff(public.staff_role[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_staff(public.staff_role[]) TO authenticated;

REVOKE ALL ON FUNCTION public.current_staff_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_staff_role() TO authenticated;

-- Automatically provision a customer profile when a user signs up.
-- Never assigns staff roles.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  safe_name text;
BEGIN
  safe_name := COALESCE(
    NULLIF(left(trim(NEW.raw_user_meta_data->>'display_name'), 120), ''),
    'Customer'
  );

  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, safe_name)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 5. Customer Addresses (Owner-only isolation)
-- -----------------------------------------------------------------------------
CREATE TABLE public.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_name text NOT NULL CHECK (char_length(trim(recipient_name)) BETWEEN 1 AND 120),
  phone text NOT NULL CHECK (phone ~ '^\+?[0-9]{10,15}$'),
  line1 text NOT NULL CHECK (char_length(trim(line1)) BETWEEN 1 AND 200),
  line2 text CHECK (line2 IS NULL OR char_length(trim(line2)) <= 200),
  city text NOT NULL CHECK (char_length(trim(city)) BETWEEN 1 AND 100),
  state text NOT NULL CHECK (char_length(trim(state)) BETWEEN 1 AND 100),
  postal_code text NOT NULL CHECK (postal_code ~ '^[1-9][0-9]{5}$'),
  country text NOT NULL DEFAULT 'IN' CHECK (country = 'IN'),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_addresses_user_id ON public.addresses (user_id);

CREATE TRIGGER trg_addresses_updated_at
  BEFORE UPDATE ON public.addresses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. Initial Catalog Read Model & Private Inventory Baseline
-- -----------------------------------------------------------------------------
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  description text,
  image_public_id text,
  image_url text,
  display_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_categories_active_order ON public.categories (active, display_order);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  sku text NOT NULL UNIQUE CHECK (char_length(trim(sku)) BETWEEN 1 AND 64),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  description text,
  material_disclosure text,
  plating_disclosure text,
  care_instructions text,
  mrp_paise integer NOT NULL CHECK (mrp_paise >= 0),
  price_paise integer NOT NULL CHECK (price_paise >= 0 AND price_paise <= mrp_paise),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status public.catalog_status NOT NULL DEFAULT 'draft',
  featured_rank integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_products_status_category ON public.products (status, category_id);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku text NOT NULL UNIQUE CHECK (char_length(trim(sku)) BETWEEN 1 AND 64),
  size_label text,
  color_label text,
  price_override_paise integer CHECK (price_override_paise IS NULL OR price_override_paise >= 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_product_variants_product ON public.product_variants (product_id, active);

CREATE TRIGGER trg_product_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE CASCADE,
  cloudinary_public_id text NOT NULL,
  secure_url text NOT NULL,
  alt_text text NOT NULL CHECK (char_length(trim(alt_text)) >= 1),
  sort_order integer NOT NULL DEFAULT 0,
  role public.image_role NOT NULL DEFAULT 'detail',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_product_images_product_order ON public.product_images (product_id, sort_order);

-- Private operational stock table: never exposed to anon or customer roles.
CREATE TABLE public.product_inventory (
  variant_id uuid PRIMARY KEY REFERENCES public.product_variants(id) ON DELETE CASCADE,
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  reserved_quantity integer NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0 AND reserved_quantity <= stock_quantity),
  supplier_notes text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_product_inventory_updated_at
  BEFORE UPDATE ON public.product_inventory
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. Deliberate Least-Privilege Grants & Row Level Security (RLS)
-- -----------------------------------------------------------------------------

-- Enable RLS on every exposed table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_inventory ENABLE ROW LEVEL SECURITY;

-- Profiles: authenticated users manage own profile; owner/support may read
REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;

CREATE POLICY profiles_select_own
  ON public.profiles FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE POLICY profiles_select_owner_support
  ON public.profiles FOR SELECT TO authenticated
  USING (public.is_staff(ARRAY['owner', 'support']::public.staff_role[]));

CREATE POLICY profiles_insert_own
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY profiles_update_own
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- Staff members: read own membership (or all for owner); NO client writes
REVOKE ALL ON TABLE public.staff_members FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.staff_members TO authenticated;

CREATE POLICY staff_members_select_own
  ON public.staff_members FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY staff_members_select_owner
  ON public.staff_members FOR SELECT TO authenticated
  USING (public.is_staff(ARRAY['owner']::public.staff_role[]));

-- Addresses: strict owner-only access
REVOKE ALL ON TABLE public.addresses FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.addresses TO authenticated;

CREATE POLICY addresses_owner_select
  ON public.addresses FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY addresses_owner_insert
  ON public.addresses FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY addresses_owner_update
  ON public.addresses FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY addresses_owner_delete
  ON public.addresses FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Categories: public reads active; staff reads all; owner/catalog_manager write
REVOKE ALL ON TABLE public.categories FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.categories TO authenticated;

CREATE POLICY categories_public_read
  ON public.categories FOR SELECT TO anon, authenticated
  USING (active = true);

CREATE POLICY categories_staff_read
  ON public.categories FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE POLICY categories_staff_insert
  ON public.categories FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

CREATE POLICY categories_staff_update
  ON public.categories FOR UPDATE TO authenticated
  USING (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]))
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

CREATE POLICY categories_staff_delete
  ON public.categories FOR DELETE TO authenticated
  USING (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

-- Products: public reads active only; staff reads all; owner/catalog_manager write
REVOKE ALL ON TABLE public.products FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated;

CREATE POLICY products_public_read
  ON public.products FOR SELECT TO anon, authenticated
  USING (status = 'active');

CREATE POLICY products_staff_read
  ON public.products FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE POLICY products_staff_insert
  ON public.products FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

CREATE POLICY products_staff_update
  ON public.products FOR UPDATE TO authenticated
  USING (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]))
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

CREATE POLICY products_staff_delete
  ON public.products FOR DELETE TO authenticated
  USING (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

-- Product variants: public reads active variants of active products
REVOKE ALL ON TABLE public.product_variants FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.product_variants TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.product_variants TO authenticated;

CREATE POLICY product_variants_public_read
  ON public.product_variants FOR SELECT TO anon, authenticated
  USING (
    active = true
    AND EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_variants.product_id AND p.status = 'active'
    )
  );

CREATE POLICY product_variants_staff_read
  ON public.product_variants FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE POLICY product_variants_staff_insert
  ON public.product_variants FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

CREATE POLICY product_variants_staff_update
  ON public.product_variants FOR UPDATE TO authenticated
  USING (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]))
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

CREATE POLICY product_variants_staff_delete
  ON public.product_variants FOR DELETE TO authenticated
  USING (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

-- Product images: public reads images of active products
REVOKE ALL ON TABLE public.product_images FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.product_images TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.product_images TO authenticated;

CREATE POLICY product_images_public_read
  ON public.product_images FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id AND p.status = 'active'
    )
  );

CREATE POLICY product_images_staff_read
  ON public.product_images FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE POLICY product_images_staff_insert
  ON public.product_images FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

CREATE POLICY product_images_staff_update
  ON public.product_images FOR UPDATE TO authenticated
  USING (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]))
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

CREATE POLICY product_images_staff_delete
  ON public.product_images FOR DELETE TO authenticated
  USING (public.is_staff(ARRAY['owner', 'catalog_manager']::public.staff_role[]));

-- Product inventory: strictly staff-only (zero anon/customer access)
REVOKE ALL ON TABLE public.product_inventory FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.product_inventory TO authenticated;

CREATE POLICY product_inventory_staff_read
  ON public.product_inventory FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE POLICY product_inventory_staff_insert
  ON public.product_inventory FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager', 'fulfillment']::public.staff_role[]));

CREATE POLICY product_inventory_staff_update
  ON public.product_inventory FOR UPDATE TO authenticated
  USING (public.is_staff(ARRAY['owner', 'catalog_manager', 'fulfillment']::public.staff_role[]))
  WITH CHECK (public.is_staff(ARRAY['owner', 'catalog_manager', 'fulfillment']::public.staff_role[]));
