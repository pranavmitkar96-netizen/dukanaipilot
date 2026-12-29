'use strict';
const express = require('express');
const { requireField, sendError } = require('../auth');
const { authMiddleware, adminOnly } = require('../auth');
const { rows, one } = require('../db');
const { getShop } = require('../acl');
const { requireAuthAndShopAccess } = require('../mw');
const { uid, now } = require('../lib');

const router = express.Router();

// ---------- Shop UPI QR checkout (public: customers submit) ----------
router.post('/api/payments/qr', (req, res) => {
  const b = req.body || {};
  if (!requireField(res, b, 'shop_id', 'Shop ID')) return;
  if (typeof b.amount !== 'number' || !(b.amount > 0)) return sendError(res, 400, 'Amount must be a positive number');
  const shop = getShop(b.shop_id);
  if (!shop) return sendError(res, 404, 'Shop not found');
  if (typeof b.txn_ref !== 'string') b.txn_ref = null;
  if (typeof b.proof !== 'string') b.proof = null;
  if (typeof b.job_id !== 'string') b.job_id = null;
  const id = uid('pay');
  rows('INSERT INTO payments(id,kind,ref,amount,txn_ref,proof,status,created_at) VALUES (?,?,?,?,?,?,?,?)',
    [id, 'qr', shop.id, Number(b.amount), b.txn_ref || null, b.proof || null, 'PENDING', now()]);
  res.status(201).json({ payment: one('SELECT * FROM payments WHERE id = ?', [id]) });
});

// ---------- Shop owner: list + manually verify payments ----------
router.get('/api/shops/:shopId/payments', authMiddleware, requireAuthAndShopAccess, (req, res) => {
  const list = rows('SELECT * FROM payments WHERE ref = ? ORDER BY created_at DESC', [req.params.shopId]);
  res.json({ payments: list });
});

router.put('/api/shops/:shopId/payments/:id', authMiddleware, requireAuthAndShopAccess, (req, res) => {
  const p = one('SELECT * FROM payments WHERE id = ? AND ref = ?', [req.params.id, req.params.shopId]);
  if (!p) return sendError(res, 404, 'Payment not found');
  const b = req.body || {};
  if (b.status !== 'APPROVED' && b.status !== 'REJECTED') return sendError(res, 400, 'status must be APPROVED or REJECTED');
  rows('UPDATE payments SET status = ?, note = ?, reviewed_at = ? WHERE id = ?',
    [b.status, b.note || null, now(), p.id]);
  res.json({ payment: one('SELECT * FROM payments WHERE id = ?', [p.id]) });
});

// ---------- Admin: subscription payments ----------
router.post('/api/admin/payments', authMiddleware, adminOnly, (req, res) => {
  const b = req.body || {};
  if (!requireField(res, b, 'shop_id', 'Shop ID')) return;
  if (typeof b.amount !== 'number' || !(b.amount > 0)) return sendError(res, 400, 'Amount must be a positive number');
  const shop = getShop(b.shop_id);
  if (!shop) return sendError(res, 404, 'Shop not found');
  const id = uid('pay');
  rows('INSERT INTO payments(id,kind,ref,amount,txn_ref,proof,status,created_at) VALUES (?,?,?,?,?,?,?,?)',
    [id, 'subscription', shop.id, Number(b.amount), b.txn_ref || null, b.proof || null, 'PENDING', now()]);
  res.status(201).json({ payment: one('SELECT * FROM payments WHERE id = ?', [id]) });
});

router.get('/api/admin/payments', authMiddleware, adminOnly, (req, res) => {
  const list = rows('SELECT * FROM payments ORDER BY created_at DESC');
  res.json({ payments: list });
});

router.put('/api/admin/payments/:id', authMiddleware, adminOnly, (req, res) => {
  const p = one('SELECT * FROM payments WHERE id = ?', [req.params.id]);
  if (!p) return sendError(res, 404, 'Payment not found');
  if (p.kind !== 'subscription') return sendError(res, 403, 'Subscription payment expected');
  const b = req.body || {};
  if (b.status !== 'APPROVED' && b.status !== 'REJECTED') return sendError(res, 400, 'status must be APPROVED or REJECTED');
  rows('UPDATE payments SET status = ?, note = ?, reviewed_at = ? WHERE id = ?',
    [b.status, b.note || null, now(), p.id]);
  if (b.status === 'APPROVED') {
    // Activate the paid plan only via manual admin approval.
    const shop = one('SELECT * FROM shops WHERE id = ?', [p.ref]);
    if (shop && shop.plan !== 'one_time') {
      rows('UPDATE shops SET plan = ? WHERE id = ?', ['one_time', shop.id]);
      const t = now();
      if (!shop.plan_expiry) {
        rows('UPDATE shops SET plan_expiry = ? WHERE id = ?', [t + 30 * 24 * 60 * 60, shop.id]);
      }
    }
  }
  res.json({ payment: one('SELECT * FROM payments WHERE id = ?', [p.id]) });
});

module.exports = router;
