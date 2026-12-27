"use client";

import { AppShell } from "@/components/AppShell";
import { HoldTheHeatWorkbench } from "@/components/HoldTheHeatWorkbench";

export default function DemoPage() {
  return (
    <AppShell>
      {(lang) => <HoldTheHeatWorkbench lang={lang} isDemoMode={true} />}
    </AppShell>
  );
}
