-- =============================================================================
-- THRISUS Royal Adornments — T3.3 Shiprocket Fulfilment, Tracking & Callbacks
-- Additive migration adding:
--   - public.shipment_status and public.cod_reconciliation_status enums
--   - public.provider_tokens (server-only Shiprocket JWT cache; zero client grants)
--   - public.shipments (one active shipment per order, AWB/courier, dimensions, COD reconciliation)
--   - public.shipment_events (append-only timeline & dedupe fingerprint)
--   - webhook_events.shipment_id additive link
--   - Strict RLS + least-privilege grants (SELECT only for owner & ops staff)
--   - Atomic dispatch lock, result persistence, and tracking/webhook RPCs
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Domain Enums (Idempotent)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'shipment_status' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.shipment_status AS ENUM (
      'not_created',
      'label_created',
      'pickup_scheduled',
      'in_transit',
      'delivered',
      'exception',
      'rto'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'cod_reconciliation_status' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.cod_reconciliation_status AS ENUM (
      'not_applicable',
      'pending',
      'matched',
      'mismatch',
      'missing_collection'
    );
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 2. Server-Only Provider Token Cache (Zero anon/authenticated access)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.provider_tokens (
  provider text PRIMARY KEY CHECK (provider IN ('shiprocket')),
  token_value text NOT NULL CHECK (char_length(trim(token_value)) >= 10),
  expires_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_provider_tokens_updated_at
  BEFORE UPDATE ON public.provider_tokens
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.provider_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.provider_tokens FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Shipments & Immutable Shipment Event History
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL UNIQUE CHECK (char_length(trim(idempotency_key)) BETWEEN 8 AND 128),
  provider text NOT NULL DEFAULT 'shiprocket' CHECK (provider = 'shiprocket'),
  provider_order_id text UNIQUE,
  provider_shipment_id text UNIQUE,
  awb_number text UNIQUE,
  courier_company_id integer,
  courier_name text,
  tracking_url text,
  label_url text,
  status public.shipment_status NOT NULL DEFAULT 'not_created',
  provider_status_code integer,
  provider_status_label text,
  dispatch_lock_token text,
  dispatch_locked_at timestamptz,
  package_weight_grams integer NOT NULL CHECK (package_weight_grams > 0 AND package_weight_grams <= 50000),
  package_length_cm numeric(8,2) NOT NULL CHECK (package_length_cm > 0 AND package_length_cm <= 200),
  package_breadth_cm numeric(8,2) NOT NULL CHECK (package_breadth_cm > 0 AND package_breadth_cm <= 200),
  package_height_cm numeric(8,2) NOT NULL CHECK (package_height_cm > 0 AND package_height_cm <= 200),
  cod_expected_paise integer NOT NULL DEFAULT 0 CHECK (cod_expected_paise >= 0),
  cod_reported_paise integer CHECK (cod_reported_paise IS NULL OR cod_reported_paise >= 0),
  cod_reconciliation_status public.cod_reconciliation_status NOT NULL DEFAULT 'not_applicable',
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  last_attempt_at timestamptz,
  next_retry_at timestamptz,
  last_error_code text CHECK (last_error_code IS NULL OR char_length(trim(last_error_code)) <= 80),
  last_error_message text CHECK (last_error_message IS NULL OR char_length(trim(last_error_message)) <= 240),
  needs_reconciliation boolean NOT NULL DEFAULT false,
  reconciliation_reason text CHECK (reconciliation_reason IS NULL OR char_length(trim(reconciliation_reason)) <= 160),
  latest_event_at timestamptz,
  pickup_scheduled_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shipments_status_updated ON public.shipments (status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_shipments_reconciliation ON public.shipments (needs_reconciliation, updated_at DESC) WHERE needs_reconciliation = true;

CREATE TRIGGER trg_shipments_updated_at
  BEFORE UPDATE ON public.shipments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.shipment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  source text NOT NULL CHECK (source IN ('dispatch', 'webhook', 'poll', 'admin_reconcile')),
  event_fingerprint text NOT NULL UNIQUE CHECK (char_length(trim(event_fingerprint)) BETWEEN 8 AND 180),
  provider_status_code integer,
  provider_status_label text,
  mapped_status public.shipment_status,
  location text,
  activity text,
  event_timestamp timestamptz,
  safe_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shipment_events_shipment_created
  ON public.shipment_events (shipment_id, created_at ASC);

-- Link webhook_events to shipments additively
ALTER TABLE public.webhook_events
  ADD COLUMN IF NOT EXISTS shipment_id uuid REFERENCES public.shipments(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_webhook_events_shipment
  ON public.webhook_events (shipment_id, received_at DESC);

-- -----------------------------------------------------------------------------
-- 4. Deliberate Least-Privilege Grants & Row Level Security (RLS)
-- -----------------------------------------------------------------------------
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipment_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.shipments FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.shipment_events FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.shipments TO authenticated;
GRANT SELECT ON TABLE public.shipment_events TO authenticated;

CREATE POLICY shipments_owner_or_ops_staff_select
  ON public.shipments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = shipments.order_id
        AND (
          o.user_id = (SELECT auth.uid())
          OR public.is_staff(ARRAY['owner', 'fulfillment', 'support']::public.staff_role[])
        )
    )
  );

CREATE POLICY shipment_events_owner_or_ops_staff_select
  ON public.shipment_events FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = shipment_events.order_id
        AND (
          o.user_id = (SELECT auth.uid())
          OR public.is_staff(ARRAY['owner', 'fulfillment', 'support']::public.staff_role[])
        )
    )
  );

