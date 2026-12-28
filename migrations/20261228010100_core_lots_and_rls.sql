-- MirchiIQ Core Schema & Row-Level Security (PostgreSQL / AWS Amplify Gen 3 / PostgREST)
-- Page 13 & 14 specification: integer paise, integer grams, strict RLS, atomic stock events, audit without private payloads.

CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA extensions CASCADE;

-- Helper returning authenticated user ID from Amplify / Better Auth / PostgREST JWT claim
CREATE OR REPLACE FUNCTION public.current_actor_id()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claim.sub', true), ''),
    NULLIF((current_setting('request.jwt.claims', true)::jsonb ->> 'sub'), '')
  );
$$;

-- 1. Organizations & Memberships (prevent self-assigned operator roles)
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  org_type TEXT NOT NULL CHECK (org_type IN ('fpo', 'cold_storage', 'platform')),
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'operator', 'viewer')),
  status TEXT NOT NULL CHECK (status IN ('active', 'suspended', 'revoked')),
  assigned_by TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

-- 2. Farmers & Scoped Consent Permissions
CREATE TABLE IF NOT EXISTS farmers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id TEXT NOT NULL UNIQUE,
  preferred_language TEXT NOT NULL DEFAULT 'te' CHECK (preferred_language IN ('te', 'en')),
  alias TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('decision_assist', 'drying_log', 'tariff_share')),
  status TEXT NOT NULL CHECK (status IN ('active', 'withdrawn', 'expired')),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  withdrawn_at TIMESTAMPTZ
);

-- 3. Lots & Append-only Stock Events
CREATE TABLE IF NOT EXISTS lots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  alias TEXT NOT NULL,
  variety TEXT NOT NULL,
  crop_year INTEGER NOT NULL,
  crop_status TEXT NOT NULL CHECK (crop_status IN ('new_crop', 'stored_stock')),
  grade TEXT NOT NULL DEFAULT 'UNSPECIFIED',
  stalk_status TEXT NOT NULL CHECK (stalk_status IN ('with_stalk', 'without_stalk')),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  starting_bags INTEGER NOT NULL CHECK (starting_bags >= 0),
  confirmed_added_bags INTEGER NOT NULL DEFAULT 0 CHECK (confirmed_added_bags >= 0),
  free_bags INTEGER NOT NULL CHECK (free_bags >= 0),
  stored_unpledged_bags INTEGER NOT NULL DEFAULT 0 CHECK (stored_unpledged_bags >= 0),
  pledged_bags INTEGER NOT NULL DEFAULT 0 CHECK (pledged_bags >= 0),
  sold_bags INTEGER NOT NULL DEFAULT 0 CHECK (sold_bags >= 0),
  documented_removed_bags INTEGER NOT NULL DEFAULT 0 CHECK (documented_removed_bags >= 0),
  net_grams BIGINT NOT NULL CHECK (net_grams >= 0),
  parent_lot_id UUID REFERENCES lots(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_bag_conservation CHECK (
    free_bags + stored_unpledged_bags + pledged_bags + sold_bags + documented_removed_bags
    = starting_bags + confirmed_added_bags
  )
);

CREATE TABLE IF NOT EXISTS stock_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id UUID NOT NULL REFERENCES lots(id) ON DELETE CASCADE,
  actor_user_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  expected_revision INTEGER NOT NULL,
  resulting_revision INTEGER NOT NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'RECEIPT',
      'TRANSFER_TO_STORAGE',
      'PLEDGE',
      'RELEASE_PLEDGE',
      'SALE',
      'LOSS_OR_REMOVAL',
      'REPACK_SPLIT'
    )
  ),
  bag_delta INTEGER NOT NULL,
  net_grams_delta BIGINT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (actor_user_id, idempotency_key)
);

-- 4. KallamGuard Drying Batches & Readings
CREATE TABLE IF NOT EXISTS drying_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id UUID NOT NULL REFERENCES lots(id) ON DELETE CASCADE,
  sample_id TEXT NOT NULL,
  tray_label TEXT NOT NULL,
  initial_moisture_pct NUMERIC(5,2),
  initial_moisture_method TEXT NOT NULL CHECK (initial_moisture_method IN ('meter', 'lab', 'unknown')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES drying_batches(id) ON DELETE CASCADE,
  device_event_id TEXT NOT NULL,
  tare_grams INTEGER NOT NULL CHECK (tare_grams >= 0),
  gross_grams INTEGER NOT NULL CHECK (gross_grams >= 0),
  net_grams INTEGER NOT NULL CHECK (net_grams >= 0),
  measurement_method TEXT NOT NULL CHECK (measurement_method IN ('scale', 'meter', 'visual')),
  meter_moisture_pct NUMERIC(5,2),
  captured_at TIMESTAMPTZ NOT NULL,
  server_received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  operator_user_id TEXT NOT NULL,
  correction_of_reading_id UUID REFERENCES readings(id),
  spill_logged BOOLEAN NOT NULL DEFAULT false,
  rewetting_logged BOOLEAN NOT NULL DEFAULT false,
  sample_swapped BOOLEAN NOT NULL DEFAULT false,
  material_removed BOOLEAN NOT NULL DEFAULT false,
  implausible_flagged BOOLEAN NOT NULL DEFAULT false,
  observation_note TEXT
);

