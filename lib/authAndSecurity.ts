import crypto from "crypto";

export function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

/**
 * Simple in-memory rate limiter per route & IP for public endpoints (passports, market).
 */
const rateBuckets = new Map<string, { count: number; resetAtMs: number }>();

export function checkRateLimit(
  key: string,
  maxRequests = 60,
  windowMs = 60_000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAtMs <= now) {
    rateBuckets.set(key, { count: 1, resetAtMs: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1 };
  }
  if (bucket.count >= maxRequests) {
    return { allowed: false, remaining: 0 };
  }
  bucket.count += 1;
  return { allowed: true, remaining: maxRequests - bucket.count };
}

/**
 * Validates same-origin or allowed host on state-changing requests.
 */
export function verifyStateChangeOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    // Allow direct API test clients / curl when no browser Origin header is sent
    return true;
  }
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

export function extractActorId(request: Request): string | null {
  const headerActor = request.headers.get("x-mirchiiq-actor");
  if (headerActor && headerActor.trim().length > 0) {
    return headerActor.trim();
  }
  return null;
}

export const MAX_JSON_BODY_BYTES = 128 * 1024;
