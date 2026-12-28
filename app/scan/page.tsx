"use client";

import { AppShell } from "@/components/AppShell";
import { PassportScannerPanel } from "@/components/PassportScannerPanel";

export default function ScanPage() {
  return (
    <AppShell>
      <PassportScannerPanel />
    </AppShell>
  );
}