-- -----------------------------------------------------------------------------
-- 5. Atomic Server RPCs (service_role ONLY)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.acquire_shipment_dispatch_lock_atomic(
  p_order_id uuid,
  p_idempotency_key text,
  p_lock_token text,
  p_weight_grams integer,
  p_length_cm numeric,
  p_breadth_cm numeric,
  p_height_cm numeric,
  p_allow_reconcile boolean DEFAULT false
)
RETURNS TABLE (
  shipment_id uuid,
  order_id uuid,
  order_number text,
  status public.shipment_status,
  provider_order_id text,
  provider_shipment_id text,
  awb_number text,
  cod_expected_paise integer,
  already_dispatched boolean,
  needs_reconciliation boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_idem_key text := trim(COALESCE(p_idempotency_key, ''));
  v_lock_token text := trim(COALESCE(p_lock_token, ''));
  v_order public.orders%ROWTYPE;
  v_shipment public.shipments%ROWTYPE;
  v_cod_expected integer := 0;
  v_cod_status public.cod_reconciliation_status := 'not_applicable';
BEGIN
  IF char_length(v_idem_key) < 8 OR char_length(v_idem_key) > 128 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Valid idempotency key is required' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_lock_token) < 8 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Lock token is required' USING ERRCODE = '22023';
  END IF;

  IF p_weight_grams IS NULL OR p_weight_grams <= 0 OR p_weight_grams > 50000 THEN
    RAISE EXCEPTION 'MISSING_PACKAGE_WEIGHT' USING ERRCODE = '22023';
  END IF;

  IF p_length_cm IS NULL OR p_length_cm <= 0 OR p_breadth_cm IS NULL OR p_breadth_cm <= 0 OR p_height_cm IS NULL OR p_height_cm <= 0 THEN
    RAISE EXCEPTION 'MISSING_PACKAGE_DIMENSIONS' USING ERRCODE = '22023';
  END IF;

  -- Check duplicate idempotency_key across different orders
  SELECT * INTO v_shipment
  FROM public.shipments s
  WHERE s.idempotency_key = v_idem_key;

  IF FOUND AND v_shipment.order_id <> p_order_id THEN
    RAISE EXCEPTION 'IDEMPOTENCY_KEY_CONFLICT' USING ERRCODE = '23505';
  END IF;

  SELECT * INTO v_order
  FROM public.orders o
  WHERE o.id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.status NOT IN ('confirmed', 'processing') THEN
    RAISE EXCEPTION 'ORDER_NOT_ELIGIBLE_FOR_FULFILMENT' USING ERRCODE = '22023';
  END IF;

  IF v_order.payment_method = 'prepaid' AND v_order.payment_status <> 'captured' THEN
    RAISE EXCEPTION 'PAYMENT_NOT_CAPTURED' USING ERRCODE = '22023';
  END IF;

  IF v_order.payment_method = 'cod' THEN
    IF v_order.total_paise <= 0 OR v_order.cod_verified_at IS NULL THEN
      RAISE EXCEPTION 'COD_NOT_ELIGIBLE' USING ERRCODE = '22023';
    END IF;
    v_cod_expected := v_order.total_paise;
    v_cod_status := 'pending';
  END IF;

  IF v_order.postal_code !~ '^[1-9][0-9]{5}$' OR v_order.postal_code LIKE '9%' THEN
    RAISE EXCEPTION 'INVALID_SHIPPING_PIN' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_shipment
  FROM public.shipments s
  WHERE s.order_id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.shipments (
      order_id, idempotency_key, status,
      dispatch_lock_token, dispatch_locked_at,
      package_weight_grams, package_length_cm, package_breadth_cm, package_height_cm,
      cod_expected_paise, cod_reconciliation_status,
      attempt_count, last_attempt_at
    )
    VALUES (
      p_order_id, v_idem_key, 'not_created',
      v_lock_token, now(),
      p_weight_grams, p_length_cm, p_breadth_cm, p_height_cm,
      v_cod_expected, v_cod_status,
      1, now()
    )
    RETURNING * INTO v_shipment;

    RETURN QUERY SELECT
      v_shipment.id,
      v_shipment.order_id,
      v_order.order_number,
      v_shipment.status,
      v_shipment.provider_order_id,
      v_shipment.provider_shipment_id,
      v_shipment.awb_number,
      v_shipment.cod_expected_paise,
      false,
      false;
    RETURN;
  END IF;

  -- Block concurrent dispatch across isolates while lock is fresh (120 seconds)
  IF v_shipment.dispatch_lock_token IS NOT NULL
     AND v_shipment.dispatch_locked_at IS NOT NULL
     AND v_shipment.dispatch_locked_at > now() - interval '120 seconds' THEN
    RAISE EXCEPTION 'DISPATCH_IN_PROGRESS' USING ERRCODE = '23505';
  END IF;

  -- Prevent duplicate shipment creation once pickup/AWB/transit is complete
  IF v_shipment.status IN ('pickup_scheduled', 'in_transit', 'delivered', 'rto')
     OR (v_shipment.provider_shipment_id IS NOT NULL AND v_shipment.awb_number IS NOT NULL AND v_shipment.pickup_scheduled_at IS NOT NULL) THEN
    RETURN QUERY SELECT
      v_shipment.id,
      v_shipment.order_id,
      v_order.order_number,
      v_shipment.status,
      v_shipment.provider_order_id,
      v_shipment.provider_shipment_id,
      v_shipment.awb_number,
      v_shipment.cod_expected_paise,
      true,
      v_shipment.needs_reconciliation;
    RETURN;
  END IF;

  -- Do not blindly retry non-idempotent create/adhoc after an uncertain timeout
  IF v_shipment.needs_reconciliation
     AND v_shipment.provider_shipment_id IS NULL
     AND NOT p_allow_reconcile THEN
    RAISE EXCEPTION 'RECONCILIATION_REQUIRED_BEFORE_RETRY' USING ERRCODE = '22023';
  END IF;

  UPDATE public.shipments
  SET dispatch_lock_token = v_lock_token,
      dispatch_locked_at = now(),
      package_weight_grams = p_weight_grams,
      package_length_cm = p_length_cm,
      package_breadth_cm = p_breadth_cm,
      package_height_cm = p_height_cm,
      attempt_count = attempt_count + 1,
      last_attempt_at = now()
  WHERE id = v_shipment.id
  RETURNING * INTO v_shipment;

  RETURN QUERY SELECT
    v_shipment.id,
    v_shipment.order_id,
    v_order.order_number,
    v_shipment.status,
    v_shipment.provider_order_id,
    v_shipment.provider_shipment_id,
    v_shipment.awb_number,
    v_shipment.cod_expected_paise,
    false,
    v_shipment.needs_reconciliation;
END;
$$;

REVOKE ALL ON FUNCTION public.acquire_shipment_dispatch_lock_atomic(uuid, text, text, integer, numeric, numeric, numeric, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_shipment_dispatch_lock_atomic(uuid, text, text, integer, numeric, numeric, numeric, boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.record_shipment_dispatch_result_atomic(
  p_shipment_id uuid,
  p_lock_token text,
  p_succeeded boolean,
  p_provider_order_id text DEFAULT NULL,
  p_provider_shipment_id text DEFAULT NULL,
  p_awb_number text DEFAULT NULL,
  p_courier_company_id integer DEFAULT NULL,
  p_courier_name text DEFAULT NULL,
  p_tracking_url text DEFAULT NULL,
  p_label_url text DEFAULT NULL,
  p_status public.shipment_status DEFAULT NULL,
  p_provider_status_code integer DEFAULT NULL,
  p_provider_status_label text DEFAULT NULL,
  p_pickup_scheduled boolean DEFAULT false,
  p_error_code text DEFAULT NULL,
  p_error_message text DEFAULT NULL,
  p_needs_reconciliation boolean DEFAULT false,
  p_reconciliation_reason text DEFAULT NULL,
  p_event_fingerprint text DEFAULT NULL,
  p_actor_user_id uuid DEFAULT NULL
)
RETURNS public.shipments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_shipment public.shipments%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_next_status public.shipment_status;
  v_next_order_status public.order_status;
BEGIN
  SELECT * INTO v_shipment
  FROM public.shipments s
  WHERE s.id = p_shipment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SHIPMENT_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_shipment.dispatch_lock_token IS DISTINCT FROM trim(COALESCE(p_lock_token, '')) THEN
    RAISE EXCEPTION 'DISPATCH_LOCK_MISMATCH' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order
  FROM public.orders o
  WHERE o.id = v_shipment.order_id
  FOR UPDATE;

  v_next_status := COALESCE(p_status, v_shipment.status);

  UPDATE public.shipments
  SET provider_order_id = COALESCE(NULLIF(trim(COALESCE(p_provider_order_id, '')), ''), provider_order_id),
      provider_shipment_id = COALESCE(NULLIF(trim(COALESCE(p_provider_shipment_id, '')), ''), provider_shipment_id),
      awb_number = COALESCE(NULLIF(trim(COALESCE(p_awb_number, '')), ''), awb_number),
      courier_company_id = COALESCE(p_courier_company_id, courier_company_id),
      courier_name = COALESCE(NULLIF(trim(COALESCE(p_courier_name, '')), ''), courier_name),
      tracking_url = COALESCE(NULLIF(trim(COALESCE(p_tracking_url, '')), ''), tracking_url),
      label_url = COALESCE(NULLIF(trim(COALESCE(p_label_url, '')), ''), label_url),
      status = v_next_status,
      provider_status_code = COALESCE(p_provider_status_code, provider_status_code),
      provider_status_label = COALESCE(NULLIF(trim(COALESCE(p_provider_status_label, '')), ''), provider_status_label),
      pickup_scheduled_at = CASE WHEN p_pickup_scheduled THEN COALESCE(pickup_scheduled_at, now()) ELSE pickup_scheduled_at END,
      dispatch_lock_token = NULL,
      dispatch_locked_at = NULL,
      last_error_code = CASE WHEN p_succeeded THEN NULL ELSE p_error_code END,
      last_error_message = CASE WHEN p_succeeded THEN NULL ELSE p_error_message END,
      next_retry_at = CASE WHEN p_succeeded OR p_needs_reconciliation THEN NULL ELSE now() + interval '5 minutes' END,
      needs_reconciliation = p_needs_reconciliation,
      reconciliation_reason = CASE WHEN p_needs_reconciliation THEN p_reconciliation_reason ELSE NULL END
  WHERE id = v_shipment.id
  RETURNING * INTO v_shipment;

  IF p_event_fingerprint IS NOT NULL AND char_length(trim(p_event_fingerprint)) >= 8 THEN
    INSERT INTO public.shipment_events (
      shipment_id, order_id, source, event_fingerprint,
      provider_status_code, provider_status_label, mapped_status,
      activity, event_timestamp, safe_summary
    )
    VALUES (
      v_shipment.id,
      v_shipment.order_id,
      'dispatch',
      trim(p_event_fingerprint),
      p_provider_status_code,
      p_provider_status_label,
      v_next_status,
      CASE
        WHEN p_succeeded AND p_pickup_scheduled THEN 'Shipment created, AWB assigned, and pickup scheduled.'
        WHEN p_succeeded THEN 'Shipment registered with Shiprocket.'
        ELSE COALESCE(p_error_message, 'Shipment dispatch step failed.')
      END,
      now(),
      jsonb_build_object(
        'succeeded', p_succeeded,
        'needsReconciliation', p_needs_reconciliation,
        'errorCode', p_error_code
      )
    )
    ON CONFLICT (event_fingerprint) DO NOTHING;
  END IF;

  -- Project forward order status to processing when shipment label/pickup is created
  -- Never alter payment_status or regress shipped/delivered/cancelled orders
  IF p_succeeded AND v_order.status = 'confirmed' AND v_next_status IN ('label_created', 'pickup_scheduled') THEN
    v_next_order_status := 'processing';
    UPDATE public.orders
    SET status = v_next_order_status
    WHERE id = v_order.id;

    INSERT INTO public.order_status_history (
      order_id, from_status, to_status, source, reason_code, note, actor_user_id
    )
    VALUES (
      v_order.id, v_order.status, v_next_order_status, 'system', 'shipment_created',
      'Shipment prepared for courier dispatch.', p_actor_user_id
    );
  END IF;

  RETURN v_shipment;
END;
$$;

REVOKE ALL ON FUNCTION public.record_shipment_dispatch_result_atomic(uuid, text, boolean, text, text, text, integer, text, text, text, public.shipment_status, integer, text, boolean, text, text, boolean, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_shipment_dispatch_result_atomic(uuid, text, boolean, text, text, text, integer, text, text, text, public.shipment_status, integer, text, boolean, text, text, boolean, text, text, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.apply_shipment_tracking_update_atomic(
  p_shipment_id uuid,
  p_source text,
  p_event_fingerprint text,
  p_awb_number text DEFAULT NULL,
  p_provider_shipment_id text DEFAULT NULL,
  p_mapped_status public.shipment_status DEFAULT NULL,
  p_provider_status_code integer DEFAULT NULL,
  p_provider_status_label text DEFAULT NULL,
  p_is_unknown_status boolean DEFAULT false,
  p_location text DEFAULT NULL,
  p_activity text DEFAULT NULL,
  p_event_timestamp timestamptz DEFAULT NULL,
  p_courier_name text DEFAULT NULL,
  p_tracking_url text DEFAULT NULL,
  p_cod_reported_paise integer DEFAULT NULL
)
RETURNS TABLE (
  shipment_id uuid,
  order_id uuid,
  shipment_status public.shipment_status,
  order_status public.order_status,
  cod_reconciliation_status public.cod_reconciliation_status,
  applied boolean,
  disposition text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_shipment public.shipments%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_effective_ts timestamptz := COALESCE(p_event_timestamp, now());
  v_allowed boolean := false;
  v_cod_status public.cod_reconciliation_status;
  v_needs_reconcile boolean;
  v_reconcile_reason text;
  v_next_order_status public.order_status;
BEGIN
  IF p_source NOT IN ('webhook', 'poll', 'admin_reconcile') THEN
    RAISE EXCEPTION 'INVALID_EVENT_SOURCE' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_shipment
  FROM public.shipments s
  WHERE s.id = p_shipment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SHIPMENT_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_order
  FROM public.orders o
  WHERE o.id = v_shipment.order_id
  FOR UPDATE;

  -- Enforce strict AWB & provider shipment binding
  IF p_awb_number IS NOT NULL AND v_shipment.awb_number IS NOT NULL AND trim(p_awb_number) <> v_shipment.awb_number THEN
    UPDATE public.shipments
    SET needs_reconciliation = true,
        reconciliation_reason = 'AWB_MISMATCH'
    WHERE id = v_shipment.id;

    RETURN QUERY SELECT
      v_shipment.id, v_shipment.order_id, v_shipment.status, v_order.status,
      v_shipment.cod_reconciliation_status, false, 'awb_mismatch'::text;
    RETURN;
  END IF;

  IF p_provider_shipment_id IS NOT NULL AND v_shipment.provider_shipment_id IS NOT NULL AND trim(p_provider_shipment_id) <> v_shipment.provider_shipment_id THEN
    UPDATE public.shipments
    SET needs_reconciliation = true,
        reconciliation_reason = 'SHIPMENT_ID_MISMATCH'
    WHERE id = v_shipment.id;

    RETURN QUERY SELECT
      v_shipment.id, v_shipment.order_id, v_shipment.status, v_order.status,
      v_shipment.cod_reconciliation_status, false, 'shipment_id_mismatch'::text;
    RETURN;
  END IF;

  -- Deduplicate identical tracking event fingerprint
  IF EXISTS (
    SELECT 1 FROM public.shipment_events se WHERE se.event_fingerprint = trim(p_event_fingerprint)
  ) THEN
    RETURN QUERY SELECT
      v_shipment.id, v_shipment.order_id, v_shipment.status, v_order.status,
      v_shipment.cod_reconciliation_status, false, 'duplicate_event'::text;
    RETURN;
  END IF;

  -- Unknown status must be quarantined for reconciliation without corrupting current state
  IF p_is_unknown_status OR p_mapped_status IS NULL THEN
    INSERT INTO public.shipment_events (
      shipment_id, order_id, source, event_fingerprint,
      provider_status_code, provider_status_label, mapped_status,
      location, activity, event_timestamp, safe_summary
    )
    VALUES (
      v_shipment.id, v_shipment.order_id, p_source, trim(p_event_fingerprint),
      p_provider_status_code, p_provider_status_label, NULL,
      p_location, p_activity, v_effective_ts,
      jsonb_build_object('unknownStatus', true)
    )
    ON CONFLICT (event_fingerprint) DO NOTHING;

    UPDATE public.shipments
    SET needs_reconciliation = true,
        reconciliation_reason = 'UNKNOWN_PROVIDER_STATUS',
        provider_status_code = COALESCE(p_provider_status_code, provider_status_code),
        provider_status_label = COALESCE(p_provider_status_label, provider_status_label)
    WHERE id = v_shipment.id;

    RETURN QUERY SELECT
      v_shipment.id, v_shipment.order_id, v_shipment.status, v_order.status,
      v_shipment.cod_reconciliation_status, false, 'reconciliation_required'::text;
    RETURN;
  END IF;

  -- Reject delayed/out-of-order updates older than latest event or regressing terminal states
  IF p_event_timestamp IS NOT NULL AND v_shipment.latest_event_at IS NOT NULL AND p_event_timestamp < v_shipment.latest_event_at THEN
    INSERT INTO public.shipment_events (
      shipment_id, order_id, source, event_fingerprint,
      provider_status_code, provider_status_label, mapped_status,
      location, activity, event_timestamp, safe_summary
    )
    VALUES (
      v_shipment.id, v_shipment.order_id, p_source, trim(p_event_fingerprint),
      p_provider_status_code, p_provider_status_label, p_mapped_status,
      p_location, p_activity, v_effective_ts,
      jsonb_build_object('outOfOrder', true)
    )
    ON CONFLICT (event_fingerprint) DO NOTHING;

    RETURN QUERY SELECT
      v_shipment.id, v_shipment.order_id, v_shipment.status, v_order.status,
      v_shipment.cod_reconciliation_status, false, 'ignored_out_of_order'::text;
    RETURN;
  END IF;

  -- Legal transition matrix (never auto-regress terminal delivered or rto)
  IF v_shipment.status = p_mapped_status THEN
    v_allowed := true;
  ELSIF v_shipment.status = 'not_created' AND p_mapped_status IN ('label_created', 'pickup_scheduled', 'in_transit', 'delivered', 'exception', 'rto') THEN
    v_allowed := true;
  ELSIF v_shipment.status = 'label_created' AND p_mapped_status IN ('pickup_scheduled', 'in_transit', 'delivered', 'exception', 'rto') THEN
    v_allowed := true;
  ELSIF v_shipment.status = 'pickup_scheduled' AND p_mapped_status IN ('in_transit', 'delivered', 'exception', 'rto') THEN
    v_allowed := true;
  ELSIF v_shipment.status = 'in_transit' AND p_mapped_status IN ('delivered', 'exception', 'rto') THEN
    v_allowed := true;
  ELSIF v_shipment.status = 'exception' AND p_mapped_status IN ('pickup_scheduled', 'in_transit', 'delivered', 'rto') THEN
    v_allowed := true;
  ELSE
    v_allowed := false;
  END IF;

  IF NOT v_allowed THEN
    INSERT INTO public.shipment_events (
      shipment_id, order_id, source, event_fingerprint,
      provider_status_code, provider_status_label, mapped_status,
      location, activity, event_timestamp, safe_summary
    )
    VALUES (
      v_shipment.id, v_shipment.order_id, p_source, trim(p_event_fingerprint),
      p_provider_status_code, p_provider_status_label, p_mapped_status,
      p_location, p_activity, v_effective_ts,
      jsonb_build_object('rejectedTransitionFrom', v_shipment.status::text)
    )
    ON CONFLICT (event_fingerprint) DO NOTHING;

    RETURN QUERY SELECT
      v_shipment.id, v_shipment.order_id, v_shipment.status, v_order.status,
      v_shipment.cod_reconciliation_status, false, 'ignored_out_of_order'::text;
    RETURN;
  END IF;

  -- COD reconciliation check
  v_cod_status := v_shipment.cod_reconciliation_status;
  v_needs_reconcile := v_shipment.needs_reconciliation;
  v_reconcile_reason := v_shipment.reconciliation_reason;

  IF v_order.payment_method = 'cod' THEN
    IF p_cod_reported_paise IS NOT NULL THEN
      IF p_cod_reported_paise = v_shipment.cod_expected_paise THEN
        v_cod_status := 'matched';
      ELSE
        v_cod_status := 'mismatch';
        v_needs_reconcile := true;
        v_reconcile_reason := 'COD_AMOUNT_MISMATCH';
      END IF;
    ELSIF p_mapped_status = 'delivered' AND v_cod_status = 'pending' THEN
      v_cod_status := 'missing_collection';
      v_needs_reconcile := true;
      v_reconcile_reason := 'COD_COLLECTION_UNREPORTED';
    END IF;
  END IF;

  IF p_mapped_status IN ('exception', 'rto') THEN
    v_needs_reconcile := true;
    v_reconcile_reason := COALESCE(v_reconcile_reason, upper(p_mapped_status::text));
  END IF;

  UPDATE public.shipments
  SET status = p_mapped_status,
      provider_status_code = COALESCE(p_provider_status_code, provider_status_code),
      provider_status_label = COALESCE(NULLIF(trim(COALESCE(p_provider_status_label, '')), ''), provider_status_label),
      courier_name = COALESCE(NULLIF(trim(COALESCE(p_courier_name, '')), ''), courier_name),
      tracking_url = COALESCE(NULLIF(trim(COALESCE(p_tracking_url, '')), ''), tracking_url),
      cod_reported_paise = COALESCE(p_cod_reported_paise, cod_reported_paise),
      cod_reconciliation_status = v_cod_status,
      needs_reconciliation = v_needs_reconcile,
      reconciliation_reason = v_reconcile_reason,
      latest_event_at = GREATEST(COALESCE(latest_event_at, v_effective_ts), v_effective_ts),
      pickup_scheduled_at = CASE WHEN p_mapped_status IN ('pickup_scheduled', 'in_transit', 'delivered') THEN COALESCE(pickup_scheduled_at, v_effective_ts) ELSE pickup_scheduled_at END,
      shipped_at = CASE WHEN p_mapped_status IN ('in_transit', 'delivered') THEN COALESCE(shipped_at, v_effective_ts) ELSE shipped_at END,
      delivered_at = CASE WHEN p_mapped_status = 'delivered' THEN COALESCE(delivered_at, v_effective_ts) ELSE delivered_at END
  WHERE id = v_shipment.id
  RETURNING * INTO v_shipment;

  INSERT INTO public.shipment_events (
    shipment_id, order_id, source, event_fingerprint,
    provider_status_code, provider_status_label, mapped_status,
    location, activity, event_timestamp, safe_summary
  )
  VALUES (
    v_shipment.id, v_shipment.order_id, p_source, trim(p_event_fingerprint),
    p_provider_status_code, p_provider_status_label, p_mapped_status,
    p_location, p_activity, v_effective_ts,
    jsonb_build_object(
      'codReconciliation', v_cod_status::text,
      'needsReconciliation', v_needs_reconcile
    )
  )
  ON CONFLICT (event_fingerprint) DO NOTHING;

  -- Project forward order state only (never modify payment_status)
  v_next_order_status := v_order.status;
  IF p_mapped_status IN ('label_created', 'pickup_scheduled') AND v_order.status = 'confirmed' THEN
    v_next_order_status := 'processing';
  ELSIF p_mapped_status = 'in_transit' AND v_order.status IN ('confirmed', 'processing') THEN
    v_next_order_status := 'shipped';
  ELSIF p_mapped_status = 'delivered' AND v_order.status IN ('confirmed', 'processing', 'shipped') THEN
    v_next_order_status := 'delivered';
  END IF;

  IF v_next_order_status <> v_order.status THEN
    UPDATE public.orders SET status = v_next_order_status WHERE id = v_order.id;

    INSERT INTO public.order_status_history (
      order_id, from_status, to_status, source, reason_code, note
    )
    VALUES (
      v_order.id, v_order.status, v_next_order_status, p_source,
      COALESCE(p_provider_status_label, p_mapped_status::text),
      COALESCE(p_activity, 'Shipment status updated from Shiprocket.')
    );
  END IF;

  RETURN QUERY SELECT
    v_shipment.id, v_shipment.order_id, v_shipment.status, v_next_order_status,
    v_shipment.cod_reconciliation_status, true,
    CASE WHEN v_needs_reconcile THEN 'reconciliation_required'::text ELSE 'processed'::text END;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_shipment_tracking_update_atomic(uuid, text, text, text, text, public.shipment_status, integer, text, boolean, text, text, timestamptz, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_shipment_tracking_update_atomic(uuid, text, text, text, text, public.shipment_status, integer, text, boolean, text, text, timestamptz, text, text, integer) TO service_role;
