"use client";

import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppContext";
import { Card, PageHeader } from "@/components/ui";

function HelpContent() {
  const { lang } = useApp();
  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === "te" ? "సహాయం & మద్దతు" : "Help & Support"}
        subtitle="Guidance for Guntur chilli farmers, FPOs, and cold-storage operators."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            {lang === "te" ? "60 సెకన్లలో లెక్క ఎలా చేయాలి" : "Using Sell or Store in 60 Seconds"}
          </h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-sm text-[var(--muted)]">
            <li>Enter total bags and net weight per bag (or weigh groups separately).</li>
            <li>Enter buyer offer per kg or quintal — confirm both displayed units.</li>
            <li>Enter cash due and payment deadline separately from available cash.</li>
            <li>Verify whether cold-storage rent is paid upfront today or at withdrawal.</li>
          </ol>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            Documentation &amp; Source Code
          </h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            All formulas, OWASP ASVS Level 2 security modules, PostgreSQL RLS migrations, and Guntur datasets are open-source.
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold">
            <a
              href="https://github.com/bhargavv2/mirchiiq"
              target="_blank"
              rel="noreferrer"
              className="text-[var(--forest)] hover:underline"
            >
              GitHub Repository →
            </a>
            <Link href="/privacy" className="text-[var(--forest)] hover:underline">
              Privacy Notice (DPDP) →
            </Link>
            <Link href="/security" className="text-[var(--forest)] hover:underline">
              Security Center →
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function HelpPage() {
  return (
    <AppShell>
      <HelpContent />
    </AppShell>
  );
}
