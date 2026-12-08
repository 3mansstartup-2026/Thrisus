-- =============================================================================
-- THRISUS Royal Adornments — T1.1 Published Catalog Read Contract Migration
-- Additive migration extending T0.2 catalog tables with:
--   - Catalog filter/badge metadata (occasion, primary_color, badge_label, dimensions)
--   - Stable uppercase SKU format constraints
--   - Mobile image dimensions (width, height) for aspect-ratio placeholders
--   - Safe published_variant_availability view (boolean in_stock only; no counts/notes)
--   - Partial indexes for paginated public catalog queries
-- =============================================================================

-- 1. Extend public.products with approved filter/badge/specification fields
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS occasion text CHECK (occasion IS NULL OR occasion IN ('bridal', 'festive', 'daily')),
  ADD COLUMN IF NOT EXISTS primary_color text CHECK (primary_color IS NULL OR char_length(trim(primary_color)) BETWEEN 1 AND 40),
  ADD COLUMN IF NOT EXISTS badge_label text CHECK (badge_label IS NULL OR badge_label IN ('new', 'bestseller', 'limited')),
  ADD COLUMN IF NOT EXISTS weight_grams numeric(7,2) CHECK (weight_grams IS NULL OR weight_grams >= 0),
  ADD COLUMN IF NOT EXISTS dimensions_text text CHECK (dimensions_text IS NULL OR char_length(trim(dimensions_text)) <= 120);

-- Enforce stable uppercase alphanumeric + hyphen SKU rule
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_products_sku_format'
      AND conrelid = 'public.products'::regclass
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT chk_products_sku_format
      CHECK (sku ~ '^[A-Z0-9]+(?:-[A-Z0-9]+)*$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_product_variants_sku_format'
      AND conrelid = 'public.product_variants'::regclass
  ) THEN
    ALTER TABLE public.product_variants
      ADD CONSTRAINT chk_product_variants_sku_format
      CHECK (sku ~ '^[A-Z0-9]+(?:-[A-Z0-9]+)*$');
  END IF;
END
$$;

-- 2. Extend public.product_images with intrinsic dimensions for mobile CLS prevention
ALTER TABLE public.product_images
  ADD COLUMN IF NOT EXISTS width integer CHECK (width IS NULL OR width > 0),
  ADD COLUMN IF NOT EXISTS height integer CHECK (height IS NULL OR height > 0);

-- 3. Partial indexes supporting paginated published catalog queries
CREATE INDEX IF NOT EXISTS idx_products_active_featured
  ON public.products (featured_rank ASC NULLS LAST, created_at DESC, id DESC)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_products_active_created
  ON public.products (created_at DESC, id DESC)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_products_active_price
  ON public.products (price_paise ASC, id ASC)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_products_active_occasion
  ON public.products (occasion)
  WHERE status = 'active';

-- 4. Safe boolean availability view for published variants ONLY
-- Exposes variant_id and in_stock boolean without revealing stock_quantity,
-- reserved_quantity, supplier_notes, or draft/archived products.
CREATE OR REPLACE VIEW public.published_variant_availability AS
SELECT
  pv.id AS variant_id,
  COALESCE((pi.stock_quantity - pi.reserved_quantity) > 0, false) AS in_stock
FROM public.product_variants pv
JOIN public.products p ON p.id = pv.product_id
LEFT JOIN public.product_inventory pi ON pi.variant_id = pv.id
WHERE p.status = 'active'
  AND pv.active = true;

REVOKE ALL ON TABLE public.published_variant_availability FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.published_variant_availability TO anon, authenticated;
