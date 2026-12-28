import { NextResponse } from "next/server";
import { getGunturWeatherAdvisory } from "@/lib/openMeteoAdapter";
import { runApiPipeline } from "@/lib/apiPipeline";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["GET"],
    rateLimitEndpoint: "general_api",
    handler: async () => {
      const { searchParams } = new URL(request.url);
      const locationId = searchParams.get("locationId");
      const latParam = searchParams.get("lat");
      const lonParam = searchParams.get("lon");
      const yardCoverMinutes = Math.min(
        240,
        Math.max(5, Number(searchParams.get("yardCoverMinutes") ?? 30) || 30)
      );
      const simulateExpired = searchParams.get("simulateExpired") === "true";
      const forceRefresh = searchParams.get("refresh") === "true";

      const advisory = await getGunturWeatherAdvisory({
        locationId,
        lat: latParam ? Number(latParam) : undefined,
        lon: lonParam ? Number(lonParam) : undefined,
        yardCoverMinutes,
        simulateExpired,
        forceRefresh
      });

      return NextResponse.json(advisory, {
        headers: { "Cache-Control": "no-store, max-age=0" }
      });
    }
  });
}
