/* Shared pricing, validation, token crypto, .env loader, and static file helpers
   used by both server/dev-server.js (in-memory) and server/server.js (MongoDB Atlas). */
const fs = require('fs'), path = require('path'), crypto = require('crypto');

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

loadEnvFile(path.join(__dirname, '..', '.env'));

const SPIN_SECRET = process.env.WHIRL_SPIN_SECRET || crypto.randomBytes(24).toString('hex');
const AUTH_SECRET = process.env.WHIRL_AUTH_SECRET || crypto.randomBytes(24).toString('hex');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.xml': 'application/xml'
};

const WRAP = { 'Kraft paper': 39, 'Matte black box': 59, 'Foil box': 79 };
const COUNTRIES = ['India', 'United States', 'United Kingdom', 'Canada', 'Australia'];
const TAX_RATES = { 'India': 0.18, 'United States': 0, 'United Kingdom': 0.2, 'Canada': 0.05, 'Australia': 0.1 };
const RATES = { INR: 1, USD: 0.012, EUR: 0.011, GBP: 0.0094 };
const PROMO_CODES = {
  WELCOME10: { type: 'percent', value: 0.1, label: 'WELCOME10 (10% off)' },
  WHIRL15: { type: 'percent', value: 0.15, label: 'WHIRL15 (15% off)' },
  FREESHIP: { type: 'freeship', value: 0, label: 'FREESHIP (Free standard shipping)' }
};
const FINISHES = ['Graphite', 'Solar gold', 'Glacier', 'Ember', 'Violet', 'Oil slick', 'Black oxide', 'Brass', 'Chrome', 'Rose gold'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const r2 = n => Math.round(n * 100) / 100;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fail = (m, s = 400) => Object.assign(new Error(m), { status: s });
const str = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

const send = (res, c, o, extraHeaders = {}) => {
  res.writeHead(c, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff', ...extraHeaders });
  res.end(JSON.stringify(o));
};

const readRawBody = req => new Promise((ok, no) => {
  if (req.rawBody !== undefined) return ok(typeof req.rawBody === 'string' ? req.rawBody : Buffer.from(req.rawBody).toString('utf8'));
  if (req.body !== undefined && req.readableEnded) {
    return ok(typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}));
  }
  let s = '';
  req.on('data', d => { s += d; if (s.length > 2e5) { no(fail('Request too large', 413)); req.destroy(); } });
  req.on('end', () => ok(s));
});

const readBody = async req => {
  if (req.body !== undefined) {
    try {
      return req.body && typeof req.body === 'object' ? req.body : JSON.parse(String(req.body || '{}'));
    } catch (e) { throw fail('Invalid JSON'); }
  }
  const s = await readRawBody(req);
  try { return JSON.parse(s || '{}'); } catch (e) { throw fail('Invalid JSON'); }
};

function safeSecretEqual(a, b) {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = Buffer.from(a), bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function resolveRequestIp(req) {
  const fwd = req && req.headers && req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return (req && req.socket && req.socket.remoteAddress) || 'unknown';
}

const rateBuckets = new Map();
function checkRateLimit(req, scope, limit = 30, windowMs = 60000, res = null) {
  const now = Date.now();
  const key = scope + ':' + resolveRequestIp(req);
  let rec = rateBuckets.get(key);
  if (!rec || rec.resetAt <= now) {
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets) if (v.resetAt <= now) rateBuckets.delete(k);
    }
    rec = { count: 0, resetAt: now + windowMs };
    rateBuckets.set(key, rec);
  }
  rec.count++;
  const rem = Math.max(0, limit - rec.count);
  if (res && typeof res.setHeader === 'function') {
    res.setHeader('X-RateLimit-Limit', String(limit));
    res.setHeader('X-RateLimit-Remaining', String(rem));
  }
  if (rec.count > limit) {
    if (res && typeof res.setHeader === 'function') {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((rec.resetAt - now) / 1000))));
    }
    throw fail('Too many requests. Please wait a moment and try again.', 429);
  }
}

