// SQLite database (node:sqlite, built into Node) + schema.
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = process.env.DUKAAN_DB || path.join(__dirname, '..', 'data', 'dukanaipilot.db');

let _db = null;

function initDb() {
  if (_db) return _db;
  const dir = path.dirname(DB_PATH);
  fs.mkdirSync(dir, { recursive: true });
  _db = new DatabaseSync(DB_PATH);
  _db.exec(`
    CREATE TABLE IF NOT EXISTS users(
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      pass_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions(
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS shops(
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id),
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Other',
      phone TEXT,
      address TEXT,
      gst_enabled INTEGER NOT NULL DEFAULT 0,
      gst_rate REAL NOT NULL DEFAULT 18,
      upi_qr TEXT,
      plan TEXT NOT NULL DEFAULT 'free',
      plan_expiry INTEGER,
      ad_enabled INTEGER,
      branding TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS jobs(
      id TEXT PRIMARY KEY,
      shop_id TEXT NOT NULL REFERENCES shops(id),
      customer_name TEXT NOT NULL,
      customer_mobile TEXT,
      product TEXT NOT NULL,
      brand TEXT,
      model TEXT,
      problem TEXT NOT NULL,
      requirements TEXT,
      parts_cost REAL NOT NULL DEFAULT 0,
      labour REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'RECEIVED',
      expected_delivery TEXT,
      token TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS invoices(
      id TEXT PRIMARY KEY,
      shop_id TEXT NOT NULL,
      job_id TEXT,
      number TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      product TEXT NOT NULL,
      parts_cost REAL NOT NULL DEFAULT 0,
      labour REAL NOT NULL DEFAULT 0,
      discount REAL NOT NULL DEFAULT 0,
      tax REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS payments(
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      ref TEXT NOT NULL,
      amount REAL NOT NULL,
      txn_ref TEXT,
      proof TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING',
      note TEXT,
      created_at INTEGER NOT NULL,
      reviewed_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS notifications(
      id TEXT PRIMARY KEY,
      shop_id TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meta(
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  dbExec(_db, 'CREATE INDEX IF NOT EXISTS idx_jobs_shop ON jobs(shop_id)');
  dbExec(_db, 'CREATE INDEX IF NOT EXISTS idx_invoices_shop ON invoices(shop_id)');
  dbExec(_db, 'CREATE INDEX IF NOT EXISTS idx_payments_ref ON payments(ref)');
  dbExec(_db, 'CREATE INDEX IF NOT EXISTS idx_notifications_shop ON notifications(shop_id)');
  return _db;
}

function dbExec(db, sql) {
  db.exec(sql);
}

function rows(sql, params) {
  return initDb().prepare(sql).all(...(params || []));
}
function one(sql, params) {
  return initDb().prepare(sql).get(...(params || []));
}

module.exports = { initDb, rows, one, DB_PATH };
