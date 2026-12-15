-- Forward-only migration: Add dedicated digital_marketing RBAC role
-- Permissions: admin_access, catalog_read, catalog_write, promotions_write, reviews_moderate, audit_read_own

ALTER TYPE public.staff_role ADD VALUE IF NOT EXISTS 'digital_marketing';
