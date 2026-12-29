// End-to-end tests for DukaanPilot (run: npm test). Server must be running on :3000 or set DUKAAN_BASE.
'use strict';
const BASE = process.env.DUKAAN_BASE || 'http://localhost:3000';
let passed = 0;
function ok(cond, msg) {
  if (cond) { passed++; console.log('PASS: ' + msg); }
  else { console.log('FAIL: ' + msg); process.exitCode = 1; }
}
async function req(method, path, body, token) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const r = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let d = null;
  try { d = await r.json(); } catch (e) {}
  return { status: r.status, data: d || {} };
}

(async function main() {
  const EMAIL = 'e2e_' + Date.now() + '@test.com';
  // 1. register
  let r = await req('POST', '/api/auth/register', { name: 'E2E User', email: EMAIL, password: 'pass123' });
  ok(r.status === 201 && r.data.token, 'register returns token');
  ok(!('pass_hash' in (r.data.user || {})), 'user object does not leak password hashes');
  const token = r.data.token;
  // 2. create shop
  r = await req('POST', '/api/shops', { name: 'E2E Shop', category: 'Bicycle repair', gst: { enabled: true, rate: 18 } }, token);
  ok(r.status === 201, 'shop created');
  const shopId = r.data.shop.id;
  ok(r.data.shop.plan === 'free', 'new shop is free plan');
  // 3. create job
  r = await req('POST', '/api/jobs/' + shopId + '/jobs', {
    customer_name: 'Ramesh', customer_mobile: '9876543210', product: 'Cycle gear',
    brand: 'Shimano', model: 'S7000', problem: 'Chain broken', requirements: 'Replace chain',
    parts_cost: 500, labour: 300, expected_delivery: '2026-12-31'
  }, token);
  ok(r.status === 201, 'job created');
  const jobId = r.data.job.id;
  ok(Math.abs(r.data.job.total - 800) < 0.001, 'job total = parts + labour = 800');
  // 4. update job status
  r = await req('PUT', '/api/jobs/' + shopId + '/jobs/' + jobId, { status: 'IN_PROGRESS' }, token);
  ok(r.data.job.status === 'IN_PROGRESS', 'job status updated to IN_PROGRESS');
  // 5. create invoice (800 subtotal, 18% GST => 944)
  r = await req('POST', '/api/invoices/' + shopId + '/invoices', { job_id: jobId, discount: 0 }, token);
  ok(r.status === 201, 'invoice created');
  ok(Math.abs(r.data.invoice.total - 944) < 0.001, 'invoice total = 800 + 18% GST = 944');
  ok(/^DP-\d{4}$/.test(r.data.invoice.number), 'invoice number format DP-0001');
  // 6. tracking link (public)
  r = await req('GET', '/api/jobs/' + shopId + '/jobs', null, token);
  const jobRow = r.data.jobs[0];
  r = await req('GET', '/api/track/' + jobRow.token);
  ok(r.status === 200 && r.data.job.status === 'IN_PROGRESS', 'public tracking link works');
  ok(r.data.job.estimated_charges.total === 800, 'tracking shows estimated charges');
  // 7. QR payment submission (public)
  r = await req('POST', '/api/payments/qr', { shop_id: shopId, amount: 944, txn_ref: 'UPI123456', proof: null });
  ok(r.status === 201 && r.data.payment.status === 'PENDING', 'QR payment created as PENDING');
  const payId = r.data.payment.id;
  // 8. shop owner verifies manually
  r = await req('PUT', '/api/shops/' + shopId + '/payments/' + payId, { status: 'APPROVED', note: 'Received in bank app' }, token);
  ok(r.data.payment.status === 'APPROVED', 'owner manually approved payment');
  r = await req('PUT', '/api/shops/' + shopId + '/payments/' + payId, { status: 'APPROVED' }, token);
  ok(r.data.payment.status === 'APPROVED', 'approval without note allowed (note is optional)');
  // 9. admin subscription payment
  r = await req('POST', '/api/auth/login', { email: 'admin@dukanaipilot.app', password: 'admin123' });
  const adminToken = r.data.token;
  r = await req('POST', '/api/admin/payments', { shop_id: shopId, amount: 599, txn_ref: 'UPI999', proof: null }, adminToken);
  ok(r.status === 201 && r.data.payment.status === 'PENDING', 'admin subscription payment PENDING');
  const subId = r.data.payment.id;
  r = await req('PUT', '/api/admin/payments/' + subId, { status: 'APPROVED', note: 'Verified in bank' }, adminToken);
  ok(r.data.payment.status === 'APPROVED', 'admin approved subscription payment');
  // shop should now be one_time with expiry; ads off
  r = await req('GET', '/api/shops', null, token);
  const shopRow = r.data.shops.find(function (s) { return s.id === shopId; });
  ok(shopRow.plan === 'one_time', 'shop activated paid plan after manual approval');
  ok(shopRow.plan_expiry > Math.floor(Date.now() / 1000), 'plan expiry set');
  ok(shopRow.ads_enabled === false, 'paid plan is ad-free');
  // 10. plan expiry -> downgrade to free
  const { DatabaseSync } = require('node:sqlite');
  const path = require('node:path');
  const dbPath = process.env.DUKAAN_DB || path.join(__dirname, '..', 'data', 'dukanaipilot.db');
  const db = new DatabaseSync(dbPath);
  db.prepare('UPDATE shops SET plan_expiry = ? WHERE id = ?').run(Math.floor(Date.now() / 1000) - 4 * 24 * 60 * 60, shopId);
  r = await req('GET', '/api/shops', null, token);
  const shopRow2 = r.data.shops.find(function (s) { return s.id === shopId; });
  ok(shopRow2.plan === 'free', 'shop downgraded to free after grace period');
  r = await req('GET', '/api/jobs/' + shopId + '/jobs', null, token);
  ok(r.data.jobs.length === 1, 'job data preserved after plan downgrade');

  // 11. ownership isolation
  const EMAIL2 = 'e2e2_' + Date.now() + '@test.com';
  r = await req('POST', '/api/auth/register', { name: 'Other', email: EMAIL2, password: 'pass123' });
  const token2 = r.data.token;
  r = await req('GET', '/api/shops/' + shopId, null, token2);
  ok(r.status === 403, 'user cannot access another shop (403)');
  // invalid job status
  r = await req('PUT', '/api/jobs/' + shopId + '/jobs/' + jobId, { status: 'BOGUS' }, token);
  ok(r.status === 400, 'invalid job status rejected');
  // admin platform UPI QR
  r = await req('PUT', '/api/admin/upi-qr', { qr: 'data:image/png;base64,AAA' }, adminToken);
  ok(r.status === 200 && r.data.qr === 'data:image/png;base64,AAA', 'admin can set platform UPI QR');
  r = await req('GET', '/api/admin/upi-qr', null, adminToken);
  ok(r.data.qr === 'data:image/png;base64,AAA', 'admin platform UPI QR readable');
  console.log('\n' + passed + ' checks passed');
})().catch(function (e) { console.error(e); process.exit(1); });
