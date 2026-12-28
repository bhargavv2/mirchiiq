import crypto from "crypto";
import { getSharedMirchiPgPool, isPostgresConfigured } from "./amplifyDbConnector";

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
 * Reads persistent random keys from PostgreSQL (`mirchiiq_runtime_keys`) using either
 * `DATABASE_URL` or the native Amplify Gen 3 IAM Postgres Relay (`AMPLIFY_DATABASE_HOST`).
 */
export async function ensureProductionSecretsLoaded(): Promise<void> {
  if (process.env.NODE_ENV !== "production" || hasConfiguredProdSecrets()) {
    return;
  }

  if (!isPostgresConfigured()) {
    return;
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    try {
      const pool = getSharedMirchiPgPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS mirchiiq_runtime_keys (
          key_name TEXT PRIMARY KEY,
          key_value TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `);

      const defaultSigning = crypto.randomBytes(48).toString("hex");
      const defaultDataKey = crypto.randomBytes(32).toString("hex");

      await pool.query(
        `INSERT INTO mirchiiq_runtime_keys (key_name, key_value)
         VALUES ('signing_secret', $1), ('data_key_hex', $2)
         ON CONFLICT (key_name) DO NOTHING`,
        [defaultSigning, defaultDataKey]
      );

      const res = await pool.query<{ key_name: string; key_value: string }>(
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
    } catch (err) {
      console.error(
        JSON.stringify({
          msg: "ensureProductionSecretsLoaded failed",
          errorMessage: err instanceof Error ? err.message.slice(0, 180) : "Unknown"
        })
      );
      throw err;
    } finally {
      if (!hasConfiguredProdSecrets()) {
        loadPromise = null;
      }
    }
  })();

  return loadPromise;
}
