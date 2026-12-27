import { generateSecureRandomToken, signDataIntegrity, verifyDataIntegrity } from "./encryption";
import { SecurityError } from "./security-errors";

export function generateCSRFToken(sessionId: string): string {
  const nonce = generateSecureRandomToken(16);
  const sig = signDataIntegrity(`${sessionId}:${nonce}`);
  return `${nonce}.${sig}`;
}

export function verifyCSRFToken(sessionId: string, token: string | null): void {
  if (!token) {
    throw new SecurityError("INVALID_CSRF", 403, "Missing CSRF token.");
  }
  const dot = token.lastIndexOf(".");
  if (dot <= 0) {
    throw new SecurityError("INVALID_CSRF", 403, "Invalid CSRF token.");
  }
  const nonce = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!verifyDataIntegrity(`${sessionId}:${nonce}`, sig)) {
    throw new SecurityError("INVALID_CSRF", 403, "Invalid CSRF token.");
  }
}

export function validateRequestOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin) return; // Non-browser server/test client
  const host = request.headers.get("host");
  if (!host) {
    throw new SecurityError("INVALID_ORIGIN", 403, "Missing host header.");
  }
  try {
    const parsed = new URL(origin);
    if (parsed.host !== host) {
      throw new SecurityError("INVALID_ORIGIN", 403, "Origin not permitted.");
    }
  } catch (err) {
    if (err instanceof SecurityError) throw err;
    throw new SecurityError("INVALID_ORIGIN", 403, "Malformed origin header.");
  }
}
