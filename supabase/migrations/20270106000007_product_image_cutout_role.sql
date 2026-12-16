-- Stage A: Add 'cutout' role to public.image_role for pre-extracted transparent Try-On PNGs
ALTER TYPE public.image_role ADD VALUE IF NOT EXISTS 'cutout';
