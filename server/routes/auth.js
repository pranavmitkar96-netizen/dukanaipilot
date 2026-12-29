'use strict';
const express = require('express');
const { requireField, sendError } = require('../auth');
const { rows, one } = require('../db');
const { hashPassword, uid, now } = require('../lib');
const { createSession, publicUser } = require('../auth');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/register', (req, res) => {
  const b = req.body || {};
  const name = String(b.name == null ? '' : b.name).trim();
  const email = String(b.email == null ? '' : b.email).trim().toLowerCase();
  if (!name) return sendError(res, 400, 'Name is required');
  if (!email) return sendError(res, 400, 'Email is required');
  if (typeof b.password !== 'string' || b.password.length < 6) return sendError(res, 400, 'Password must be at least 6 characters');
  if (!EMAIL_RE.test(email)) return sendError(res, 400, 'Invalid email address');
  if (one('SELECT id FROM users WHERE email = ?', [email])) return sendError(res, 400, 'Email already registered. Please login instead.');
  const { salt, hash } = hashPassword(b.password);
  const id = uid('usr');
  rows('INSERT INTO users(id,name,email,pass_hash,salt,role,created_at) VALUES (?,?,?,?,?,?,?)',
    [id, name, email, hash, salt, 'user', now()]);
  const token = createSession(id);
  res.status(201).json({ token, user: publicUser(one('SELECT * FROM users WHERE id = ?', [id])) });
});

router.post('/login', (req, res) => {
  const b = req.body || {};
  const email = String(b.email == null ? '' : b.email).trim().toLowerCase();
  if (!email) return sendError(res, 400, 'Email is required');
  if (typeof b.password !== 'string') return sendError(res, 400, 'Password is required');
  const user = one('SELECT * FROM users WHERE email = ?', [email]);
  if (!user) return res.status(401).json({ error: 'Invalid email or password' });
  const { verifyPassword } = require('../lib');
  if (!verifyPassword(b.password, user.salt, user.pass_hash)) return res.status(401).json({ error: 'Invalid email or password' });
  const token = createSession(user.id);
  res.json({ token, user: publicUser(user) });
});

router.post('/logout', (req, res) => {
  const h = req.headers.authorization || '';
  rows('DELETE FROM sessions WHERE token = ?', [h.slice(7)]);
  res.json({ ok: true });
});

module.exports = router;
