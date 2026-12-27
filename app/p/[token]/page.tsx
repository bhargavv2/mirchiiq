import { mirchiStore } from "@/lib/dataStore";

export const dynamic = "force-dynamic";

export default async function PublicPassportPage(props: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await props.params;
  const passport = await mirchiStore.getPublicPassportAsync(token);

  if (passport.status !== "active" || !passport.publicFields) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-xl border border-[var(--error)]/40 bg-[var(--error-soft)] p-6 text-center">
          <h1 className="text-lg font-semibold text-[var(--error)]">
            MirchiIQ Lot Passport Unavailable
          </h1>
          <p className="mt-2 text-sm text-[var(--ink)]">
            This buyer passport link is {passport.status}. No private grower or lot details are disclosed.
          </p>
        </div>
      </main>
    );
  }

  const f = passport.publicFields;

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <article className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border)] pb-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--forest)]">
              MirchiIQ Digital Lot Passport · Consented Record
            </div>
            <h1 className="mt-1 text-xl font-semibold text-[var(--ink)]">
              {f.lotAlias}
            </h1>
          </div>
          <span className="rounded-md border border-[var(--leaf)]/30 bg-[var(--success-soft)] px-2.5 py-1 text-xs font-medium text-[var(--forest)]">
            Published · Active
          </span>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs text-[var(--muted)]">Variety</dt>
            <dd className="mt-0.5 font-medium text-[var(--ink)]">{f.variety}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--muted)]">Crop Year &amp; Status</dt>
            <dd className="mt-0.5 font-medium text-[var(--ink)]">
              {f.cropYear} ({f.cropStatus === "new_crop" ? "New crop" : "Stored stock"})
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--muted)]">Stalk Status</dt>
            <dd className="mt-0.5 font-medium text-[var(--ink)]">
              {f.stalkStatus === "with_stalk" ? "With stalk" : "Stemless"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--muted)]">Declared Bag Count</dt>
            <dd className="mt-0.5 font-medium text-[var(--ink)]">{f.bagCount} bags</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--muted)]">
              Measured Moisture (Instrument)
            </dt>
            <dd className="mt-0.5 font-medium text-[var(--ink)]">
              {f.latestMeterReadingPct !== null
                ? `${f.latestMeterReadingPct}%`
                : "Not shared"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--muted)]">
              Estimated Moisture (Software)
            </dt>
            <dd className="mt-0.5 font-medium text-[var(--ink)]">
              {f.latestMoistureEstimatePct !== null
                ? `${f.latestMoistureEstimatePct}% (advisory)`
                : "Unavailable / omitted"}
            </dd>
          </div>
        </dl>

        <div className="mt-5 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 text-xs text-[var(--ink)]">
          <div>
            <strong>Measurement Provenance:</strong> {f.dryingMethodSummary}
          </div>
          <div className="mt-1">
            <strong>Recorded Dates:</strong> {f.recordedDates.join(", ") || "None"}
          </div>
          <div className="mt-1">
            <strong>Evidence Status:</strong> {f.evidenceStatus}
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-3.5 text-xs text-[var(--ink)]">
          <strong>Missing / Unverified Laboratory Reports:</strong>
          <ul className="mt-1 list-disc pl-4">
            {f.missingTests.map((t, idx) => (
              <li key={idx}>{t}</li>
            ))}
          </ul>
        </div>

        <p className="mt-5 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--muted)]">
          Expires (UTC): {passport.expiresAtUtc} · Farmer debts, loan pledges, and phone numbers are excluded by design.
        </p>
      </article>
    </main>
  );
}
