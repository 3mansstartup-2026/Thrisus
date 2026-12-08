-- =============================================================================
-- THRISUS Royal Adornments — Synthetic Development & RLS Test Seed Fixtures
-- NEVER run against production. Contains synthetic test accounts only.
-- =============================================================================

DO $$
DECLARE
  v_customer_a uuid := '11111111-1111-4111-8111-111111111111';
  v_customer_b uuid := '22222222-2222-4222-8222-222222222222';
  v_owner      uuid := '33333333-3333-4333-8333-333333333333';
  v_catalog    uuid := '44444444-4444-4444-8444-444444444444';
  v_fulfill    uuid := '55555555-5555-4555-8555-555555555555';
  v_support    uuid := '66666666-6666-4666-8666-666666666666';

  v_cat_necklaces uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  v_cat_inactive  uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  v_prod_active   uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
  v_prod_draft    uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
  v_var_active    uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
  v_var_draft     uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2';

  v_pw_hash text := extensions.crypt('ThrisusSeed#2026', extensions.gen_salt('bf'));
BEGIN
  -- 1. Seed synthetic auth users (Customer A/B + 4 staff roles)
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  VALUES
    ('00000000-0000-0000-0000-000000000000', v_customer_a, 'authenticated', 'authenticated', 'customer-a@thrisus.test', v_pw_hash, now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Customer A"}'::jsonb, now(), now()),
    ('00000000-0000-0000-0000-000000000000', v_customer_b, 'authenticated', 'authenticated', 'customer-b@thrisus.test', v_pw_hash, now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Customer B"}'::jsonb, now(), now()),
    ('00000000-0000-0000-0000-000000000000', v_owner,      'authenticated', 'authenticated', 'owner@thrisus.test',      v_pw_hash, now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Seed Owner"}'::jsonb, now(), now()),
    ('00000000-0000-0000-0000-000000000000', v_catalog,    'authenticated', 'authenticated', 'catalog@thrisus.test',    v_pw_hash, now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Seed Catalog Manager"}'::jsonb, now(), now()),
    ('00000000-0000-0000-0000-000000000000', v_fulfill,    'authenticated', 'authenticated', 'fulfillment@thrisus.test',v_pw_hash, now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Seed Fulfillment"}'::jsonb, now(), now()),
    ('00000000-0000-0000-0000-000000000000', v_support,    'authenticated', 'authenticated', 'support@thrisus.test',    v_pw_hash, now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"Seed Support"}'::jsonb, now(), now())
  ON CONFLICT (id) DO NOTHING;

  -- 2. Seed server-managed staff memberships (never customer A/B)
  INSERT INTO public.staff_members (user_id, role, active, assigned_by)
  VALUES
    (v_owner,   'owner',           true, v_owner),
    (v_catalog, 'catalog_manager', true, v_owner),
    (v_fulfill, 'fulfillment',     true, v_owner),
    (v_support, 'support',         true, v_owner)
  ON CONFLICT (user_id) DO NOTHING;

  -- 3. Seed synthetic customer addresses for Customer A vs Customer B isolation checks
  INSERT INTO public.addresses (id, user_id, recipient_name, phone, line1, city, state, postal_code, is_default)
  VALUES
    ('dddddddd-dddd-4ddd-8ddd-ddddddddddd1', v_customer_a, 'Customer A Synthetic', '+919000000001', '10 Synthetic Palace Road', 'Jaipur', 'Rajasthan', '302001', true),
    ('dddddddd-dddd-4ddd-8ddd-ddddddddddd2', v_customer_b, 'Customer B Synthetic', '+919000000002', '22 Synthetic Bazaar Lane', 'Chennai', 'Tamil Nadu', '600001', true)
  ON CONFLICT (id) DO NOTHING;

  -- 4. Seed initial catalog fixtures (published vs draft/inactive)
  INSERT INTO public.categories (id, slug, name, description, display_order, active)
  VALUES
    (v_cat_necklaces, 'synthetic-necklaces', 'Synthetic Necklaces', 'Seed category for RLS visibility verification', 1, true),
    (v_cat_inactive,  'hidden-category',     'Hidden Category',     'Inactive category that anon must not read', 2, false)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.products (id, category_id, slug, sku, title, description, mrp_paise, price_paise, status, featured_rank)
  VALUES
    (v_prod_active, v_cat_necklaces, 'synthetic-haram-set', 'TH-SEED-001', 'Synthetic Haram Set', 'Active fixture product for public read verification', 299900, 249900, 'active', 1),
    (v_prod_draft,  v_cat_necklaces, 'synthetic-draft-item','TH-SEED-002', 'Synthetic Draft Item', 'Draft fixture product hidden from anon and customers', 199900, 159900, 'draft', NULL)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.product_variants (id, product_id, sku, size_label, color_label, active)
  VALUES
    (v_var_active, v_prod_active, 'TH-SEED-001-STD', 'Standard', 'Antique Gold Tone', true),
    (v_var_draft,  v_prod_draft,  'TH-SEED-002-STD', 'Standard', 'Antique Gold Tone', true)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.product_images (id, product_id, variant_id, cloudinary_public_id, secure_url, alt_text, sort_order, role)
  VALUES
    ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1', v_prod_active, v_var_active, 'thrisus/dev/seed-active', 'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'Synthetic published necklace fixture', 0, 'hero'),
    ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2', v_prod_draft,  v_var_draft,  'thrisus/dev/seed-draft',  'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'Synthetic draft necklace fixture', 0, 'hero')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.product_inventory (variant_id, stock_quantity, reserved_quantity, supplier_notes)
  VALUES
    (v_var_active, 12, 1, 'Synthetic internal supplier note — never public'),
    (v_var_draft,  5,  0, 'Synthetic draft stock note — never public')
  ON CONFLICT (variant_id) DO NOTHING;
END
$$;
