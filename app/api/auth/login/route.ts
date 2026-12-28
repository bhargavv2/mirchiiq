import { NextResponse } from "next/server";
import { z } from "zod";
import { issueCsrfHeaderForSession, runApiPipeline } from "@/lib/apiPipeline";
import { authenticateUser, createSessionCookieHeader } from "@/security";

const LoginSchema = z.object({
  identifier: z.string().min(3).max(160),
  password: z.string().min(1).max(256),
  mfaCode: z.string().max(32).optional(),
  deviceLabel: z.string().max(80).optional()
});

export async function POST(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["POST"],
    rateLimitEndpoint: "login",
    schema: LoginSchema,
    handler: ({ actor, body }) => {
      const { session, suspiciousLogin } = authenticateUser({
        identifier: body.identifier,
        password: body.password,
        mfaCode: body.mfaCode,
        clientIp: actor.clientIp,
        deviceLabel: body.deviceLabel
      });

      const csrfToken = issueCsrfHeaderForSession(session);
      const res = NextResponse.json(
        {
          authenticated: true,
          userId: session.userId,
          role: session.role,
          organizationId: session.organizationId,
          csrfToken,
          suspiciousLogin
        },
        { status: 200 }
      );
      res.headers.set("Set-Cookie", createSessionCookieHeader(session.sessionId, session));
      return res;
    }
  });
}
