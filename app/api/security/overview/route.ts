import { NextResponse } from "next/server";
import { runApiPipeline } from "@/lib/apiPipeline";
import {
  listAuditEvents,
  listSecurityAlerts,
  requirePermission,
  requireRole,
  verifyAuditIntegrity
} from "@/security";

export async function GET(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["GET"],
    rateLimitEndpoint: "general_api",
    requireAuth: true,
    handler: ({ actor }) => {
      requireRole(actor.session!, ["platform_admin"]);
      requirePermission(actor.session!, "view_security_dashboard");

      const events = listAuditEvents(30);
      const alerts = listSecurityAlerts();
      const chainValid = verifyAuditIntegrity();

      return NextResponse.json({
        mode: "local_live_audit_ledger",
        auditChainIntegrityValid: chainValid,
        counts: {
          criticalAlerts: alerts.length,
          deniedRequests: events.filter((e) => e.outcome === "deny").length,
          totalRecentEvents: events.length
        },
        recentEvents: events,
        alerts
      });
    }
  });
}
