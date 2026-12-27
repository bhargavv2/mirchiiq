"use client";

import { AppShell } from "@/components/AppShell";
import { HoldTheHeatWorkbench } from "@/components/HoldTheHeatWorkbench";

export default function DemoPage() {
  return (
    <AppShell>
      <HoldTheHeatWorkbench isDemoMode />
    </AppShell>
  );
}
