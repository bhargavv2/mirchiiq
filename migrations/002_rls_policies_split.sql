-- MirchiIQ Multi-Tenant Row-Level Security Policies (Split SELECT, INSERT, UPDATE, DELETE)
-- Baseline: OWASP ASVS Level 2 / Section 3 Multi-Tenant Database Security

-- Add explicit organization_id tenant column to tenant-scoped tables
ALTER TABLE lots ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE tariffs ADD COLUMN IF NOT EXISTS owner_user_id TEXT;
ALTER TABLE obligations ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);

-- Helper: returns active organization_ids for the authenticated actor
CREATE OR REPLACE FUNCTION public.actor_organization_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
AS $$
  SELECT m.organization_id
  FROM memberships m
  WHERE m.user_id = public.current_actor_id()
    AND m.status = 'active'
    AND (m.expires_at IS NULL OR m.expires_at > now());
$$;

-- Replace combined policies on lots with explicit per-operation policies
DROP POLICY IF EXISTS lots_scoped_access ON lots;
DROP POLICY IF EXISTS lots_owner_write ON lots;

CREATE POLICY lots_select_policy ON lots
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM farmers f
      WHERE f.id = farmer_id AND f.owner_user_id = public.current_actor_id()
    )
    OR (
      organization_id IN (SELECT public.actor_organization_ids())
      AND public.has_farmer_access(farmer_id, 'decision_assist')
    )
  );

CREATE POLICY lots_insert_policy ON lots
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM farmers f
      WHERE f.id = farmer_id AND f.owner_user_id = public.current_actor_id()
    )
  );

CREATE POLICY lots_update_policy ON lots
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM farmers f
      WHERE f.id = farmer_id AND f.owner_user_id = public.current_actor_id()
    )
  ) WITH CHECK (
    -- Prevent transferring ownership without explicit authorization
    EXISTS (
      SELECT 1 FROM farmers f
      WHERE f.id = farmer_id AND f.owner_user_id = public.current_actor_id()
    )
  );

CREATE POLICY lots_delete_policy ON lots
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM farmers f
      WHERE f.id = farmer_id AND f.owner_user_id = public.current_actor_id()
    )
  );

-- Tariffs tenant isolation: Company A operators can never modify Company B tariffs
ALTER TABLE tariffs ENABLE ROW LEVEL SECURITY;

CREATE POLICY tariffs_select_policy ON tariffs
  FOR SELECT USING (
    organization_id IS NULL
    OR organization_id IN (SELECT public.actor_organization_ids())
  );

CREATE POLICY tariffs_insert_policy ON tariffs
  FOR INSERT WITH CHECK (
    organization_id IN (SELECT public.actor_organization_ids())
  );

CREATE POLICY tariffs_update_policy ON tariffs
  FOR UPDATE USING (
    organization_id IN (SELECT public.actor_organization_ids())
  ) WITH CHECK (
    organization_id IN (SELECT public.actor_organization_ids())
  );

CREATE POLICY tariffs_delete_policy ON tariffs
  FOR DELETE USING (false); -- Preserve historical tariff terms
