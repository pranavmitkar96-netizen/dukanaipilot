-- DukaanPilot schema for Supabase Postgres (free tier).
-- Mirrors the SQLite schema used by the Node app (server/db.js).
-- NOTE: the current Node implementation uses SQLite (node:sqlite).
-- This SQL file is for migrating to Supabase Postgres.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS shops (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Other',
  phone TEXT,
  address TEXT,
  gst_enabled BOOLEAN NOT NULL DEFAULT false,
  gst_rate DOUBLE PRECISION NOT NULL DEFAULT 18,
  upi_qr TEXT,
  plan TEXT NOT NULL DEFAULT 'free',
  plan_expiry BIGINT,
  ad_enabled BOOLEAN,
  branding TEXT,
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  customer_name TEXT NOT NULL,
  customer_mobile TEXT,
  product TEXT NOT NULL,
  brand TEXT,
  model TEXT,
  problem TEXT NOT NULL,
  requirements TEXT,
  parts_cost DOUBLE PRECISION NOT NULL DEFAULT 0,
  labour DOUBLE PRECISION NOT NULL DEFAULT 0,
  total DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'RECEIVED',
  expected_delivery TEXT,
  token TEXT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  job_id TEXT,
  number TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_mobile TEXT,
  product TEXT NOT NULL,
  parts_cost DOUBLE PRECISION NOT NULL DEFAULT 0,
  labour DOUBLE PRECISION NOT NULL DEFAULT 0,
  discount DOUBLE PRECISION NOT NULL DEFAULT 0,
  tax DOUBLE PRECISION NOT NULL DEFAULT 0,
  total DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  ref TEXT NOT NULL,
  amount DOUBLE PRECISION NOT NULL,
  txn_ref TEXT,
  proof TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING',
  note TEXT,
  created_at BIGINT NOT NULL,
  reviewed_at BIGINT
);
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  text TEXT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_jobs_shop ON jobs(shop_id);
CREATE INDEX IF NOT EXISTS idx_invoices_shop ON invoices(shop_id);
CREATE INDEX IF NOT EXISTS idx_payments_ref ON payments(ref);
