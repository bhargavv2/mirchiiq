import { NextResponse } from "next/server";
import { z } from "zod";
import { runApiPipeline } from "@/lib/apiPipeline";
import { mirchiStore } from "@/lib/dataStore";
import {
  authorizePassportPublication,
  sanitizePublicPassport,
  SecurityError,
  writeAuditEvent
} from "@/security";

const CreatePassportSchema = z.object({
  lotId: z.string().min(1).max(120),
  expiresInHours: z.number().int().min(1).max(24 * 90).optional(),
  publicFields: z.record(z.string(), z.unknown())
});

export async function POST(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["POST"],
    rateLimitEndpoint: "general_api",
    requireAuth: true,
    schema: CreatePassportSchema,
    handler: ({ actor, body }) => {
      const actorId = actor.actorId!;
      const lot = mirchiStore.getLot(body.lotId);
      if (!lot) {
        throw new SecurityError("FORBIDDEN", 403, "Lot not found or forbidden.");
      }
      authorizePassportPublication({
        actorUserId: actorId,
        lotOwnerUserId: lot.ownerUserId,
        hasDelegatedConsent: mirchiStore.canActorAccessLot(
          body.lotId,
          actorId,
          "decision_assist"
        )
      });

      const sanitized = sanitizePublicPassport(body.publicFields);
      const { rawToken, record } = mirchiStore.createPassport({
        lotId: body.lotId,
        ownerUserId: lot.ownerUserId,
        publicFields: sanitized,
        expiresInHours: body.expiresInHours ?? 168
      });

      writeAuditEvent({
        actorId,
        action: "PUBLIC_PASSPORT_PUBLISHED",
        resourceType: "passport",
        resourceId: record.passportId,
        outcome: "allow",
        reasonCode: "PUBLISHED",
        severity: "medium"
      });

      return NextResponse.json(
        {
          passportId: record.passportId,
          token: rawToken,
          sharePath: `/p/${rawToken}`,
          expiresAtUtc: record.expiresAtUtc
        },
        { status: 201 }
      );
    }
  });
}