-- 5. Offers & Tariffs (preserve historical terms)
CREATE TABLE IF NOT EXISTS tariffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id),
  facility_name TEXT NOT NULL,
  billing_mode TEXT NOT NULL CHECK (
    billing_mode IN ('upfront_per_retained_bag', 'at_withdrawal_per_retained_bag', 'split_prepaid_and_withdrawal')
  ),
  rate_paise_per_bag BIGINT NOT NULL CHECK (rate_paise_per_bag >= 0),
  prepaid_paise_per_bag BIGINT NOT NULL DEFAULT 0,
  withdrawal_paise_per_bag BIGINT NOT NULL DEFAULT 0,
  weight_band_min_grams INTEGER NOT NULL,
  weight_band_max_grams INTEGER NOT NULL,
  billing_period_days INTEGER NOT NULL CHECK (billing_period_days > 0),
  included_services JSONB NOT NULL DEFAULT '[]'::jsonb,
  effective_from DATE NOT NULL,
  effective_until DATE,
  source TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id UUID NOT NULL REFERENCES lots(id) ON DELETE CASCADE,
  quote_unit TEXT NOT NULL CHECK (quote_unit IN ('per_kg', 'per_qtl')),
  entered_quote_paise BIGINT NOT NULL CHECK (entered_quote_paise > 0),
  price_per_qtl_paise BIGINT NOT NULL CHECK (price_per_qtl_paise > 0),
  commission_bps INTEGER NOT NULL CHECK (commission_bps >= 0),
  handling_paise_per_bag BIGINT NOT NULL CHECK (handling_paise_per_bag >= 0),
  fixed_charges_paise BIGINT NOT NULL DEFAULT 0,
  sale_date DATE NOT NULL,
  settlement_date DATE,
  settlement_uncertain BOOLEAN NOT NULL DEFAULT false,
  source TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Market Prices, Import Batches, Quarantine & Weather Forecasts
CREATE TABLE IF NOT EXISTS price_import_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_url TEXT NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL,
  file_checksum TEXT NOT NULL,
  license_note TEXT NOT NULL,
  record_count INTEGER NOT NULL,
  quarantined_count INTEGER NOT NULL,
  parser_version TEXT NOT NULL,
  published_atomically BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES price_import_batches(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  market TEXT NOT NULL,
  commodity TEXT NOT NULL,
  crop_type TEXT NOT NULL CHECK (crop_type IN ('dried_pod', 'green_chilli')),
  grade TEXT NOT NULL,
  variety TEXT NOT NULL,
  unit TEXT NOT NULL CHECK (unit IN ('Rs/Quintal', 'Rs/Kg')),
  trading_date DATE NOT NULL,
  min_paise BIGINT NOT NULL CHECK (min_paise > 0),
  modal_paise BIGINT NOT NULL CHECK (modal_paise > 0),
  max_paise BIGINT NOT NULL CHECK (max_paise > 0),
  arrivals_quintals NUMERIC(12,2),
  revision INTEGER NOT NULL DEFAULT 1,
  validation_status TEXT NOT NULL DEFAULT 'validated',
  raw_reference JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (source, market, commodity, grade, variety, trading_date, revision)
);

CREATE TABLE IF NOT EXISTS forecasts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location_key TEXT NOT NULL,
  provider TEXT NOT NULL,
  model_issued_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  forecast_hour_utc TIMESTAMPTZ NOT NULL,
  precipitation_mm NUMERIC(6,2) NOT NULL,
  rain_probability_pct INTEGER NOT NULL,
  raw_reference JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Private Obligations & Pledges
CREATE TABLE IF NOT EXISTS obligations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  amount_due_paise BIGINT NOT NULL CHECK (amount_due_paise >= 0),
  due_date DATE NOT NULL,
  settled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pledges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id UUID NOT NULL REFERENCES lots(id) ON DELETE CASCADE,
  lender_name TEXT NOT NULL,
  pledged_bags INTEGER NOT NULL CHECK (pledged_bags > 0),
  approved_valuation_paise BIGINT NOT NULL,
  approved_net_advance_paise BIGINT NOT NULL,
  disbursement_date DATE,
  repayment_date DATE,
  annual_interest_bps INTEGER NOT NULL,
  release_state TEXT NOT NULL CHECK (release_state IN ('in_progress', 'approved', 'disbursed', 'released', 'settled')),
  actual_repaid_paise BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Decision Runs, Public Passports & Audit Events
