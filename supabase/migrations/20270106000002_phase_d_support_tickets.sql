-- =============================================================================
-- Phase D: Customer Care & Bridal Stylist Desk (support_tickets + support_messages)
-- Forward-only migration; preserves all T0-T3 tables and RLS contracts.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number text NOT NULL UNIQUE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  topic text NOT NULL DEFAULT 'general' CHECK (topic IN ('bridal-stylist', 'order-support', 'returns-exchange', 'general')),
  customer_name text NOT NULL,
  customer_contact text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  assigned_staff_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_role text NOT NULL,
  sender_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  body text NOT NULL,
  is_internal_note boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_status_topic
  ON public.support_tickets (status, topic, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_support_messages_ticket
  ON public.support_messages (ticket_id, created_at ASC);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.support_tickets FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.support_messages FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.support_tickets TO authenticated;
GRANT SELECT, INSERT ON TABLE public.support_messages TO authenticated;

CREATE POLICY support_tickets_staff_read
  ON public.support_tickets FOR SELECT TO authenticated
  USING (public.is_staff(ARRAY['owner', 'support', 'fulfillment']::public.staff_role[]));

CREATE POLICY support_tickets_staff_insert
  ON public.support_tickets FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(ARRAY['owner', 'support', 'fulfillment']::public.staff_role[]));

CREATE POLICY support_tickets_staff_update
  ON public.support_tickets FOR UPDATE TO authenticated
  USING (public.is_staff(ARRAY['owner', 'support', 'fulfillment']::public.staff_role[]))
  WITH CHECK (public.is_staff(ARRAY['owner', 'support', 'fulfillment']::public.staff_role[]));

CREATE POLICY support_messages_staff_read
  ON public.support_messages FOR SELECT TO authenticated
  USING (public.is_staff(ARRAY['owner', 'support', 'fulfillment']::public.staff_role[]));

CREATE POLICY support_messages_staff_insert
  ON public.support_messages FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(ARRAY['owner', 'support', 'fulfillment']::public.staff_role[]));
