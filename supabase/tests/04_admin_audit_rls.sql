-- =============================================================================
-- THRISUS Royal Adornments — T2.2 @admin & @rls Audit Log Allow/Deny Matrix
-- Verifies:
--   - anon and customers (Customer A) are denied audit_log reads/writes
--   - Lower staff roles (Catalog Manager, Fulfillment, Support) can insert own
--     audit entries and read ONLY their own entries, and cannot spoof actor_role
--   - Owner can read all audit_log entries
--   - Lower staff roles cannot insert/update staff_members
-- =============================================================================

BEGIN;
SELECT plan(10);

-- Seed two synthetic audit rows as postgres for matrix checks
INSERT INTO public.audit_log (actor_user_id, actor_role, action, target_type, target_id, summary)
VALUES
  ('33333333-3333-4333-8333-333333333333', 'owner', 'staff.role_updated', 'staff_members', '44444444-4444-4444-8444-444444444444', '{"role":"catalog_manager"}'::jsonb),
  ('44444444-4444-4444-8444-444444444444', 'catalog_manager', 'catalog.preview_checked', 'products', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', '{"status":"ok"}'::jsonb);

-- 1. ANON denied
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{}', true);

SELECT throws_ok(
  $$SELECT count(*) FROM public.audit_log$$,
  '42501',
  NULL,
  'anon is denied SELECT on audit_log'
);

-- 2. CUSTOMER A denied
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT count(*)::int FROM public.audit_log),
  0,
  'Customer A sees zero audit_log entries'
);

SELECT throws_ok(
  $$INSERT INTO public.audit_log (actor_user_id, actor_role, action, target_type)
    VALUES ('11111111-1111-4111-8111-111111111111', 'owner', 'forged.action', 'audit_log')$$,
  '42501',
  NULL,
  'Customer A cannot insert into audit_log'
);

-- 3. CATALOG MANAGER: sees own entries only, cannot spoof actor_role='owner', cannot write staff_members
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT count(*)::int FROM public.audit_log),
  1,
  'Catalog Manager sees only own audit_log entries'
);

SELECT throws_ok(
  $$INSERT INTO public.audit_log (actor_user_id, actor_role, action, target_type)
    VALUES ('44444444-4444-4444-8444-444444444444', 'owner', 'spoof.role', 'audit_log')$$,
  '42501',
  NULL,
  'Catalog Manager cannot spoof actor_role=owner in audit_log'
);

SELECT throws_ok(
  $$INSERT INTO public.staff_members (user_id, role)
    VALUES ('44444444-4444-4444-8444-444444444444', 'owner')$$,
  '42501',
  NULL,
  'Catalog Manager cannot escalate own role in staff_members'
);

-- 4. FULFILLMENT & SUPPORT: cannot read Owner or Catalog Manager audit rows, cannot update audit_log
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT count(*)::int FROM public.audit_log),
  0,
  'Fulfillment cannot read other staff audit_log entries'
);

SELECT throws_ok(
  $$UPDATE public.audit_log SET action = 'tampered'$$,
  '42501',
  NULL,
  'Staff cannot UPDATE immutable audit_log'
);

SELECT throws_ok(
  $$DELETE FROM public.audit_log$$,
  '42501',
  NULL,
  'Staff cannot DELETE immutable audit_log'
);

-- 5. OWNER: sees all audit_log entries
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}',
  true
);

SELECT is(
  (SELECT count(*)::int >= 2 FROM public.audit_log),
  true,
  'Owner can read all audit_log entries'
);

SELECT * FROM finish();
ROLLBACK;
