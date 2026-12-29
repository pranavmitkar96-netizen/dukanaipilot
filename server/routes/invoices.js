'use strict';
const express = require('express');
const { requireField, sendError } = require('../auth');
const { rows, one } = require('../db');
const { uid } = require('../lib');
const { requireAuthAndShopAccess } = require('../mw');

const router = express.Router();
const { authMiddleware } = require('../auth');
router.use(authMiddleware);

function jobByIdOr404(shopId, id, res) {
  const job = one('SELECT * FROM jobs WHERE id = ? AND shop_id = ?', [id, shopId]);
  if (!job) return sendError(res, 404, 'Job not found');
  return job;
}

// POST /api/invoices/:shopId/invoices  { job_id, discount? }
router.post('/:shopId/invoices', requireAuthAndShopAccess, (req, res) => {
  const b = req.body || {};
  if (!requireField(res, b, 'job_id', 'Job ID')) return;
  const job = jobByIdOr404(req.params.shopId, b.job_id, res);
  if (!job) return;
  let discount = Number(b.discount);
  if (!Number.isFinite(discount)) discount = 0;
  if (discount < 0) return sendError(res, 400, 'Invalid discount');
  const subtotal = job.parts_cost + job.labour;
  if (discount > subtotal) return sendError(res, 400, 'Discount exceeds subtotal');
  let tax = 0;
  if (req.shop.gst_enabled) {
    const rate = Number(req.shop.gst_rate) || 18;
    tax = ((subtotal - discount) * rate) / 100;
  }
  const total = subtotal - discount + tax;
  const seqRow = rows('SELECT COUNT(*) AS c FROM invoices WHERE shop_id = ?', [req.params.shopId]);
  const seq = (seqRow[0] && seqRow[0].c ? seqRow[0].c : 0) + 1;
  const number = `DP-${String(seq).padStart(4, '0')}`;
  const id = uid('inv');
  rows('INSERT INTO invoices(id,shop_id,job_id,number,customer_name,product,parts_cost,labour,discount,tax,total,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
    [id, req.params.shopId, job.id, number, job.customer_name, job.product,
     job.parts_cost, job.labour, Math.round(discount * 100) / 100,
     Math.round(tax * 100) / 100, Math.round(total * 100) / 100,
     'active', Math.floor(Date.now() / 1000)]);
  res.status(201).json({ invoice: one('SELECT * FROM invoices WHERE id = ?', [id]) });
});

// GET /api/invoices/:shopId/invoices
router.get('/:shopId/invoices', requireAuthAndShopAccess, (req, res) => {
  const list = rows('SELECT * FROM invoices WHERE shop_id = ? ORDER BY created_at DESC', [req.params.shopId]);
  res.json({ invoices: list });
});

// GET /api/invoices/:shopId/invoices/:id
router.get('/:shopId/invoices/:id', requireAuthAndShopAccess, (req, res) => {
  const inv = one('SELECT * FROM invoices WHERE id = ? AND shop_id = ?', [req.params.id, req.params.shopId]);
  if (!inv) return sendError(res, 404, 'Invoice not found');
  res.json({ invoice: inv });
});

module.exports = router;
