import { NextResponse } from "next/server";
import { getGunturWeatherAdvisory } from "@/lib/openMeteoAdapter";
import { runApiPipeline } from "@/lib/apiPipeline";

export async function GET(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["GET"],
    rateLimitEndpoint: "general_api",
    handler: async () => {
      const { searchParams } = new URL(request.url);
      const yardCoverMinutes = Math.min(
        240,
        Math.max(5, Number(searchParams.get("yardCoverMinutes") ?? 30) || 30)
      );
      const simulateExpired = searchParams.get("simulateExpired") === "true";

      const advisory = await getGunturWeatherAdvisory({
        yardCoverMinutes,
        simulateExpired
      });

      return NextResponse.json(advisory);
    }
  });
}
