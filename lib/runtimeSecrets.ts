import crypto from "crypto";
import { Pool } from "pg";

let secretsPool: Pool | null = null;
let loadPromise: Promise<void> | null = null;

function hasConfiguredProdSecrets(): boolean {
  const signing = process.env.MIRCHIIQ_SIGNING_SECRET;
  const dataKey = process.env.MIRCHIIQ_DATA_KEY_HEX;
  return Boolean(
    signing &&
      signing.length >= 32 &&
      dataKey &&
      /^[0-9a-fA-F]{64}$/.test(dataKey)
  );
}

/**
 * Ensures production HMAC signing and AES-256-GCM master keys are loaded consistently
 * across all serverless Lambda instances on AWS Amplify Gen 3 / Next.js.
 *
 * Precedence:
 * 1. Explicit `MIRCHIIQ_SIGNING_SECRET` + `MIRCHIIQ_DATA_KEY_HEX` env vars (if provided).
 * 2. Persistent `mirchiiq_runtime_keys` table in the provisioned PostgreSQL database
 *    (populated by migration `20261228010700_runtime_keys_and_app_state.sql`).
 * 3. In non-production (`dev`/`test`), returns cleanly so local helpers behave deterministically.
 */
export async function ensureProductionSecretsLoaded(): Promise<void> {
  if (process.env.NODE_ENV !== "production" || hasConfiguredProdSecrets()) {
    return;
  }

  const connStr = process.env.DATABASE_URL;
  if (!connStr) {
    // Allow security/encryption.ts to fail closed cleanly when neither env nor DB exists.
    return;
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    try {
      if (!secretsPool) {
        secretsPool = new Pool({
          connectionString: connStr,
          max: 3,
          ssl:
            connStr.includes("localhost") || connStr.includes("127.0.0.1")
              ? false
              : { rejectUnauthorized: true }
        });
      }

      // Ensure table & rows exist in case code boots against a fresh schema
      await secretsPool.query(`
        CREATE TABLE IF NOT EXISTS mirchiiq_runtime_keys (
          key_name TEXT PRIMARY KEY,
          key_value TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `);

      const defaultSigning = crypto.randomBytes(48).toString("hex");
      const defaultDataKey = crypto.randomBytes(32).toString("hex");

      await secretsPool.query(
        `INSERT INTO mirchiiq_runtime_keys (key_name, key_value)
         VALUES ('signing_secret', $1), ('data_key_hex', $2)
         ON CONFLICT (key_name) DO NOTHING`,
        [defaultSigning, defaultDataKey]
      );

      const res = await secretsPool.query<{ key_name: string; key_value: string }>(
        `SELECT key_name, key_value FROM mirchiiq_runtime_keys WHERE key_name IN ('signing_secret', 'data_key_hex')`
      );

      for (const row of res.rows) {
        if (row.key_name === "signing_secret" && !process.env.MIRCHIIQ_SIGNING_SECRET) {
          process.env.MIRCHIIQ_SIGNING_SECRET = row.key_value;
        }
        if (row.key_name === "data_key_hex" && !process.env.MIRCHIIQ_DATA_KEY_HEX) {
          process.env.MIRCHIIQ_DATA_KEY_HEX = row.key_value;
        }
      }
    } finally {
      if (!hasConfiguredProdSecrets()) {
        loadPromise = null;
      }
    }
  })();

  return loadPromise;
}
