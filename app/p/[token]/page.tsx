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
        <div className="rounded-xl border border-[#B8332A] bg-[#FCECEB] p-6 text-center">
          <h1 className="text-xl font-bold text-[#5F1813]">
            MirchiIQ Lot Passport Unavailable
          </h1>
          <p className="mt-2 text-sm text-[#5F1813]">
            This buyer passport link is {passport.status}. No private grower or lot
            information is shown.
          </p>
        </div>
      </main>
    );
  }

  const f = passport.publicFields;

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <div className="rounded-xl border border-[#DCD7CC] bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between border-b border-[#E7E2D8] pb-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-[#113127]">
              MirchiIQ Buyer Passport (Consented Snapshot)
            </div>
            <h1 className="mt-1 text-xl font-extrabold text-[#1A1F1C]">
              {f.lotAlias}
            </h1>
          </div>
          <span className="rounded-full bg-[#E2F3EA] px-3 py-1 text-xs font-bold text-[#113127]">
            Active
          </span>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-xs text-[#55615C]">Variety</dt>
            <dd className="font-semibold">{f.variety}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#55615C]">Crop Year & Status</dt>
            <dd className="font-semibold">
              {f.cropYear} ({f.cropStatus === "new_crop" ? "New crop" : "Stored stock"})
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#55615C]">Stalk Status</dt>
            <dd className="font-semibold">
              {f.stalkStatus === "with_stalk" ? "With stalk" : "Stemless"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#55615C]">Bags</dt>
            <dd className="font-semibold">{f.bagCount}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#55615C]">Latest Meter Reading</dt>
            <dd className="font-semibold">
              {f.latestMeterReadingPct !== null ? `${f.latestMeterReadingPct}%` : "Not shared"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#55615C]">Wet-Basis Software Estimate</dt>
            <dd className="font-semibold">
              {f.latestMoistureEstimatePct !== null
                ? `${f.latestMoistureEstimatePct}% (advisory)`
                : "Unavailable / omitted"}
            </dd>
          </div>
        </dl>

        <div className="mt-4 rounded-lg bg-[#FAF8F4] p-3 text-xs text-[#3F4A45]">
          <div>
            <strong>Method:</strong> {f.dryingMethodSummary}
          </div>
          <div className="mt-1">
            <strong>Recorded dates:</strong> {f.recordedDates.join(", ") || "None"}
          </div>
          <div className="mt-1">
            <strong>Evidence status:</strong> {f.evidenceStatus}
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-[#D9822B] bg-[#FFF8EC] p-3 text-xs text-[#7A4408]">
          <strong>Missing / Unverified Tests:</strong>
          <ul className="mt-1 list-disc pl-4">
            {f.missingTests.map((t, idx) => (
              <li key={idx}>{t}</li>
            ))}
          </ul>
        </div>

        <p className="mt-4 text-[11px] text-[#55615C]">
          Expires (UTC): {passport.expiresAtUtc} • Cash obligations and credit records are
          never included in buyer passports.
        </p>
      </div>
    </main>
  );
}
