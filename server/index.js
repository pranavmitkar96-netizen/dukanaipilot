// DukaanPilot server entry point.
'use strict';
const express = require('express');
const path = require('node:path');
const { initDb } = require('./db');
const { seedIfEmpty } = require('./seed');
const authRoutes = require('./routes/auth');
const shopRouter = require('./routes/shops');
const jobRouter = require('./routes/jobs');
const invRouter = require('./routes/invoices');
const payRouter = require('./routes/payments');
const trackRouter = require('./routes/tracking');
const adminRouter = require('./routes/admin');
const dashRouter = require('./routes/dashboard');

seedIfEmpty();
const app = express();
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'DukaanPilot' }));

app.use('/api/auth', authRoutes);
app.use('/api/shops', shopRouter);
app.use('/api/jobs', jobRouter);
app.use('/api/invoices', invRouter);
app.use('/api/shops', dashRouter);
app.use('/', payRouter);
app.use('/', trackRouter);
app.use('/', adminRouter);

// Static frontend (mobile-first SPA).
const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir));

// SPA fallback for hash routing is handled client-side; unknown API paths -> JSON 404.
app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(publicDir, 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`DukaanPilot server listening on port ${PORT}`);
});
