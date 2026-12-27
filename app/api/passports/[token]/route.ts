import { NextResponse } from "next/server";
import { runApiPipeline } from "@/lib/apiPipeline";
import { mirchiStore } from "@/lib/dataStore";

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
      const result = await mirchiStore.getPublicPassportAsync(token);

      if (result.status !== "active") {
        return NextResponse.json(
          {
            status: result.status,
            message: "This lot passport is unavailable (expired, revoked, or invalid)."
          },
          {
            status: result.status === "invalid" ? 404 : 410,
            headers: {
              "Cache-Control": "no-store, private",
              "Referrer-Policy": "no-referrer",
              "X-Robots-Tag": "noindex, nofollow"
            }
          }
        );
      }

      return NextResponse.json(result, {
        status: 200,
        headers: {
          "Cache-Control": "no-store, private",
          "Referrer-Policy": "no-referrer",
          "X-Robots-Tag": "noindex, nofollow"
        }
      });
    }
  });
}
