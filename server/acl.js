// Access control helpers: shop loading, ownership checks, plan info enrichment.
'use strict';
const { one } = require('./db');
const { planInfo } = require('./plans');
const { rows } = require('./db');
const { uid, now } = require('./lib');

function getShop(id) {
  if (!id) return null;
  return one('SELECT * FROM shops WHERE id = ?', [id]);
}

function canAccess(shop, user) {
  if (!shop || !user) return false;
  return shop.owner_id === user.id || user.role === 'admin';
}

// Enrich a shop row with plan info and derived flags.
function enrichShop(shop) {
  if (!shop) return null;
  const info = planInfo(shop);
  if (info.status === 'expiring' || info.status === 'grace' || info.status === 'downgraded') {
    const text = 'Plan status: ' + info.status + ' (' + info.warning + ')';
    const exists = one('SELECT id FROM notifications WHERE shop_id = ? AND text = ?', [shop.id, text]);
    if (!exists) {
      rows('INSERT INTO notifications(id,shop_id,text,created_at) VALUES (?,?,?,?)', [uid('nt'), shop.id, text, now()]);
    }
  }
  return {
    ...shop,
    plan: info.plan,
    plan_status: info.status,
    plan_expiry: info.expiry,
    grace_until: info.grace_until,
    plan_warning: info.warning,
    is_paid: info.is_paid,
    ads_enabled: info.plan === 'free' ? (shop.ad_enabled !== 0) : false
  };
}

module.exports = { getShop, canAccess, enrichShop };
