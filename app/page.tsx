"use client";

import { AppShell } from "@/components/AppShell";
import { HoldTheHeatWorkbench } from "@/components/HoldTheHeatWorkbench";

export default function HomePage() {
  return (
    <AppShell>
      {(lang) => <HoldTheHeatWorkbench lang={lang} isDemoMode={false} />}
    </AppShell>
  );
}
