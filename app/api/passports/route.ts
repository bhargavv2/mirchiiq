import { NextResponse } from "next/server";
import { z } from "zod";
import { runApiPipeline } from "@/lib/apiPipeline";
import { getPersistenceMode, mirchiStore } from "@/lib/dataStore";
import { findSandboxTestAccount } from "@/lib/farmerDossiers";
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
    handler: async ({ actor, body }) => {
      const actorId = actor.actorId!;
      const isSandboxProfile = Boolean(findSandboxTestAccount(actorId));
      const isSandboxLot =
        body.lotId === "demo-lot-60-teja" || body.lotId.startsWith("LOT-");

      if (getPersistenceMode() === "postgresql_rls" && !(isSandboxProfile && isSandboxLot)) {
        const allowed = await mirchiStore.canActorAccessLotAsync(
          body.lotId,
          actorId,
          "decision_assist"
        );
        if (!allowed) {
          throw new SecurityError("FORBIDDEN", 403, "Lot not found or forbidden.");
        }
      } else if (!(isSandboxProfile && isSandboxLot)) {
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
      }

      const sanitized = sanitizePublicPassport(body.publicFields);

      // Sandbox test users in production issue in-process revocable tokens without writing synthetic lots into real farmer PG rows
      const { rawToken, passportId, expiresAtUtc } =
        isSandboxProfile && isSandboxLot
          ? (() => {
              const created = mirchiStore.createPassport({
                lotId: body.lotId,
                ownerUserId: actorId,
                publicFields: sanitized,
                expiresInHours: body.expiresInHours ?? 168
              });
              return {
                rawToken: created.rawToken,
                passportId: created.record.passportId,
                expiresAtUtc: created.record.expiresAtUtc
              };
            })()
          : await mirchiStore.createPassportAsync({
              lotId: body.lotId,
              ownerUserId: actorId,
              publicFields: sanitized,
              expiresInHours: body.expiresInHours ?? 168
            });

      writeAuditEvent({
        actorId,
        action: "PUBLIC_PASSPORT_PUBLISHED",
        resourceType: "passport",
        resourceId: passportId,
        outcome: "allow",
        reasonCode: "PUBLISHED",
        severity: "medium"
      });

      return NextResponse.json(
        {
          passportId,
          token: rawToken,
          sharePath: `/p/${rawToken}`,
          expiresAtUtc
        },
        { status: 201 }
      );
    }
  });
}
