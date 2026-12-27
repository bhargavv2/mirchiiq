import { NextResponse } from "next/server";
import { getLatestMarketSnapshot } from "@/lib/agmarknetAdapter";
import { runApiPipeline } from "@/lib/apiPipeline";
import { validatePagination } from "@/security";

export async function GET(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["GET"],
    rateLimitEndpoint: "general_api",
    handler: async () => {
      const { searchParams } = new URL(request.url);
      const grade = searchParams.get("grade");
      const variety = searchParams.get("variety");
      const { limit } = validatePagination(
        searchParams.get("page"),
        searchParams.get("limit"),
        100
      );

      const snapshot = await getLatestMarketSnapshot();
      let observations = snapshot.observations;
      if (grade) {
        observations = observations.filter(
          (o) => o.grade.toLowerCase() === grade.toLowerCase()
        );
      }
      if (variety) {
        observations = observations.filter(
          (o) => o.variety.toLowerCase() === variety.toLowerCase()
        );
      }

      return NextResponse.json({
        snapshotVersion: snapshot.snapshotVersion,
        fetchedAtUtc: snapshot.fetchedAtUtc,
        tradingDate: snapshot.tradingDate,
        isFallbackStale: snapshot.isFallbackStale,
        sourceUrl: snapshot.sourceUrl,
        licenseNote: snapshot.licenseNote,
        parserVersion: snapshot.parserVersion,
        fileChecksum: snapshot.fileChecksum,
        quarantinedCount: snapshot.quarantinedCount,
        observations: observations.slice(0, limit),
        angrauReferenceSeries: snapshot.angrauReferenceSeries
      });
    }
  });
}
