import crypto from "crypto";
import { Pool } from "pg";

interface CachedRelayToken {
  password: string;
  refreshAtMs: number;
}

let cachedToken: CachedRelayToken | null = null;
let inflightTokenPromise: Promise<string> | null = null;
let sharedPool: Pool | null = null;

function sha256Hex(data: string | Buffer): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function parseAmplifyBranchRegion(branchArn: string): { partition: string; region: string } {
  const parts = branchArn.trim().split(":");
  if (parts.length < 4 || parts[2] !== "amplifygen3") {
    throw new Error("Invalid AMPLIFY_BACKEND_BRANCH_ARN format.");
  }
  const partition = parts[1];
  const region = parts[3];
  if (!/^[a-z0-9-]+$/.test(region)) {
    throw new Error("Invalid region in AMPLIFY_BACKEND_BRANCH_ARN.");
  }
  return { partition, region };
}

/**
 * Signs and invokes AWS Sign-In `POST /v1/token` (CreateOAuth2TokenWithIAM)
 * using the Lambda execution role's IAM credentials (`AWS_ACCESS_KEY_ID`,
 * `AWS_SECRET_ACCESS_KEY`, optional `AWS_SESSION_TOKEN`) to mint a short-lived
 * Amplify Gen 3 Postgres relay password without vulnerable third-party auth dependencies.
 */
async function mintAmplifyRelayToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.refreshAtMs) {
    return cachedToken.password;
  }
  if (inflightTokenPromise) {
    return inflightTokenPromise;
  }

  inflightTokenPromise = (async () => {
    try {
      const branchArn = process.env.AMPLIFY_BACKEND_BRANCH_ARN?.trim();
      if (!branchArn) {
        throw new Error("AMPLIFY_BACKEND_BRANCH_ARN is not set.");
      }

      const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim();
      const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim();
      const sessionToken = process.env.AWS_SESSION_TOKEN?.trim();
      if (!accessKeyId || !secretAccessKey) {
        throw new Error("AWS IAM credentials are not available in runtime environment.");
      }

      const { region } = parseAmplifyBranchRegion(branchArn);
      const endpointBase =
        process.env.AMPLIFY_DATABASE_SIGNIN_ENDPOINT?.trim() ||
        `https://${region}.oauth.signin.aws`;
      const resource =
        process.env.AMPLIFY_DATABASE_SIGNIN_RESOURCE?.trim() ||
        "amplifygen3.amazonaws.com";

      const url = new URL("/v1/token", endpointBase);
      const body = JSON.stringify({
        grant_type: "client_credentials",
        resource
      });

      const now = new Date();
      const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
      const dateStamp = amzDate.slice(0, 8);
      const payloadHash = sha256Hex(body);

      const headersToSign: Record<string, string> = {
        "content-type": "application/json",
        host: url.host,
        "x-amz-content-sha256": payloadHash,
        "x-amz-date": amzDate
      };
      if (sessionToken) {
        headersToSign["x-amz-security-token"] = sessionToken;
      }

      const sortedKeys = Object.keys(headersToSign).sort();
      const canonicalHeaders = sortedKeys
        .map((k) => `${k}:${headersToSign[k]}\n`)
        .join("");
      const signedHeaders = sortedKeys.join(";");
      const canonicalRequest = [
        "POST",
        url.pathname,
        "",
        canonicalHeaders,
        signedHeaders,
        payloadHash
      ].join("\n");

      const credentialScope = `${dateStamp}/${region}/signin/aws4_request`;
      const stringToSign = [
        "AWS4-HMAC-SHA256",
        amzDate,
        credentialScope,
        sha256Hex(canonicalRequest)
      ].join("\n");

      const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
      const kRegion = hmacSha256(kDate, region);
      const kService = hmacSha256(kRegion, "signin");
      const kSigning = hmacSha256(kService, "aws4_request");
      const signature = crypto
        .createHmac("sha256", kSigning)
        .update(stringToSign, "utf8")
        .digest("hex");

      const authHeader = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

      const fetchHeaders: Record<string, string> = {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Amz-Date": amzDate,
        "X-Amz-Content-Sha256": payloadHash,
        Authorization: authHeader
      };
      if (sessionToken) {
        fetchHeaders["X-Amz-Security-Token"] = sessionToken;
      }

      const res = await fetch(url.toString(), {
        method: "POST",
        headers: fetchHeaders,
        body,
        signal: AbortSignal.timeout(8000),
        cache: "no-store"
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(
          `AWS Sign-In relay token failed (${res.status}): ${errBody.slice(0, 160)}`
        );
      }

      const json = (await res.json()) as {
        access_token?: string;
        expires_in?: number;
      };
      if (!json.access_token) {
        throw new Error("AWS Sign-In relay response missing access_token.");
      }

      const ttlMs = Math.max(60_000, Number(json.expires_in ?? 600) * 1000);
      const refreshMarginMs = Math.min(60_000, Math.floor(ttlMs / 2));
      cachedToken = {
        password: json.access_token,
        refreshAtMs: Date.now() + ttlMs - refreshMarginMs
      };
      return json.access_token;
    } finally {
      inflightTokenPromise = null;
    }
  })();

  return inflightTokenPromise;
}

export function isPostgresConfigured(): boolean {
  return Boolean(
    process.env.DATABASE_URL ||
      (process.env.AMPLIFY_DATABASE_HOST &&
        process.env.AMPLIFY_DATABASE_NAME &&
        process.env.AMPLIFY_BACKEND_BRANCH_ARN)
  );
}

export function getSharedMirchiPgPool(): Pool {
  if (sharedPool) return sharedPool;

  const connStr = process.env.DATABASE_URL;
  if (connStr) {
    sharedPool = new Pool({
      connectionString: connStr,
      max: 8,
      ssl:
        connStr.includes("localhost") || connStr.includes("127.0.0.1")
          ? false
          : { rejectUnauthorized: true }
    });
    return sharedPool;
  }

  const host = process.env.AMPLIFY_DATABASE_HOST?.trim();
  const database = process.env.AMPLIFY_DATABASE_NAME?.trim();
  const port = Number(process.env.AMPLIFY_DATABASE_PORT?.trim() || "5432");
  if (!host || !database || !process.env.AMPLIFY_BACKEND_BRANCH_ARN) {
    throw new Error("PostgreSQL runtime connection variables are not configured.");
  }

  sharedPool = new Pool({
    host,
    port,
    database,
    user: "amplify_admin",
    password: () => mintAmplifyRelayToken(),
    ssl: { rejectUnauthorized: true },
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000
  });
  return sharedPool;
}
