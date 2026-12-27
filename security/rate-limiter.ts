import { SecurityError } from "./security-errors";

export type RateLimitEndpoint =
  | "login"
  | "otp"
  | "password_reset"
  | "public_passport"
  | "decision_report"
  | "file_upload"
  | "general_api";

export const ENDPOINT_RATE_LIMITS: Record<
  RateLimitEndpoint,
  { maxRequests: number; windowMs: number }
> = {
  login: { maxRequests: 5, windowMs: 15 * 60_000 },
  otp: { maxRequests: 3, windowMs: 15 * 60_000 },
  password_reset: { maxRequests: 3, windowMs: 60 * 60_000 },
  public_passport: { maxRequests: 60, windowMs: 60_000 },
  decision_report: { maxRequests: 10, windowMs: 60_000 },
  file_upload: { maxRequests: 5, windowMs: 60_000 },
  general_api: { maxRequests: 120, windowMs: 60_000 }
};

interface RateBucket {
  count: number;
  resetAtMs: number;
}

const buckets = new Map<string, RateBucket>();

/**
 * Dual-keyed (identity + network when available) progressive rate limiter.
 */
export function enforceRateLimit(params: {
  endpoint: RateLimitEndpoint;
  clientIp?: string | null;
  actorId?: string | null;
}): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const cfg = ENDPOINT_RATE_LIMITS[params.endpoint];
  const now = Date.now();
  const key = params.actorId
    ? `${params.endpoint}:user:${params.actorId}`
    : `${params.endpoint}:ip:${params.clientIp ?? "unknown"}`;

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAtMs <= now) {
    buckets.set(key, { count: 1, resetAtMs: now + cfg.windowMs });
    return {
      allowed: true,
      remaining: cfg.maxRequests - 1,
      retryAfterSeconds: 0
    };
  }

  if (bucket.count >= cfg.maxRequests) {
    const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAtMs - now) / 1000));
    throw new SecurityError(
      "RATE_LIMIT_EXCEEDED",
      429,
      `Too many requests. Try again in ${retryAfterSeconds}s.`
    );
  }

  bucket.count += 1;
  return {
    allowed: true,
    remaining: cfg.maxRequests - bucket.count,
    retryAfterSeconds: 0
  };
}

export function resetRateLimitsForTests(): void {
  buckets.clear();
}
