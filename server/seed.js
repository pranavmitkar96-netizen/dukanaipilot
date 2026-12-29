// Seed the default admin account and default settings (idempotent).
'use strict';
const { rows, one } = require('./db');
const { hashPassword, uid, now } = require('./lib');

function seedIfEmpty() {
  if (one('SELECT id FROM users WHERE email = ?', ['admin@dukanaipilot.app'])) return;
  const { salt, hash } = hashPassword('admin123');
  const id = uid('usr');
  rows('INSERT INTO users(id,name,email,pass_hash,salt,role,created_at) VALUES (?,?,?,?,?,?,?)',
    [id, 'DukaanPilot Admin', 'admin@dukanaipilot.app', hash, salt, 'admin', now()]);
  if (!one('SELECT key FROM meta WHERE key = ?', ['plan_price'])) {
    rows('INSERT INTO meta(key,value) VALUES (?,?)', ['plan_price', '599']);
  }
  if (!one('SELECT key FROM meta WHERE key = ?', ['ad_placements'])) {
    const def = JSON.stringify([
      { id: 'home_banner', label: 'Homepage banner', enabled: true },
      { id: 'dashboard_banner', label: 'Dashboard banner', enabled: true },
      { id: 'footer_banner', label: 'Footer banner', enabled: true }
    ]);
    rows('INSERT INTO meta(key,value) VALUES (?,?)', ['ad_placements', def]);
  }
}

module.exports = { seedIfEmpty };
