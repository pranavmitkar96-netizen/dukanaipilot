'use strict';
const express = require('express');
const { authMiddleware, adminOnly } = require('../auth');
const { rows, one } = require('../db');
const { getShop } = require('../acl');
const { enrichShop } = require('../acl');

const DEFAULT_PLACEMENTS = [
  { id: 'home_banner', label: 'Homepage banner', enabled: true },
  { id: 'dashboard_banner', label: 'Dashboard banner', enabled: true },
  { id: 'footer_banner', label: 'Footer banner', enabled: true }
];

const router = express.Router();

function getMeta(key) {
  const r = one('SELECT value FROM meta WHERE key = ?', [key]);
  return r ? r.value : null;
}

function setMeta(key, value) {
  rows('INSERT INTO meta(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value]);
}

router.get('/api/admin/stats', authMiddleware, adminOnly, (req, res) => {
  const users = rows('SELECT COUNT(*) AS c FROM users')[0].c;
  const shops = rows('SELECT COUNT(*) AS c FROM shops')[0].c;
  const jobs = rows('SELECT COUNT(*) AS c FROM jobs')[0].c;
  const invoices = rows('SELECT COUNT(*) AS c FROM invoices')[0].c;
  const payments = rows('SELECT COUNT(*) AS c FROM payments')[0].c;
  const pending = rows("SELECT COUNT(*) AS c FROM payments WHERE status = 'PENDING'")[0].c;
  const approved = rows("SELECT COUNT(*) AS c FROM payments WHERE status = 'APPROVED'")[0].c;
  const rejected = rows("SELECT COUNT(*) AS c FROM payments WHERE status = 'REJECTED'")[0].c;
  const revenue = rows("SELECT COALESCE(SUM(amount),0) AS c FROM payments WHERE status = 'APPROVED' AND kind = 'subscription'")[0].c;
  res.json({ stats: { users, shops, jobs, invoices, payments, pending, approved, rejected, revenue } });
});

router.get('/api/admin/plan-price', authMiddleware, adminOnly, (req, res) => {
  let v = getMeta('plan_price');
  if (v === null) { v = '599'; setMeta('plan_price', v); }
  res.json({ plan_price: v });
});

router.put('/api/admin/plan-price', authMiddleware, adminOnly, (req, res) => {
  const b = req.body || {};
  if (typeof b.plan_price !== 'string' || !/^\d+(\.\d+)?$/.test(b.plan_price)) return res.status(400).json({ error: 'Invalid plan price' });
  setMeta('plan_price', b.plan_price);
  res.json({ plan_price: b.plan_price });
});

router.get('/api/admin/ads', authMiddleware, adminOnly, (req, res) => {
  let v = getMeta('ad_placements');
  if (v === null) { v = JSON.stringify(DEFAULT_PLACEMENTS); setMeta('ad_placements', v); }
  res.json({ placements: JSON.parse(v) });
});

router.put('/api/admin/ads', authMiddleware, adminOnly, (req, res) => {
  const b = req.body || {};
  if (!Array.isArray(b.placements)) return res.status(400).json({ error: 'placements must be an array' });
  for (const p of b.placements) {
    if (!p || typeof p.id !== 'string' || typeof p.enabled !== 'boolean') return res.status(400).json({ error: 'Each placement needs id and enabled' });
  }
  setMeta('ad_placements', JSON.stringify(b.placements));
  res.json({ placements: b.placements });
});

router.get('/api/admin/users', authMiddleware, adminOnly, (req, res) => {
  const users = rows('SELECT * FROM users ORDER BY created_at');
  res.json({ users });
});

router.get('/api/admin/shops', authMiddleware, adminOnly, (req, res) => {
  const shops = rows('SELECT * FROM shops ORDER BY created_at');
  res.json({ shops: shops.map(enrichShop) });
});

// Platform (DukaanPilot) UPI QR - admin only.
router.get('/api/admin/upi-qr', authMiddleware, adminOnly, (req, res) => {
  const r = one('SELECT value FROM meta WHERE key = ?', ['platform_upi_qr']);
  res.json({ qr: r ? r.value : null });
});

router.put('/api/admin/upi-qr', authMiddleware, adminOnly, (req, res) => {
  const b = req.body || {};
  if (typeof b.qr !== 'string' || !b.qr.startsWith('data:image/')) return res.status(400).json({ error: 'Invalid QR image data URL' });
  rows('INSERT INTO meta(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', ['platform_upi_qr', b.qr]);
  const r = one('SELECT value FROM meta WHERE key = ?', ['platform_upi_qr']);
  res.json({ qr: r ? r.value : null });
});

module.exports = router;
