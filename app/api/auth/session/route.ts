import { NextResponse } from "next/server";
import { issueCsrfHeaderForSession, runApiPipeline } from "@/lib/apiPipeline";
import { findSandboxTestAccount } from "@/lib/farmerDossiers";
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
      const inMemSessions = listActiveSessions(actor.actorId);
      const effectiveSessions =
        inMemSessions.length > 0 ? inMemSessions : [actor.session];
      const sandboxProfile = findSandboxTestAccount(actor.actorId);

      return NextResponse.json({
        authenticated: true,
        userId: actor.actorId,
        role: actor.role,
        organizationId: actor.organizationId,
        displayNameEn: sandboxProfile?.displayNameEn ?? actor.actorId,
        displayNameTe: sandboxProfile?.displayNameTe ?? actor.actorId,
        regionLabel: sandboxProfile?.regionLabel ?? null,
        defaultPassportToken: sandboxProfile?.defaultPassportToken ?? null,
        primaryLotId: sandboxProfile?.primaryLotId ?? null,
        csrfToken: issueCsrfHeaderForSession(actor.session),
        activeSessions: effectiveSessions.map((s) => ({
          deviceLabel: s.deviceLabel,
          issuedAtMs: s.issuedAtMs,
          expiresAtMs: s.expiresAtMs
        }))
      });
    }
  });
}
