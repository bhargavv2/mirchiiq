import { signDataIntegrity, verifyDataIntegrity } from "./encryption";
import {
  ActiveSession,
  isSessionRevoked,
  UserRole,
  validateSession
} from "./authentication";

export const SESSION_COOKIE_NAME = "mirchiiq_sid";

interface SignedCookieClaims {
  s: string; // sessionId
  u: string; // userId
  r: UserRole; // role
  o: string | null; // organizationId
  m: boolean; // mfaVerified
  d: string; // deviceLabel
  i: number; // issuedAtMs
  e: number; // expiresAtMs
}

export function createSessionCookieHeader(
  sessionId: string,
  sessionArg?: ActiveSession
): string {
  const isProd = process.env.NODE_ENV === "production";
  let session = sessionArg;
  if (!session) {
    try {
      session = validateSession(sessionId);
    } catch {
      session = undefined;
    }
  }

  let cookieValue: string;
  if (session) {
    const claims: SignedCookieClaims = {
      s: session.sessionId,
      u: session.userId,
      r: session.role,
      o: session.organizationId,
      m: session.mfaVerified,
      d: session.deviceLabel.slice(0, 60),
      i: session.issuedAtMs,
      e: session.expiresAtMs
    };
    const payload = `v2.${Buffer.from(JSON.stringify(claims), "utf8").toString("base64url")}`;
    const sig = signDataIntegrity(payload);
    cookieValue = `${payload}.${sig}`;
  } else {
    const sig = signDataIntegrity(sessionId);
    cookieValue = `${sessionId}.${sig}`;
  }

  return [
    `${SESSION_COOKIE_NAME}=${cookieValue}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    isProd ? "Secure" : "",
    "Max-Age=28800"
  ]
    .filter(Boolean)
    .join("; ");
}

export function clearSessionCookieHeader(): string {
  const isProd = process.env.NODE_ENV === "production";
  return [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    isProd ? "Secure" : "",
    "Max-Age=0"
  ]
    .filter(Boolean)
    .join("; ");
}

export function extractSessionFromCookieHeader(
  cookieHeader: string | null
): ActiveSession | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";").map((c) => c.trim());
  const target = parts.find((p) => p.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!target) return null;

  const raw = target.slice(`${SESSION_COOKIE_NAME}=`.length);
  if (!raw) return null;

  // Format v2: v2.<base64url>.<hmac> (serverless stateless & revocation-aware)
  if (raw.startsWith("v2.")) {
    const segments = raw.split(".");
    if (segments.length !== 3) return null;
    const payload = `v2.${segments[1]}`;
    const sig = segments[2];
    if (!verifyDataIntegrity(payload, sig)) return null;

    try {
      const claims = JSON.parse(
        Buffer.from(segments[1], "base64url").toString("utf8")
      ) as SignedCookieClaims;
      if (!claims.s || !claims.u || !claims.e || claims.e <= Date.now()) {
        return null;
      }
      if (isSessionRevoked(claims.s, claims.u, claims.i)) {
        return null;
      }
      try {
        // If resident in local process memory, enforce exact in-memory validity too
        return validateSession(claims.s);
      } catch {
        return {
          sessionId: claims.s,
          userId: claims.u,
          role: claims.r,
          organizationId: claims.o ?? null,
          mfaVerified: Boolean(claims.m),
          deviceLabel: claims.d ?? "MirchiIQ Web",
          clientIp: "cookie-verified",
          issuedAtMs: claims.i,
          lastReauthenticatedAtMs: claims.i,
          expiresAtMs: claims.e,
          revoked: false
        };
      }
    } catch {
      return null;
    }
  }

  // Legacy single-instance format: <sessionId>.<hmac>
  const dotIdx = raw.lastIndexOf(".");
  if (dotIdx <= 0) return null;
  const sessionId = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!verifyDataIntegrity(sessionId, sig)) return null;

  try {
    return validateSession(sessionId);
  } catch {
    return null;
  }
}
