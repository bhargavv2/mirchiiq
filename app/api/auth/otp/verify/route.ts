import { NextResponse } from "next/server";
import { z } from "zod";
import { issueCsrfHeaderForSession, runApiPipeline } from "@/lib/apiPipeline";
import {
  createSessionCookieHeader,
  issueSessionForSandboxOrOtpUser
} from "@/security";

const OtpVerifySchema = z.object({
  phone: z.string().min(10).max(20),
  otp: z.string().regex(/^\d{6}$/, "OTP must be 6 digits"),
  deviceLabel: z.string().max(80).optional()
});

export async function POST(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["POST"],
    rateLimitEndpoint: "otp",
    schema: OtpVerifySchema,
    handler: ({ actor, body }) => {
      const { session, isNewUser } = issueSessionForSandboxOrOtpUser({
        phone: body.phone,
        otp: body.otp,
        clientIp: actor.clientIp,
        deviceLabel: body.deviceLabel,
        cookieHeader: request.headers.get("cookie")
      });

      const csrfToken = issueCsrfHeaderForSession(session);
      const res = NextResponse.json({
        authenticated: true,
        isNewUser,
        userId: session.userId,
        role: session.role,
        organizationId: session.organizationId,
        csrfToken
      });
      res.headers.set("Set-Cookie", createSessionCookieHeader(session.sessionId, session));
      return res;
    }
  });
}