CREATE TABLE IF NOT EXISTS decision_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id UUID NOT NULL REFERENCES lots(id) ON DELETE CASCADE,
  actor_user_id TEXT NOT NULL,
  input_snapshot JSONB NOT NULL,
  engine_version TEXT NOT NULL,
  data_version TEXT NOT NULL,
  seed BIGINT,
  result_summary JSONB NOT NULL,
  exclusions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS passports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id UUID NOT NULL REFERENCES lots(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL,
  token_digest TEXT NOT NULL UNIQUE,
  public_field_snapshot JSONB NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  action TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb, -- Never store private debt/cash amounts here
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Helper: verify farmer ownership or active scoped consent for operator
CREATE OR REPLACE FUNCTION public.has_farmer_access(target_farmer_id UUID, req_purpose TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM farmers f
    WHERE f.id = target_farmer_id
      AND f.owner_user_id = public.current_actor_id()
  )
  OR EXISTS (
    SELECT 1 FROM permissions p
    JOIN memberships m ON m.organization_id = p.organization_id
    WHERE p.farmer_id = target_farmer_id
      AND p.purpose = req_purpose
      AND p.status = 'active'
      AND (p.expires_at IS NULL OR p.expires_at > now())
      AND m.user_id = public.current_actor_id()
      AND m.status = 'active'
      AND (m.expires_at IS NULL OR m.expires_at > now())
  );
$$;

-- Enable Row-Level Security on EVERY private table
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE farmers ENABLE ROW LEVEL SECURITY;
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE drying_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE obligations ENABLE ROW LEVEL SECURITY;
ALTER TABLE pledges ENABLE ROW LEVEL SECURITY;
ALTER TABLE decision_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE passports ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY farmers_owner_all ON farmers
  FOR ALL USING (owner_user_id = public.current_actor_id())
  WITH CHECK (owner_user_id = public.current_actor_id());

CREATE POLICY permissions_owner_manage ON permissions
  FOR ALL USING (
    EXISTS (SELECT 1 FROM farmers f WHERE f.id = farmer_id AND f.owner_user_id = public.current_actor_id())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM farmers f WHERE f.id = farmer_id AND f.owner_user_id = public.current_actor_id())
  );

-- Prevent self-assigned operator roles: only existing org owner can insert/update memberships
CREATE POLICY memberships_read_own ON memberships
  FOR SELECT USING (user_id = public.current_actor_id());

CREATE POLICY memberships_owner_manage ON memberships
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM memberships m
      WHERE m.organization_id = organization_id
        AND m.user_id = public.current_actor_id()
        AND m.role = 'owner'
        AND m.status = 'active'
    )
  );

CREATE POLICY lots_scoped_access ON lots
  FOR SELECT USING (public.has_farmer_access(farmer_id, 'decision_assist'));

CREATE POLICY lots_owner_write ON lots
  FOR ALL USING (
    EXISTS (SELECT 1 FROM farmers f WHERE f.id = farmer_id AND f.owner_user_id = public.current_actor_id())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM farmers f WHERE f.id = farmer_id AND f.owner_user_id = public.current_actor_id())
  );

-- Obligations & Pledges: strictly owner-only (never expose private cash due/debt to operators or buyers)
CREATE POLICY obligations_owner_only ON obligations
  FOR ALL USING (
    EXISTS (SELECT 1 FROM farmers f WHERE f.id = farmer_id AND f.owner_user_id = public.current_actor_id())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM farmers f WHERE f.id = farmer_id AND f.owner_user_id = public.current_actor_id())
  );

CREATE POLICY pledges_owner_only ON pledges
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM lots l JOIN farmers f ON f.id = l.farmer_id
      WHERE l.id = lot_id AND f.owner_user_id = public.current_actor_id()
    )
  );

CREATE POLICY drying_batches_access ON drying_batches
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM lots l WHERE l.id = lot_id AND public.has_farmer_access(l.farmer_id, 'drying_log')
    )
  );

CREATE POLICY readings_access ON readings
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM drying_batches b JOIN lots l ON l.id = b.lot_id
      WHERE b.id = batch_id AND public.has_farmer_access(l.farmer_id, 'drying_log')
    )
  );

CREATE POLICY passports_owner_manage ON passports
  FOR ALL USING (owner_user_id = public.current_actor_id())
  WITH CHECK (owner_user_id = public.current_actor_id());

CREATE POLICY decision_runs_owner_only ON decision_runs
  FOR ALL USING (actor_user_id = public.current_actor_id())
  WITH CHECK (actor_user_id = public.current_actor_id());

CREATE POLICY stock_events_access ON stock_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM lots l WHERE l.id = lot_id AND public.has_farmer_access(l.farmer_id, 'decision_assist')
    )
  );

CREATE POLICY offers_owner_only ON offers
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM lots l JOIN farmers f ON f.id = l.farmer_id
      WHERE l.id = lot_id AND f.owner_user_id = public.current_actor_id()
    )
  );

CREATE POLICY audit_events_actor_read ON audit_events
  FOR SELECT USING (actor_user_id = public.current_actor_id());
