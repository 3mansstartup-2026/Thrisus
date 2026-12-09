-- =============================================================================
-- THRISUS Royal Adornments — Synthetic Development & RLS Test Seed Fixtures
-- NEVER run against production. Contains synthetic test accounts and catalog data only.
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
  v_cat_bridal    uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
  v_cat_earrings  uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4';
  v_cat_bangles   uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5';
  v_cat_empty     uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6';

  v_prod_active   uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
  v_prod_draft    uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
  v_prod_archived uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3';
  v_prod_bridal   uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4';
  v_prod_earring  uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5';
  v_prod_bangle   uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6';

  v_var_active    uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
  v_var_draft     uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2';
  v_var_archived  uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3';
  v_var_bridal_1  uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc4';
  v_var_bridal_2  uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc5';
  v_var_earring   uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc6';
  v_var_bangle_s  uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc7';
  v_var_bangle_m  uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc8';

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

  -- 4. Seed synthetic catalog categories (aligned with storefront nav + empty & hidden fixtures)
  INSERT INTO public.categories (id, slug, name, description, display_order, active)
  VALUES
    (v_cat_necklaces, 'necklaces',       'Necklaces',       'Synthetic necklace fixtures for development', 1, true),
    (v_cat_bridal,    'bridal',          'Bridal Sets',     'Synthetic bridal adornment fixtures for development', 2, true),
    (v_cat_earrings,  'earrings',        'Earrings',        'Synthetic earring fixtures for development', 3, true),
    (v_cat_bangles,   'bangles',         'Bangles',         'Synthetic bangle fixtures for development', 4, true),
    (v_cat_empty,     'maang-tikka',     'Maang Tikka',     'Active empty category fixture for edge-case verification', 5, true),
    (v_cat_inactive,  'hidden-category', 'Hidden Category', 'Inactive category that anon must not read', 99, false)
  ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    display_order = EXCLUDED.display_order,
    active = EXCLUDED.active;

  -- 5. Seed synthetic products (active, draft, and archived; zero fabricated claims)
  INSERT INTO public.products (
    id, category_id, slug, sku, title, description,
    material_disclosure, plating_disclosure, care_instructions,
    claims_approved, mrp_paise, price_paise, status, featured_rank,
    occasion, primary_color, badge_label, weight_grams, dimensions_text
  )
  VALUES
    (
      v_prod_active, v_cat_necklaces, 'synthetic-haram-set', 'TH-SEED-001',
      'Synthetic Temple-Style Haram Set',
      'Synthetic sample imitation necklace set for development and layout checks.',
      'Copper-zinc alloy base (synthetic sample)',
      'Gold-tone decorative finish (synthetic sample; pending client verification)',
      'Wipe gently with a soft dry cloth after wear and store in a closed pouch away from moisture.',
      true, 299900, 249900, 'active', 1,
      'festive', 'Antique Gold', 'bestseller', 85.00, 'Length: 42 cm adjustable cord'
    ),
    (
      v_prod_bridal, v_cat_bridal, 'synthetic-bridal-choker-suite', 'TH-SEED-003',
      'Synthetic Bridal Choker Suite',
      'Synthetic bridal choker and matching earring set for catalog filtering checks.',
      'Brass-alloy base with synthetic stones (sample)',
      'Matte antique-tone finish (synthetic sample; pending client verification)',
      'Keep away from perfume and water; store flat in a lined box.',
      true, 499900, 429900, 'active', 2,
      'bridal', 'Ruby Gold', 'new', 120.00, 'Choker width: 4.5 cm'
    ),
    (
      v_prod_earring, v_cat_earrings, 'synthetic-jhumka-pair', 'TH-SEED-004',
      'Synthetic Festive Jhumka Pair',
      'Synthetic bell-drop jhumka fixture for category and price-range testing.',
      'Metal alloy with faux pearl drops (synthetic sample)',
      'Antique gold-tone finish (synthetic sample)',
      'Store in an individual zip pouch after each wear.',
      true, 129900, 99900, 'active', 3,
      'daily', 'Pearl Gold', NULL, 24.50, 'Drop length: 5 cm'
    ),
    (
      v_prod_bangle, v_cat_bangles, 'synthetic-kundan-bangle-pair', 'TH-SEED-005',
      'Synthetic Stone Bangle Pair',
      'Synthetic multi-size bangle pair fixture with out-of-stock and in-stock variants.',
      'Brass alloy with glass stones (synthetic sample)',
      'Warm gold-tone finish (synthetic sample)',
      'Avoid direct water contact; wipe dry before storing.',
      true, 189900, 149900, 'active', 4,
      'festive', 'Emerald Gold', 'limited', 56.00, 'Available in 2-4 and 2-6 sizes'
    ),
    (
      v_prod_draft, v_cat_necklaces, 'synthetic-draft-item', 'TH-SEED-002',
      'Synthetic Draft Item',
      'Draft fixture product hidden from anon and customers.',
      'Brass alloy (synthetic draft)',
      'Pending approval',
      'Dry cloth wipe only.',
      false, 199900, 159900, 'draft', NULL,
      'festive', 'Gold', NULL, 40.00, NULL
    ),
    (
      v_prod_archived, v_cat_necklaces, 'synthetic-archived-item', 'TH-SEED-006',
      'Synthetic Archived Item',
      'Archived fixture product hidden from anon and customers.',
      'Brass alloy (synthetic archived)',
      'Pending approval',
      'Dry cloth wipe only.',
      false, 159900, 129900, 'archived', NULL,
      'daily', 'Silver', NULL, 30.00, NULL
    )
  ON CONFLICT (id) DO UPDATE SET
    category_id = EXCLUDED.category_id,
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    material_disclosure = EXCLUDED.material_disclosure,
    plating_disclosure = EXCLUDED.plating_disclosure,
    care_instructions = EXCLUDED.care_instructions,
    claims_approved = EXCLUDED.claims_approved,
    mrp_paise = EXCLUDED.mrp_paise,
    price_paise = EXCLUDED.price_paise,
    status = EXCLUDED.status,
    featured_rank = EXCLUDED.featured_rank,
    occasion = EXCLUDED.occasion,
    primary_color = EXCLUDED.primary_color,
    badge_label = EXCLUDED.badge_label,
    weight_grams = EXCLUDED.weight_grams,
    dimensions_text = EXCLUDED.dimensions_text;

  -- 6. Seed variants (including active & inactive variants on active products)
  INSERT INTO public.product_variants (id, product_id, sku, size_label, color_label, price_override_paise, active)
  VALUES
    (v_var_active,   v_prod_active,   'TH-SEED-001-STD', 'Standard', 'Antique Gold', NULL, true),
    (v_var_draft,    v_prod_draft,    'TH-SEED-002-STD', 'Standard', 'Antique Gold', NULL, true),
    (v_var_archived, v_prod_archived, 'TH-SEED-006-STD', 'Standard', 'Silver Tone',  NULL, true),
    (v_var_bridal_1, v_prod_bridal,   'TH-SEED-003-RUB', 'Adjustable', 'Ruby Gold',  NULL, true),
    (v_var_bridal_2, v_prod_bridal,   'TH-SEED-003-HID', 'Adjustable', 'Hidden Inactive', 449900, false),
    (v_var_earring,  v_prod_earring,  'TH-SEED-004-STD', 'One Size', 'Pearl Gold',   NULL, true),
    (v_var_bangle_s, v_prod_bangle,   'TH-SEED-005-24',  '2-4',      'Emerald Gold', NULL, true),
    (v_var_bangle_m, v_prod_bangle,   'TH-SEED-005-26',  '2-6',      'Emerald Gold', 159900, true)
  ON CONFLICT (id) DO UPDATE SET
    sku = EXCLUDED.sku,
    size_label = EXCLUDED.size_label,
    color_label = EXCLUDED.color_label,
    price_override_paise = EXCLUDED.price_override_paise,
    active = EXCLUDED.active;

  -- 7. Seed images with intrinsic mobile-ready width/height metadata
  INSERT INTO public.product_images (
    id, product_id, variant_id, cloudinary_public_id, secure_url, alt_text, sort_order, role, width, height
  )
  VALUES
    ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1', v_prod_active,   v_var_active,   'thrisus/dev/seed-active',   'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'Synthetic haram necklace set front view', 0, 'hero', 800, 1000),
    ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2', v_prod_draft,    v_var_draft,    'thrisus/dev/seed-draft',    'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'Synthetic draft necklace fixture', 0, 'hero', 800, 1000),
    ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3', v_prod_bridal,   v_var_bridal_1, 'thrisus/dev/seed-bridal',   'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'Synthetic bridal choker suite', 0, 'hero', 800, 1000),
    ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee4', v_prod_earring,  v_var_earring,  'thrisus/dev/seed-earring',  'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'Synthetic festive jhumka pair', 0, 'hero', 800, 1000),
    ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5', v_prod_bangle,   v_var_bangle_s, 'thrisus/dev/seed-bangle',   'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'Synthetic stone bangle pair', 0, 'hero', 800, 1000),
    ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee6', v_prod_archived, v_var_archived, 'thrisus/dev/seed-archived', 'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'Synthetic archived item', 0, 'hero', 800, 1000)
  ON CONFLICT (id) DO UPDATE SET
    width = EXCLUDED.width,
    height = EXCLUDED.height,
    alt_text = EXCLUDED.alt_text;

  -- 8. Seed private operational inventory (never exposed to anon/customers)
  INSERT INTO public.product_inventory (variant_id, stock_quantity, reserved_quantity, supplier_notes)
  VALUES
    (v_var_active,   12, 1, 'Synthetic internal supplier note — never public'),
    (v_var_draft,    5,  0, 'Synthetic draft stock note — never public'),
    (v_var_archived, 3,  0, 'Synthetic archived stock note — never public'),
    (v_var_bridal_1, 6,  2, 'Synthetic bridal stock note — never public'),
    (v_var_bridal_2, 0,  0, 'Inactive variant stock note — never public'),
    (v_var_earring,  0,  0, 'Out-of-stock active product test fixture — never public'),
    (v_var_bangle_s, 4,  0, 'Size 2-4 in stock — never public'),
    (v_var_bangle_m, 0,  0, 'Size 2-6 out of stock — never public')
  ON CONFLICT (variant_id) DO UPDATE SET
    stock_quantity = EXCLUDED.stock_quantity,
    reserved_quantity = EXCLUDED.reserved_quantity;

  -- 9. Seed synthetic wishlist for Customer A (for Customer A/B isolation checks)
  INSERT INTO public.wishlists (id, user_id)
  VALUES
    ('ffffffff-ffff-4fff-8fff-fffffffffff1', v_customer_a)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.wishlist_items (id, wishlist_id, user_id, product_id)
  VALUES
    ('ffffffff-ffff-4fff-8fff-fffffffffff2', 'ffffffff-ffff-4fff-8fff-fffffffffff1', v_customer_a, v_prod_active)
  ON CONFLICT (user_id, product_id) DO NOTHING;

  -- 10. Seed synthetic promotions (active capped vs expired) & sample pending review
  INSERT INTO public.promotions (
    id, code, description, discount_type, discount_value, max_discount_paise,
    min_order_paise, usage_limit, used_count, per_user_limit, stackable,
    starts_at, expires_at, active, created_by
  )
  VALUES
    (
      '12121212-1212-4121-8121-121212121201',
      'FESTIVE10',
      'Synthetic 10% capped fixture promotion',
      'percent', 10, 50000, 100000, 50, 0, 1, false,
      now() - interval '1 day', now() + interval '30 days', true, v_owner
    ),
    (
      '12121212-1212-4121-8121-121212121202',
      'EXPIRED20',
      'Synthetic expired fixture promotion',
      'percent', 20, 50000, 100000, 10, 0, 1, false,
      now() - interval '30 days', now() - interval '1 day', true, v_owner
    )
  ON CONFLICT (code) DO NOTHING;

  INSERT INTO public.reviews (
    id, product_id, user_id, author_display_name, rating, title, body,
    verified_purchase, moderation_state
  )
  VALUES
    (
      '13131313-1313-4131-8131-131313131301',
      v_prod_active,
      v_customer_a,
      'Customer A',
      5,
      'Synthetic pending review',
      'Synthetic pending review fixture awaiting staff moderation.',
      false,
      'pending'
    ),
    (
      '13131313-1313-4131-8131-131313131302',
      v_prod_bridal,
      v_customer_b,
      'Customer B',
      4,
      'Synthetic approved review',
      'Synthetic approved review fixture visible publicly.',
      true,
      'approved'
    )
  ON CONFLICT (id) DO NOTHING;
END
$$;