function applyCors(req, res) {
  const allowedRaw = String(process.env.CORS_ORIGIN || '').trim();
  if (!allowedRaw) return false;
  const origin = req && req.headers && req.headers.origin;
  const allowList = allowedRaw.split(',').map(s => s.trim()).filter(Boolean);
  const matched = allowList.includes('*') ? (origin || '*') : (origin && allowList.includes(origin) ? origin : '');
  if (matched && res && typeof res.setHeader === 'function') {
    res.setHeader('Access-Control-Allow-Origin', matched);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Secret, X-Admin-Token');
    if (matched !== '*') res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  if (req && req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return true;
  }
  return false;
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0) out[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim());
  }
  return out;
}

function getBearerOrCookieToken(req) {
  const hdr = req.headers.authorization || '';
  if (hdr.startsWith('Bearer ')) return hdr.slice(7).trim();
  const cookies = parseCookies(req);
  return cookies.whirl_sid || '';
}

function isHttpsRequest(req) {
  const proto = req && req.headers && req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') return true;
  return Boolean(req && req.socket && req.socket.encrypted);
}

function sessionCookieHeader(token, maxAgeSec = 30 * 24 * 3600, req = null) {
  const clear = !token || maxAgeSec <= 0;
  const sec = isHttpsRequest(req) ? '; Secure' : '';
  return `whirl_sid=${clear ? '' : encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${clear ? 0 : maxAgeSec}${sec}`;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return salt + ':' + hash;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const check = crypto.scryptSync(String(password), salt, 64);
  const target = Buffer.from(hash, 'hex');
  return check.length === target.length && crypto.timingSafeEqual(check, target);
}

function signAuthToken(userId, ver = 0) {
  const payload = Buffer.from(JSON.stringify({ sub: userId, ver, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return payload + '.' + sig;
}

function verifyAuthToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data || !data.sub || (Date.now() - data.iat) > 30 * 24 * 3600 * 1000) return null;
    return data;
  } catch (e) { return null; }
}

function signAdminToken() {
  const payload = Buffer.from(JSON.stringify({ adm: true, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update('adm:' + payload).digest('base64url');
  return payload + '.' + sig;
}

function verifyAdminToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update('adm:' + payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Boolean(data && data.adm === true && (Date.now() - data.iat) <= 12 * 3600 * 1000);
  } catch (e) { return false; }
}

function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id, name: u.name, email: u.email, phone: u.phone || '',
    role: u.role || 'customer', shipping: u.shipping || {},
    savedIds: u.savedIds || [], bestSpinSeconds: u.bestSpinSeconds || 0,
    lastLoginAt: u.lastLoginAt || u.createdAt, createdAt: u.createdAt
  };
}

