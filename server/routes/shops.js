'use strict';
const express = require('express');
const { requireField, sendError } = require('../auth');
const { rows, one } = require('../db');
const { uid, now } = require('../lib');
const { getShop, canAccess, enrichShop } = require('../acl');
const { requireAuthAndShopAccess, syncPlans } = require('../mw');

const router = express.Router();
const { authMiddleware } = require('../auth');

// Global middleware: auth required; shop access checked when :shopId is present.
router.use(authMiddleware);
// GET /api/shops - list my shops
router.get('/', (req, res) => {
  syncPlans();
  const shops = rows('SELECT * FROM shops WHERE owner_id = ? ORDER BY created_at', [req.user.id]);
  res.json({ shops: shops.map(enrichShop) });
});

// POST /api/shops - create a shop
router.post('/', (req, res) => {
  const b = req.body || {};
  if (!requireField(res, b, 'name', 'Shop name')) return;
  const id = uid('shop');
  rows('INSERT INTO shops(id,owner_id,name,category,phone,address,gst_enabled,gst_rate,ad_enabled,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [id, req.user.id, b.name.trim(), (b.category || 'Other').trim(), b.phone || null, b.address || null,
       b.gst && b.gst.enabled ? 1 : 0, b.gst && b.gst.rate ? Number(b.gst.rate) : 18,
       b.ad_enabled !== undefined ? (b.ad_enabled ? 1 : 0) : 1, now()]);
  res.status(201).json({ shop: enrichShop(one('SELECT * FROM shops WHERE id = ?', [id])) });
});

// GET /api/shops/:shopId
router.get('/:shopId', requireAuthAndShopAccess, (req, res) => {
  res.json({ shop: enrichShop(req.shop) });
});

// PATCH /api/shops/:shopId
router.patch('/:shopId', requireAuthAndShopAccess, (req, res) => {
  const b = req.body || {};
  if (Object.keys(b).length === 0) return sendError(res, 400, 'No fields to update');
  if (b.name !== undefined) {
    if (typeof b.name !== 'string' || !b.name.trim()) return sendError(res, 400, 'Invalid shop name');
    rows('UPDATE shops SET name = ? WHERE id = ?', [b.name.trim(), req.shop.id]);
  }
  if (b.category !== undefined) {
    if (typeof b.category !== 'string' || !b.category.trim()) return sendError(res, 400, 'Invalid category');
    rows('UPDATE shops SET category = ? WHERE id = ?', [b.category.trim(), req.shop.id]);
  }
  if (b.phone !== undefined) rows('UPDATE shops SET phone = ? WHERE id = ?', [b.phone || null, req.shop.id]);
  if (b.address !== undefined) rows('UPDATE shops SET address = ? WHERE id = ?', [b.address || null, req.shop.id]);
  if (b.gst && b.gst.enabled !== undefined) rows('UPDATE shops SET gst_enabled = ? WHERE id = ?', [b.gst.enabled ? 1 : 0, req.shop.id]);
  if (b.gst && b.gst.rate !== undefined) rows('UPDATE shops SET gst_rate = ? WHERE id = ?', [Number(b.gst.rate), req.shop.id]);
  if (b.ad_enabled !== undefined) rows('UPDATE shops SET ad_enabled = ? WHERE id = ?', [b.ad_enabled ? 1 : 0, req.shop.id]);
  res.json({ shop: enrichShop(one('SELECT * FROM shops WHERE id = ?', [req.shop.id])) });
});

// GET /api/shops/:shopId/notifications
router.get('/:shopId/notifications', requireAuthAndShopAccess, (req, res) => {
  const list = rows('SELECT * FROM notifications WHERE shop_id = ? ORDER BY created_at DESC', [req.params.shopId]);
  res.json({ notifications: list });
});

// POST /api/shops/:shopId/qr - upload shop UPI QR image (data URL)
router.post('/:shopId/qr', requireAuthAndShopAccess, (req, res) => {
  const b = req.body || {};
  if (typeof b.qr !== 'string' || !b.qr.startsWith('data:image/')) return sendError(res, 400, 'Invalid QR image data URL');
  rows('UPDATE shops SET upi_qr = ? WHERE id = ?', [b.qr, req.shop.id]);
  res.json({ shop: enrichShop(one('SELECT * FROM shops WHERE id = ?', [req.shop.id])) });
});

// GET /api/shops/:shopId/qr
router.get('/:shopId/qr', requireAuthAndShopAccess, (req, res) => {
  res.json({ qr: req.shop.upi_qr || null });
});

module.exports = router;
