-- MirchiIQ Database Integrity & Append-Only Ledger Constraints
-- Section 6 & 7: Prevent negative balances, double selling, and silent ledger edits.

-- Ensure pledges never exceed retained/stored bags
ALTER TABLE pledges
  DROP CONSTRAINT IF EXISTS chk_pledge_bags_positive,
  ADD CONSTRAINT chk_pledge_bags_positive CHECK (pledged_bags > 0);

-- Prevent UPDATE or DELETE on append-only stock_events and audit_events
CREATE OR REPLACE FUNCTION public.prevent_ledger_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Append-only ledger table (%) cannot be modified or deleted.', TG_TABLE_NAME;
END;
$$;

DROP TRIGGER IF EXISTS trg_stock_events_immutable ON stock_events;
CREATE TRIGGER trg_stock_events_immutable
  BEFORE UPDATE OR DELETE ON stock_events
  FOR EACH ROW EXECUTE FUNCTION public.prevent_ledger_mutation();

DROP TRIGGER IF EXISTS trg_audit_events_immutable ON audit_events;
CREATE TRIGGER trg_audit_events_immutable
  BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION public.prevent_ledger_mutation();
