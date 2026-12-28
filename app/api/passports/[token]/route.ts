import { NextResponse } from "next/server";
import { runApiPipeline } from "@/lib/apiPipeline";
import { mirchiStore } from "@/lib/dataStore";
import { resolveSandboxFarmerDossier } from "@/lib/farmerDossiers";

const PRIVACY_HEADERS = {
  "Cache-Control": "no-store, private",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow"
};

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  return runApiPipeline({
    request,
    allowedMethods: ["GET"],
    rateLimitEndpoint: "public_passport",
    handler: async () => {
      const { token } = await context.params;

      const dossier = resolveSandboxFarmerDossier(token);
      if (dossier) {
        return NextResponse.json(
          {
            status: "active",
            recordOrigin: dossier.recordOrigin,
            publicFields: dossier.publicFields,
            expiresAtUtc: dossier.expiresAtUtc,
            dossier: {
              passportToken: dossier.passportToken,
              growerAlias: dossier.growerAlias,
              regionLabel: dossier.regionLabel,
              lotId: dossier.lotId,
              lotAlias: dossier.lotAlias,
              variety: dossier.variety,
              cropYear: dossier.cropYear,
              bagWeightKg: dossier.bagWeightKg,
              bagConservation: dossier.bagConservation,
              dryingHistory: dossier.dryingHistory,
              movementHistory: dossier.movementHistory,
              labCertificateStatus: dossier.labCertificateStatus,
              redactedPrivateFields: dossier.redactedPrivateFields
            }
          },
          { status: 200, headers: PRIVACY_HEADERS }
        );
      }

      const result = await mirchiStore.getPublicPassportAsync(token);

      if (result.status !== "active") {
        return NextResponse.json(
          {
            status: result.status,
            message: "This lot passport is unavailable (expired, revoked, or invalid)."
          },
          {
            status: result.status === "invalid" ? 404 : 410,
            headers: PRIVACY_HEADERS
          }
        );
      }

      return NextResponse.json(
        {
          ...result,
          recordOrigin: "database_passport",
          dossier: null
        },
        { status: 200, headers: PRIVACY_HEADERS }
      );
    }
  });
}
