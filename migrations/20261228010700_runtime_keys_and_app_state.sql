-- MirchiIQ Production Runtime Key Store (OWASP ASVS Secret Persistence Across Cold Starts)
-- Owned by the database migration role; RLS enabled with zero anon/authenticated policies.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS mirchiiq_runtime_keys (
  key_name TEXT PRIMARY KEY,
  key_value TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE mirchiiq_runtime_keys ENABLE ROW LEVEL SECURITY;

-- Pre-populate persistent server-side cryptographic signing & encryption keys if missing
INSERT INTO mirchiiq_runtime_keys (key_name, key_value)
VALUES
  ('signing_secret', encode(gen_random_bytes(48), 'hex')),
  ('data_key_hex', encode(gen_random_bytes(32), 'hex'))
ON CONFLICT (key_name) DO NOTHING;
