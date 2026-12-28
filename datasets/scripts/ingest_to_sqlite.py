#!/usr/bin/env python3
"""
Loads all MirchiIQ official, field-verified reference, and synthetic datasets into:
  1. Local SQLite database: datasets/mirchiiq.db (strictly separated tables)
  2. PostgreSQL seed SQL: migrations/20261228010500_seed_datasets.sql (for Amplify PostgreSQL)
"""

import csv
import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parent
DB_PATH = ROOT / "mirchiiq.db"
PG_SEED_PATH = REPO / "migrations" / "20261228010500_seed_datasets.sql"


def load_csv_into_sqlite(conn: sqlite3.Connection, table_name: str, csv_path: Path) -> int:
    with csv_path.open("r", encoding="utf-8") as f:
        reader = list(csv.reader(f))
    if not reader:
        return 0
    headers = [h.strip() for h in reader[0]]
    rows = reader[1:]
    cols_sql = ", ".join(f'"{h}" TEXT' for h in headers)
    conn.execute(f'DROP TABLE IF EXISTS "{table_name}"')
    conn.execute(f'CREATE TABLE "{table_name}" ({cols_sql})')
    if rows:
        placeholders = ", ".join(["?"] * len(headers))
        conn.executemany(
            f'INSERT INTO "{table_name}" VALUES ({placeholders})',
            [r[: len(headers)] + [""] * max(0, len(headers) - len(r)) for r in rows],
        )
    return len(rows)


def generate_postgres_seed() -> None:
    lines = [
        "-- MirchiIQ PostgreSQL Dataset Seed (Official Reference + Synthetic Demo Separation)",
        "-- Generated from datasets/processed/ and datasets/field_verified/.",
        "",
        "CREATE TABLE IF NOT EXISTS chilli_varieties_ref (",
        "  variety_id TEXT PRIMARY KEY,",
        "  canonical_name TEXT NOT NULL,",
        "  telugu_name TEXT NOT NULL,",
        "  market_alias TEXT NOT NULL,",
        "  typical_use TEXT,",
        "  source TEXT NOT NULL,",
        "  verification_status TEXT NOT NULL",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS quality_standards_ref (",
        "  standard_id TEXT PRIMARY KEY,",
        "  issuing_authority TEXT NOT NULL,",
        "  jurisdiction TEXT NOT NULL,",
        "  commodity TEXT NOT NULL,",
        "  grade TEXT NOT NULL,",
        "  parameter TEXT NOT NULL,",
        "  minimum_value TEXT,",
        "  maximum_value TEXT,",
        "  unit TEXT NOT NULL,",
        "  source_url TEXT NOT NULL",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS production_statistics_ref (",
        "  crop_year TEXT NOT NULL,",
        "  state TEXT NOT NULL,",
        "  commodity TEXT NOT NULL,",
        "  area_hectares INTEGER NOT NULL,",
        "  production_tonnes INTEGER NOT NULL,",
        "  estimate_type TEXT NOT NULL,",
        "  source TEXT NOT NULL,",
        "  PRIMARY KEY (crop_year, state, commodity)",
        ");",
        "",
    ]

    def esc(val: str) -> str:
        return "'" + val.replace("'", "''") + "'"

    with (ROOT / "processed" / "chilli_varieties.csv").open("r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            lines.append(
                f"INSERT INTO chilli_varieties_ref VALUES ({esc(row['variety_id'])}, {esc(row['canonical_name'])}, {esc(row['telugu_name'])}, {esc(row['market_alias'])}, {esc(row['typical_use'])}, {esc(row['source'])}, {esc(row['verification_status'])}) ON CONFLICT (variety_id) DO NOTHING;"
            )

    with (ROOT / "processed" / "quality_standards.csv").open("r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            lines.append(
                f"INSERT INTO quality_standards_ref VALUES ({esc(row['standard_id'])}, {esc(row['issuing_authority'])}, {esc(row['jurisdiction'])}, {esc(row['commodity'])}, {esc(row['grade'])}, {esc(row['parameter'])}, {esc(row['minimum_value'])}, {esc(row['maximum_value'])}, {esc(row['unit'])}, {esc(row['source_url'])}) ON CONFLICT (standard_id) DO NOTHING;"
            )

    with (ROOT / "processed" / "production_statistics.csv").open("r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            lines.append(
                f"INSERT INTO production_statistics_ref VALUES ({esc(row['crop_year'])}, {esc(row['state'])}, {esc(row['commodity'])}, {int(row['area_hectares'])}, {int(row['production_tonnes'])}, {esc(row['estimate_type'])}, {esc(row['source'])}) ON CONFLICT (crop_year, state, commodity) DO NOTHING;"
            )

    PG_SEED_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    if DB_PATH.exists():
        DB_PATH.unlink()
    conn = sqlite3.connect(DB_PATH)
    loaded = {}

    mapping = {
        "official_historical_market_prices": ROOT / "processed" / "historical_market_prices.csv",
        "official_historical_arrivals": ROOT / "processed" / "historical_arrivals.csv",
        "official_chilli_varieties": ROOT / "processed" / "chilli_varieties.csv",
        "official_historical_weather": ROOT / "processed" / "historical_weather.csv",
        "official_daily_weather_nasa": ROOT / "processed" / "daily_weather_nasa_power.csv",
        "official_production_statistics": ROOT / "processed" / "production_statistics.csv",
        "official_quality_standards": ROOT / "processed" / "quality_standards.csv",
        "official_village_locations": ROOT / "processed" / "village_locations.csv",
        "field_storage_tariffs_ref": ROOT / "field_verified" / "storage_tariffs.csv",
        "field_warehouse_financing_ref": ROOT / "field_verified" / "warehouse_financing.csv",
        "synthetic_demo_farmers": ROOT / "synthetic" / "demo_farmers.csv",
        "synthetic_demo_lots": ROOT / "synthetic" / "demo_lots.csv",
        "synthetic_demo_storage": ROOT / "synthetic" / "demo_storage.csv",
        "synthetic_demo_transactions": ROOT / "synthetic" / "demo_transactions.csv",
        "synthetic_demo_drying_curve": ROOT / "synthetic" / "demo_drying_curve.csv",
        "synthetic_demo_scenarios_500": ROOT / "synthetic" / "demo_scenarios_500.csv",
    }

    for table, path in mapping.items():
        if path.exists():
            loaded[table] = load_csv_into_sqlite(conn, table, path)

    conn.commit()
    conn.close()
    generate_postgres_seed()
    print(json.dumps({"sqlite_db": str(DB_PATH), "pg_seed": str(PG_SEED_PATH), "tables": loaded}, indent=2))


if __name__ == "__main__":
    main()
