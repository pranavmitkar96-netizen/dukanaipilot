// Shared route middleware: auth required; shop access checked when :shopId is present.
'use strict';
const { getShop, canAccess } = require('./acl');
const { initDb } = require('./db');
const { syncExpiredPlans } = require('./plans');

function syncPlans() {
  try { syncExpiredPlans(initDb()); } catch (e) {}
}

function requireAuthAndShopAccess(req, res, next) {
  syncPlans();
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  if (req.params.shopId) {
    const shop = getShop(req.params.shopId);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });
    if (!canAccess(shop, req.user)) return res.status(403).json({ error: 'Access denied' });
    req.shop = shop;
  }
  next();
}

module.exports = { requireAuthAndShopAccess, syncPlans };
