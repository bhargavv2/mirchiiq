import { SecurityError } from "./security-errors";

const FORBIDDEN_PUBLIC_PREFIX = "NEXT_PUBLIC_";
const SECRET_ENV_NAMES = [
  "DATABASE_URL",
  "DATA_GOV_IN_API_KEY",
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "MIRCHIIQ_DATA_KEY_HEX",
  "MIRCHIIQ_SIGNING_SECRET",
  "WEBHOOK_SECRET"
];

export function validateEnvironmentVariables(): {
  valid: boolean;
  warnings: string[];
} {
  const warnings: string[] = [];
  for (const name of SECRET_ENV_NAMES) {
    if (process.env[`${FORBIDDEN_PUBLIC_PREFIX}${name}`]) {
      throw new SecurityError(
        "INTEGRITY_FAILURE",
        500,
        `Secret environment variable must not use ${FORBIDDEN_PUBLIC_PREFIX} prefix.`
      );
    }
    if (!process.env[name]) {
      warnings.push(`${name} not set; running with local non-privileged fallback.`);
    }
  }
  return { valid: true, warnings };
}

export function loadServerSecret(name: string): string | null {
  if (typeof window !== "undefined") {
    throw new SecurityError(
      "INTEGRITY_FAILURE",
      500,
      "Server secrets cannot be accessed in browser code."
    );
  }
  if (name.startsWith(FORBIDDEN_PUBLIC_PREFIX)) {
    throw new SecurityError(
      "INTEGRITY_FAILURE",
      500,
      "Cannot load a secret from NEXT_PUBLIC_ namespace."
    );
  }
  return process.env[name] ?? null;
}

export function preventSecretExposure(serializedText: string): boolean {
  const patterns = [
    /AKIA[0-9A-Z]{16}/,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /postgres(?:ql)?:\/\/[^:\s]+:[^@\s]+@/i,
    /api-key=[A-Za-z0-9_-]{16,}/i
  ];
  return !patterns.some((p) => p.test(serializedText));
}

export function redactSecretsFromLogs(message: string): string {
  return message
    .replace(/AKIA[0-9A-Z]{16}/g, "[REDACTED_AWS_KEY]")
    .replace(/(api-key|token|secret|password)=([^\s&]+)/gi, "$1=[REDACTED]")
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, "$1[REDACTED]");
}

const credentialEpoch = new Map<string, number>();

export function rotateServiceCredentials(serviceName: string): number {
  const next = (credentialEpoch.get(serviceName) ?? 1) + 1;
  credentialEpoch.set(serviceName, next);
  return next;
}