function signSpinToken(rpm) {
  const payload = Buffer.from(JSON.stringify({ rpm: Math.round(rpm), iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', SPIN_SECRET).update(payload).digest('base64url');
  return payload + '.' + sig;
}

function verifySpinToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SPIN_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data && data.rpm >= 600 && (Date.now() - data.iat) < 7 * 24 * 3600 * 1000;
  } catch (e) { return false; }
}

function getStock(p, finish) {
  if (p.variants && p.variants[finish] && p.variants[finish].stock != null) return p.variants[finish].stock;
  return p.stock;
}

function computePricing(o, catalog, requireSpinToken = false) {
  if (!Array.isArray(o.items) || !o.items.length || o.items.length > 50) throw fail('Your bag is empty.');
  let sub = 0, d2 = 0, trioQty = 0;
  const needProd = new Map(), needVar = new Map();
  for (const l of o.items) {
    const p = catalog.find(x => x.id === l.productId);
    if (!p) throw fail('One of the items is no longer available.');
    const q = Math.floor(+l.quantity);
    if (!(q >= 1 && q <= 20) || q !== Number(l.quantity)) throw fail('Invalid quantity.');
    if (!FINISHES.includes(l.finish)) throw fail('Invalid finish.');
    const totalProd = (needProd.get(p.id) || 0) + q;
    const vk = p.id + ':' + l.finish;
    const totalVar = (needVar.get(vk) || 0) + q;
    if (p.stock < totalProd || getStock(p, l.finish) < totalVar) throw fail(p.name + ' is sold out.', 409);
    needProd.set(p.id, totalProd);
    needVar.set(vk, totalVar);
    sub += p.price * q;
    if (l.trio) { d2 += p.price * q * 0.15; trioQty += q; }
  }
  sub = r2(sub);
  d2 = trioQty >= 3 ? r2(d2) : 0;
  const hasSpin = o.promo && o.promo.type === 'spin-reward' && (!requireSpinToken || !o.promo.token || verifySpinToken(o.promo.token));
  const d = r2(hasSpin ? (sub - d2) * 0.1 : 0);

  let promoDiscount = 0, promoCode = null, promoError = null, freeShipPromo = false;
  if (o.promoCode && String(o.promoCode).trim()) {
    const code = String(o.promoCode).trim().toUpperCase();
    const rule = PROMO_CODES[code];
    if (!rule) promoError = 'Invalid promo code.';
    else {
      promoCode = code;
      if (rule.type === 'percent') promoDiscount = r2((sub - d2 - d) * rule.value);
      else if (rule.type === 'freeship') freeShipPromo = true;
    }
  }

  let g = 0;
  if (o.gift) {
    if (!(o.gift.wrap in WRAP)) throw fail('Invalid gift wrap.');
    g = WRAP[o.gift.wrap] + (o.gift.engraving != null ? 79 : 0);
  }
  const net = r2(Math.max(0, sub - d - d2 - promoDiscount));
  const sh = o.delivery === 'express' ? 99 : ((net >= 999 || freeShipPromo) ? 0 : 49);
  const country = COUNTRIES.includes(o.country) ? o.country : (o.shipping && COUNTRIES.includes(o.shipping.country) ? o.shipping.country : 'India');
  const taxRate = TAX_RATES[country] || 0;
  const tax = r2((net + g) * taxRate);
  const currency = RATES[o.currency] ? o.currency : 'INR';
  const rate = RATES[currency];
  const cv = v => rate === 1 ? v : r2(v * rate);

  return {
    currency, rate,
    sub: cv(sub), d2: cv(d2), d: cv(d), promoDiscount: cv(promoDiscount),
    promoCode, promoError, g: cv(g), sh: cv(sh), tax: cv(tax), taxRate, freeShipThreshold: cv(999),
    t: rate === 1 ? r2(net + g + sh + tax) : r2(cv(net) + cv(g) + cv(sh) + cv(tax))
  };
}

function validateOrderInput(o) {
  const s = o.shipping || {};
  if (!EMAIL.test(o.email || '') || o.email.length > 200) throw fail('Please enter a valid email.');
  if (![s.name, s.line1, s.city, s.postalCode].every(v => str(v, 200)) || !COUNTRIES.includes(s.country)) throw fail('Please complete your shipping address.');
  if (!['standard', 'express'].includes(o.delivery)) throw fail('Choose a delivery method.');
  if (o.gift && ((o.gift.note || '').length > 140 || (o.gift.engraving || '').length > 16)) throw fail('Gift note or engraving is too long.');
  return s;
}

function serveStatic(root, req, res, url) {
  let f = path.normalize(path.join(root, url === '/' ? 'index.html' : url));
  const rel = path.relative(root, f);
  const blocked = !f.startsWith(root + path.sep)
    || /(^|[\\/])(server|tests|node_modules|\.)/.test(rel)
    || /^package(-lock)?\.json$/i.test(rel);
  if (blocked) { res.writeHead(404); return res.end('Not found'); }
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    if (!path.extname(url)) f = path.join(root, 'index.html');
    else { res.writeHead(404); return res.end('Not found'); }
  }
  const ext = path.extname(f);
  const cc = ['.html', '.css', '.js', '.json', '.webmanifest'].includes(ext) ? 'no-cache' : 'public, max-age=3600';
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': cc, 'X-Content-Type-Options': 'nosniff' });
  fs.createReadStream(f).pipe(res);
}

module.exports = {
  loadEnvFile, WRAP, COUNTRIES, TAX_RATES, RATES, PROMO_CODES, FINISHES,
  EMAIL, r2, esc, fail, str, send, readBody, readRawBody, safeSecretEqual, checkRateLimit, applyCors, getBearerOrCookieToken, sessionCookieHeader,
  hashPassword, verifyPassword, signAuthToken, verifyAuthToken, signAdminToken, verifyAdminToken, publicUser,
  signSpinToken, verifySpinToken, getStock, computePricing, validateOrderInput, serveStatic
};
