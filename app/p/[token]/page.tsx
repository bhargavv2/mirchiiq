import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { mirchiStore } from "@/lib/dataStore";
import { resolveSandboxFarmerDossier } from "@/lib/farmerDossiers";
import { ensureProductionSecretsLoaded } from "@/lib/runtimeSecrets";

export const dynamic = "force-dynamic";

export default async function PublicPassportPage(props: {
  params: Promise<{ token: string }>;
}) {
  await ensureProductionSecretsLoaded();
  const { token } = await props.params;
  const dossier = resolveSandboxFarmerDossier(token);
  const passport = dossier
    ? {
        status: "active" as const,
        publicFields: dossier.publicFields,
        expiresAtUtc: dossier.expiresAtUtc
      }
    : await mirchiStore.getPublicPassportAsync(token);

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
          <div className="mt-5">
            <Link
              href="/scan"
              className="inline-flex min-h-[40px] items-center rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
            >
              Open Farmer QR Scanner
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const f = passport.publicFields;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <article className="rounded-[16px] border border-[var(--sand)] bg-[#F7F3EA] p-6 text-[#1C211D] shadow-sm dark:border-[var(--border)] dark:bg-[var(--bg-surface)] dark:text-[var(--ink)] sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <BrandLogo />
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
              MIRCHIIQ DIGITAL LOT PASSPORT · CONSENTED RECORD
              {dossier ? " · SANDBOX FARMER DOSSIER" : ""}
            </p>
            <h1 className="mt-1 font-serif-display text-3xl text-[var(--ink)]">
              {f.lotAlias}
            </h1>
            {dossier && (
              <p className="mt-1 text-xs text-[var(--muted)]">
                {dossier.growerAlias} · {dossier.regionLabel}
              </p>
            )}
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
          {f.missingTests.length > 0 && (
            <div className="mt-2 text-[var(--warning)]">
              <strong>Pending Lab / Test Checks:</strong> {f.missingTests.join(" · ")}
            </div>
          )}
        </div>

        {dossier && (
          <>
            {/* Inventory Conservation Summary */}
            <div className="mt-6 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
                <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
                  Conserved Inventory Ledger ({dossier.bagWeightKg} kg / bag)
                </h2>
                <span className="text-xs font-semibold text-[var(--leaf)]">
                  {dossier.bagConservation.soldBags} + {dossier.bagConservation.storedUnpledgedBags} +{" "}
                  {dossier.bagConservation.pledgedBags} + {dossier.bagConservation.freeBags} ={" "}
                  {dossier.bagConservation.startingBags} bags
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-[var(--muted)]">Sold</span>
                  <p className="font-semibold tabular-nums">{dossier.bagConservation.soldBags} bags</p>
                </div>
                <div>
                  <span className="text-[var(--muted)]">Stored Unpledged</span>
                  <p className="font-semibold tabular-nums">{dossier.bagConservation.storedUnpledgedBags} bags</p>
                </div>
                <div>
                  <span className="text-[var(--muted)]">Pledged</span>
                  <p className="font-semibold tabular-nums">{dossier.bagConservation.pledgedBags} bags</p>
                </div>
                <div>
                  <span className="text-[var(--muted)]">Yard / Ready</span>
                  <p className="font-semibold tabular-nums">{dossier.bagConservation.freeBags} bags</p>
                </div>
              </div>
            </div>

            {/* Historical Drying Curve */}
            <div className="mt-6 overflow-x-auto rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] p-4">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
                Past Kallam Drying Chronology ({dossier.dryingHistory.length} Recorded Checkpoints)
              </h2>
              <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                    <th className="py-1.5 pr-3">Day</th>
                    <th className="py-1.5 pr-3">Date</th>
                    <th className="py-1.5 pr-3">Tray Net (g)</th>
                    <th className="py-1.5 pr-3">Est. Moisture</th>
                    <th className="py-1.5 pr-3">Meter Verified</th>
                    <th className="py-1.5">Condition &amp; Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {dossier.dryingHistory.map((d) => (
                    <tr key={d.dayNumber}>
                      <td className="py-2 pr-3 font-medium">Day {d.dayNumber}</td>
                      <td className="py-2 pr-3">{d.capturedAtUtc.slice(0, 10)}</td>
                      <td className="py-2 pr-3">{d.trayNetGrams} g</td>
                      <td className="py-2 pr-3">{d.estimatedMoisturePct}%</td>
                      <td className="py-2 pr-3 font-semibold text-[var(--leaf)]">
                        {d.meterMoisturePct !== null ? `${d.meterMoisturePct}%` : "—"}
                      </td>
                      <td className="py-2 text-[var(--muted)]">{d.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Historical Stock Movements */}
            <div className="mt-6 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] p-4">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
                Past Lot Movement &amp; Custody History
              </h2>
              <ul className="space-y-2.5 text-xs">
                {dossier.movementHistory.map((m) => (
                  <li
                    key={m.eventId}
                    className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border)] pb-2 last:border-b-0 last:pb-0"
                  >
                    <div>
                      <span className="font-semibold uppercase text-[var(--forest)]">
                        {m.eventType.replace(/_/g, " ")}
                      </span>{" "}
                      · <span>{m.facilityOrLocation}</span>
                      <p className="mt-0.5 text-[var(--muted)]">{m.notesEn}</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="font-semibold text-[var(--ink)]">
                        {m.bagDelta > 0 ? `+${m.bagDelta}` : m.bagDelta} bags
                      </span>
                      <p className="text-[11px] text-[var(--muted)]">
                        {m.timestampUtc.slice(0, 10)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 text-xs text-[var(--muted)]">
              <strong className="text-[var(--ink)]">Privacy Redaction Active:</strong>{" "}
              {dossier.redactedPrivateFields.join(" · ")}
            </div>
          </>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-xs text-[var(--muted)]">
          <span>
            Privacy Filter: Farmer debts, loan details, phone numbers, and precise home locations are never exposed.
          </span>
          <Link href="/scan" className="font-semibold text-[var(--forest)] hover:underline">
            Scan Another Passport →
          </Link>
        </div>
      </article>
    </main>
  );
}
