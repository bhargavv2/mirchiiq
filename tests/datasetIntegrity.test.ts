import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { verifyPackagedChecksums } from "../datasets/scripts/ingest_to_postgres";
import {
  loadChilliVarieties,
  loadLocationHubs,
  loadOfficialHistoricalMarketRows
} from "@/lib/marketDataLoader";
import { validateExternalURL } from "@/security";

describe("Dataset package integrity & separation", () => {
  it("verifies SHA-256 checksums for all raw, processed, field_verified, and synthetic files", () => {
    const res = verifyPackagedChecksums();
    expect(res.totalFiles).toBeGreaterThanOrEqual(25);
    expect(res.mismatches).toEqual([]);
  });

  it("keeps farmer_transactions.csv free of PII and keeps synthetic data isolated", () => {
    const root = path.resolve(__dirname, "..", "datasets");
    const farmerTx = fs.readFileSync(
      path.join(root, "field_verified", "farmer_transactions.csv"),
      "utf8"
    );
    const lines = farmerTx.trim().split(/\r?\n/);
    expect(lines.length).toBe(1); // Header only, no private pilot records committed
    expect(farmerTx.toLowerCase()).not.toContain("aadhaar");
    expect(farmerTx.toLowerCase()).not.toContain("phone");

    const synFarmers = fs.readFileSync(
      path.join(root, "synthetic", "demo_farmers.csv"),
      "utf8"
    );
    expect(synFarmers).toContain("SYNTHETIC_DEMO_ONLY");
    expect(
      fs.existsSync(
        path.resolve(__dirname, "..", "migrations", "20261228010500_seed_datasets.sql")
      )
    ).toBe(true);
  });

  it("loads canonical chilli varieties, multi-hub coordinates, official history, and allowlists FX", () => {
    const varieties = loadChilliVarieties();
    expect(varieties.some((v) => v.canonicalName === "Teja")).toBe(true);
    expect(varieties.some((v) => v.canonicalName === "Byadgi")).toBe(true);
    expect(varieties.length).toBeGreaterThanOrEqual(8);

    const hubs = loadLocationHubs();
    expect(hubs.some((h) => h.locationId === "LOC-GNT-01")).toBe(true);
    expect(hubs.some((h) => h.locationId === "LOC-WGL-01")).toBe(true);

    const history = loadOfficialHistoricalMarketRows();
    expect(history.length).toBeGreaterThanOrEqual(10);

    expect(
      validateExternalURL("https://api.frankfurter.app/latest?from=USD&to=INR").hostname
    ).toBe("api.frankfurter.app");
  });
});
