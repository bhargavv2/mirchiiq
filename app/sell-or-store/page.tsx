"use client";

import { AppShell } from "@/components/AppShell";
import { HoldTheHeatWorkbench } from "@/components/HoldTheHeatWorkbench";

export default function SellOrStorePage() {
  return (
    <AppShell>
      <HoldTheHeatWorkbench isDemoMode={false} />
    </AppShell>
  );
}
