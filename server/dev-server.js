/* Zero-dependency dev server: serves the site and implements the API contract (see README.md).
   Data lives in memory. Replace with your real MongoDB Atlas backend; keep the same request/response shapes. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), PORT = process.env.PORT || 3000;
const products = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/products.json'), 'utf8')).products;
const orders = new Map(), subs = new Set(), restockAlerts = [], tickets = [], users = new Map(), otpCodes = new Map(), resetCodes = new Map();
const reviewsByProduct = new Map([
  ['halo', [
    { id: 'r1', name: 'Maya K.', rating: 5, comment: 'Smooth right out of the box and quiet enough for a desk call.', createdAt: '2026-10-12T10:00:00.000Z' },
    { id: 'r2', name: 'Devon R.', rating: 4, comment: 'Light aluminum feel, easy one-handed flick.', createdAt: '2026-11-03T15:30:00.000Z' }
  ]],
  ['nova', [
    { id: 'r3', name: 'Soren T.', rating: 5, comment: 'The ceramic bearing glides forever. Worth every dollar.', createdAt: '2026-11-18T09:15:00.000Z' }
  ]],
  ['meridian', [
    { id: 'r4', name: 'Elena V.', rating: 5, comment: 'Serious brass heft and gorgeous steel spheres.', createdAt: '2026-11-28T18:45:00.000Z' }
  ]]
]);
const SPIN_SECRET = process.env.WHIRL_SPIN_SECRET || crypto.randomBytes(24).toString('hex');
const AUTH_SECRET = process.env.WHIRL_AUTH_SECRET || crypto.randomBytes(24).toString('hex');

const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.woff2':'font/woff2', '.webmanifest':'application/manifest+json', '.txt':'text/plain', '.xml':'application/xml' };
const WRAP = { 'Kraft paper': 39, 'Matte black box': 59, 'Foil box': 79 }, COUNTRIES = ['India','United States','United Kingdom','Canada','Australia'];
const TAX_RATES = { 'India': 0.18, 'United States': 0, 'United Kingdom': 0.2, 'Canada': 0.05, 'Australia': 0.1 };
const RATES = { INR: 1, USD: 0.012, EUR: 0.011, GBP: 0.0094 };
const PROMO_CODES = {
  WELCOME10: { type: 'percent', value: 0.1, label: 'WELCOME10 (10% off)' },
  WHIRL15: { type: 'percent', value: 0.15, label: 'WHIRL15 (15% off)' },
  FREESHIP: { type: 'freeship', value: 0, label: 'FREESHIP (Free standard shipping)' }
};
const FINISHES = ['Graphite','Solar gold','Glacier','Ember','Violet','Oil slick','Black oxide','Brass','Chrome','Rose gold'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/, r2 = n => Math.round(n * 100) / 100;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const fail = (m, s = 400) => Object.assign(new Error(m), { status: s });
const send = (res, c, o) => { res.writeHead(c, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(o)); };
const readBody = req => new Promise((ok, no) => {
  let s = '';
  req.on('data', d => { s += d; if (s.length > 1e5) { no(fail('Request too large', 413)); req.destroy(); } });
  req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { no(fail('Invalid JSON')); } });
});
const str = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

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
function authUser(req) {
  const hdr = req.headers.authorization || '';
  const tok = hdr.startsWith('Bearer ') ? hdr.slice(7).trim() : '';
  const data = verifyAuthToken(tok);
  if (!data) return null;
  const u = users.get(data.sub);
  if (!u || (u.tokenVersion || 0) !== (data.ver || 0)) return null;
  return u;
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
function productWithStats(p) {
  const revs = reviewsByProduct.get(p.id) || [];
  const avg = revs.length ? Math.round((revs.reduce((s, r) => s + r.rating, 0) / revs.length) * 10) / 10 : null;
  return { ...p, rating: avg, reviewCount: revs.length };
}

function price(o, requireSpinToken = false) {
  if (!Array.isArray(o.items) || !o.items.length || o.items.length > 50) throw fail('Your bag is empty.');
  let sub = 0, d2 = 0, trioQty = 0;
  const needProd = new Map(), needVar = new Map();
  for (const l of o.items) {
    const p = products.find(x => x.id === l.productId); if (!p) throw fail('One of the items is no longer available.');
    const q = Math.floor(+l.quantity); if (!(q >= 1 && q <= 20) || q !== Number(l.quantity)) throw fail('Invalid quantity.');
    if (!FINISHES.includes(l.finish)) throw fail('Invalid finish.');
    const totalProd = (needProd.get(p.id) || 0) + q;
    const vk = p.id + ':' + l.finish;
    const totalVar = (needVar.get(vk) || 0) + q;
    if (p.stock < totalProd || getStock(p, l.finish) < totalVar) throw fail(p.name + ' is sold out.', 409);
    needProd.set(p.id, totalProd);
    needVar.set(vk, totalVar);
    sub += p.price * q; if (l.trio) { d2 += p.price * q * 0.15; trioQty += q; }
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

function createOrder(o, user = null) {
  const s = o.shipping || {};
  const resolvedEmail = (user && user.email ? user.email : (o.email || '')).trim().toLowerCase();
  if (!EMAIL.test(resolvedEmail) || resolvedEmail.length > 200) throw fail('Please enter a valid email.');
  if (![s.name, s.line1, s.city, s.postalCode].every(v => str(v, 200)) || !COUNTRIES.includes(s.country)) throw fail('Please complete your shipping address.');
  if (!['standard', 'express'].includes(o.delivery)) throw fail('Choose a delivery method.');
  if (o.gift && ((o.gift.note || '').length > 140 || (o.gift.engraving || '').length > 16)) throw fail('Gift note or engraving is too long.');
  const totals = price(o, true);
  if (totals.promoError) throw fail(totals.promoError);
  o.items.forEach(l => {
    const p = products.find(x => x.id === l.productId);
    const q = Math.floor(+l.quantity);
    p.stock -= q;
    if (p.variants && p.variants[l.finish] && p.variants[l.finish].stock != null) p.variants[l.finish].stock -= q;
  });
  let id; do { id = 'WH-' + (10000 + Math.floor(Math.random() * 90000)); } while (orders.has(id));
  const order = {
    id, userId: user ? user.id : null, status: 'received', createdAt: new Date().toISOString(),
    email: resolvedEmail,
    emailDelivery: { status: 'not_configured', sent: false, configured: false, provider: null, to: resolvedEmail, sentAt: null },
    items: o.items, shipping: s, delivery: o.delivery,
    gift: o.gift || null, promoCode: totals.promoCode, totals,
    tracking: { carrier: 'Whirl Post', code: null, estimatedDays: o.delivery === 'express' ? '2-3 business days' : '5-7 business days' }
  };
  orders.set(id, order);
  return order;
}

async function api(req, res, url, query) {
  const m = req.method;

  /* --- Auth & Profile --- */
  if (url === '/api/auth/register' && m === 'POST') {
    const b = await readBody(req);
    if (!str(b.name, 80)) throw fail('Please enter your name.');
    if (!EMAIL.test(b.email || '') || b.email.length > 200) throw fail('Please enter a valid email.');
    if (typeof b.password !== 'string' || b.password.length < 8 || b.password.length > 128) throw fail('Password must be at least 8 characters.');
    const em = b.email.trim().toLowerCase();
    for (const existing of users.values()) {
      if (existing.email === em) throw fail('An account with that email already exists.', 409);
    }
    const u = {
      id: 'usr_' + crypto.randomBytes(8).toString('hex'),
      name: b.name.trim(),
      email: em,
      passwordHash: hashPassword(b.password),
      tokenVersion: 0,
      phone: '',
      role: 'customer',
      shipping: {},
      savedIds: [],
      bestSpinSeconds: 0,
      lastLoginAt: new Date().toISOString(),
      createdAt: new Date().toISOString()
    };
    users.set(u.id, u);
    return send(res, 201, { user: publicUser(u), token: signAuthToken(u.id, u.tokenVersion) });
  }

  if (url === '/api/auth/login' && m === 'POST') {
    const b = await readBody(req);
    const em = String(b.email || '').trim().toLowerCase();
    let found = null;
    for (const u of users.values()) if (u.email === em) { found = u; break; }
    if (!found || !found.passwordHash || !verifyPassword(b.password || '', found.passwordHash)) throw fail('Invalid email or password.', 401);
    found.lastLoginAt = new Date().toISOString();
    return send(res, 200, { user: publicUser(found), token: signAuthToken(found.id, found.tokenVersion || 0) });
  }

  if (url === '/api/auth/otp/request' && m === 'POST') {
    const b = await readBody(req);
    if (!EMAIL.test(b.email || '') || b.email.length > 200) throw fail('Please enter a valid email.');
    const em = b.email.trim().toLowerCase();
    const code = String(100000 + crypto.randomInt(900000));
    otpCodes.set(em, { code, exp: Date.now() + 10 * 60 * 1000 });
    return send(res, 200, { ok: true, devCode: code, message: 'A 6-digit verification code has been sent to ' + em + '.' });
  }

  if (url === '/api/auth/otp/verify' && m === 'POST') {
    const b = await readBody(req);
    const em = String(b.email || '').trim().toLowerCase();
    const code = String(b.code || '').trim();
    const rec = otpCodes.get(em);
    if (!rec || rec.exp < Date.now() || rec.code !== code) throw fail('Invalid or expired verification code.', 401);
    otpCodes.delete(em);
    let found = null;
    for (const u of users.values()) if (u.email === em) { found = u; break; }
    if (!found) {
      found = {
        id: 'usr_' + crypto.randomBytes(8).toString('hex'),
        name: em.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) || 'Whirl Member',
        email: em,
        passwordHash: '',
        tokenVersion: 0,
        phone: '',
        role: 'customer',
        shipping: {},
        savedIds: [],
        bestSpinSeconds: 0,
        lastLoginAt: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };
      users.set(found.id, found);
    } else {
      found.lastLoginAt = new Date().toISOString();
    }
    return send(res, 200, { user: publicUser(found), token: signAuthToken(found.id, found.tokenVersion || 0) });
  }

  if (url === '/api/auth/logout' && m === 'POST') return send(res, 200, { ok: true });

  if (url === '/api/auth/logout-all' && m === 'POST') {
    const u = authUser(req);
    if (!u) return send(res, 401, { message: 'Please sign in first.' });
    u.tokenVersion = (u.tokenVersion || 0) + 1;
    return send(res, 200, { ok: true, token: signAuthToken(u.id, u.tokenVersion) });
  }

  if (url.startsWith('/api/auth/oauth/') && m === 'GET') {
    const provider = url.slice('/api/auth/oauth/'.length);
    return send(res, 501, { configured: false, message: 'Connect ' + provider + ' OAuth in your MongoDB Atlas backend to enable social sign-in.' });
  }

  if (url === '/api/auth/forgot' && m === 'POST') {
    const b = await readBody(req);
    if (!EMAIL.test(b.email || '')) throw fail('Please enter a valid email.');
    const em = b.email.trim().toLowerCase();
    const code = String(100000 + crypto.randomInt(900000));
    resetCodes.set(em, { code, exp: Date.now() + 15 * 60 * 1000 });
    return send(res, 200, { ok: true, devCode: code, message: 'If an account exists for that email, a 6-digit reset code has been sent.' });
  }

  if (url === '/api/auth/reset' && m === 'POST') {
    const b = await readBody(req);
    const em = String(b.email || '').trim().toLowerCase();
    const code = String(b.code || '').trim();
    if (!EMAIL.test(em)) throw fail('Please enter a valid email.');
    if (typeof b.newPassword !== 'string' || b.newPassword.length < 8 || b.newPassword.length > 128) throw fail('Password must be at least 8 characters.');
    const rec = resetCodes.get(em);
    if (!rec || rec.exp < Date.now() || rec.code !== code) throw fail('Invalid or expired reset code.', 400);
    resetCodes.delete(em);
    for (const u of users.values()) {
      if (u.email === em) {
        u.passwordHash = hashPassword(b.newPassword);
        u.tokenVersion = (u.tokenVersion || 0) + 1;
        break;
      }
    }
    return send(res, 200, { ok: true, message: 'Password updated. You can sign in now.' });
  }

  if (url === '/api/auth/session' && m === 'GET') {
    const u = authUser(req);
    return send(res, 200, { authenticated: Boolean(u), user: u ? publicUser(u) : null });
  }

  if (url === '/api/auth/me') {
    const u = authUser(req);
    if (!u) return send(res, 401, { message: 'Please sign in first.' });
    if (m === 'GET') return send(res, 200, { user: publicUser(u) });
    if (m === 'PATCH') {
      const b = await readBody(req);
      if (b.name != null) { if (!str(b.name, 80)) throw fail('Invalid name.'); u.name = b.name.trim(); }
      if (b.email != null) {
        if (!EMAIL.test(b.email || '')) throw fail('Invalid email.');
        const em = b.email.trim().toLowerCase();
        for (const other of users.values()) if (other.id !== u.id && other.email === em) throw fail('That email is already in use.', 409);
        u.email = em;
      }
      if (b.phone != null) u.phone = String(b.phone).trim().slice(0, 30);
      if (b.shipping && typeof b.shipping === 'object') {
        const s = b.shipping;
        u.shipping = {
          name: String(s.name || '').trim().slice(0, 200),
          line1: String(s.line1 || '').trim().slice(0, 200),
          city: String(s.city || '').trim().slice(0, 200),
          postalCode: String(s.postalCode || '').trim().slice(0, 40),
          country: COUNTRIES.includes(s.country) ? s.country : COUNTRIES[0]
        };
      }
      if (Array.isArray(b.savedIds)) u.savedIds = b.savedIds.map(String).filter(id => products.some(p => p.id === id)).slice(0, 50);
      if (b.bestSpinSeconds != null) u.bestSpinSeconds = Math.max(u.bestSpinSeconds || 0, Number(b.bestSpinSeconds) || 0);
      return send(res, 200, { user: publicUser(u) });
    }
  }

  if (url === '/api/auth/password' && m === 'POST') {
    const u = authUser(req);
    if (!u) return send(res, 401, { message: 'Please sign in first.' });
    const b = await readBody(req);
    if (u.passwordHash && !verifyPassword(b.currentPassword || '', u.passwordHash)) throw fail('Current password is incorrect.', 400);
    if (typeof b.newPassword !== 'string' || b.newPassword.length < 8 || b.newPassword.length > 128) throw fail('New password must be at least 8 characters.');
    u.passwordHash = hashPassword(b.newPassword);
    return send(res, 200, { ok: true });
  }

  if (url === '/api/auth/orders' && m === 'GET') {
    const u = authUser(req);
    if (!u) return send(res, 401, { message: 'Please sign in first.' });
    const list = [];
    for (const o of orders.values()) {
      if (o.userId === u.id || o.email === u.email) list.push(o);
    }
    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return send(res, 200, { orders: list });
  }

  /* --- Storefront --- */
  if (url === '/api/products' && m === 'GET') return send(res, 200, { products: products.map(productWithStats) });

  const revMatch = url.match(/^\/api\/products\/([a-z0-9-]+)\/reviews$/);
  if (revMatch) {
    const p = products.find(x => x.id === revMatch[1]);
    if (!p) return send(res, 404, { message: 'Product not found.' });
    if (m === 'GET') {
      const revs = reviewsByProduct.get(p.id) || [];
      const avg = revs.length ? Math.round((revs.reduce((s, r) => s + r.rating, 0) / revs.length) * 10) / 10 : 0;
      return send(res, 200, { reviews: revs, averageRating: avg, count: revs.length });
    }
    if (m === 'POST') {
      const b = await readBody(req);
      const u = authUser(req);
      if (!str(b.name, 60) || !str(b.comment, 400)) throw fail('Please enter your name and a short review.');
      const rating = Math.round(+b.rating);
      if (!(rating >= 1 && rating <= 5)) throw fail('Rating must be between 1 and 5.');
      let verified = false;
      if (u) {
        for (const ord of orders.values()) {
          if (!['cancelled', 'failed'].includes(ord.status) && (ord.userId === u.id || ord.email === u.email) && (ord.items || []).some(it => it.productId === p.id)) {
            verified = true; break;
          }
        }
      }
      const rev = { id: 'rev-' + Date.now(), name: esc(b.name.trim()), rating, comment: esc(b.comment.trim()), verified, createdAt: new Date().toISOString() };
      const list = [rev, ...(reviewsByProduct.get(p.id) || [])].slice(0, 50);
      reviewsByProduct.set(p.id, list);
      const avg = Math.round((list.reduce((s, r) => s + r.rating, 0) / list.length) * 10) / 10;
      return send(res, 201, { review: rev, averageRating: avg, count: list.length });
    }
  }

  if (url === '/api/spin-reward' && m === 'POST') {
    const b = await readBody(req);
    const rpm = Number(b.rpm);
    if (!(rpm >= 600 && rpm <= 1500)) throw fail('Reach 600 RPM on the stage to unlock the reward.');
    return send(res, 200, { token: signSpinToken(rpm), discountRate: 0.1 });
  }

  if (url === '/api/checkout/quote' && m === 'POST') {
    const b = await readBody(req);
    return send(res, 200, price(b, false));
  }

  if (url === '/api/orders' && m === 'POST') {
    const o = createOrder(await readBody(req), authUser(req));
    return send(res, 201, {
      id: o.id, email: o.email, status: o.status, totals: o.totals, tracking: o.tracking,
      emailDelivery: o.emailDelivery
    });
  }

  const retryMatch = url.match(/^\/api\/orders\/([\w-]+)\/retry$/);
  if (retryMatch && m === 'POST') {
    const o = orders.get(retryMatch[1]);
    if (!o) return send(res, 404, { message: 'Order not found.' });
    if (o.status === 'cancelled' || o.status === 'failed') o.status = 'received';
    return send(res, 200, { id: o.id, status: o.status });
  }

  const cancelMatch = url.match(/^\/api\/orders\/([\w-]+)\/cancel$/);
  if (cancelMatch && m === 'POST') {
    const b = await readBody(req), u = authUser(req);
    const o = orders.get(cancelMatch[1]);
    if (!o) return send(res, 404, { message: 'Order not found.' });
    const owns = u && (o.userId === u.id || o.email === u.email);
    const emOk = b && b.email && o.email === String(b.email).trim().toLowerCase();
    if (!owns && !emOk) throw fail('Please verify your order email to cancel.', 403);
    if (['shipped', 'delivered'].includes(o.status)) throw fail('Cannot cancel an order that has already shipped.', 409);
    if (o.status !== 'cancelled') {
      o.status = 'cancelled';
      o.items.forEach(l => {
        const p = products.find(x => x.id === l.productId);
        if (p) { p.stock += Math.floor(+l.quantity); if (p.variants && p.variants[l.finish] && p.variants[l.finish].stock != null) p.variants[l.finish].stock += Math.floor(+l.quantity); }
      });
    }
    return send(res, 200, { id: o.id, status: 'cancelled' });
  }

  const g = url.match(/^\/api\/orders\/([\w-]+)$/);
  if (g && m === 'GET') {
    const o = orders.get(g[1]);
    if (!o) return send(res, 404, { message: 'Order not found.' });
    const em = query.get('email');
    if (em && o.email.toLowerCase() !== em.trim().toLowerCase()) return send(res, 404, { message: 'Order not found for that email.' });
    return send(res, 200, o);
  }

  if (url === '/api/notify' && m === 'POST') {
    const b = await readBody(req);
    if (!EMAIL.test(b.email || '')) throw fail('Please enter a valid email.');
    if (!products.some(x => x.id === b.productId)) throw fail('Unknown product.');
    restockAlerts.push({ productId: b.productId, finish: b.finish || null, email: b.email.trim().toLowerCase(), createdAt: new Date().toISOString() });
    return send(res, 201, { ok: true });
  }

  if (url === '/api/contact' && m === 'POST') {
    const b = await readBody(req);
    if (!str(b.name, 80) || !EMAIL.test(b.email || '') || !str(b.message, 1500)) throw fail('Please fill out your name, a valid email, and a message.');
    const ticketId = 'TK-' + (10000 + Math.floor(Math.random() * 90000));
    tickets.push({ ticketId, name: b.name.trim(), email: b.email.trim(), orderId: b.orderId || null, topic: b.topic || 'General', message: b.message.trim(), createdAt: new Date().toISOString() });
    return send(res, 201, { ok: true, ticketId });
  }

  if (url === '/api/newsletter' && m === 'POST') {
    const b = await readBody(req);
    if (!EMAIL.test(b.email || '')) throw fail('Please enter a valid email.');
    subs.add(b.email.toLowerCase());
    return send(res, 201, { ok: true });
  }

  send(res, 404, { message: 'Not found.' });
}

if (require.main === module) {
  http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://localhost');
    const url = decodeURIComponent(u.pathname);
    try {
      if (url.startsWith('/api/')) return await api(req, res, url, u.searchParams);
      let f = path.normalize(path.join(ROOT, url === '/' ? 'index.html' : url));
      const rel = path.relative(ROOT, f);
      const blocked = !f.startsWith(ROOT + path.sep) || /(^|[\\/])(server|tests|node_modules|\.)/.test(rel) || /^package(-lock)?\.json$/i.test(rel);
      if (blocked) { res.writeHead(404); return res.end('Not found'); }
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) {
        if (!path.extname(url)) f = path.join(ROOT, 'index.html');
        else { res.writeHead(404); return res.end('Not found'); }
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
      fs.createReadStream(f).pipe(res);
    } catch (e) { send(res, e.status || 500, { message: e.status ? e.message : 'Server error.' }); }
  }).listen(PORT, () => console.log('Whirl running at http://localhost:' + PORT));
}

module.exports = { api, price, createOrder, signSpinToken, verifySpinToken, signAuthToken, verifyAuthToken, products, orders, users, PROMO_CODES, TAX_RATES };
