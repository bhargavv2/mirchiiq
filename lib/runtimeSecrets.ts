import crypto from "crypto";
import { Pool } from "pg";

let secretsPool: Pool | null = null;
let loadPromise: Promise<void> | null = null;
let loggedDiagOnce = false;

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

function resolveDatabaseUrl(): string | null {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRESQL_URL ||
    process.env.AMPLIFY_DATABASE_URL ||
    null
  );
}

/**
 * Ensures production HMAC signing and AES-256-GCM master keys are loaded consistently
 * across all serverless Lambda instances on AWS Amplify Gen 3 / Next.js.
 */
export async function ensureProductionSecretsLoaded(): Promise<void> {
  if (process.env.NODE_ENV !== "production" || hasConfiguredProdSecrets()) {
    return;
  }

  const connStr = resolveDatabaseUrl();
  if (!connStr) {
    if (!loggedDiagOnce) {
      loggedDiagOnce = true;
      const matchingKeyNames = Object.keys(process.env).filter((k) =>
        /DB|PG|POSTGRES|AMPLIFY|MIRCHIIQ|SECRET|KEY/i.test(k)
      );
      console.warn(
        JSON.stringify({
          msg: "ensureProductionSecretsLoaded: no DB URL or signing env found",
          matchingEnvKeyNames: matchingKeyNames
        })
      );
    }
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
    } catch (err) {
      console.error(
        JSON.stringify({
          msg: "ensureProductionSecretsLoaded query failed",
          errorName: err instanceof Error ? err.name : "UnknownError",
          errorCode:
            typeof err === "object" && err && "code" in err
              ? String((err as { code?: unknown }).code)
              : undefined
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
