// Shared utilities: ids, hashing, dates, token generation.
'use strict';
const crypto = require('node:crypto');

const DAY = 24 * 60 * 60;
const now = () => Math.floor(Date.now() / 1000);
const uid = (p = 'id') => `${p}_${crypto.randomBytes(12).toString('hex')}`;

function randomToken() {
  return crypto.randomBytes(16).toString('hex');
}

// scrypt-based password hashing (no external deps).
function hashPassword(password, salt) {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), s, 32);
  return { salt: s, hash: derived.toString('hex') };
}

function verifyPassword(password, salt, expectedHex) {
  const derived = crypto.scryptSync(String(password), salt, 32);
  const a = Buffer.from(derived);
  const b = Buffer.from(expectedHex, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function addDays(ts, days) {
  return Math.floor(ts / 1000) + days * DAY;
}

function fmtDate(ts) {
  if (!ts) return null;
  return new Date(ts).toISOString().slice(0, 10);
}

function toNum(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function inr(n) {
  return Math.round(n * 100) / 100;
}
module.exports = { DAY, now, uid, randomToken, hashPassword, verifyPassword, addDays, fmtDate, toNum, inr };
