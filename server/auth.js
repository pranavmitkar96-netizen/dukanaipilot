// Authentication: sessions, password verification, requireAuth middleware.
'use strict';
const { one, rows } = require('./db');
const { verifyPassword, hashPassword, now } = require('./lib');

function createSession(userId) {
  const token = require('./lib').randomToken();
  const t = now();
  rows('INSERT INTO sessions(token, user_id, created_at, expires_at) VALUES (?,?,?,?)',
    [token, userId, t, t + 7 * 24 * 60 * 60]);
  return token;
}

function getUserByToken(token) {
  const s = one('SELECT * FROM sessions WHERE token = ?', [token]);
  if (!s || s.expires_at < now()) return null;
  return publicUser(one('SELECT * FROM users WHERE id = ?', [s.user_id]));
}

function publicUser(u) {
  if (!u) return null;
  const o = {};
  for (const k of Object.keys(u)) if (k !== 'pass_hash' && k !== 'salt') o[k] = u[k];
  return o;
}

function authMiddleware(req, res, next) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing bearer token' });
  }
  const user = getUserByToken(h.slice(7));
  if (!user) return res.status(401).json({ error: 'Invalid or expired session' });
  req.user = user;
  next();
}

function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  next();
}

function sendError(res, status, msg) {
  return res.status(status).json({ error: msg });
}

function requireField(res, obj, field, label) {
  if (typeof obj[field] !== 'string' || obj[field].trim() === '') {
    sendError(res, 400, `${label} is required`);
    return false;
  }
  return true;
}

module.exports = { createSession, getUserByToken, authMiddleware, adminOnly, sendError, requireField, publicUser };
