import { NextResponse } from "next/server";
import { z } from "zod";
import { issueCsrfHeaderForSession, runApiPipeline } from "@/lib/apiPipeline";
import { findSandboxTestAccount } from "@/lib/farmerDossiers";
import {
  createSandboxSession,
  createSessionCookieHeader,
  SecurityError
} from "@/security";

const SandboxAuthSchema = z.object({
  userId: z.string().min(3).max(64),
  deviceLabel: z.string().max(80).optional()
});

/**
 * Audited Sandbox Sign-In endpoint strictly scoped to pre-registered sandbox demo profiles.
 * Never accepts passwords in source/repo and never provisions non-sandbox production identities.
 */
export async function POST(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["POST"],
    rateLimitEndpoint: "login",
    schema: SandboxAuthSchema,
    handler: ({ actor, body }) => {
      const account = findSandboxTestAccount(body.userId);
      if (!account) {
        throw new SecurityError(
          "FORBIDDEN",
          403,
          "Requested profile is not an approved sandbox test account."
        );
      }

      const session = createSandboxSession({
        userId: account.userId,
        clientIp: actor.clientIp,
        deviceLabel: body.deviceLabel
      });

      const csrfToken = issueCsrfHeaderForSession(session);
      const res = NextResponse.json({
        authenticated: true,
        sandboxAccount: true,
        userId: session.userId,
        displayNameEn: account.displayNameEn,
        displayNameTe: account.displayNameTe,
        role: session.role,
        organizationId: session.organizationId,
        defaultPassportToken: account.defaultPassportToken,
        primaryLotId: account.primaryLotId,
        csrfToken
      });
      res.headers.set("Set-Cookie", createSessionCookieHeader(session.sessionId, session));
      return res;
    }
  });
}
