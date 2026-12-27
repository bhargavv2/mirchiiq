import { NextResponse } from "next/server";
import { runApiPipeline } from "@/lib/apiPipeline";
import {
  clearSessionCookieHeader,
  revokeAllSessions,
  revokeSession
} from "@/security";

export async function POST(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["POST"],
    rateLimitEndpoint: "general_api",
    handler: ({ actor }) => {
      const { searchParams } = new URL(request.url);
      const revokeAll = searchParams.get("all") === "true";
      if (actor.session) {
        if (revokeAll) {
          revokeAllSessions(actor.session.userId);
        } else {
          revokeSession(actor.session.sessionId);
        }
      }
      const res = NextResponse.json({ loggedOut: true });
      res.headers.set("Set-Cookie", clearSessionCookieHeader());
      return res;
    }
  });
}
