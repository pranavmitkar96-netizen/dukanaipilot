'use strict';
// DukaanPilot frontend: API client, hash router and views.

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function fmtMoney(n) { return '₹' + (Number(n) || 0).toFixed(2); }
function fmtDate(ts) { if (!ts) return '-'; return new Date(ts * 1000).toISOString().slice(0, 10); }
function todayStr() { return new Date().toISOString().slice(0, 10); }

// ---------- API client ----------
const API = {
  token: null,
  async req(path, opts) {
    opts = opts || {};
    const o = { method: opts.method || 'GET' };
    if (opts.body !== undefined) {
      o.headers = { 'Content-Type': 'application/json' };
      o.body = JSON.stringify(opts.body);
    }
    if (this.token) {
      o.headers = o.headers || {};
      o.headers['Authorization'] = 'Bearer ' + this.token;
    }
    const r = await fetch(path, o);
    let j = null;
    try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error((j && j.error) || ('Request failed: ' + r.status));
    return j;
  }
};

let STATE = { user: null, shopId: null };
let LAST_INVOICE_ID = null;

// ---------- i18n ----------
// t(k) is provided by i18n.js (loaded before this file); do not redeclare it here.

// ---------- router ----------
function route() {
  let h = location.hash || '#/';
  if (h.indexOf('?') !== -1) h = h.split('?')[0];
  return h.replace(/^#/, '') || '/';
}
function view() {
  const r = route();
  if (r === '/' ) { render(); return; }
  if (r === '/login') { render(); return; }
  if (r === '/register') { render(); return; }
  if (!STATE.user && r.indexOf('/t/') !== 0) { location.hash = '#/login'; return; }
  render();
}
async function render() {
  const r = route();
  let html;
  try {
    if (r === '/') html = (STATE.user ? await renderDashboardHtml() : await renderLandingHtml());
    else if (r === '/login') html = await renderLoginHtml();
    else if (r === '/register') html = await renderRegisterHtml();
    else if (r === '/dashboard') html = await renderDashboardHtml();
    else if (r === '/jobs') html = await renderJobsHtml();
    else if (r === '/jobs/new') html = await renderJobFormHtml();
    else if (r.startsWith('/jobs/')) html = await renderJobEditHtml(r.split('/')[2]);
    else if (r === '/invoices') html = await renderInvoicesHtml();
    else if (r === '/invoices/new') html = await renderInvoiceFormHtml();
    else if (r.startsWith('/invoices/')) html = await renderInvoiceHtml(r.split('/')[2]);
    else if (r === '/settings') html = await renderSettingsHtml();
    else if (r === '/payments') html = await renderPaymentsHtml();
    else if (r === '/admin') html = await renderAdminHtml();
    else if (r.startsWith('/t/')) html = await renderTrackingHtml(r.slice(3));
    else html = await renderDashboardHtml();
  } catch (e) {
    html = '<div class="card">' + esc(e.message || e) + '</div>';
  }
  document.getElementById('app').innerHTML = html;
}
window.addEventListener('hashchange', view);
window.addEventListener('load', async function () { setTheme(); await initState(); view(); });

// ---------- auth ----------
async function initState() {
  if (localStorage.getItem('dp_token')) {
    try {
      const j = await API.req('/api/auth/me');
      STATE.user = j.user;
    } catch (e) {}
  }
  if (!STATE.user && localStorage.getItem('dp_user')) {
    try { STATE.user = JSON.parse(localStorage.getItem('dp_user')); } catch (e) {}
  }
}
function persistUser(user) {
  STATE.user = user;
  localStorage.setItem('dp_user', JSON.stringify(user));
}
async function login(email, password) {
  const j = await API.req('/api/auth/login', { method: 'POST', body: { email: String(email || '').trim(), password: password } });
  API.token = j.token;
  localStorage.setItem('dp_token', j.token);
  persistUser(j.user);
  location.hash = '#/dashboard';
}
async function register(name, email, password) {
  const j = await API.req('/api/auth/register', { method: 'POST', body: { name: String(name || '').trim(), email: String(email || '').trim(), password: password } });
  API.token = j.token;
  localStorage.setItem('dp_token', j.token);
  persistUser(j.user);
  location.hash = '#/dashboard';
}
function logout() {
  API.req('/api/auth/logout', { method: 'POST' }).catch(function () {});
  API.token = null;
  localStorage.removeItem('dp_token');
  STATE.user = null;
  localStorage.removeItem('dp_user');
  location.hash = '#/';
}
async function me() {
  const j = await API.req('/api/auth/me');
  persistUser(j.user);
  return j.user;
}

// ---------- landing / auth views ----------
async function renderLandingHtml() {
  const feats = [t('f1'), t('f2'), t('f3'), t('f4'), t('f5')].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
  let html = '<div class="hero"><h1>' + esc(t('app_name')) + '</h1><p>' + esc(t('tagline')) + '</p></div>';
  html += '<div class="card"><h3>' + esc(t('landing_features')) + '</h3><ul>' + feats + '</ul></div>';
  html += '<button class="btn primary" onclick="location.hash=\'#/register\'">' + esc(t('get_started')) + '</button>';
  html += '<button class="btn" onclick="location.hash=\'#/login\'">' + esc(t('nav_login')) + '</button>';
  return html;
}
async function renderLoginHtml() {
  return '<div class="card"><h2>' + esc(t('login_title')) + '</h2>' +
    '<label>' + esc(t('email')) + '</label><input id="e" placeholder="' + esc(t('email')) + '"/>' +
    '<label>' + esc(t('password')) + '</label><input id="p" type="password" placeholder="' + esc(t('password')) + '"/>' +
    '<button class="btn primary" onclick="doLogin()">' + esc(t('login_btn')) + '</button>' +
    '<p>' + esc(t('no_account')) + ' <a href="#/register">' + esc(t('nav_register')) + '</a></p>' +
    '<p>' + esc(t('demo_admin')) + '</p></div>';
}
async function renderRegisterHtml() {
  return '<div class="card"><h2>' + esc(t('register_title')) + '</h2>' +
    '<label>' + esc(t('name')) + '</label><input id="n" placeholder="' + esc(t('name')) + '"/>' +
    '<label>' + esc(t('email')) + '</label><input id="e" placeholder="' + esc(t('email')) + '"/>' +
    '<label>' + esc(t('password')) + '</label><input id="p" type="password" placeholder="' + esc(t('password')) + '"/>' +
    '<button class="btn primary" onclick="doRegister()">' + esc(t('register_btn')) + '</button>' +
    '<p>' + esc(t('have_account')) + ' <a href="#/login">' + esc(t('nav_login')) + '</a></p></div>';
}
async function doLogin() {
  try {
    await login(document.getElementById('e').value, document.getElementById('p').value);
  } catch (e) { alert(String(e.message || e)); }
}
async function doRegister() {
  try {
    await register(document.getElementById('n').value, document.getElementById('e').value, document.getElementById('p').value);
  } catch (e) { alert(String(e.message || e)); }
}

// ---------- shops & dashboard ----------
async function loadShops() {
  return (await API.req('/api/shops')).shops;
}
function statCards(stats) {
  return '<div class="stats-grid">' +
    '<div class="stat">' + esc(t('total_jobs')) + '<b>' + esc(stats.total_jobs) + '</b></div>' +
    '<div class="stat">' + esc(t('today_income')) + '<b>' + fmtMoney(stats.today_income) + '</b></div>' +
    '<div class="stat">' + esc(t('pending_jobs')) + '<b>' + esc(stats.pending_jobs) + '</b></div>' +
    '<div class="stat">' + esc(t('completed_jobs')) + '<b>' + esc(stats.completed_jobs) + '</b></div>' +
    '<div class="stat">' + esc(t('customer_count')) + '<b>' + esc(stats.customer_count) + '</b></div>' +
    '</div>';
}
function kvRow(k, v) { return '<div class="kv"><span>' + esc(k) + '</span><span>' + esc(v) + '</span></div>'; }
async function renderDashboardHtml() {
  const shops = await loadShops();
  if (shops.length === 0) return renderCreateShopHtml();
  const sid = STATE.shopId || shops[0].id;
  STATE.shopId = sid;
  const shop = shops.find(function (s) { return s.id === sid; }) || shops[0];
  let html = navHtml();
  html += '<div class="card"><h3>' + esc(t('shop_title')) + '</h3>' +
    '<select onchange="pickShop(this.value)">' +
    shops.map(function (s) { return '<option value="' + esc(s.id) + '"' + (s.id === sid ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') +
    '</select></div>';
  let stats = null;
  try {
    stats = (await API.req('/api/shops/' + sid + '/stats')).stats;
  } catch (e) {}
  if (stats) {
    html += statCards(stats);
    if (stats.monthly_report) {
      html += '<div class="card"><h3>' + esc(t('monthly_report')) + '</h3>' +
        kvRow(t('inv_count'), stats.monthly_report.count) +
        kvRow(t('inv_total'), fmtMoney(stats.monthly_report.total)) + '</div>';
    }
    if (stats.recent_transactions && stats.recent_transactions.length) {
      html += '<div class="card"><h3>' + esc(t('recent_transactions')) + '</h3>' +
        kvRow(t('inv_number'), (stats.recent_transactions[0] || {}).number || '-') + '</div>';
    }
  }
  html += '<div class="card"><h3>' + esc(t('plan_info')) + '</h3>' +
    kvRow(t('plan_free'), esc(shop.plan)) +
    (shop.plan_expiry ? kvRow(t('plan_expiry'), fmtDate(shop.plan_expiry)) : '') +
    kvRow(t('plan_grace'), esc(shop.plan_status || 'active')) + '</div>';
  if (shop.plan_warning) {
    html += '<div class="card warn"><span>' + esc(t(shop.plan_warning)) + '</span></div>';
  }
  try {
    const notifs = (await API.req('/api/shops/' + sid + '/notifications')).notifications;
    if (notifs.length) {
      html += '<div class="card"><h3>Notifications</h3>' + notifs.map(function (n) { return '<div class="job">' + esc(n.text) + '</div>'; }).join('') + '</div>';
    }
  } catch (e) {}
  if (shop.ads_enabled !== false) html += renderAdCard();
  html += '<div class="card"><h3>' + esc(t('quick_actions')) + '</h3>' +
    '<button class="btn" onclick="location.hash=\'#/jobs\'">' + esc(t('qa_jobs')) + '</button>' +
    '<button class="btn" onclick="location.hash=\'#/invoices\'">' + esc(t('qa_invoices')) + '</button>' +
    '<button class="btn" onclick="location.hash=\'#/payments\'">' + esc(t('qa_payments')) + '</button>' +
    '</div>';
  return html;
}
function renderAdCard() {
  return '<div class="ad-card">Advertisement</div>';
}
function pickShop(id) {
  STATE.shopId = id;
  location.hash = '#/dashboard';
}
function navHtml() {
  const links = [
    ['nav_dashboard', '/dashboard'],
    ['nav_jobs', '/jobs'],
    ['nav_invoices', '/invoices'],
    ['nav_settings', '/settings'],
    ['nav_payments', '/payments']
  ];
  let out = '<div class="navbar">';
  links.forEach(function (l) {
    out += '<a href="#' + l[1] + '">' + esc(t(l[0])) + '</a>';
  });
  out += '<a href="#" onclick="toggleTheme()">' + esc(t('theme_label')) + '</a></div>';
  return out;
}
function setTheme() {
  let theme = localStorage.getItem('dp_theme');
  if (!theme) {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) theme = 'dark';
    else theme = 'light';
  }
  document.documentElement.setAttribute('data-theme', theme);
}
function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  localStorage.setItem('dp_theme', next);
  document.documentElement.setAttribute('data-theme', next);
  setTheme();
}
function renderCreateShopHtml() {
  return '<div class="card"><h2>' + esc(t('shop_title')) + '</h2>' +
    '<label>' + esc(t('shop_name')) + '</label><input id="sname" placeholder="' + esc(t('shop_name')) + '"/>' +
    '<label>' + esc(t('shop_category')) + '</label><input id="scat" placeholder="' + esc(t('shop_category')) + '"/>' +
    '<label>' + esc(t('shop_phone')) + '</label><input id="sphone" placeholder="' + esc(t('shop_phone')) + '"/>' +
    '<label>' + esc(t('gst_enabled')) + '</label><input id="sgst" type="checkbox"/>' +
    '<label>' + esc(t('gst_rate')) + '</label><input id="sgstrate" placeholder="18"/>' +
    '<button class="btn primary" onclick="doCreateShop()">' + esc(t('create_shop')) + '</button></div>';
}
async function doCreateShop() {
  const body = { name: document.getElementById('sname').value, category: document.getElementById('scat').value || 'Other', phone: document.getElementById('sphone').value || null };
  if (document.getElementById('sgst').checked) { body.gst = { enabled: true, rate: Number(document.getElementById('sgstrate').value) || 18 }; }
  try {
    const res = await API.req('/api/shops', { method: 'POST', body: body });
    STATE.shopId = (res && res.shop && res.shop.id) || null;
    location.hash = '#/dashboard';
    await render();
  } catch (e) { alert(String(e.message || e)); }
}
// ---------- jobs ----------
async function currentShopId() {
  if (STATE.shopId) return STATE.shopId;
  const shops = await loadShops();
  if (!shops.length) return null;
  STATE.shopId = shops[0].id;
  return STATE.shopId;
}
async function renderJobsHtml() {
  const sid = await currentShopId();
  if (!sid) return '<div class="card"><p>No shop</p></div>';
  const jobs = (await API.req('/api/jobs/' + sid + '/jobs')).jobs;
  let html = navHtml() + '<button class="btn primary" onclick="location.hash=\'#/jobs/new\'">' + esc(t('jobs_add')) + '</button>';
  if (!jobs.length) return html + '<div class="card"><p>' + esc(t('jobs_empty')) + '</p></div>';
  html += '<div class="card">';
  jobs.forEach(function (j) {
    html += '<div class="job">' + esc(j.customer_name) + ' | ' + esc(j.product) + ' | ' + esc(j.status) + ' | ' + fmtMoney(j.total) + '<br>' +
      '<select id="st_' + j.id + '" onchange="updateJobStatus(\'' + j.id + '\', this.value)">' +
      ['RECEIVED', 'INSPECTING', 'IN_PROGRESS', 'READY', 'DELIVERED'].map(function (s) { return '<option ' + (s === j.status ? 'selected' : '') + '>' + s + '</option>'; }).join('') +
      '</select> ' +
      '<a href="#/jobs/' + j.id + '">Edit</a></div>';
  });
  html += '</div>';
  return html;
}
async function updateJobStatus(id, status) {
  try {
    await API.req('/api/jobs/' + (STATE.shopId || (await currentShopId())) + '/jobs/' + id, { method: 'PUT', body: { status: status } });
  } catch (e) { alert(String(e.message || e)); }
}
async function renderJobFormHtml() {
  return '<div class="card"><h2>' + esc(t('jobs_add')) + '</h2>' +
    '<label>' + esc(t('jobs_customer')) + '</label><input id="jc"/>' +
    '<label>' + esc(t('jobs_mobile')) + '</label><input id="jm"/>' +
    '<label>' + esc(t('jobs_product')) + '</label><input id="jp"/>' +
    '<label>' + esc(t('jobs_brand')) + '</label><input id="jb"/>' +
    '<label>' + esc(t('jobs_model')) + '</label><input id="jm2"/>' +
    '<label>' + esc(t('jobs_problem')) + '</label><textarea id="jprob"></textarea>' +
    '<label>' + esc(t('jobs_req')) + '</label><textarea id="jreq"></textarea>' +
    '<label>' + esc(t('jobs_parts')) + '</label><input id="jparts" type="number" step="0.01"/>' +
    '<label>' + esc(t('jobs_labour')) + '</label><input id="jlab" type="number" step="0.01"/>' +
    '<label>' + esc(t('jobs_delivery')) + '</label><input id="jdel" type="date"/>' +
    '<button class="btn primary" onclick="doCreateJob()">' + esc(t('jobs_save')) + '</button></div>';
}
async function doCreateJob() {
  const sid = await currentShopId();
  if (!sid) return alert('No shop');
  const body = {
    customer_name: document.getElementById('jc').value,
    customer_mobile: document.getElementById('jm').value || null,
    product: document.getElementById('jp').value,
    brand: document.getElementById('jb').value || null,
    model: document.getElementById('jm2').value || null,
    problem: document.getElementById('jprob').value,
    requirements: document.getElementById('jreq').value || null,
    parts_cost: Number(document.getElementById('jparts').value) || 0,
    labour: Number(document.getElementById('jlab').value) || 0,
    expected_delivery: document.getElementById('jdel').value || null
  };
  if (!body.customer_name || !body.product || !body.problem) return alert(t('err_required'));
  try {
    await API.req('/api/jobs/' + sid + '/jobs', { method: 'POST', body: body });
    location.hash = '#/jobs';
  } catch (e) { alert(String(e.message || e)); }
}
async function renderJobEditHtml(id) {
  const sid = await currentShopId();
  const j = await API.req('/api/jobs/' + sid + '/jobs/' + id).then(function (r) { return r.job; }).catch(function (e) { return null; });
  if (!j) return '<div class="card">Job not found</div>';
  return '<div class="card"><h2>' + esc(t('jobs_edit')) + '</h2>' +
    '<label>' + esc(t('jobs_customer')) + '</label><input id="jc" value="' + esc(j.customer_name) + '"/>' +
    '<label>' + esc(t('jobs_mobile')) + '</label><input id="jm" value="' + esc(j.customer_mobile || '') + '"/>' +
    '<label>' + esc(t('jobs_product')) + '</label><input id="jp" value="' + esc(j.product) + '"/>' +
    '<label>' + esc(t('jobs_brand')) + '</label><input id="jb" value="' + esc(j.brand || '') + '"/>' +
    '<label>' + esc(t('jobs_model')) + '</label><input id="jm2" value="' + esc(j.model || '') + '"/>' +
    '<label>' + esc(t('jobs_problem')) + '</label><textarea id="jprob">' + esc(j.problem) + '</textarea>' +
    '<label>' + esc(t('jobs_req')) + '</label><textarea id="jreq">' + esc(j.requirements || '') + '</textarea>' +
    '<label>' + esc(t('jobs_parts')) + '</label><input id="jparts" type="number" step="0.01" value="' + j.parts_cost + '"/>' +
    '<label>' + esc(t('jobs_labour')) + '</label><input id="jlab" type="number" step="0.01" value="' + j.labour + '"/>' +
    '<label>' + esc(t('jobs_delivery')) + '</label><input id="jdel" type="date" value="' + (j.expected_delivery || '') + '"/>' +
    '<button class="btn primary" onclick="saveJobEdit(\'' + id + '\')">' + esc(t('jobs_save')) + '</button></div>';
}
async function saveJobEdit(id) {
  const sid = await currentShopId();
  const body = {
    customer_name: document.getElementById('jc').value,
    customer_mobile: document.getElementById('jm').value || null,
    product: document.getElementById('jp').value,
    brand: document.getElementById('jb').value || null,
    model: document.getElementById('jm2').value || null,
    problem: document.getElementById('jprob').value,
    requirements: document.getElementById('jreq').value || null,
    parts_cost: Number(document.getElementById('jparts').value) || 0,
    labour: Number(document.getElementById('jlab').value) || 0,
    expected_delivery: document.getElementById('jdel').value || null
  };
  try {
    await API.req('/api/jobs/' + sid + '/jobs/' + id, { method: 'PUT', body: body });
    location.hash = '#/jobs';
  } catch (e) { alert(String(e.message || e)); }
}

// ---------- invoices ----------
async function renderInvoicesHtml() {
  const sid = await currentShopId();
  if (!sid) return '<div class="card"><p>No shop</p></div>';
  const list = (await API.req('/api/invoices/' + sid + '/invoices')).invoices;
  let html = navHtml() + '<button class="btn primary" onclick="location.hash=\'#/invoices/new\'">' + esc(t('inv_add')) + '</button>';
  if (!list.length) return html + '<div class="card"><p>' + esc(t('inv_empty')) + '</p></div>';
  html += '<div class="card">' + list.map(function (i) {
    return '<div class="job">' + esc(i.number) + ' | ' + esc(i.customer_name) + ' | ' + fmtMoney(i.total) + ' <a href="#/invoices/' + i.id + '">View</a></div>';
  }).join('') + '</div>';
  return html;
}
async function renderInvoiceFormHtml() {
  const sid = await currentShopId();
  const jobs = (await API.req('/api/jobs/' + sid + '/jobs')).jobs;
  let opts = '<option value="">--</option>';
  jobs.forEach(function (j) { opts += '<option value="' + j.id + '">' + esc(j.customer_name) + ' / ' + esc(j.product) + '</option>'; });
  return '<div class="card"><h2>' + esc(t('inv_add')) + '</h2>' +
    '<label>Job</label><select id="ijob">' + opts + '</select>' +
    '<label>' + esc(t('inv_discount')) + '</label><input id="idisc" type="number" step="0.01" placeholder="0"/>' +
    '<button class="btn primary" onclick="doCreateInvoice()">Create</button></div>';
}
async function doCreateInvoice() {
  const sid = await currentShopId();
  const jid = document.getElementById('ijob').value;
  if (!jid) return alert('Select job');
  const discount = Number(document.getElementById('idisc').value) || 0;
  try {
    await API.req('/api/invoices/' + sid + '/invoices', { method: 'POST', body: { job_id: jid, discount: discount } });
    location.hash = '#/invoices';
  } catch (e) { alert(String(e.message || e)); }
}
async function renderInvoiceHtml(id) {
  LAST_INVOICE_ID = id;
  const sid = await currentShopId();
  const inv = await API.req('/api/invoices/' + sid + '/invoices/' + id).then(function (r) { return r.invoice; }).catch(function (e) { return null; });
  if (!inv) return '<div class="card">Invoice not found</div>';
  const shop = (await loadShops()).find(function (s) { return s.id === sid; }) || null;
  return '<div class="card invoice">' +
    '<h2>' + esc(t('inv_number')) + ': ' + esc(inv.number) + '</h2>' +
    rowHtml('Customer', inv.customer_name) + rowHtml('Product', inv.product) +
    rowHtml('Parts', fmtMoney(inv.parts_cost)) + rowHtml('Labour', fmtMoney(inv.labour)) +
    rowHtml('Discount', fmtMoney(inv.discount)) + rowHtml('GST', fmtMoney(inv.tax)) +
    rowHtml('Total', fmtMoney(inv.total)) +
    '<div class="row-actions">' +
    '<button onclick="genInvoicePdf(\'' + id + '\')">' + esc(t('inv_pdf')) + '</button>' +
    '<button onclick="printInvoiceHtml()">' + esc(t('inv_print')) + '</button>' +
    '<button onclick="shareWhatsAppInvoice(\'' + id + '\')">' + esc(t('inv_whatsapp')) + '</button>' +
    '</div></div>';
}
function rowHtml(k, v) { return '<div class="kv"><span>' + esc(k) + '</span><span>' + esc(v) + '</span></div>'; }
async function genInvoicePdf(id) {
  try {
    const doc = new window.jspdf.jsPDF();
    const inv = await API.req('/api/invoices/' + (await currentShopId()) + '/invoices/' + id).then(function (r) { return r.invoice; });
    const sid2 = await currentShopId();
    const shop = (await loadShops()).find(function (s) { return s.id === sid2; });
    const L = [];
    L.push('DukaanPilot');
    L.push(shop ? shop.name : 'DukaanPilot Shop');
    L.push('Invoice: ' + inv.number);
    L.push('Customer: ' + inv.customer_name);
    L.push('Product: ' + inv.product);
    L.push('Parts: ' + inv.parts_cost + '  Labour: ' + inv.labour + '  Discount: ' + inv.discount + '  GST: ' + inv.tax);
    L.push('TOTAL: ' + inv.total);
    doc.text('DukaanPilot Invoice', 14, 20);
    doc.text('Invoice No: ' + inv.number, 14, 28);
    doc.text('Customer: ' + inv.customer_name, 14, 36);
    doc.text('Parts: ' + inv.parts_cost + ' Labour: ' + inv.labour + ' Discount: ' + inv.discount + ' GST: ' + inv.tax, 14, 44);
    doc.text('Total: ' + inv.total, 14, 52);
    doc.save(inv.number + '.pdf');
  } catch (e) { alert(String(e.message || e)); }
}
function shareWhatsAppInvoice(id) {
  const url = location.origin + location.pathname + '#/invoices/' + id;
  const text = 'DukaanPilot invoice ' + id + ' - view it here:';
  window.open('https://wa.me/?text=' + encodeURIComponent(text + ' ' + url));
}
async function printInvoiceHtml() {
  const sid = await currentShopId();
  if (!LAST_INVOICE_ID) return;
  let inv = null;
  try { inv = (await API.req('/api/invoices/' + sid + '/invoices/' + LAST_INVOICE_ID)).invoice; } catch (e) {}
  if (!inv) return;
  const shop = (await loadShops()).find(function (s) { return s.id === sid; }) || null;
  const L = [];
  L.push('<div style="font-family:Arial,sans-serif;max-width:560px;margin:24px auto">');
  L.push('<h1>DukaanPilot Invoice</h1>');
  L.push('<p>Invoice No: ' + esc(inv.number) + ' | Customer: ' + esc(inv.customer_name) + ' | Product: ' + esc(inv.product) + '</p>');
  L.push('<p>Parts: ' + fmtMoney(inv.parts_cost) + ' Labour: ' + fmtMoney(inv.labour) + ' Discount: ' + fmtMoney(inv.discount) + ' GST: ' + fmtMoney(inv.tax) + '</p>');
  L.push('<p><b>Total: ' + fmtMoney(inv.total) + '</b></p>');
  if (shop) L.push('<p>Shop: ' + esc(shop.name) + '</p>');
  L.push('</div>');
  const w = window.open('', '_blank');
  if (!w) { alert('Popup blocked'); return; }
  w.document.write('<html><head><meta charset="utf-8"><title>Invoice ' + esc(inv.number) + '</title></head><body>');
  L.forEach(function (x) { w.document.write(x); });
  w.document.write('</body></html>');
  w.document.close();
  w.focus();
  w.print();
}
// ---------- tracking (public) ----------
async function renderTrackingHtml(token) {
  let html = '<div class="card"><h2>' + esc(t('track_title')) + '</h2>';
  try {
    const j = await API.req('/api/track/' + token);
    const d = j.job;
    html += rowHtml(t('track_est'), fmtMoney(d.estimated_charges.total)) +
      rowHtml(t('track_delivery'), d.expected_delivery || '-') +
      rowHtml(t('jobs_status'), d.status) +
      (d.invoice ? rowHtml(t('track_invoice'), d.invoice.number + ' / ' + fmtMoney(d.invoice.total)) : '') +
      '<p>Tracking link: ' + esc(location.origin + location.pathname + '#/t/' + token) + '</p>';
  } catch (e) {
    html += '<p>' + esc(t('track_not_found')) + '</p>';
  }
  return html;
}
// ---------- admin dashboard ----------
async function renderAdminHtml() {
  const stats = (await API.req('/api/admin/stats')).stats;
  const planPrice = (await API.req('/api/admin/plan-price')).plan_price;
  const ads = (await API.req('/api/admin/ads')).placements;
  const users = (await API.req('/api/admin/users')).users;
  const shops = (await API.req('/api/admin/shops')).shops;
  const pays = (await API.req('/api/admin/payments')).payments;
  let html = navHtml() + '<div class="card"><h2>' + esc(t('admin_title')) + '</h2>' +
    '<div class="stats-grid">' +
    '<div class="stat">' + esc(t('a_total_shops')) + '<b>' + stats.shops + '</b></div>' +
    '<div class="stat">' + esc(t('a_users')) + '<b>' + stats.users + '</b></div>' +
    '<div class="stat">' + esc(t('a_active_plans')) + '<b>' + stats.approved + '</b></div>' +
    '<div class="stat">' + esc(t('a_free_shops')) + '<b>' + (stats.shops - stats.approved) + '</b></div>' +
    '<div class="stat">' + esc(t('a_pending')) + '<b>' + stats.pending + '</b></div>' +
    '<div class="stat">' + esc(t('a_approved')) + '<b>' + stats.approved + '</b></div>' +
    '<div class="stat">' + esc(t('a_rejected')) + '<b>' + stats.rejected + '</b></div>' +
    '<div class="stat">' + esc(t('a_revenue')) + '<b>' + fmtMoney(stats.revenue) + '</b></div>' +
    '</div></div>';
  html += '<div class="card"><h3>' + esc(t('a_plan_price')) + '</h3>' +
    '<input id="price" value="' + esc(planPrice) + '"/>' +
    '<button class="btn" onclick="setPlanPrice()">' + esc(t('a_set_price')) + '</button></div>';
  let platformQr = null;
  try { platformQr = (await API.req('/api/admin/upi-qr')).qr; } catch (e) {}
  html += '<div class="card"><h3>' + esc(t('pay_qr')) + '</h3>' +
    (platformQr ? '<img src="' + esc(platformQr) + '" style="max-width:220px"/>' : '<p>' + esc(t('pay_no_qr')) + '</p>') +
    '<label>QR image</label><input id="pqrfile" type="file" accept="image/*"/>' +
    '<button class="btn" onclick="uploadPlatformQr()">Upload</button></div>';
  html += '<div class="card"><h3>' + esc(t('a_placements')) + '</h3>' +
    ads.map(function (p) { return '<label>' + esc(p.id) + ' <input type="checkbox" ' + (p.enabled ? 'checked' : '') + ' onchange="toggleAd(\'' + p.id + '\', this.checked)"></label>'; }).join('') +
    '<button class="btn" onclick="saveAds()">Save</button></div>';
  html += '<div class="card"><h3>' + esc(t('a_users_list')) + '</h3>' + users.map(function (u) { return '<div>' + esc(u.name) + ' <span>' + esc(u.email) + '</span></div>'; }).join('') + '</div>';
  html += '<div class="card"><h3>' + esc(t('a_shops_list')) + '</h3>' + shops.map(function (s) { return '<div>' + esc(s.name) + ' <span>' + esc(s.plan) + '</span></div>'; }).join('') + '</div>';
  html += '<div class="card"><h3>Payment records</h3>' + pays.map(function (p) {
    return '<div class="job">' + esc(p.kind) + ' | ' + esc(p.ref) + ' | ' + fmtMoney(p.amount) + ' | ' + esc(p.status) +
      (p.status === 'PENDING' ? ' <button onclick="verifyAdminPay(\'' + p.id + '\')">Verify</button>' : '') +
      (p.note ? ' | ' + esc(p.note) : '') + '</div>';
  }).join('') + '</div>';
  return html;
}
async function setPlanPrice() {
  const v = document.getElementById('price').value;
  await API.req('/api/admin/plan-price', { method: 'PUT', body: { plan_price: v } });
  alert('Saved');
}
async function toggleAd(id, val) {
  const ads = (await API.req('/api/admin/ads')).placements;
  const p = ads.find(function (x) { return x.id === id; });
  if (p) p.enabled = val;
  await API.req('/api/admin/ads', { method: 'PUT', body: { placements: ads } });
}
async function saveAds() {
  const ads = (await API.req('/api/admin/ads')).placements;
  await API.req('/api/admin/ads', { method: 'PUT', body: { placements: ads } });
  alert('Saved');
}
async function uploadPlatformQr() {
  const f = document.getElementById('pqrfile').files && document.getElementById('pqrfile').files[0];
  if (!f) return alert('Choose image');
  const rd = new FileReader();
  rd.onload = async function () {
    try { await API.req('/api/admin/upi-qr', { method: 'PUT', body: { qr: rd.result } }); await render(); } catch (e) { alert(String(e.message || e)); }
  };
  rd.readAsDataURL(f);
}
async function verifyAdminPay(id) {
  const note = prompt(t('pay_note'));
  const body = { status: 'APPROVED' };
  if (note) body.note = note;
  try {
    await API.req('/api/admin/payments/' + id, { method: 'PUT', body: body });
    await render();
  } catch (e) { alert(String(e.message || e)); }
}

// ---------- settings ----------
async function renderSettingsHtml() {
  const sid = await currentShopId();
  if (!sid) return '<div class="card">No shop</div>';
  const shops = await loadShops();
  const shop = shops.find(function (s) { return s.id === sid; });
  if (!shop) return '<div class="card">Shop not found</div>';
  const upd = '<div class="card"><h3>' + esc(t('shop_title')) + '</h3>' +
    '<label>' + esc(t('shop_name')) + '</label><input id="sname" value="' + esc(shop.name) + '"/>' +
    '<label>' + esc(t('shop_category')) + '</label><input id="scat" value="' + esc(shop.category) + '"/>' +
    '<label>' + esc(t('shop_phone')) + '</label><input id="sphone" value="' + esc(shop.phone || '') + '"/>' +
    '<label>' + esc(t('gst_enabled')) + '</label><input id="sgst" type="checkbox" ' + (shop.gst_enabled ? 'checked' : '') + '/>' +
    '<label>' + esc(t('gst_rate')) + '</label><input id="sgstrate" value="' + (shop.gst_rate || 18) + '"/>' +
    '<button class="btn primary" onclick="saveShop()">Save</button></div>';
  return navHtml() + upd +
    '<div class="card"><h3>' + esc(t('pay_qr')) + '</h3>' +
    (shop.upi_qr ? '<img src="' + esc(shop.upi_qr) + '" style="max-width:220px"/>' : '<p>' + esc(t('pay_no_qr')) + '</p>') +
    '<label>QR image</label><input id="qrfile" type="file" accept="image/*"/>' +
    '<button class="btn" onclick="uploadQr()">Upload</button></div>';
}
async function saveShop() {
  const sid = await currentShopId();
  const body = { name: document.getElementById('sname').value, category: document.getElementById('scat').value || 'Other', phone: document.getElementById('sphone').value || null };
  if (document.getElementById('sgst').checked) { body.gst = { enabled: true, rate: Number(document.getElementById('sgstrate').value) || 18 }; }
  try { await API.req('/api/shops/' + sid, { method: 'PATCH', body: body }); location.hash = '#/settings'; await render(); } catch (e) { alert(String(e.message || e)); }
}
async function uploadQr() {
  const sid = await currentShopId();
  const f = document.getElementById('qrfile').files && document.getElementById('qrfile').files[0];
  if (!f) return alert('Choose image');
  const rd = new FileReader();
  rd.onload = async function () {
    try { await API.req('/api/shops/' + sid + '/qr', { method: 'POST', body: { qr: rd.result } }); await render(); } catch (e) { alert(String(e.message || e)); }
  };
  rd.readAsDataURL(f);
}

// ---------- payments (shop UPI QR + manual verify) ----------
async function renderPaymentsHtml() {
  const sid = await currentShopId();
  if (!sid) return '<div class="card">No shop</div>';
  const shops = await loadShops();
  const shop = shops.find(function (s) { return s.id === sid; });
  const pays = (await API.req('/api/shops/' + sid + '/payments')).payments;
  let html = navHtml() + '<div class="card"><h3>' + esc(t('pay_qr')) + '</h3>' +
    (shop.upi_qr ? '<img src="' + esc(shop.upi_qr) + '" style="max-width:220px"/>' : '<p>' + esc(t('pay_no_qr')) + '</p>') +
    '<label>' + esc(t('pay_amount')) + '</label><input id="pamount" type="number" step="0.01" placeholder="0"/>' +
    '<label>' + esc(t('pay_txn')) + '</label><input id="ptxn" placeholder="UPI ID"/>' +
    '<label>' + esc(t('pay_proof')) + '</label><input id="pproof" placeholder="Photo/data URL"/>' +
    '<button class="btn primary" onclick="submitUpiPayment()">Submit</button>' +
    '<p>' + esc(t('pay_demo')) + '</p></div>';
  html += '<div class="card"><h3>' + esc(t('pay_history')) + '</h3>';
  if (!pays.length) return html + '</div>';
  pays.forEach(function (p) {
    html += '<div class="job">' + esc(p.txn_ref || '-') + ' | ' + fmtMoney(p.amount) + ' | ' + esc(p.status) +
      (p.status === 'PENDING' ? ' <button onclick="verifyPay(\'' + p.id + '\', \'approved\')">Approve</button> <button onclick="verifyPay(\'' + p.id + '\', \'rejected\')">Reject</button>' : '') +
      (p.note ? ' | ' + esc(p.note) : '') + '</div>';
  });
  html += '</div>';
  return html;
}
async function submitUpiPayment() {
  const sid = await currentShopId();
  const body = {
    shop_id: sid,
    amount: Number(document.getElementById('pamount').value),
    txn_ref: document.getElementById('ptxn').value || null,
    proof: document.getElementById('pproof').value || null
  };
  if (!(body.amount > 0)) return alert('Invalid amount');
  try { await API.req('/api/payments/qr', { method: 'POST', body: body }); location.hash = '#/payments'; await render(); }
  catch (e) { alert(String(e.message || e)); }
}
async function verifyPay(id, status) {
  const sid = await currentShopId();
  const note = prompt(t('pay_note'));
  const body = { status: status === 'approved' ? 'APPROVED' : 'REJECTED' };
  if (note) body.note = note;
  try {
    await API.req('/api/shops/' + sid + '/payments/' + id, { method: 'PUT', body: body });
    await render();
  } catch (e) { alert(String(e.message || e)); }
}
