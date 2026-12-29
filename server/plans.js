// Plan / subscription expiry logic with a 3-day grace period.
'use strict';
const { DAY, now } = require('./lib');

// Returns plan info for a shop row.
function planInfo(shop) {
  if (!shop || shop.plan !== 'one_time' || !shop.plan_expiry) {
    return { plan: 'free', status: 'active', expiry: null, grace_until: null, warning: null, is_paid: false };
  }
  const t = now();
  const expiry = shop.plan_expiry;
  const graceUntil = expiry + 3 * DAY;
  if (t > graceUntil) {
    return { plan: 'free', status: 'downgraded', expiry, grace_until: graceUntil, warning: 'plan_downgraded', is_paid: false };
  }
  if (t > expiry) {
    return { plan: 'one_time', status: 'grace', expiry, grace_until: graceUntil, warning: 'grace_period', is_paid: true };
  }
  if (t > expiry - 3 * DAY) {
    return { plan: 'one_time', status: 'expiring', expiry, grace_until: graceUntil, warning: 'expiring_soon', is_paid: true };
  }
  return { plan: 'one_time', status: 'active', expiry, grace_until: graceUntil, warning: null, is_paid: true };
}

// Effective plan for a shop (free after grace period ends).
function effectivePlan(shop) {
  return planInfo(shop).plan;
}

// Ads are shown only on the Free Plan (unless explicitly disabled).
function adsAllowed(shop) {
  const info = planInfo(shop);
  if (info.plan !== 'free') return false;
  if (shop.ad_enabled === 0) return false;
  return true;
}

// Recompute the stored plan when it has passed its grace period (data is preserved).
function syncExpiredPlans(db) {
  const t = now();
  const shops = db.prepare('SELECT id, plan, plan_expiry FROM shops WHERE plan = ?').all('one_time');
  for (const s of shops) {
    if (t > s.plan_expiry + 3 * DAY) {
      db.prepare('UPDATE shops SET plan = ? WHERE id = ?').run('free', s.id);
    }
  }
}

module.exports = { planInfo, effectivePlan, adsAllowed, syncExpiredPlans };
