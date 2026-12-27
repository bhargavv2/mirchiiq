import { NextResponse } from "next/server";
import { z } from "zod";
import { runApiPipeline } from "@/lib/apiPipeline";
import {
  BILINGUAL_PRIVACY_NOTICE,
  PRIVACY_NOTICE_VERSION,
  recordUserConsent,
  requestAccountDeletion,
  requestDataExport,
  withdrawUserConsent
} from "@/security";
import { mirchiStore } from "@/lib/dataStore";

export async function GET(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["GET"],
    rateLimitEndpoint: "general_api",
    handler: () => NextResponse.json(BILINGUAL_PRIVACY_NOTICE)
  });
}

const PrivacyActionSchema = z.object({
  action: z.enum(["grant_consent", "withdraw_consent", "export_data", "request_deletion"]),
  granteeOrgId: z.string().nullable().optional(),
  purpose: z
    .enum(["decision_assist", "drying_log", "tariff_share", "weather_location", "buyer_passport"])
    .optional()
});

export async function POST(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["POST"],
    rateLimitEndpoint: "general_api",
    requireAuth: true,
    schema: PrivacyActionSchema,
    handler: ({ actor, body }) => {
      const userId = actor.actorId!;
      if (body.action === "grant_consent") {
        const rec = recordUserConsent({
          farmerUserId: userId,
          granteeOrgId: body.granteeOrgId ?? null,
          purpose: body.purpose ?? "decision_assist",
          noticeVersion: PRIVACY_NOTICE_VERSION
        });
        return NextResponse.json({ consent: rec }, { status: 201 });
      }
      if (body.action === "withdraw_consent") {
        const count = withdrawUserConsent({
          farmerUserId: userId,
          granteeOrgId: body.granteeOrgId ?? null,
          purpose: body.purpose
        });
        return NextResponse.json({ withdrawnCount: count });
      }
      if (body.action === "export_data") {
        const { receipt, exportedBundle } = requestDataExport(userId, {
          auditEvents: mirchiStore.getAuditEvents().filter((e) => e.actorUserId === userId)
        });
        return NextResponse.json({ receipt, exportedBundle });
      }
      const receipt = requestAccountDeletion(userId, () => undefined);
      return NextResponse.json({ receipt });
    }
  });
}
