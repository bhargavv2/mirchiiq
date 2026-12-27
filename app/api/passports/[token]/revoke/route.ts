import { NextResponse } from "next/server";
import { runApiPipeline } from "@/lib/apiPipeline";
import { mirchiStore } from "@/lib/dataStore";
import { SecurityError, writeAuditEvent } from "@/security";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  return runApiPipeline({
    request,
    allowedMethods: ["POST"],
    rateLimitEndpoint: "general_api",
    requireAuth: true,
    handler: async ({ actor }) => {
      const { token } = await context.params;
      const revoked = await mirchiStore.revokePassportAsync(token, actor.actorId!);
      if (!revoked) {
        throw new SecurityError(
          "FORBIDDEN",
          404,
          "Passport not found or not owned by actor."
        );
      }
      writeAuditEvent({
        actorId: actor.actorId!,
        action: "PASSPORT_REVOKED",
        resourceType: "passport",
        resourceId: "redacted-token",
        outcome: "allow",
        reasonCode: "OWNER_REVOKED",
        severity: "medium"
      });
      return NextResponse.json({ revoked: true });
    }
  });
}
