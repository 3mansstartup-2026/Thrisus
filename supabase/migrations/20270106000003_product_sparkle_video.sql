-- =============================================================================
-- Forward-only migration: persist optional 9:16 sparkle reel video URL on products
-- =============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sparkle_video_url text;
