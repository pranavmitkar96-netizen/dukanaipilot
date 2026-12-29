'use strict';
const express = require('express');
const { requireAuthAndShopAccess } = require('../mw');
const { rows } = require('../db');

const router = express.Router();
const { authMiddleware } = require('../auth');
router.use(authMiddleware);

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return Math.floor(d.getTime() / 1000);
}

function startOfMonth() {
  const d = new Date();
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), 1).getTime() / 1000);
}

function scalar(sql, params) {
  const r = rows(sql, params)[0];
  return r ? (r.c !== undefined ? r.c : r.s) : 0;
}

// GET /api/shops/:shopId/stats
router.get('/:shopId/stats', requireAuthAndShopAccess, (req, res) => {
  const shopId = req.params.shopId;
  const totalJobs = scalar('SELECT COUNT(*) AS c FROM jobs WHERE shop_id = ?', [shopId]);
  const pendingJobs = scalar("SELECT COUNT(*) AS c FROM jobs WHERE shop_id = ? AND status IN ('RECEIVED','INSPECTING','IN_PROGRESS')", [shopId]);
  const completedJobs = scalar("SELECT COUNT(*) AS c FROM jobs WHERE shop_id = ? AND status = 'DELIVERED'", [shopId]);
  const customers = scalar('SELECT COUNT(DISTINCT customer_name) AS c FROM jobs WHERE shop_id = ?', [shopId]);
  const todayIncome = scalar('SELECT COALESCE(SUM(total),0) AS c FROM invoices WHERE shop_id = ? AND created_at >= ?', [shopId, startOfToday()]);
  const monthlyCount = scalar('SELECT COUNT(*) AS c FROM invoices WHERE shop_id = ? AND created_at >= ?', [shopId, startOfMonth()]);
  const monthlyTotal = scalar('SELECT COALESCE(SUM(total),0) AS s FROM invoices WHERE shop_id = ? AND created_at >= ?', [shopId, startOfMonth()]);
  const recentTransactions = rows('SELECT * FROM invoices WHERE shop_id = ? ORDER BY created_at DESC LIMIT 5', [shopId]);
  const recentPayments = rows('SELECT * FROM payments WHERE ref = ? ORDER BY created_at DESC LIMIT 5', [shopId]);
  res.json({
    stats: {
      total_jobs: totalJobs,
      today_income: todayIncome,
      pending_jobs: pendingJobs,
      completed_jobs: completedJobs,
      customer_count: customers,
      monthly_report: { count: monthlyCount, total: monthlyTotal },
      recent_transactions: recentTransactions,
      recent_payments: recentPayments
    }
  });
});

module.exports = router;
