import { ensureProductionSecretsLoaded } from "./runtimeSecrets";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ActiveSession,
  enforceDistributedRateLimit,
  extractSessionFromCookieHeader,
  generateCSRFToken,
  RateLimitEndpoint,
  requireAuthentication,
  sanitizeErrorResponse,
  UserRole,
  validateContentType,
  validateHTTPMethod,
  validateRequestOrigin,
  validateRequestSchema,
  validateRequestSize,
  verifyBearerJwt,
  verifyCSRFToken,
  writeAuditEvent
} from "@/security";

export interface ResolvedActorContext {
  actorId: string | null;
  role: UserRole;
  organizationId: string | null;
  session: ActiveSession | null;
  clientIp: string;
}

export function getClientIp(request: Request): string {
  // Callers can forge the left side of this header; trusted proxies append on the right.
  const chain = (request.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1);
  return chain[chain.length - hops] ?? "unknown";
}

/**
 * Resolves caller identity strictly from cryptographic proof:
 * 1. Signed HttpOnly session cookie (`mirchiiq_sid`), OR
 * 2. Verified `Authorization: Bearer <JWT>` (signature, iss, aud, exp, sub).
 * Never accepts unverified caller-supplied headers such as `x-mirchiiq-actor`.
 */
export async function resolveActorContext(
  request: Request
): Promise<ResolvedActorContext> {
  await ensureProductionSecretsLoaded();
  const clientIp = getClientIp(request);

  // 1. Check signed HttpOnly cookie
  const cookieHeader = request.headers.get("cookie");
  const cookieSession = extractSessionFromCookieHeader(cookieHeader);
  if (cookieSession) {
    return {
      actorId: cookieSession.userId,
      role: cookieSession.role,
      organizationId: cookieSession.organizationId,
      session: cookieSession,
      clientIp
    };
  }

  // 2. Check Authorization: Bearer <JWT>
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    const claims = await verifyBearerJwt(token);
    const jwtSession: ActiveSession = {
      sessionId: `jwt:${claims.sub}`,
      userId: claims.sub,
      role: claims.role,
      organizationId: claims.organizationId,
      mfaVerified: true,
      deviceLabel: "Bearer JWT",
      clientIp,
      issuedAtMs: Date.now(),
      lastReauthenticatedAtMs: Date.now(),
      expiresAtMs: Date.now() + 3600_000,
      revoked: false
    };
    return {
      actorId: claims.sub,
      role: claims.role,
      organizationId: claims.organizationId,
      session: jwtSession,
      clientIp
    };
  }

  return {
    actorId: null,
    role: "public_buyer",
    organizationId: null,
    session: null,
    clientIp
  };
}

/**
 * Consistent Section 4 API Security Pipeline:
 * Method -> Identity -> Rate Limit -> Origin/CSRF -> Auth -> Zod Schema -> Handler -> Safe Error.
 */
export async function runApiPipeline<TSchema extends z.ZodTypeAny>(params: {
  request: Request;
  allowedMethods: readonly string[];
  rateLimitEndpoint: RateLimitEndpoint;
  requireAuth?: boolean;
  requireCsrf?: boolean;
  schema?: TSchema;
  maxBytes?: number;
  handler: (ctx: {
    actor: ResolvedActorContext;
    body: TSchema extends z.ZodTypeAny ? z.infer<TSchema> : undefined;
  }) => Promise<NextResponse> | NextResponse;
}): Promise<NextResponse> {
  try {
    validateHTTPMethod(params.request, params.allowedMethods);

    // Run schema/payload buffering concurrently with cold-start secret hydration & actor resolution
    const [actor, parsedBody] = await Promise.all([
      resolveActorContext(params.request),
      (async (): Promise<unknown> => {
        if (!params.schema) return undefined;
        validateContentType(params.request, "application/json");
        const raw = await validateRequestSize(params.request, params.maxBytes ?? 128 * 1024);
        return validateRequestSchema(params.schema, raw);
      })()
    ]);

    await enforceDistributedRateLimit({
      endpoint: params.rateLimitEndpoint,
      clientIp: actor.clientIp,
      actorId: actor.actorId
    });

    if (params.request.method !== "GET" && params.request.method !== "HEAD") {
      validateRequestOrigin(params.request);
      // On by default for cookie sessions. Bearer tokens are not sent automatically by browsers.
      const usesCookie = actor.session && !actor.session.sessionId.startsWith("jwt:");
      if (params.requireCsrf !== false && usesCookie && actor.session) {
        verifyCSRFToken(
          actor.session.sessionId,
          params.request.headers.get("x-csrf-token")
        );
      }
    }

    if (params.requireAuth) {
      requireAuthentication(actor.session);
    }

    const res = await params.handler({
      actor,
      body: parsedBody as TSchema extends z.ZodTypeAny ? z.infer<TSchema> : undefined
    });
    return res;
  } catch (err) {
    const safe = sanitizeErrorResponse(err);
    try {
      writeAuditEvent({
        actorId: "api-pipeline",
        action: `API_${params.request.method}_REJECTED`,
        resourceType: "http_endpoint",
        resourceId: new URL(params.request.url).pathname,
        outcome: "deny",
        reasonCode: safe.body.code,
        severity: safe.status === 403 || safe.status === 401 ? "medium" : "low"
      });
    } catch {
      // Avoid masking the original error if runtime signing secrets are unprovisioned
    }
    return NextResponse.json(safe.body, { status: safe.status });
  }
}

export function issueCsrfHeaderForSession(session: ActiveSession): string {
  return generateCSRFToken(session.sessionId);
}
