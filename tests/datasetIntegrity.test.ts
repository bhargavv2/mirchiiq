import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { verifyPackagedChecksums } from "../datasets/scripts/ingest_to_postgres";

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
      fs.existsSync(path.resolve(__dirname, "..", "migrations", "005_seed_datasets.sql"))
    ).toBe(true);
  });
});
