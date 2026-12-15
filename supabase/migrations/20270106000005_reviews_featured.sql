-- Forward-only migration: Add is_featured toggle to public.reviews for Verified Buyer Reviews Moderation Desk

ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;
