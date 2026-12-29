'use strict';
const express = require('express');
const { requireField, sendError } = require('../auth');
const { rows, one } = require('../db');
const { uid, randomToken, now } = require('../lib');
const { requireAuthAndShopAccess } = require('../mw');

const STATUSES = ['RECEIVED', 'INSPECTING', 'IN_PROGRESS', 'READY', 'DELIVERED'];

const router = express.Router();
const { authMiddleware } = require('../auth');
router.use(authMiddleware);

function jobByIdOr404(shopId, id, res) {
  const job = one('SELECT * FROM jobs WHERE id = ? AND shop_id = ?', [id, shopId]);
  if (!job) return sendError(res, 404, 'Job not found');
  return job;
}

// GET /api/jobs/:shopId/jobs?status=
router.get('/:shopId/jobs', requireAuthAndShopAccess, (req, res) => {
  const shopId = req.params.shopId;
  const status = req.query.status;
  let sql = 'SELECT * FROM jobs WHERE shop_id = ?';
  const params = [shopId];
  if (status) { sql += ' AND status = ?'; params.push(status); }
  sql += ' ORDER BY created_at DESC';
  res.json({ jobs: rows(sql, params) });
});

// POST /api/jobs/:shopId/jobs
router.post('/:shopId/jobs', requireAuthAndShopAccess, (req, res) => {
  const b = req.body || {};
  if (!requireField(res, b, 'customer_name', 'Customer name')) return;
  if (!requireField(res, b, 'product', 'Product or vehicle name')) return;
  if (!requireField(res, b, 'problem', 'Problem description')) return;
  if (b.status && !STATUSES.includes(b.status)) return sendError(res, 400, 'Invalid status');
  const id = uid('job');
  const token = randomToken();
  const parts = Number(b.parts_cost) || 0;
  const labour = Number(b.labour) || 0;
  rows('INSERT INTO jobs(id,shop_id,customer_name,customer_mobile,product,brand,model,problem,requirements,parts_cost,labour,total,status,expected_delivery,token,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
    [id, req.params.shopId, b.customer_name.trim(), b.customer_mobile || null, b.product.trim(),
     b.brand || null, b.model || null, b.problem.trim(), b.requirements || null,
     parts, labour, parts + labour, b.status || 'RECEIVED', b.expected_delivery || null, token, now()]);
  res.status(201).json({ job: one('SELECT * FROM jobs WHERE id = ?', [id]) });
});

// GET /api/jobs/:shopId/jobs/:id
router.get('/:shopId/jobs/:id', requireAuthAndShopAccess, (req, res) => {
  const job = jobByIdOr404(req.params.shopId, req.params.id, res);
  if (!job) return;
  res.json({ job });
});

// PUT /api/jobs/:shopId/jobs/:id
router.put('/:shopId/jobs/:id', requireAuthAndShopAccess, (req, res) => {
  const job = jobByIdOr404(req.params.shopId, req.params.id, res);
  if (!job) return;
  const b = req.body || {};
  if (b.status !== undefined && !STATUSES.includes(b.status)) return sendError(res, 400, 'Invalid status');
  const parts = b.parts_cost !== undefined ? Number(b.parts_cost) || 0 : job.parts_cost;
  const labour = b.labour !== undefined ? Number(b.labour) || 0 : job.labour;
  rows('UPDATE jobs SET customer_name=?, customer_mobile=?, product=?, brand=?, model=?, problem=?, requirements=?, parts_cost=?, labour=?, total=?, status=?, expected_delivery=? WHERE id=?',
    [b.customer_name !== undefined ? b.customer_name.trim() : job.customer_name,
     b.customer_mobile || null,
     b.product !== undefined ? b.product.trim() : job.product,
     b.brand || null, b.model || null,
     b.problem !== undefined ? b.problem.trim() : job.problem,
     b.requirements || null,
     parts, labour, parts + labour,
     b.status !== undefined ? b.status : job.status,
     b.expected_delivery !== undefined ? b.expected_delivery : job.expected_delivery,
     job.id]);
  res.json({ job: one('SELECT * FROM jobs WHERE id = ?', [job.id]) });
});

module.exports = router;
