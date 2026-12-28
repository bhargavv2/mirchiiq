import { NextResponse } from "next/server";
import { z } from "zod";
import { runApiPipeline } from "@/lib/apiPipeline";
import { isSandboxTestPhone } from "@/lib/farmerDossiers";
import {
  createOtpChallengeCookieHeader,
  normalizeIndianPhone,
  requestPhoneOtp
} from "@/security";

const OtpRequestSchema = z.object({
  phone: z.string().min(10).max(20)
});

export async function POST(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["POST"],
    rateLimitEndpoint: "otp",
    schema: OtpRequestSchema,
    handler: async ({ actor, body }) => {
      const smsEndpoint = process.env.SMS_OTP_PROVIDER_URL;
      const smsKey = process.env.SMS_OTP_API_KEY;
      const isProd = process.env.NODE_ENV === "production";
      const normalized = normalizeIndianPhone(body.phone);
      const isSandboxFarmer = isSandboxTestPhone(normalized);

      if (isProd && (!smsEndpoint || !smsKey) && !isSandboxFarmer) {
        return NextResponse.json(
          {
            error:
              "SMS OTP gateway is not provisioned for live mobile numbers on this host. Use a Sandbox Farmer Test Account below or sign in with Email & Password.",
            code: "OTP_PROVIDER_NOT_CONFIGURED"
          },
          { status: 503 }
        );
      }

      const { normalizedPhone, maskedPhone, otpCode, expiresInSeconds } =
        requestPhoneOtp({
          phone: normalized,
          clientIp: actor.clientIp
        });

      const otpCookie = createOtpChallengeCookieHeader(
        normalizedPhone,
        otpCode,
        expiresInSeconds
      );

      if (smsEndpoint && smsKey && !isSandboxFarmer) {
        const res = await fetch(smsEndpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${smsKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ to: body.phone, code: otpCode })
        });
        if (!res.ok) {
          return NextResponse.json(
            { error: "Failed to dispatch SMS OTP.", code: "SMS_DELIVERY_FAILED" },
            { status: 502 }
          );
        }
        const okRes = NextResponse.json({
          sent: true,
          maskedPhone,
          expiresInSeconds
        });
        okRes.headers.set("Set-Cookie", otpCookie);
        return okRes;
      }

      // Sandbox test numbers & local dev mode only
      const sandboxRes = NextResponse.json({
        sent: true,
        sandboxAccount: isSandboxFarmer,
        maskedPhone,
        expiresInSeconds,
        devPreviewOtp: otpCode
      });
      sandboxRes.headers.set("Set-Cookie", otpCookie);
      return sandboxRes;
    }
  });
}
