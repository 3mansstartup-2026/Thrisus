-- =============================================================================
-- THRISUS Royal Adornments — T2.2 Staff Audit Log & Hardened Admin Baseline
-- Additive migration adding:
--   - Immutable append-only public.audit_log table (no UPDATE/DELETE grants)
--   - Strict RLS: Owner reads all; active staff read own entries; staff may
--     insert only with actor_user_id = auth.uid() and actor_role = current_staff_role()
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role public.staff_role,
  action text NOT NULL CHECK (char_length(trim(action)) BETWEEN 2 AND 100),
  target_type text NOT NULL CHECK (char_length(trim(target_type)) BETWEEN 2 AND 80),
  target_id text CHECK (target_id IS NULL OR char_length(trim(target_id)) <= 120),
  request_id text NOT NULL DEFAULT gen_random_uuid()::text CHECK (char_length(trim(request_id)) BETWEEN 1 AND 120),
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_created_at
  ON public.audit_log (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_log_actor_created
  ON public.audit_log (actor_user_id, created_at DESC);

-- Enable RLS and grant append-only SELECT/INSERT to authenticated only
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.audit_log FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.audit_log TO authenticated;

CREATE POLICY audit_log_select_owner
  ON public.audit_log FOR SELECT TO authenticated
  USING (public.is_staff(ARRAY['owner']::public.staff_role[]));

CREATE POLICY audit_log_select_staff_own
  ON public.audit_log FOR SELECT TO authenticated
  USING (
    public.is_staff()
    AND actor_user_id = (SELECT auth.uid())
  );

CREATE POLICY audit_log_insert_staff
  ON public.audit_log FOR INSERT TO authenticated
  WITH CHECK (
    public.is_staff()
    AND actor_user_id = (SELECT auth.uid())
    AND actor_role = public.current_staff_role()
  );
