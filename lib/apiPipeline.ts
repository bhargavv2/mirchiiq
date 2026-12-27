import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ActiveSession,
  enforceRateLimit,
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
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return "127.0.0.1";
}

export function resolveActorContext(request: Request): ResolvedActorContext {
  const clientIp = getClientIp(request);
  const cookieHeader = request.headers.get("cookie");
  const session = extractSessionFromCookieHeader(cookieHeader);

  if (session) {
    return {
      actorId: session.userId,
      role: session.role,
      organizationId: session.organizationId,
      session,
      clientIp
    };
  }

  // Test/local-dev convenience header ONLY outside production; never accepted in production builds
  if (process.env.NODE_ENV !== "production") {
    const testActor = request.headers.get("x-mirchiiq-actor")?.trim();
    if (testActor) {
      const testRole =
        (request.headers.get("x-mirchiiq-role") as UserRole | null) ?? "farmer";
      const testOrg = request.headers.get("x-mirchiiq-org") ?? null;
      return {
        actorId: testActor,
        role: testRole,
        organizationId: testOrg,
        session: {
          sessionId: `test-sid-${testActor}`,
          userId: testActor,
          role: testRole,
          organizationId: testOrg,
          mfaVerified: true,
          deviceLabel: "Test Harness",
          clientIp,
          issuedAtMs: Date.now(),
          lastReauthenticatedAtMs: Date.now(),
          expiresAtMs: Date.now() + 3600_000,
          revoked: false
        },
        clientIp
      };
    }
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
 * Method -> Size & Rate Limit -> Origin/CSRF -> Authentication -> Zod Schema -> Handler -> Audit & Safe Error.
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
    const actor = resolveActorContext(params.request);

    enforceRateLimit({
      endpoint: params.rateLimitEndpoint,
      clientIp: actor.clientIp,
      actorId: actor.actorId
    });

    if (params.request.method !== "GET" && params.request.method !== "HEAD") {
      validateRequestOrigin(params.request);
      if (params.requireCsrf && actor.session) {
        verifyCSRFToken(
          actor.session.sessionId,
          params.request.headers.get("x-csrf-token")
        );
      }
    }

    if (params.requireAuth) {
      requireAuthentication(actor.session);
    }

    let parsedBody: unknown = undefined;
    if (params.schema) {
      validateContentType(params.request, "application/json");
      const raw = await validateRequestSize(params.request, params.maxBytes ?? 128 * 1024);
      parsedBody = validateRequestSchema(params.schema, raw);
    }

    const res = await params.handler({
      actor,
      body: parsedBody as TSchema extends z.ZodTypeAny ? z.infer<TSchema> : undefined
    });
    return res;
  } catch (err) {
    const safe = sanitizeErrorResponse(err);
    writeAuditEvent({
      actorId: "api-pipeline",
      action: `API_${params.request.method}_REJECTED`,
      resourceType: "http_endpoint",
      resourceId: new URL(params.request.url).pathname,
      outcome: "deny",
      reasonCode: safe.body.code,
      severity: safe.status === 403 || safe.status === 401 ? "medium" : "low"
    });
    return NextResponse.json(safe.body, { status: safe.status });
  }
}

export function issueCsrfHeaderForSession(session: ActiveSession): string {
  return generateCSRFToken(session.sessionId);
}
