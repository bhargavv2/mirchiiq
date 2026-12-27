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

export type RateLimitBackendMode = "upstash_redis" | "memory_single_instance";

export function getRateLimitBackendMode(): RateLimitBackendMode {
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    return "upstash_redis";
  }
  return "memory_single_instance";
}

interface RateBucket {
  count: number;
  resetAtMs: number;
}

const buckets = new Map<string, RateBucket>();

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

/**
 * Shared distributed rate limiter for multi-instance serverless deployments.
 * Uses Upstash Redis REST pipeline when configured, falling back to local limiter in single-node dev/test.
 */
export async function enforceDistributedRateLimit(params: {
  endpoint: RateLimitEndpoint;
  clientIp?: string | null;
  actorId?: string | null;
}): Promise<{
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  backend: RateLimitBackendMode;
}> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (redisUrl && redisToken) {
    const cfg = ENDPOINT_RATE_LIMITS[params.endpoint];
    const key = params.actorId
      ? `rl:${params.endpoint}:user:${params.actorId}`
      : `rl:${params.endpoint}:ip:${params.clientIp ?? "unknown"}`;

    try {
      const res = await fetch(`${redisUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redisToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify([
          ["INCR", key],
          ["PEXPIRE", key, cfg.windowMs, "NX"],
          ["PTTL", key]
        ])
      });

      if (res.ok) {
        const results = (await res.json()) as Array<{ result: number }>;
        const count = Number(results?.[0]?.result ?? 1);
        const pttl = Math.max(1000, Number(results?.[2]?.result ?? cfg.windowMs));
        if (count > cfg.maxRequests) {
          const retryAfterSeconds = Math.ceil(pttl / 1000);
          throw new SecurityError(
            "RATE_LIMIT_EXCEEDED",
            429,
            `Too many requests. Try again in ${retryAfterSeconds}s.`
          );
        }
        return {
          allowed: true,
          remaining: Math.max(0, cfg.maxRequests - count),
          retryAfterSeconds: 0,
          backend: "upstash_redis"
        };
      }
    } catch (err) {
      if (err instanceof SecurityError) throw err;
      // Fail-safe fallback if Redis transient outage occurs
    }
  }

  const local = enforceRateLimit(params);
  return { ...local, backend: "memory_single_instance" };
}

export function resetRateLimitsForTests(): void {
  buckets.clear();
}
