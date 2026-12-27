"use client";

import { AppShell } from "@/components/AppShell";
import { SecurityCenterPanel } from "@/components/SecurityCenterPanel";

export default function SecurityPage() {
  return <AppShell>{(lang) => <SecurityCenterPanel lang={lang} />}</AppShell>;
}
