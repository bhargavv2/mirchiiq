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
 * Loads persistent HMAC signing & AES-256-GCM master keys from PostgreSQL in
 * a single atomic CTE query (`INSERT ... ON CONFLICT DO NOTHING` + `SELECT`),
 * eliminating sequential cold-start DB round-trips across Amplify Lambdas.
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
      const defaultSigning = crypto.randomBytes(48).toString("hex");
      const defaultDataKey = crypto.randomBytes(32).toString("hex");

      const runSingleRoundTrip = () =>
        pool.query<{ key_name: string; key_value: string }>(
          `WITH ins AS (
             INSERT INTO mirchiiq_runtime_keys (key_name, key_value)
             VALUES ('signing_secret', $1), ('data_key_hex', $2)
             ON CONFLICT (key_name) DO NOTHING
           )
           SELECT key_name, key_value
           FROM mirchiiq_runtime_keys
           WHERE key_name IN ('signing_secret', 'data_key_hex')`,
          [defaultSigning, defaultDataKey]
        );

      let res;
      try {
        res = await runSingleRoundTrip();
      } catch (err) {
        const pgCode =
          typeof err === "object" && err && "code" in err
            ? String((err as { code?: unknown }).code)
            : "";
        if (pgCode !== "42P01") {
          throw err;
        }
        await pool.query(`
          CREATE TABLE IF NOT EXISTS mirchiiq_runtime_keys (
            key_name TEXT PRIMARY KEY,
            key_value TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
          )
        `);
        res = await runSingleRoundTrip();
      }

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
