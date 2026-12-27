-- MirchiIQ PostgreSQL Dataset Seed (Official Reference + Synthetic Demo Separation)
-- Generated from datasets/processed/ and datasets/field_verified/.

CREATE TABLE IF NOT EXISTS chilli_varieties_ref (
  variety_id TEXT PRIMARY KEY,
  canonical_name TEXT NOT NULL,
  telugu_name TEXT NOT NULL,
  market_alias TEXT NOT NULL,
  typical_use TEXT,
  source TEXT NOT NULL,
  verification_status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quality_standards_ref (
  standard_id TEXT PRIMARY KEY,
  issuing_authority TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  commodity TEXT NOT NULL,
  grade TEXT NOT NULL,
  parameter TEXT NOT NULL,
  minimum_value TEXT,
  maximum_value TEXT,
  unit TEXT NOT NULL,
  source_url TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS production_statistics_ref (
  crop_year TEXT NOT NULL,
  state TEXT NOT NULL,
  commodity TEXT NOT NULL,
  area_hectares INTEGER NOT NULL,
  production_tonnes INTEGER NOT NULL,
  estimate_type TEXT NOT NULL,
  source TEXT NOT NULL,
  PRIMARY KEY (crop_year, state, commodity)
);

INSERT INTO chilli_varieties_ref VALUES ('V001', 'Teja', 'తేజ', 'S17', 'High pungency export & domestic spice', 'Spices Board / Guntur traders', 'provisional_alias_verify_with_traders') ON CONFLICT (variety_id) DO NOTHING;
INSERT INTO chilli_varieties_ref VALUES ('V002', 'Guntur Sannam', 'గుంటూరు సన్నం', 'S4', 'Whole dry chilli & powder', 'Spices Board / Guntur traders', 'provisional_alias_verify_with_traders') ON CONFLICT (variety_id) DO NOTHING;
INSERT INTO chilli_varieties_ref VALUES ('V003', '334', '334 రకం', 'Sannam', 'Domestic colour & medium pungency', 'Guntur market traders', 'provisional_alias_verify_with_traders') ON CONFLICT (variety_id) DO NOTHING;
INSERT INTO chilli_varieties_ref VALUES ('V004', '341', '341 రకం', 'US 341', 'Regional Guntur hybrid variety', 'Guntur market traders', 'provisional_alias_verify_with_traders') ON CONFLICT (variety_id) DO NOTHING;
INSERT INTO chilli_varieties_ref VALUES ('V005', 'Byadgi', 'బ్యాడిగి', 'Byadagi', 'High colour oleoresin & mild pungency', 'Spices Board / traders', 'provisional_alias_verify_with_traders') ON CONFLICT (variety_id) DO NOTHING;
INSERT INTO chilli_varieties_ref VALUES ('V006', '273', '273 రకం', '273', 'Regional dry chilli variety', 'Guntur market traders', 'provisional_alias_verify_with_traders') ON CONFLICT (variety_id) DO NOTHING;
INSERT INTO chilli_varieties_ref VALUES ('V007', '355', '355 రకం', '355', 'Regional dry chilli variety', 'Guntur market traders', 'provisional_alias_verify_with_traders') ON CONFLICT (variety_id) DO NOTHING;
INSERT INTO chilli_varieties_ref VALUES ('V008', 'No. 5', 'నెం. 5', 'Number 5', 'Regional dry chilli variety', 'Guntur market traders', 'provisional_alias_verify_with_traders') ON CONFLICT (variety_id) DO NOTHING;
INSERT INTO chilli_varieties_ref VALUES ('V009', 'Other', 'ఇతర రకం', 'User-defined', 'Grower-entered variety', 'MirchiIQ schema', 'user_defined') ON CONFLICT (variety_id) DO NOTHING;
INSERT INTO quality_standards_ref VALUES ('ENAM-RC-M1', 'e-NAM / DMI', 'India Domestic Trade', 'Red Chilli (Dry)', 'Band 1', 'Moisture content', '0', '10.0', '%', 'https://www.enam.gov.in/') ON CONFLICT (standard_id) DO NOTHING;
INSERT INTO quality_standards_ref VALUES ('ENAM-RC-M2', 'e-NAM / DMI', 'India Domestic Trade', 'Red Chilli (Dry)', 'Band 2', 'Moisture content', '10.1', '10.5', '%', 'https://www.enam.gov.in/') ON CONFLICT (standard_id) DO NOTHING;
INSERT INTO quality_standards_ref VALUES ('ENAM-RC-M3', 'e-NAM / DMI', 'India Domestic Trade', 'Red Chilli (Dry)', 'Band 3', 'Moisture content', '10.6', '11.0', '%', 'https://www.enam.gov.in/') ON CONFLICT (standard_id) DO NOTHING;
INSERT INTO quality_standards_ref VALUES ('SB-DRY-01', 'Spices Board India', 'Post-harvest Guidance', 'Red Chilli (Dry)', 'Guidance', 'Target safe storage moisture', '', '10.0', '%', 'https://www.indianspices.com/') ON CONFLICT (standard_id) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2021-22', 'Andhra Pradesh', 'Chilli', 225067, 417813, 'final', 'Spices Board India (State Agri/Hort Dept / DASD)') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2022-23', 'Andhra Pradesh', 'Chilli', 258204, 1458787, 'final', 'Spices Board India (State Agri/Hort Dept / DASD)') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2023-24', 'Andhra Pradesh', 'Chilli', 269748, 1212896, 'final', 'Spices Board India (State Agri/Hort Dept / DASD)') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2024-25', 'Andhra Pradesh', 'Chilli', 196153, 1147114, 'final', 'Spices Board India (major_spice_state_wise_area_production_2024_25.pdf)') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2025-26', 'Andhra Pradesh', 'Chilli', 196153, 1167110, 'advance_estimate', 'Spices Board India (major_spice_state_wise_area_production_2024_25.pdf)') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2021-22', 'Telangana', 'Chilli', 157107, 651344, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2022-23', 'Telangana', 'Chilli', 112393, 573206, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2023-24', 'Telangana', 'Chilli', 158827, 794422, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2024-25', 'Telangana', 'Chilli', 107710, 600239, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2025-26', 'Telangana', 'Chilli', 85149, 356820, 'advance_estimate', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2021-22', 'Madhya Pradesh', 'Chilli', 122425, 319824, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2022-23', 'Madhya Pradesh', 'Chilli', 117375, 279820, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2023-24', 'Madhya Pradesh', 'Chilli', 114659, 301556, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2024-25', 'Madhya Pradesh', 'Chilli', 116623, 321607, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2025-26', 'Madhya Pradesh', 'Chilli', 110408, 298666, 'advance_estimate', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2021-22', 'Karnataka', 'Chilli', 130391, 177311, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2022-23', 'Karnataka', 'Chilli', 109730, 162833, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2023-24', 'Karnataka', 'Chilli', 170915, 280628, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2024-25', 'Karnataka', 'Chilli', 103645, 204473, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2025-26', 'Karnataka', 'Chilli', 125783, 221443, 'advance_estimate', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2021-22', 'India Total', 'Chilli', 882000, 1836222, 'final', 'Spices Board India (major_spice_wise_area_production_2024_25.pdf)') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2022-23', 'India Total', 'Chilli', 851607, 2782009, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2023-24', 'India Total', 'Chilli', 965612, 2909844, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2024-25', 'India Total', 'Chilli', 789202, 2694838, 'final', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
INSERT INTO production_statistics_ref VALUES ('2025-26', 'India Total', 'Chilli', 785680, 2464180, 'advance_estimate', 'Spices Board India') ON CONFLICT (crop_year, state, commodity) DO NOTHING;
