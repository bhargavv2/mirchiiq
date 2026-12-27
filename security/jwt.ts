import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";
import type { UserRole } from "./authentication";
import { SecurityError } from "./security-errors";

export interface VerifiedJwtClaims {
  sub: string;
  role: UserRole;
  organizationId: string | null;
  iss: string;
  aud: string;
}

function getJwtConfig() {
  const issuer = process.env.MIRCHIIQ_JWT_ISSUER ?? "urn:mirchiiq:auth";
  const audience = process.env.MIRCHIIQ_JWT_AUDIENCE ?? "mirchiiq-api";
  const jwksUrl = process.env.MIRCHIIQ_JWKS_URL ?? null;
  const hmacSecret =
    process.env.MIRCHIIQ_JWT_SECRET ??
    process.env.MIRCHIIQ_SIGNING_SECRET ??
    (process.env.NODE_ENV !== "production"
      ? "mirchiiq-dev-jwt-secret-must-be-set-in-prod"
      : null);

  return { issuer, audience, jwksUrl, hmacSecret };
}

let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;
let cachedJwksUrl: string | null = null;

/**
 * Verifies a Bearer JWT's cryptographic signature, issuer, audience, expiry, and subject.
 * Supports remote JWKS (Amplify / Cognito / Better Auth) or HMAC secret.
 */
export async function verifyBearerJwt(token: string): Promise<VerifiedJwtClaims> {
  const { issuer, audience, jwksUrl, hmacSecret } = getJwtConfig();

  try {
    let payload: Record<string, unknown>;
    if (jwksUrl) {
      if (!cachedJwks || cachedJwksUrl !== jwksUrl) {
        cachedJwks = createRemoteJWKSet(new URL(jwksUrl));
        cachedJwksUrl = jwksUrl;
      }
      const verified = await jwtVerify(token, cachedJwks, { issuer, audience });
      payload = verified.payload as Record<string, unknown>;
    } else if (hmacSecret) {
      const secretKey = new TextEncoder().encode(hmacSecret);
      const verified = await jwtVerify(token, secretKey, {
        issuer,
        audience,
        algorithms: ["HS256"]
      });
      payload = verified.payload as Record<string, unknown>;
    } else {
      throw new SecurityError(
        "UNAUTHENTICATED",
        401,
        "JWT verification key is not configured."
      );
    }

    const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
    if (!sub) {
      throw new SecurityError("UNAUTHENTICATED", 401, "JWT missing subject claim.");
    }

    const rawRole = typeof payload.role === "string" ? payload.role : "farmer";
    const allowedRoles = new Set<UserRole>([
      "platform_admin",
      "fpo_admin",
      "cold_storage_operator",
      "farmer",
      "public_buyer"
    ]);
    const role: UserRole = allowedRoles.has(rawRole as UserRole)
      ? (rawRole as UserRole)
      : "farmer";

    const organizationId =
      typeof payload.org_id === "string" && payload.org_id.trim()
        ? payload.org_id.trim()
        : null;

    return {
      sub,
      role,
      organizationId,
      iss: String(payload.iss ?? issuer),
      aud: String(payload.aud ?? audience)
    };
  } catch (err) {
    if (err instanceof SecurityError) throw err;
    throw new SecurityError("UNAUTHENTICATED", 401, "Invalid or expired Bearer token.");
  }
}

/**
 * Signs a short-lived HS256 JWT (for test suites and local dev integration).
 */
export async function issueSignedJwt(params: {
  sub: string;
  role?: UserRole;
  organizationId?: string | null;
  expiresInSeconds?: number;
}): Promise<string> {
  const { issuer, audience, hmacSecret } = getJwtConfig();
  if (!hmacSecret) {
    throw new SecurityError(
      "INTEGRITY_FAILURE",
      500,
      "JWT signing secret is not configured."
    );
  }
  const secretKey = new TextEncoder().encode(hmacSecret);
  return new SignJWT({
    role: params.role ?? "farmer",
    org_id: params.organizationId ?? null
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(params.sub)
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(`${params.expiresInSeconds ?? 900}s`)
    .sign(secretKey);
}
