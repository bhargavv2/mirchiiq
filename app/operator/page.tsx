"use client";

import { AppShell } from "@/components/AppShell";
import { OperatorDashboardPanel } from "@/components/OperatorDashboardPanel";

export default function OperatorPage() {
  return (
    <AppShell>
      <OperatorDashboardPanel />
    </AppShell>
  );
}
