import { NextResponse } from "next/server";
import { issueCsrfHeaderForSession, runApiPipeline } from "@/lib/apiPipeline";
import { listActiveSessions } from "@/security";

export async function GET(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["GET"],
    rateLimitEndpoint: "general_api",
    handler: ({ actor }) => {
      if (!actor.session || !actor.actorId) {
        return NextResponse.json({ authenticated: false, activeSessions: [] });
      }
      return NextResponse.json({
        authenticated: true,
        userId: actor.actorId,
        role: actor.role,
        organizationId: actor.organizationId,
        csrfToken: issueCsrfHeaderForSession(actor.session),
        activeSessions: listActiveSessions(actor.actorId).map((s) => ({
          deviceLabel: s.deviceLabel,
          issuedAtMs: s.issuedAtMs,
          expiresAtMs: s.expiresAtMs
        }))
      });
    }
  });
}
