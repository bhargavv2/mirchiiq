import crypto from "crypto";

export interface EncryptedEnvelope {
  version: number;
  alg: "aes-256-gcm";
  ivB64: string;
  tagB64: string;
  ciphertextB64: string;
}

/** Dev/test may use a built-in value; production refuses to run without the real secret. */
export function secretOrDevDefault(name: string, devDefault: string): string {
  const value = process.env[name];
  if (process.env.NODE_ENV !== "production") return value ?? devDefault;
  if (!value || value.length < 32) {
    throw new Error(`${name} must be set (32+ characters) in production.`);
  }
  return value;
}

const keyRing = new Map<number, Buffer>();
let activeKeyVersion = 1;

function getOrInitMasterKey(version = activeKeyVersion): Buffer {
  const existing = keyRing.get(version);
  if (existing) return existing;

  const envHex = process.env.MIRCHIIQ_DATA_KEY_HEX;
  let buf: Buffer;
  if (envHex && /^[0-9a-fA-F]{64}$/.test(envHex)) {
    buf = Buffer.from(envHex, "hex");
  } else if (process.env.NODE_ENV === "production") {
    throw new Error("MIRCHIIQ_DATA_KEY_HEX must be 64 hex characters in production.");
  } else {
    // Ephemeral process key for local dev/test when env secret is not provisioned
    buf = crypto.createHash("sha256").update(`mirchiiq-dev-key-v${version}`).digest();
  }
  keyRing.set(version, buf);
  return buf;
}

export function generateSecureRandomToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString("base64url");
}

export function hashSensitiveIdentifier(value: string, salt = ""): string {
  return crypto
    .createHash("sha256")
    .update(`${salt}:${value}`, "utf8")
    .digest("hex");
}

/**
 * Authenticated encryption (AES-256-GCM) with unique 12-byte random IV per call.
 */
export function encryptSensitiveData(plaintext: string): EncryptedEnvelope {
  const key = getOrInitMasterKey(activeKeyVersion);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final()
  ]);
  const tag = cipher.getAuthTag();

  return {
    version: activeKeyVersion,
    alg: "aes-256-gcm",
    ivB64: iv.toString("base64"),
    tagB64: tag.toString("base64"),
    ciphertextB64: ciphertext.toString("base64")
  };
}

export function decryptAuthorizedData(envelope: EncryptedEnvelope): string {
  const key = getOrInitMasterKey(envelope.version);
  const iv = Buffer.from(envelope.ivB64, "base64");
  const tag = Buffer.from(envelope.tagB64, "base64");
  const ciphertext = Buffer.from(envelope.ciphertextB64, "base64");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString("utf8");
}

export function rotateEncryptionKeys(nextKeyHex?: string): number {
  const nextVersion = activeKeyVersion + 1;
  const nextBuf =
    nextKeyHex && /^[0-9a-fA-F]{64}$/.test(nextKeyHex)
      ? Buffer.from(nextKeyHex, "hex")
      : crypto.randomBytes(32);
  keyRing.set(nextVersion, nextBuf);
  activeKeyVersion = nextVersion;
  return nextVersion;
}

function getSigningSecret(): Buffer {
  const secret = secretOrDevDefault("MIRCHIIQ_SIGNING_SECRET", "mirchiiq-local-hmac-dev-only");
  return crypto.createHash("sha256").update(secret).digest();
}

export function signDataIntegrity(payload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload, "utf8")
    .digest("hex");
}

export function verifyDataIntegrity(payload: string, signatureHex: string): boolean {
  const expected = signDataIntegrity(payload);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signatureHex, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const SENSITIVE_FIELD_NAMES = new Set([
  "password",
  "passwordhash",
  "token",
  "sessiontoken",
  "apikey",
  "secret",
  "phone",
  "aadhaar",
  "bankaccount",
  "cashduepaise",
  "amountduepaise",
  "obligations",
  "pledges"
]);

export function redactSensitiveFields<T extends Record<string, unknown>>(
  record: T
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (SENSITIVE_FIELD_NAMES.has(k.toLowerCase())) {
      out[k] = "[REDACTED]";
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      out[k] = redactSensitiveFields(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}
