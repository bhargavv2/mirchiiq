-- MirchiIQ Security Audit, Consent & Integrity Tables (Section 15 & 16)

CREATE TABLE IF NOT EXISTS security_audit_events (
  event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_id TEXT NOT NULL,
  organization_id UUID REFERENCES organizations(id),
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('allow', 'deny', 'error')),
  reason_code TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  previous_chain_hash TEXT NOT NULL,
  chain_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS consent_records (
  consent_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_user_id TEXT NOT NULL,
  grantee_org_id UUID REFERENCES organizations(id),
  purpose TEXT NOT NULL CHECK (
    purpose IN ('decision_assist', 'drying_log', 'tariff_share', 'weather_location', 'buyer_passport')
  ),
  notice_version TEXT NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  withdrawn_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS decision_integrity_records (
  decision_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id UUID NOT NULL REFERENCES lots(id) ON DELETE CASCADE,
  actor_user_id TEXT NOT NULL,
  market_data_version TEXT NOT NULL,
  storage_tariff_version TEXT NOT NULL,
  algorithm_version TEXT NOT NULL,
  simulation_seed BIGINT NOT NULL,
  result_hash TEXT NOT NULL,
  integrity_signature TEXT NOT NULL,
  data_freshness TEXT NOT NULL,
  assumptions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE security_audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE decision_integrity_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY security_audit_admin_only ON security_audit_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM memberships m
      WHERE m.user_id = public.current_actor_id()
        AND m.role = 'owner'
        AND m.status = 'active'
    )
  );

CREATE POLICY consent_farmer_owner ON consent_records
  FOR ALL USING (farmer_user_id = public.current_actor_id())
  WITH CHECK (farmer_user_id = public.current_actor_id());

CREATE POLICY decision_integrity_owner ON decision_integrity_records
  FOR ALL USING (actor_user_id = public.current_actor_id())
  WITH CHECK (actor_user_id = public.current_actor_id());

DROP TRIGGER IF EXISTS trg_security_audit_immutable ON security_audit_events;
CREATE TRIGGER trg_security_audit_immutable
  BEFORE UPDATE OR DELETE ON security_audit_events
  FOR EACH ROW EXECUTE FUNCTION public.prevent_ledger_mutation();
