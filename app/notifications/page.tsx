"use client";

import { Bell } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppContext";
import { Card, PageHeader, StatusBadge } from "@/components/ui";

function NotificationsContent() {
  const { lang } = useApp();
  const items = [
    {
      id: "n1",
      tone: "warning" as const,
      title:
        lang === "te"
          ? "కళ్ళం వర్షపు హెచ్చరిక (IST)"
          : "Drying Yard Rain Advisory",
      body: "Check live Open-Meteo hourly forecast before leaving pods uncovered overnight.",
      time: "Advisory"
    },
    {
      id: "n2",
      tone: "neutral" as const,
      title:
        lang === "te"
          ? "ల్యాబ్ అఫ్లాటాక్సిన్ పరీక్ష నమోదు కాలేదు"
          : "Missing Laboratory Report",
      body: "Buyer QR passports show missing aflatoxin lab tests explicitly until uploaded.",
      time: "Traceability"
    }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === "te" ? "హెచ్చరికలు & నోటిఫికేషన్‌లు" : "Notifications"}
        subtitle="Weather advisories, payment deadline reminders, and missing drying measurements."
      />

      <div className="space-y-3">
        {items.map((it) => (
          <Card key={it.id} className="flex items-start gap-3 p-4">
            <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[var(--forest)]" />
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--ink)]">{it.title}</h2>
                <StatusBadge tone={it.tone} label={it.time} />
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">{it.body}</p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <AppShell>
      <NotificationsContent />
    </AppShell>
  );
}
