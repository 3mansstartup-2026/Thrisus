-- =============================================================================
-- THRISUS Royal Adornments — T2.3 Catalog Admin SEO & Claims Approval Guardrail
-- Additive migration adding:
--   - seo_title, seo_description, and claims_approved columns on public.products
--   - Ensures unapproved product claims cannot be mistakenly treated as verified
-- =============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS seo_title text CHECK (seo_title IS NULL OR char_length(trim(seo_title)) <= 120),
  ADD COLUMN IF NOT EXISTS seo_description text CHECK (seo_description IS NULL OR char_length(trim(seo_description)) <= 320),
  ADD COLUMN IF NOT EXISTS claims_approved boolean NOT NULL DEFAULT false;
