'use strict';
const express = require('express');
const { one, rows } = require('../db');

const router = express.Router();

// Public tracking link: /api/track/:token
// Must NOT expose private customer information.
router.get('/api/track/:token', (req, res) => {
  const token = req.params.token;
  if (!token) return res.status(404).json({ error: 'Not found' });
  const job = one('SELECT * FROM jobs WHERE token = ?', [token]);
  if (!job) return res.status(404).json({ error: 'Not found' });
  const inv = one('SELECT * FROM invoices WHERE job_id = ? ORDER BY created_at DESC LIMIT 1', [job.id]);
  res.json({
    job: {
      id: job.id,
      status: job.status,
      status_flow: ['RECEIVED', 'INSPECTING', 'IN_PROGRESS', 'READY', 'DELIVERED'],
      product: job.product,
      brand: job.brand || null,
      model: job.model || null,
      problem: job.problem,
      expected_delivery: job.expected_delivery,
      estimated_charges: {
        parts_cost: job.parts_cost,
        labour: job.labour,
        total: job.total
      },
      invoice: inv ? { number: inv.number, total: inv.total, status: inv.status } : null
    }
  });
});

module.exports = router;
