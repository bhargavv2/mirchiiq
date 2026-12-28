import { BrandLogo } from "@/components/BrandLogo";
import { mirchiStore } from "@/lib/dataStore";

export const dynamic = "force-dynamic";

export default async function PublicPassportPage(props: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await props.params;
  const passport = await mirchiStore.getPublicPassportAsync(token);

  if (passport.status !== "active" || !passport.publicFields) {
    return (
      <main className="mx-auto max-w-xl px-4 py-14">
        <div className="rounded-[14px] border border-[var(--error)]/40 bg-[var(--error-soft)] p-7 text-center">
          <div className="mb-4 flex justify-center">
            <BrandLogo />
          </div>
          <h1 className="font-serif-display text-2xl text-[var(--error)]">
            MirchiIQ Lot Passport Unavailable
          </h1>
          <p className="mt-2 text-sm text-[var(--ink)]">
            This buyer passport link is <strong>{passport.status}</strong>. Zero grower or inventory details are disclosed.
          </p>
        </div>
      </main>
    );
  }

  const f = passport.publicFields;

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <article className="rounded-[16px] border border-[var(--sand)] bg-[#F7F3EA] p-6 text-[#1C211D] shadow-sm dark:border-[var(--border)] dark:bg-[var(--bg-surface)] dark:text-[var(--ink)] sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <BrandLogo />
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
              MIRCHIIQ DIGITAL LOT PASSPORT · CONSENTED RECORD
            </p>
            <h1 className="mt-1 font-serif-display text-3xl text-[var(--ink)]">
              {f.lotAlias}
            </h1>
          </div>
          <span className="rounded-md border border-[var(--leaf)]/30 bg-[var(--success-soft)] px-3 py-1 text-xs font-semibold text-[var(--leaf)]">
            Active · Buyer View
          </span>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-5 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-[var(--muted)]">Variety</dt>
            <dd className="mt-1 font-semibold">{f.variety}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--muted)]">Crop Year &amp; Status</dt>
            <dd className="mt-1 font-semibold">
              {f.cropYear} ({f.cropStatus === "new_crop" ? "New crop" : "Stored"})
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--muted)]">Stalk Status</dt>
            <dd className="mt-1 font-semibold">
              {f.stalkStatus === "with_stalk" ? "With stalk" : "Stemless"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--muted)]">Declared Bags</dt>
            <dd className="mt-1 font-semibold tabular-nums">{f.bagCount} bags</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--muted)]">
              Measured Moisture (Meter)
            </dt>
            <dd className="mt-1 font-semibold tabular-nums text-[var(--leaf)]">
              {f.latestMeterReadingPct !== null
                ? `${f.latestMeterReadingPct}% verified`
                : "Not shared"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--muted)]">
              Estimated Moisture (Software)
            </dt>
            <dd className="mt-1 font-semibold tabular-nums">
              {f.latestMoistureEstimatePct !== null
                ? `${f.latestMoistureEstimatePct}% (advisory)`
                : "Omitted"}
            </dd>
          </div>
        </dl>

        <div className="mt-6 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] p-4 text-xs leading-relaxed">
          <div>
            <strong>Measurement Provenance:</strong> {f.dryingMethodSummary}
          </div>
          <div className="mt-1.5">
            <strong>Recorded Observation Dates:</strong>{" "}
            <span className="tabular-nums">{f.recordedDates.join(", ") || "None"}</span>
          </div>
          <div className="mt-1.5">
            <strong>Evidence Status:</strong> {f.evidenceStatus}
          </div>
        </div>

        <div className="mt-4 rounded-[10px] border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-4 text-xs">
          <strong>Missing / Unverified Laboratory Reports:</strong>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            {f.missingTests.map((t, idx) => (
              <li key={idx}>{t}</li>
            ))}
          </ul>
        </div>

        <p className="mt-6 border-t border-[var(--border)] pt-4 text-[11px] text-[var(--muted)]">
          Expires (UTC): {passport.expiresAtUtc} · Farmer debts, loan pledges, residential addresses, and phone numbers are strictly excluded.
        </p>
      </article>
    </main>
  );
}
