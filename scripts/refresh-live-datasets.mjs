import fs from "fs";
import path from "path";

const WEATHER_HUBS = [
  { id: "LOC-GNT-01", name: "Guntur Mirchi Yard (AMC)", lat: 16.299, lon: 80.4365 },
  { id: "LOC-KHM-01", name: "Khammam Chilli Yard", lat: 17.2473, lon: 80.1514 },
  { id: "LOC-WGL-01", name: "Warangal Enumamula Market", lat: 17.9689, lon: 79.6194 },
  { id: "LOC-BYD-01", name: "Byadgi Chilli Market", lat: 14.6775, lon: 75.4858 }
];

async function fetchJsonSafe(url) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) return await res.json();
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

async function main() {
  const weatherSnapshots = [];
  for (const hub of WEATHER_HUBS) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${hub.lat}&longitude=${hub.lon}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m&timezone=UTC`;
    const data = await fetchJsonSafe(url);
    if (data?.current) {
      weatherSnapshots.push({
        locationId: hub.id,
        name: hub.name,
        temperatureC: data.current.temperature_2m ?? null,
        relativeHumidityPct: data.current.relative_humidity_2m ?? null,
        windSpeedKmh: data.current.wind_speed_10m ?? null,
        precipitationMm: data.current.precipitation ?? null,
        observedUtc: data.current.time ?? null
      });
    }
  }

  const fxJson = await fetchJsonSafe(
    "https://api.frankfurter.app/latest?from=USD&to=INR"
  );

  let liveMarketCount = 0;
  const apiKey = process.env.DATA_GOV_IN_API_KEY;
  if (apiKey) {
    const resourceId =
      process.env.DATA_GOV_IN_RESOURCE_ID || "9ef84268-d588-465a-a308-a864a43d0070";
    const marketUrl = `https://api.data.gov.in/resource/${encodeURIComponent(
      resourceId
    )}?api-key=${encodeURIComponent(apiKey)}&format=json&limit=100&filters[commodity]=Chillies`;
    const mJson = await fetchJsonSafe(marketUrl);
    const records = Array.isArray(mJson?.records) ? mJson.records : [];
    liveMarketCount = records.length;

    if (records.length > 0) {
      const header =
        "date,state,district,market,commodity,variety,grade,min_price,max_price,modal_price,unit,source";
      const csvLines = records
        .filter((r) => Number(r.modal_price || 0) > 0)
        .map((r) =>
          [
            r.arrival_date || new Date().toISOString().slice(0, 10),
            r.state || "",
            r.district || "",
            r.market || "",
            r.commodity || "Chillies",
            r.variety || "UNSPECIFIED",
            r.grade || "UNSPECIFIED",
            r.min_price || "",
            r.max_price || "",
            r.modal_price || "",
            "Rs/Quintal",
            "data.gov.in/AGMARKNET"
          ]
            .map((cell) => String(cell).replace(/,/g, " "))
            .join(",")
        );
      if (csvLines.length > 0) {
        const outCsv = path.join(
          process.cwd(),
          "datasets",
          "metadata",
          "live_daily_market.csv"
        );
        fs.writeFileSync(outCsv, `${header}\n${csvLines.join("\n")}\n`, "utf8");
      }
    }
  }

  const statusPath = path.join(
    process.cwd(),
    "datasets",
    "metadata",
    "live_sync_status.json"
  );
  fs.mkdirSync(path.dirname(statusPath), { recursive: true });
  fs.writeFileSync(
    statusPath,
    JSON.stringify(
      {
        syncedAtUtc: new Date().toISOString(),
        weatherHubsUpdated: weatherSnapshots.length,
        weatherSnapshots,
        fxUsdInr: fxJson?.rates?.INR
          ? { rate: fxJson.rates.INR, date: fxJson.date, source: "Frankfurter ECB" }
          : null,
        agmarknetLiveRecordsFetched: liveMarketCount
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  console.log(
    `MirchiIQ live sync complete: ${weatherSnapshots.length} weather hubs, FX=${fxJson?.rates?.INR ?? "n/a"}, AGMARKNET=${liveMarketCount}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
