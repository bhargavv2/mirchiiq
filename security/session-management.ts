import { ActiveSession, validateSession } from "./authentication";
import { signDataIntegrity, verifyDataIntegrity } from "./encryption";

export const SESSION_COOKIE_NAME = "mirchiiq_sid";

export function createSessionCookieHeader(sessionId: string): string {
  const sig = signDataIntegrity(sessionId);
  const value = `${sessionId}.${sig}`;
  const isProd = process.env.NODE_ENV === "production";
  const parts = [
    `${SESSION_COOKIE_NAME}=${value}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${8 * 3600}`
  ];
  if (isProd) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function clearSessionCookieHeader(): string {
  const isProd = process.env.NODE_ENV === "production";
  return [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
    ...(isProd ? ["Secure"] : [])
  ].join("; ");
}

export function extractSessionFromCookieHeader(
  cookieHeader: string | null
): ActiveSession | null {
  if (!cookieHeader) return null;
  const cookies = cookieHeader.split(";").map((c) => c.trim());
  const match = cookies.find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!match) return null;

  const raw = match.slice(SESSION_COOKIE_NAME.length + 1);
  const dotIdx = raw.lastIndexOf(".");
  if (dotIdx <= 0) return null;

  const sessionId = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!verifyDataIntegrity(sessionId, sig)) {
    return null;
  }

  return validateSession(sessionId);
}
