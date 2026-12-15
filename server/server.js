/* Whirl Production Backend powered by MongoDB Atlas.
   Implements storefront API, SMTP/Resend email delivery, Stripe/Razorpay checkout + webhooks, admin tools, and serverless caching. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { MongoClient } = require('mongodb');
const core = require('./core');
const emailSvc = require('./email');
const paySvc = require('./payments');

const {
  COUNTRIES, EMAIL, esc, fail, str, send, readBody, readRawBody, safeSecretEqual,
  checkRateLimit, applyCors, getBearerOrCookieToken, sessionCookieHeader,
  hashPassword, verifyPassword, signAuthToken, verifyAuthToken, signAdminToken, verifyAdminToken, publicUser,
  signSpinToken, computePricing, validateOrderInput, serveStatic
} = core;

const { isEmailConfigured, sanitizeEmailError, shouldExposeDevCode, sendOtpCodeEmail, sendResetCodeEmail, sendOrderConfirmationEmail, sendOrderStatusEmail } = emailSvc;
const {
  detectPaymentProvider, buildReturnUrls, verifyDemoPayToken, createHostedCheckout,
  verifyStripeSignature, verifyRazorpaySignature, renderDemoCheckoutHtml
} = paySvc;

const ROOT = path.join(__dirname, '..');
const PORT = process.env.PORT || 3100;
const SEED_PRODUCTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/products.json'), 'utf8')).products;
const SEED_REVIEWS = [
  { id: 'r1', productId: 'halo', name: 'Maya K.', rating: 5, comment: 'Smooth right out of the box and quiet enough for a desk call.', createdAt: '2026-10-12T10:00:00.000Z' },
  { id: 'r2', productId: 'halo', name: 'Devon R.', rating: 4, comment: 'Light aluminum feel, easy one-handed flick.', createdAt: '2026-11-03T15:30:00.000Z' },
  { id: 'r3', productId: 'nova', name: 'Soren T.', rating: 5, comment: 'The ceramic bearing glides forever. Worth every rupee.', createdAt: '2026-11-18T09:15:00.000Z' },
  { id: 'r4', productId: 'meridian', name: 'Elena V.', rating: 5, comment: 'Serious brass heft and gorgeous steel spheres.', createdAt: '2026-11-28T18:45:00.000Z' }
];
const ORDER_STATUSES = ['received', 'pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'failed'];

async function initDatabase(client, dbName) {
  const db = client.db(dbName);
  const colls = {
    products: db.collection('products'),
    users: db.collection('users'),
    orders: db.collection('orders'),
    reviews: db.collection('reviews'),
    otpCodes: db.collection('otpCodes'),
    subscribers: db.collection('subscribers'),
    restockAlerts: db.collection('restockAlerts'),
    contactTickets: db.collection('contactTickets')
  };

  await Promise.all([
    colls.products.createIndex({ id: 1 }, { unique: true }),
    colls.products.createIndex({ sortOrder: 1 }),
    colls.users.createIndex({ id: 1 }, { unique: true }),
    colls.users.createIndex({ email: 1 }, { unique: true }),
    colls.orders.createIndex({ id: 1 }, { unique: true }),
    colls.orders.createIndex({ userId: 1, createdAt: -1 }),
    colls.orders.createIndex({ email: 1, createdAt: -1 }),
    colls.reviews.createIndex({ productId: 1, createdAt: -1 }),
    colls.otpCodes.createIndex({ email: 1, purpose: 1 }, { unique: true }),
    colls.otpCodes.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    colls.subscribers.createIndex({ email: 1 }, { unique: true }),
    colls.restockAlerts.createIndex({ productId: 1, finish: 1, email: 1 }, { unique: true }),
    colls.contactTickets.createIndex({ ticketId: 1 }, { unique: true })
  ]);

  const ops = SEED_PRODUCTS.map((p, idx) => {
    const { stock, variants, ...meta } = p;
    return {
      updateOne: {
        filter: { id: p.id },
        update: {
          $set: { ...meta, sortOrder: idx },
          $setOnInsert: { stock, ...(variants ? { variants } : {}) }
        },
        upsert: true
      }
    };
  });
  if (ops.length) await colls.products.bulkWrite(ops);

  const revCount = await colls.reviews.countDocuments();
  if (revCount === 0) {
    await colls.reviews.insertMany(SEED_REVIEWS.map(r => ({ ...r, createdDate: new Date(r.createdAt) })));
  }

  return { db, colls };
}

function createApiHandler(store) {
  const { db, colls } = store;

  async function authUser(req) {
    const tok = getBearerOrCookieToken(req);
    const data = verifyAuthToken(tok);
    if (!data) return null;
    const u = await colls.users.findOne({ id: data.sub });
    if (!u || (u.tokenVersion || 0) !== (data.ver || 0)) return null;
    return u;
  }

  async function requireAdmin(req) {
    const adminSecret = process.env.ADMIN_SECRET;
    const hdrSecret = req.headers && req.headers['x-admin-secret'];
    if (adminSecret && safeSecretEqual(String(hdrSecret || ''), adminSecret)) return 'secret';
    const hdrTok = req.headers && req.headers['x-admin-token'];
    if (hdrTok && verifyAdminToken(String(hdrTok))) return 'token';
    const u = await authUser(req);
    if (u && u.role === 'admin') return 'user';
    throw fail('Admin authorization required.', 403);
  }

  async function tryAdminMode(req) {
    try { return await requireAdmin(req); } catch (e) { return null; }
  }

  async function listCatalog() {
    return colls.products.find({}, { projection: { _id: 0, sortOrder: 0 } }).sort({ sortOrder: 1 }).toArray();
  }

  async function decrementStockAtomically(items) {
    const decremented = [];
    try {
      for (const l of items) {
        const q = Math.floor(+l.quantity);
        const p = await colls.products.findOne({ id: l.productId });
        if (!p) throw fail('One of the items is no longer available.');
        const hasVar = p.variants && p.variants[l.finish] && p.variants[l.finish].stock != null;
        const filter = { id: l.productId, stock: { $gte: q } };
        const inc = { stock: -q };
        if (hasVar) {
          filter[`variants.${l.finish}.stock`] = { $gte: q };
          inc[`variants.${l.finish}.stock`] = -q;
        }
        const updated = await colls.products.findOneAndUpdate(filter, { $inc: inc }, { returnDocument: 'after' });
        if (!updated) throw fail(p.name + ' is sold out.', 409);
        decremented.push({ productId: l.productId, finish: l.finish, q, hasVar });
      }
    } catch (err) {
      for (const d of decremented) {
        const inc = { stock: d.q };
        if (d.hasVar) inc[`variants.${d.finish}.stock`] = d.q;
        await colls.products.updateOne({ id: d.productId }, { $inc: inc });
      }
      throw err;
    }
  }

  async function restoreStockIdempotently(orderId) {
    const claimed = await colls.orders.findOneAndUpdate(
      { id: orderId, stockRestored: { $ne: true } },
      { $set: { stockRestored: true } },
      { returnDocument: 'before' }
    );
    if (!claimed || !Array.isArray(claimed.items)) return;
    for (const l of claimed.items) {
      const q = Math.floor(+l.quantity);
      const p = await colls.products.findOne({ id: l.productId });
      if (!p) continue;
      const inc = { stock: q };
      if (p.variants && p.variants[l.finish] && p.variants[l.finish].stock != null) {
        inc[`variants.${l.finish}.stock`] = q;
      }
      await colls.products.updateOne({ id: l.productId }, { $inc: inc });
    }
  }

  async function markOrderPaid(orderId, meta = {}) {
    const now = new Date().toISOString();
    const order = await colls.orders.findOneAndUpdate(
      { id: orderId, status: { $ne: 'paid' } },
      {
        $set: {
          status: 'paid',
          paidAt: now,
          ...(meta.provider ? { paymentProvider: meta.provider } : {}),
          ...(meta.paymentId ? { paymentId: meta.paymentId } : {}),
          ...(meta.paymentMethod ? { paymentMethod: meta.paymentMethod } : {})
        }
      },
      { returnDocument: 'after' }
    );
    if (order) {
      if (order.stockRestored) {
        try {
          await decrementStockAtomically(order.items);
          await colls.orders.updateOne({ id: orderId }, { $set: { stockRestored: false } });
        } catch (err) {}
      }
      listCatalog().then(catalog => sendOrderConfirmationOnce(orderId, { catalog })).catch(() => {});
    }
    return order;
  }

  function requestOrigin(req) {
    const rawHost = (req && req.headers && (req.headers['x-forwarded-host'] || req.headers.host)) || '';
    const host = String(rawHost).split(',')[0].trim();
    if (!host) return '';
    const rawProto = req.headers['x-forwarded-proto'] || (req.socket && req.socket.encrypted ? 'https' : 'http');
    const proto = String(rawProto).split(',')[0].trim();
    return `${proto}://${host}`;
  }

  function publicEmailDelivery(ed, fallbackTo = '') {
    if (!ed) return { status: 'pending', sent: false, configured: isEmailConfigured(), provider: null, to: fallbackTo };
    return {
      status: ed.status || (ed.sent ? 'sent' : 'pending'),
      sent: Boolean(ed.sent),
      queued: Boolean(ed.sending && !ed.sent),
      configured: ed.configured != null ? Boolean(ed.configured) : isEmailConfigured(),
      provider: ed.provider || null,
      to: ed.to || fallbackTo,
      sentAt: ed.sentAt || null,
      ...(ed.deduplicated ? { deduplicated: true } : {})
    };
  }

  async function sendOrderConfirmationOnce(orderId, opts = {}, timeoutMs = 6000) {
    const now = new Date().toISOString();
    const claimed = await colls.orders.findOneAndUpdate(
      {
        id: orderId,
        'emailDelivery.sent': { $ne: true },
        'emailDelivery.sending': { $ne: true }
      },
      {
        $set: {
          'emailDelivery.status': 'sending',
          'emailDelivery.sending': true,
          'emailDelivery.lastAttemptAt': now
        },
        $inc: { 'emailDelivery.attempts': 1 }
      },
      { returnDocument: 'after', projection: { _id: 0 } }
    );

    if (!claimed) {
      const existing = await colls.orders.findOne({ id: orderId }, { projection: { _id: 0, email: 1, emailDelivery: 1 } });
      return { ...publicEmailDelivery(existing && existing.emailDelivery, existing && existing.email), deduplicated: true };
    }

    const attempts = (claimed.emailDelivery && claimed.emailDelivery.attempts) || 1;
    if (!isEmailConfigured()) {
      const state = {
        status: 'not_configured',
        sent: false,
        sending: false,
        configured: false,
        provider: null,
        to: claimed.email,
        attempts,
        sentAt: null,
        lastAttemptAt: now
      };
      await colls.orders.updateOne({ id: orderId }, { $set: { emailDelivery: state } });
      return publicEmailDelivery(state);
    }

    const deliveryTask = sendOrderConfirmationEmail(claimed, opts).then(
      async res => {
        const sentAt = new Date().toISOString();
        const state = {
          status: res && res.sent ? 'sent' : 'failed',
          sent: Boolean(res && res.sent),
          sending: false,
          configured: true,
          provider: (res && res.provider) || null,
          to: claimed.email,
          attempts,
          sentAt: res && res.sent ? sentAt : null,
          lastAttemptAt: now
        };
        await colls.orders.updateOne({ id: orderId }, { $set: { emailDelivery: state } }).catch(() => {});
        return publicEmailDelivery(state);
      },
      async err => {
        const state = {
          status: 'failed',
          sent: false,
          sending: false,
          configured: true,
          provider: null,
          to: claimed.email,
          attempts,
          sentAt: null,
          lastAttemptAt: now,
          errorCode: sanitizeEmailError(err)
        };
        await colls.orders.updateOne({ id: orderId }, { $set: { emailDelivery: state } }).catch(() => {});
        return publicEmailDelivery(state);
      }
    );

    return Promise.race([
      deliveryTask,
      new Promise(resolve => setTimeout(() => resolve({
        status: 'queued',
        sent: false,
        queued: true,
        configured: true,
        provider: null,
        to: claimed.email,
        sentAt: null
      }), timeoutMs))
    ]);
  }

  async function deliverEmailSafely(senderFn, order, opts = {}, timeoutMs = 4000) {
    const configured = isEmailConfigured();
    if (!configured) return { status: 'not_configured', sent: false, configured: false, provider: null, to: order.email };
    try {
      const res = await Promise.race([
        senderFn(order, opts),
        new Promise(resolve => setTimeout(() => resolve({ sent: false, queued: true, configured: true, provider: null, to: order.email }), timeoutMs))
      ]);
      return {
        status: res && res.sent ? 'sent' : (res && res.queued ? 'queued' : 'failed'),
        sent: Boolean(res && res.sent),
        queued: Boolean(res && res.queued),
        configured: true,
        provider: (res && res.provider) || null,
        to: order.email
      };
    } catch (err) {
      return { status: 'failed', sent: false, configured: true, provider: null, to: order.email, errorCode: sanitizeEmailError(err) };
    }
  }

  async function markOrderCancelledOrFailed(orderId, status = 'failed') {
    await colls.orders.updateOne({ id: orderId, status: { $ne: 'paid' } }, { $set: { status } });
    await restoreStockIdempotently(orderId);
  }

  return async function api(req, res, url, query) {
    const m = req.method;
    const isWebhook = url.startsWith('/api/webhooks/');

    if (url === '/api/health' && m === 'GET') {
      await db.command({ ping: 1 });
      const emailConfigured = isEmailConfigured();
      return send(res, 200, {
        ok: true,
        db: 'connected',
        database: db.databaseName,
        paymentProvider: detectPaymentProvider(),
        emailConfigured
      });
    }

    /* --- Webhooks & Payment Gateway (before generic rate limiter / JSON body parser) --- */
    if (url === '/api/webhooks/stripe' && m === 'POST') {
      const secret = process.env.STRIPE_WEBHOOK_SECRET;
      if (!secret) throw fail('Stripe webhook secret is not configured.', 500);
      const raw = await readRawBody(req);
      if (!verifyStripeSignature(raw, req.headers['stripe-signature'], secret)) {
        throw fail('Invalid Stripe signature.', 400);
      }
      let ev;
      try { ev = JSON.parse(raw); } catch (e) { throw fail('Invalid JSON webhook payload.'); }
      const obj = (ev && ev.data && ev.data.object) || {};
      const orderId = (obj.metadata && obj.metadata.orderId) || obj.client_reference_id;
      if (orderId) {
        if (ev.type === 'checkout.session.completed' || ev.type === 'checkout.session.async_payment_succeeded') {
          await markOrderPaid(orderId, { provider: 'stripe', paymentId: obj.payment_intent || obj.id });
        } else if (ev.type === 'checkout.session.expired' || ev.type === 'checkout.session.async_payment_failed') {
          await markOrderCancelledOrFailed(orderId, 'failed');
        }
      }
      return send(res, 200, { received: true });
    }

    if (url === '/api/webhooks/razorpay' && m === 'POST') {
      const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
      if (!secret) throw fail('Razorpay webhook secret is not configured.', 500);
      const raw = await readRawBody(req);
      if (!verifyRazorpaySignature(raw, req.headers['x-razorpay-signature'], secret)) {
        throw fail('Invalid Razorpay signature.', 400);
      }
      let ev;
      try { ev = JSON.parse(raw); } catch (e) { throw fail('Invalid JSON webhook payload.'); }
      const payLink = ev && ev.payload && ev.payload.payment_link && ev.payload.payment_link.entity;
      const payment = ev && ev.payload && ev.payload.payment && ev.payload.payment.entity;
      const orderId = (payLink && payLink.reference_id) || (payment && payment.notes && payment.notes.orderId);
      if (orderId) {
        if (ev.event === 'payment_link.paid' || ev.event === 'payment.captured' || ev.event === 'order.paid') {
          await markOrderPaid(orderId, { provider: 'razorpay', paymentId: (payment && payment.id) || (payLink && payLink.id) });
        } else if (ev.event === 'payment_link.expired' || ev.event === 'payment_link.cancelled' || ev.event === 'payment.failed') {
          await markOrderCancelledOrFailed(orderId, 'failed');
        }
      }
      return send(res, 200, { received: true });
    }

    if (url === '/api/pay/session' && m === 'GET') {
      const token = query.get('token');
      const data = verifyDemoPayToken(token);
      if (!data) throw fail('Invalid or expired payment session.', 400);
      const order = await colls.orders.findOne({ id: data.orderId });
      if (!order) return send(res, 404, { message: 'Order not found.' });
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
      return res.end(renderDemoCheckoutHtml(order, token));
    }

    if (url === '/api/pay/complete' && m === 'POST') {
      const raw = await readRawBody(req);
      let body;
      const ct = String((req.headers && req.headers['content-type']) || '').toLowerCase();
      if (ct.includes('application/x-www-form-urlencoded')) {
        const sp = new URLSearchParams(raw);
        body = { token: sp.get('token'), action: sp.get('action'), method: sp.get('method') };
      } else {
        try { body = req.body && typeof req.body === 'object' ? req.body : JSON.parse(raw || '{}'); } catch (e) { throw fail('Invalid payload.'); }
      }
      const data = verifyDemoPayToken(body.token);
      if (!data) throw fail('Invalid or expired payment session.', 400);
      const { successUrl, cancelUrl } = buildReturnUrls(data.returnUrl, data.orderId);
      if (body.action === 'paid') {
        await markOrderPaid(data.orderId, {
          provider: 'demo',
          paymentId: 'demo_' + crypto.randomBytes(4).toString('hex'),
          paymentMethod: String(body.method || 'Online').slice(0, 40)
        });
        res.writeHead(303, { Location: successUrl });
        return res.end();
      }
      await markOrderCancelledOrFailed(data.orderId, 'cancelled');
      res.writeHead(303, { Location: cancelUrl });
      return res.end();
    }

    /* Rate-limit POST / PATCH public & auth endpoints */
    if (!isWebhook && (m === 'POST' || m === 'PATCH')) {
      const scope = url.startsWith('/api/auth/') ? 'auth:' + url : 'write:' + url;
      const limit = url.startsWith('/api/auth/') ? 25 : 35;
      checkRateLimit(req, scope, limit, 60000, res);
    }

    /* --- Auth & Profile --- */
    if (url === '/api/auth/register' && m === 'POST') {
      const b = await readBody(req);
      if (!str(b.name, 80)) throw fail('Please enter your name.');
      if (!EMAIL.test(b.email || '') || b.email.length > 200) throw fail('Please enter a valid email.');
      if (typeof b.password !== 'string' || b.password.length < 8 || b.password.length > 128) throw fail('Password must be at least 8 characters.');
      const em = b.email.trim().toLowerCase();
      const now = new Date().toISOString();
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
        lastLoginAt: now,
        createdAt: now
      };
      try {
        await colls.users.insertOne({ ...u });
      } catch (err) {
        if (err && err.code === 11000) throw fail('An account with that email already exists.', 409);
        throw err;
      }
      const token = signAuthToken(u.id, u.tokenVersion);
      return send(res, 201, { user: publicUser(u), token }, { 'Set-Cookie': sessionCookieHeader(token, 30 * 24 * 3600, req) });
    }

    if (url === '/api/auth/login' && m === 'POST') {
      const b = await readBody(req);
      const em = String(b.email || '').trim().toLowerCase();
      const found = await colls.users.findOne({ email: em });
      if (!found || !found.passwordHash || !verifyPassword(b.password || '', found.passwordHash)) throw fail('Invalid email or password.', 401);
      const now = new Date().toISOString();
      await colls.users.updateOne({ id: found.id }, { $set: { lastLoginAt: now } });
      found.lastLoginAt = now;
      const token = signAuthToken(found.id, found.tokenVersion || 0);
      return send(res, 200, { user: publicUser(found), token }, { 'Set-Cookie': sessionCookieHeader(token, b.remember === false ? -1 : 30 * 24 * 3600, req) });
    }

    if (url === '/api/auth/otp/request' && m === 'POST') {
      const b = await readBody(req);
      if (!EMAIL.test(b.email || '') || b.email.length > 200) throw fail('Please enter a valid email.');
      const em = b.email.trim().toLowerCase();
      const code = String(100000 + crypto.randomInt(900000));
      await colls.otpCodes.updateOne(
        { email: em, purpose: 'otp' },
        { $set: { code, expiresAt: new Date(Date.now() + 10 * 60 * 1000) } },
        { upsert: true }
      );
      const delivery = await sendOtpCodeEmail(em, code).catch(() => ({ sent: false }));
      const expose = shouldExposeDevCode(delivery.sent);
      return send(res, 200, { ok: true, ...(expose ? { devCode: code } : {}), message: 'A 6-digit verification code has been sent to ' + em + '.' });
    }

    if (url === '/api/auth/otp/verify' && m === 'POST') {
      const b = await readBody(req);
      const em = String(b.email || '').trim().toLowerCase();
      const code = String(b.code || '').trim();
      const rec = await colls.otpCodes.findOne({ email: em, purpose: 'otp' });
      if (!rec || rec.expiresAt.getTime() < Date.now() || rec.code !== code) throw fail('Invalid or expired verification code.', 401);
      await colls.otpCodes.deleteOne({ _id: rec._id });
      const now = new Date().toISOString();
      let found = await colls.users.findOne({ email: em });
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
          lastLoginAt: now,
          createdAt: now
        };
        await colls.users.insertOne({ ...found });
      } else {
        await colls.users.updateOne({ id: found.id }, { $set: { lastLoginAt: now } });
        found.lastLoginAt = now;
      }
      const token = signAuthToken(found.id, found.tokenVersion || 0);
      return send(res, 200, { user: publicUser(found), token }, { 'Set-Cookie': sessionCookieHeader(token, 30 * 24 * 3600, req) });
    }

    if (url === '/api/auth/session' && m === 'GET') {
      const u = await authUser(req);
      return send(res, 200, { authenticated: Boolean(u), user: u ? publicUser(u) : null });
    }

    if (url === '/api/auth/logout' && m === 'POST') {
      return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookieHeader('', 0, req) });
    }

    if (url === '/api/auth/logout-all' && m === 'POST') {
      const u = await authUser(req);
      if (!u) return send(res, 401, { message: 'Please sign in first.' });
      const resUp = await colls.users.findOneAndUpdate(
        { id: u.id },
        { $inc: { tokenVersion: 1 } },
        { returnDocument: 'after' }
      );
      const token = signAuthToken(u.id, resUp.tokenVersion || 1);
      return send(res, 200, { ok: true, token }, { 'Set-Cookie': sessionCookieHeader(token, 30 * 24 * 3600, req) });
    }

    if (url.startsWith('/api/auth/oauth/') && m === 'GET') {
      const provider = url.slice('/api/auth/oauth/'.length);
      return send(res, 501, { configured: false, message: 'Configure ' + provider + ' OAuth client credentials in .env to enable social sign-in.' });
    }

    if (url === '/api/auth/forgot' && m === 'POST') {
      const b = await readBody(req);
      if (!EMAIL.test(b.email || '')) throw fail('Please enter a valid email.');
      const em = b.email.trim().toLowerCase();
      const code = String(100000 + crypto.randomInt(900000));
      await colls.otpCodes.updateOne(
        { email: em, purpose: 'reset' },
        { $set: { code, expiresAt: new Date(Date.now() + 15 * 60 * 1000) } },
        { upsert: true }
      );
      const delivery = await sendResetCodeEmail(em, code).catch(() => ({ sent: false }));
      const expose = shouldExposeDevCode(delivery.sent);
      return send(res, 200, { ok: true, ...(expose ? { devCode: code } : {}), message: 'If an account exists for that email, a 6-digit reset code has been sent.' });
    }

    if (url === '/api/auth/reset' && m === 'POST') {
      const b = await readBody(req);
      const em = String(b.email || '').trim().toLowerCase();
      const code = String(b.code || '').trim();
      if (!EMAIL.test(em)) throw fail('Please enter a valid email.');
      if (typeof b.newPassword !== 'string' || b.newPassword.length < 8 || b.newPassword.length > 128) throw fail('Password must be at least 8 characters.');
      const rec = await colls.otpCodes.findOne({ email: em, purpose: 'reset' });
      if (!rec || rec.expiresAt.getTime() < Date.now() || rec.code !== code) throw fail('Invalid or expired reset code.', 400);
      await colls.otpCodes.deleteOne({ _id: rec._id });
      await colls.users.updateOne(
        { email: em },
        { $set: { passwordHash: hashPassword(b.newPassword) }, $inc: { tokenVersion: 1 } }
      );
      return send(res, 200, { ok: true, message: 'Password updated. You can sign in now.' });
    }

    if (url === '/api/auth/me') {
      const u = await authUser(req);
      if (!u) return send(res, 401, { message: 'Please sign in first.' });
      if (m === 'GET') return send(res, 200, { user: publicUser(u) });
      if (m === 'PATCH') {
        const b = await readBody(req);
        const patch = {};
        if (b.name != null) { if (!str(b.name, 80)) throw fail('Invalid name.'); patch.name = b.name.trim(); }
        if (b.email != null) {
          if (!EMAIL.test(b.email || '')) throw fail('Invalid email.');
          const em = b.email.trim().toLowerCase();
          const clash = await colls.users.findOne({ email: em, id: { $ne: u.id } });
          if (clash) throw fail('That email is already in use.', 409);
          patch.email = em;
        }
        if (b.phone != null) patch.phone = String(b.phone).trim().slice(0, 30);
        if (b.shipping && typeof b.shipping === 'object') {
          const s = b.shipping;
          patch.shipping = {
            name: String(s.name || '').trim().slice(0, 200),
            line1: String(s.line1 || '').trim().slice(0, 200),
            city: String(s.city || '').trim().slice(0, 200),
            postalCode: String(s.postalCode || '').trim().slice(0, 40),
            country: COUNTRIES.includes(s.country) ? s.country : COUNTRIES[0]
          };
        }
        if (Array.isArray(b.savedIds)) {
          const catalog = await listCatalog();
          patch.savedIds = b.savedIds.map(String).filter(id => catalog.some(p => p.id === id)).slice(0, 50);
        }
        if (b.bestSpinSeconds != null) {
          patch.bestSpinSeconds = Math.max(u.bestSpinSeconds || 0, Number(b.bestSpinSeconds) || 0);
        }
        const updated = Object.keys(patch).length
          ? await colls.users.findOneAndUpdate({ id: u.id }, { $set: patch }, { returnDocument: 'after' })
          : u;
        return send(res, 200, { user: publicUser(updated) });
      }
    }

    if (url === '/api/auth/password' && m === 'POST') {
      const u = await authUser(req);
      if (!u) return send(res, 401, { message: 'Please sign in first.' });
      const b = await readBody(req);
      if (u.passwordHash && !verifyPassword(b.currentPassword || '', u.passwordHash)) throw fail('Current password is incorrect.', 400);
      if (typeof b.newPassword !== 'string' || b.newPassword.length < 8 || b.newPassword.length > 128) throw fail('New password must be at least 8 characters.');
      await colls.users.updateOne({ id: u.id }, { $set: { passwordHash: hashPassword(b.newPassword) } });
      return send(res, 200, { ok: true });
    }

    if (url === '/api/auth/orders' && m === 'GET') {
      const u = await authUser(req);
      if (!u) return send(res, 401, { message: 'Please sign in first.' });
      const list = await colls.orders
        .find({ $or: [{ userId: u.id }, { email: u.email }] }, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .toArray();
      return send(res, 200, { orders: list });
    }

    /* --- Admin Auth & Portal --- */
    if (url === '/api/admin/session' && m === 'GET') {
      const mode = await tryAdminMode(req);
      return send(res, 200, {
        authorized: Boolean(mode),
        mode,
        secretConfigured: Boolean(process.env.ADMIN_SECRET)
      });
    }

    if (url === '/api/admin/login' && m === 'POST') {
      const b = await readBody(req);
      if (b.secret != null && String(b.secret).trim()) {
        if (!process.env.ADMIN_SECRET) {
          throw fail('ADMIN_SECRET is not set in .env yet. Add ADMIN_SECRET or sign in with an admin account.', 503);
        }
        if (!safeSecretEqual(String(b.secret).trim(), process.env.ADMIN_SECRET)) {
          throw fail('Invalid admin secret.', 401);
        }
        return send(res, 200, { ok: true, mode: 'secret', adminToken: signAdminToken() });
      }
      const em = String(b.email || '').trim().toLowerCase();
      const pw = String(b.password || '');
      if (!em || !pw) throw fail('Enter your admin secret or admin email & password.');
      const found = await colls.users.findOne({ email: em });
      if (!found || !found.passwordHash || !verifyPassword(pw, found.passwordHash)) {
        throw fail('Invalid email or password.', 401);
      }
      if (found.role !== 'admin') {
        throw fail('This account does not have admin privileges.', 403);
      }
      const now = new Date().toISOString();
      await colls.users.updateOne({ id: found.id }, { $set: { lastLoginAt: now } });
      found.lastLoginAt = now;
      const token = signAuthToken(found.id, found.tokenVersion || 0);
      return send(res, 200, { ok: true, mode: 'user', user: publicUser(found), token }, {
        'Set-Cookie': sessionCookieHeader(token, 30 * 24 * 3600, req)
      });
    }

    if (url === '/api/admin/overview' && m === 'GET') {
      await requireAdmin(req);
      const [allOrders, catalog, usersCount, reviews, subsCount, restockCount, openTicketsCount] = await Promise.all([
        colls.orders.find({}, { projection: { _id: 0 } }).toArray(),
        listCatalog(),
        colls.users.countDocuments(),
        colls.reviews.find({}, { projection: { _id: 0, rating: 1 } }).toArray(),
        colls.subscribers.countDocuments(),
        colls.restockAlerts.countDocuments(),
        colls.contactTickets.countDocuments({ status: { $ne: 'resolved' } })
      ]);

      const statusCounts = {};
      ORDER_STATUSES.forEach(st => { statusCounts[st] = 0; });
      let revenue = 0, activeOrders = 0, emailSent = 0, emailFailed = 0, emailPending = 0;
      const prodStats = new Map();
      const dayBuckets = new Map();
      for (let i = 6; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        const key = d.toISOString().slice(0, 10);
        dayBuckets.set(key, {
          date: key,
          label: d.toLocaleDateString('en-US', { weekday: 'short' }),
          orders: 0,
          revenue: 0
        });
      }

      for (const o of allOrders) {
        const st = o.status || 'received';
        statusCounts[st] = (statusCounts[st] || 0) + 1;
        const ed = o.emailDelivery;
        if (ed && ed.sent) emailSent++;
        else if (ed && ed.status === 'failed') emailFailed++;
        else emailPending++;

        if (!['cancelled', 'failed'].includes(st)) {
          activeOrders++;
          const totObj = o.totals || {};
          const rate = totObj.rate || 1;
          const inrAmt = rate > 0 ? (Number(totObj.t || 0) / rate) : Number(totObj.t || 0);
          revenue += inrAmt;
          const dayKey = String(o.createdAt || '').slice(0, 10);
          if (dayBuckets.has(dayKey)) {
            const bkt = dayBuckets.get(dayKey);
            bkt.orders += 1;
            bkt.revenue = Math.round((bkt.revenue + inrAmt) * 100) / 100;
          }
          for (const l of (o.items || [])) {
            const prev = prodStats.get(l.productId) || { productId: l.productId, units: 0 };
            prev.units += Math.max(1, Math.floor(Number(l.quantity || 1)));
            prodStats.set(l.productId, prev);
          }
        }
      }

      const catMap = new Map(catalog.map(p => [p.id, p]));
      const topProducts = [...prodStats.values()]
        .map(s => {
          const p = catMap.get(s.productId);
          return {
            productId: s.productId,
            name: (p && p.name) || s.productId,
            units: s.units,
            revenue: Math.round(s.units * ((p && p.price) || 0) * 100) / 100
          };
        })
        .sort((a, b) => b.units - a.units)
        .slice(0, 6);

      let totalStock = 0, lowStockCount = 0, outOfStockCount = 0;
      for (const p of catalog) {
        const st = Number(p.stock || 0);
        totalStock += st;
        if (st === 0) outOfStockCount++;
        else if (st <= 5) lowStockCount++;
      }

      const avgRating = reviews.length
        ? Math.round((reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length) * 10) / 10
        : 0;

      return send(res, 200, {
        kpis: {
          revenue: Math.round(revenue * 100) / 100,
          ordersCount: allOrders.length,
          activeOrders,
          avgOrderValue: activeOrders ? Math.round((revenue / activeOrders) * 100) / 100 : 0,
          customersCount: usersCount,
          productsCount: catalog.length,
          totalStock,
          lowStockCount,
          outOfStockCount,
          reviewsCount: reviews.length,
          avgRating,
          subscribersCount: subsCount,
          restockCount,
          openTicketsCount
        },
        statusCounts,
        dailySeries: [...dayBuckets.values()],
        topProducts,
        emailHealth: { configured: isEmailConfigured(), sent: emailSent, failed: emailFailed, pending: emailPending },
        system: { db: db.databaseName, paymentProvider: detectPaymentProvider(), emailConfigured: isEmailConfigured() }
      });
    }

    if (url === '/api/admin/orders' && m === 'GET') {
      await requireAdmin(req);
      const limit = Math.min(200, Math.max(1, Number(query.get('limit')) || 100));
      const statusFilter = String(query.get('status') || '').trim();
      const q = String(query.get('q') || '').trim().toLowerCase();
      const filter = statusFilter && ORDER_STATUSES.includes(statusFilter) ? { status: statusFilter } : {};
      let orders = await colls.orders.find(filter, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(limit).toArray();
      if (q) {
        orders = orders.filter(o =>
          String(o.id || '').toLowerCase().includes(q)
          || String(o.email || '').toLowerCase().includes(q)
          || String((o.shipping && o.shipping.name) || '').toLowerCase().includes(q)
          || String((o.shipping && o.shipping.city) || '').toLowerCase().includes(q)
          || String((o.tracking && o.tracking.code) || '').toLowerCase().includes(q)
        );
      }
      return send(res, 200, { orders });
    }

    const adminResendMatch = url.match(/^\/api\/admin\/orders\/([\w-]+)\/resend-email$/);
    if (adminResendMatch && m === 'POST') {
      await requireAdmin(req);
      const o = await colls.orders.findOne({ id: adminResendMatch[1] }, { projection: { _id: 0 } });
      if (!o) return send(res, 404, { message: 'Order not found.' });
      const catalog = await listCatalog();
      const delivery = await deliverEmailSafely(sendOrderConfirmationEmail, o, { catalog, baseUrl: requestOrigin(req) });
      const edState = {
        status: delivery.sent ? 'sent' : (delivery.configured ? 'failed' : 'not_configured'),
        sent: Boolean(delivery.sent),
        sending: false,
        configured: Boolean(delivery.configured),
        provider: delivery.provider || null,
        to: o.email,
        attempts: ((o.emailDelivery && o.emailDelivery.attempts) || 0) + 1,
        sentAt: delivery.sent ? new Date().toISOString() : ((o.emailDelivery && o.emailDelivery.sentAt) || null),
        lastAttemptAt: new Date().toISOString()
      };
      await colls.orders.updateOne({ id: o.id }, { $set: { emailDelivery: edState } });
      return send(res, 200, { ok: true, emailDelivery: edState });
    }

    const adminOrdMatch = url.match(/^\/api\/admin\/orders\/([\w-]+)$/);
    if (adminOrdMatch && m === 'PATCH') {
      await requireAdmin(req);
      const b = await readBody(req);
      const patch = {};
      if (b.status != null) {
        if (!ORDER_STATUSES.includes(b.status)) throw fail('Invalid order status.');
        patch.status = b.status;
      }
      if (b.tracking && typeof b.tracking === 'object') {
        const cur = await colls.orders.findOne({ id: adminOrdMatch[1] });
        if (!cur) return send(res, 404, { message: 'Order not found.' });
        patch.tracking = {
          carrier: String(b.tracking.carrier || (cur.tracking && cur.tracking.carrier) || 'Whirl Post').trim().slice(0, 80),
          code: b.tracking.code != null ? (String(b.tracking.code).trim().slice(0, 120) || null) : (cur.tracking && cur.tracking.code) || null,
          estimatedDays: String(b.tracking.estimatedDays || (cur.tracking && cur.tracking.estimatedDays) || '5-7 business days').trim().slice(0, 80)
        };
      }
      if (!Object.keys(patch).length) throw fail('No valid fields to update.');
      patch.updatedAt = new Date().toISOString();
      const updated = await colls.orders.findOneAndUpdate(
        { id: adminOrdMatch[1] },
        { $set: patch },
        { returnDocument: 'after', projection: { _id: 0 } }
      );
      if (!updated) return send(res, 404, { message: 'Order not found.' });
      if (updated.status === 'cancelled') await restoreStockIdempotently(updated.id);
      let emailDelivery = { sent: false, configured: isEmailConfigured(), provider: null, to: updated.email };
      if (patch.status && b.notifyCustomer !== false) {
        const catalog = await listCatalog();
        emailDelivery = await deliverEmailSafely(sendOrderStatusEmail, updated, { catalog, baseUrl: requestOrigin(req) });
      }
      return send(res, 200, { order: updated, emailDelivery });
    }

    if (adminOrdMatch && m === 'DELETE') {
      await requireAdmin(req);
      const cur = await colls.orders.findOne({ id: adminOrdMatch[1] });
      if (!cur) return send(res, 404, { message: 'Order not found.' });
      if (!cur.stockRestored) await restoreStockIdempotently(cur.id);
      await colls.orders.deleteOne({ id: cur.id });
      return send(res, 200, { ok: true, id: cur.id });
    }

    if (url === '/api/admin/products' && m === 'GET') {
      await requireAdmin(req);
      const [catalog, stats] = await Promise.all([
        listCatalog(),
        colls.reviews.aggregate([
          { $group: { _id: '$productId', count: { $sum: 1 }, avg: { $avg: '$rating' } } }
        ]).toArray()
      ]);
      const statMap = new Map(stats.map(s => [s._id, s]));
      return send(res, 200, {
        products: catalog.map(p => {
          const st = statMap.get(p.id);
          return { ...p, rating: st ? Math.round(st.avg * 10) / 10 : null, reviewCount: st ? st.count : 0 };
        })
      });
    }

    if (url === '/api/admin/products' && m === 'POST') {
      await requireAdmin(req);
      const b = await readBody(req);
      const id = String(b.id || '').trim().toLowerCase();
      if (!/^[a-z0-9-]{2,40}$/.test(id)) throw fail('Product ID must be 2–40 lowercase letters, numbers, or hyphens.');
      if (!str(b.name, 80)) throw fail('Product name is required.');
      const price = Math.round(Number(b.price) * 100) / 100;
      const stock = Math.floor(Number(b.stock));
      if (!(price > 0 && price <= 100000)) throw fail('Price must be between 1 and 100000.');
      if (!(stock >= 0 && stock <= 100000)) throw fail('Stock must be 0 or higher.');
      const count = await colls.products.countDocuments();
      const doc = {
        id,
        sku: String(b.sku || ('WH-' + id.toUpperCase())).trim().slice(0, 40),
        name: b.name.trim(),
        arms: Math.min(8, Math.max(2, Math.floor(Number(b.arms) || 3))),
        shape: ['lobe', 'star', 'disc', 'petal', 'blade', 'ring', 'gear', 'ballarm', 'crescent', 'wedge', 'rotor', 'cog', 'keychain', 'kc_lobe', 'kc_star', 'kc_crescent', 'kc_gear'].includes(b.shape) ? b.shape : 'lobe',
        defaultFinish: b.defaultFinish || null,
        material: String(b.material || 'Aluminum').trim().slice(0, 60),
        price,
        friction: Math.min(2, Math.max(0.1, Number(b.friction) || 0.55)),
        weight: String(b.weight || '45 g').trim().slice(0, 30),
        bearing: String(b.bearing || 'R188').trim().slice(0, 30),
        tagline: String(b.tagline || 'Precision balanced pocket spinner.').trim().slice(0, 240),
        image: String(b.image || 'images/products/halo.jpg').trim().slice(0, 240),
        stock,
        isNew: Boolean(b.isNew),
        sortOrder: count
      };
      try {
        await colls.products.insertOne(doc);
      } catch (err) {
        if (err && err.code === 11000) throw fail('A product with that ID already exists.', 409);
        throw err;
      }
      const { sortOrder, _id, ...clean } = doc;
      return send(res, 201, { product: clean });
    }

    const adminProdMatch = url.match(/^\/api\/admin\/products\/([a-z0-9-]+)$/);
    if (adminProdMatch && m === 'PATCH') {
      await requireAdmin(req);
      const b = await readBody(req);
      const patch = {};
      if (b.name != null) { if (!str(b.name, 80)) throw fail('Invalid product name.'); patch.name = b.name.trim(); }
      if (b.price != null) {
        const pr = Math.round(Number(b.price) * 100) / 100;
        if (!(pr > 0 && pr <= 100000)) throw fail('Invalid price.');
        patch.price = pr;
      }
      if (b.stock != null) {
        const st = Math.floor(Number(b.stock));
        if (!(st >= 0 && st <= 100000) || Number.isNaN(st)) throw fail('Invalid stock.');
        patch.stock = st;
      }
      if (b.tagline != null) patch.tagline = String(b.tagline).trim().slice(0, 240);
      if (b.material != null) patch.material = String(b.material).trim().slice(0, 60);
      if (b.bearing != null) patch.bearing = String(b.bearing).trim().slice(0, 30);
      if (b.weight != null) patch.weight = String(b.weight).trim().slice(0, 30);
      if (b.isNew != null) patch.isNew = Boolean(b.isNew);
      if (b.variants && typeof b.variants === 'object') {
        const cur = await colls.products.findOne({ id: adminProdMatch[1] });
        if (!cur) return send(res, 404, { message: 'Product not found.' });
        const nextVars = { ...(cur.variants || {}) };
        for (const [fin, vObj] of Object.entries(b.variants)) {
          if (vObj && typeof vObj === 'object' && vObj.stock != null) {
            const vs = Math.floor(Number(vObj.stock));
            if (vs >= 0 && vs <= 100000) nextVars[fin] = { ...(nextVars[fin] || {}), stock: vs };
          }
        }
        patch.variants = nextVars;
      }
      if (!Object.keys(patch).length) throw fail('No valid product fields to update.');
      const updated = await colls.products.findOneAndUpdate(
        { id: adminProdMatch[1] },
        { $set: patch },
        { returnDocument: 'after', projection: { _id: 0, sortOrder: 0 } }
      );
      if (!updated) return send(res, 404, { message: 'Product not found.' });
      return send(res, 200, { product: updated });
    }

    if (adminProdMatch && m === 'DELETE') {
      await requireAdmin(req);
      const del = await colls.products.deleteOne({ id: adminProdMatch[1] });
      if (!del.deletedCount) return send(res, 404, { message: 'Product not found.' });
      return send(res, 200, { ok: true, id: adminProdMatch[1] });
    }

    if (url === '/api/admin/users' && m === 'GET') {
      await requireAdmin(req);
      const [usersList, ordersList] = await Promise.all([
        colls.users.find({}, { projection: { _id: 0, passwordHash: 0 } }).sort({ createdAt: -1 }).limit(300).toArray(),
        colls.orders.find({}, { projection: { _id: 0, userId: 1, email: 1, status: 1, totals: 1 } }).toArray()
      ]);
      const byUid = new Map(), byEmail = new Map();
      for (const o of ordersList) {
        const amt = !['cancelled', 'failed'].includes(o.status) ? Number((o.totals && o.totals.t) || 0) / ((o.totals && o.totals.rate) || 1) : 0;
        if (o.userId) {
          const prev = byUid.get(o.userId) || { count: 0, spent: 0 };
          prev.count++; prev.spent += amt;
          byUid.set(o.userId, prev);
        }
        if (o.email) {
          const em = o.email.toLowerCase();
          const prev = byEmail.get(em) || { count: 0, spent: 0 };
          prev.count++; prev.spent += amt;
          byEmail.set(em, prev);
        }
      }
      return send(res, 200, {
        users: usersList.map(u => {
          const st = byUid.get(u.id) || byEmail.get((u.email || '').toLowerCase()) || { count: 0, spent: 0 };
          return { ...publicUser(u), orderCount: st.count, totalSpent: Math.round(st.spent * 100) / 100 };
        })
      });
    }

    const adminUserMatch = url.match(/^\/api\/admin\/users\/([\w-]+)$/);
    if (adminUserMatch && m === 'PATCH') {
      await requireAdmin(req);
      const b = await readBody(req);
      const patch = {};
      if (b.role != null) {
        if (!['customer', 'admin'].includes(b.role)) throw fail('Role must be customer or admin.');
        if (b.role === 'customer' && !process.env.ADMIN_SECRET) {
          const adminCount = await colls.users.countDocuments({ role: 'admin', id: { $ne: adminUserMatch[1] } });
          if (adminCount === 0) throw fail('Cannot remove the last admin when ADMIN_SECRET is not set.', 409);
        }
        patch.role = b.role;
      }
      if (b.name != null) { if (!str(b.name, 80)) throw fail('Invalid name.'); patch.name = b.name.trim(); }
      if (!Object.keys(patch).length) throw fail('No valid user fields to update.');
      const updated = await colls.users.findOneAndUpdate(
        { id: adminUserMatch[1] },
        { $set: patch },
        { returnDocument: 'after', projection: { _id: 0, passwordHash: 0 } }
      );
      if (!updated) return send(res, 404, { message: 'User not found.' });
      return send(res, 200, { user: publicUser(updated) });
    }

    if (url === '/api/admin/reviews' && m === 'GET') {
      await requireAdmin(req);
      const reviews = await colls.reviews.find({}, { projection: { _id: 0, createdDate: 0 } }).sort({ createdAt: -1 }).limit(200).toArray();
      return send(res, 200, { reviews });
    }

    const adminRevMatch = url.match(/^\/api\/admin\/reviews\/([\w-]+)$/);
    if (adminRevMatch && m === 'DELETE') {
      await requireAdmin(req);
      const del = await colls.reviews.deleteOne({ id: adminRevMatch[1] });
      if (!del.deletedCount) return send(res, 404, { message: 'Review not found.' });
      return send(res, 200, { ok: true, id: adminRevMatch[1] });
    }

    if (url === '/api/admin/inbox' && m === 'GET') {
      await requireAdmin(req);
      const [tickets, restockAlerts, subscribers] = await Promise.all([
        colls.contactTickets.find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(200).toArray(),
        colls.restockAlerts.find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(200).toArray(),
        colls.subscribers.find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(300).toArray()
      ]);
      return send(res, 200, { tickets, restockAlerts, subscribers });
    }

    const adminTicketMatch = url.match(/^\/api\/admin\/tickets\/([\w-]+)$/);
    if (adminTicketMatch && m === 'PATCH') {
      await requireAdmin(req);
      const b = await readBody(req);
      const status = b.status === 'resolved' ? 'resolved' : 'open';
      const updated = await colls.contactTickets.findOneAndUpdate(
        { ticketId: adminTicketMatch[1] },
        { $set: { status, updatedAt: new Date().toISOString() } },
        { returnDocument: 'after', projection: { _id: 0 } }
      );
      if (!updated) return send(res, 404, { message: 'Ticket not found.' });
      return send(res, 200, { ticket: updated });
    }

    const adminSubMatch = url.match(/^\/api\/admin\/subscribers\/(.+)$/);
    if (adminSubMatch && m === 'DELETE') {
      await requireAdmin(req);
      const em = decodeURIComponent(adminSubMatch[1]).trim().toLowerCase();
      await colls.subscribers.deleteOne({ email: em });
      return send(res, 200, { ok: true, email: em });
    }

    /* --- Storefront --- */
    if (url === '/api/products' && m === 'GET') {
      const [catalog, stats] = await Promise.all([
        listCatalog(),
        colls.reviews.aggregate([
          { $group: { _id: '$productId', count: { $sum: 1 }, avg: { $avg: '$rating' } } }
        ]).toArray()
      ]);
      const statMap = new Map(stats.map(s => [s._id, s]));
      const out = catalog.map(p => {
        const st = statMap.get(p.id);
        return {
          ...p,
          rating: st ? Math.round(st.avg * 10) / 10 : null,
          reviewCount: st ? st.count : 0
        };
      });
      return send(res, 200, { products: out });
    }

    const revMatch = url.match(/^\/api\/products\/([a-z0-9-]+)\/reviews$/);
    if (revMatch) {
      const p = await colls.products.findOne({ id: revMatch[1] });
      if (!p) return send(res, 404, { message: 'Product not found.' });
      if (m === 'GET') {
        const revs = await colls.reviews.find({ productId: p.id }, { projection: { _id: 0, productId: 0, createdDate: 0 } }).sort({ createdAt: -1 }).limit(50).toArray();
        const avg = revs.length ? Math.round((revs.reduce((s, r) => s + r.rating, 0) / revs.length) * 10) / 10 : 0;
        return send(res, 200, { reviews: revs, averageRating: avg, count: revs.length });
      }
      if (m === 'POST') {
        const [b, u] = await Promise.all([readBody(req), authUser(req)]);
        if (!str(b.name, 60) || !str(b.comment, 400)) throw fail('Please enter your name and a short review.');
        const rating = Math.round(+b.rating);
        if (!(rating >= 1 && rating <= 5)) throw fail('Rating must be between 1 and 5.');
        let verified = false;
        if (u) {
          const prior = await colls.orders.findOne({
            status: { $nin: ['cancelled', 'failed'] },
            'items.productId': p.id,
            $or: [{ userId: u.id }, { email: u.email }]
          });
          verified = Boolean(prior);
        }
        const createdAt = new Date().toISOString();
        const rev = {
          id: 'rev-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
          name: esc(b.name.trim()),
          rating,
          comment: esc(b.comment.trim()),
          verified,
          createdAt
        };
        await colls.reviews.insertOne({ ...rev, productId: p.id, ...(u ? { userId: u.id } : {}), createdDate: new Date(createdAt) });
        const [agg] = await colls.reviews.aggregate([
          { $match: { productId: p.id } },
          { $group: { _id: '$productId', count: { $sum: 1 }, avg: { $avg: '$rating' } } }
        ]).toArray();
        return send(res, 201, { review: rev, averageRating: agg ? Math.round(agg.avg * 10) / 10 : rating, count: agg ? agg.count : 1 });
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
      const catalog = await listCatalog();
      return send(res, 200, computePricing(b, catalog, false));
    }

    if (url === '/api/orders' && m === 'POST') {
      const b = await readBody(req);
      const [catalog, u] = await Promise.all([listCatalog(), authUser(req)]);
      const registeredEmail = u && u.email ? u.email.trim().toLowerCase() : null;
      const orderInput = registeredEmail ? { ...b, email: registeredEmail } : b;
      const s = validateOrderInput(orderInput);
      const totals = computePricing(b, catalog, true);
      if (totals.promoError) throw fail(totals.promoError);

      await decrementStockAtomically(b.items);

      const envProvider = detectPaymentProvider();
      const provider = envProvider !== 'none' ? envProvider : (b.paymentMode === 'online' ? 'demo' : 'none');
      const initialStatus = provider !== 'none' ? 'pending_payment' : 'received';
      const resolvedEmail = registeredEmail || b.email.trim().toLowerCase();

      let inserted = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        const id = 'WH-' + (10000 + crypto.randomInt(90000));
        const order = {
          id,
          userId: u ? u.id : null,
          status: initialStatus,
          paymentMode: b.paymentMode === 'online' ? 'online' : 'cod',
          stockRestored: false,
          createdAt: new Date().toISOString(),
          email: resolvedEmail,
          emailDelivery: {
            status: 'pending',
            sent: false,
            sending: false,
            attempts: 0,
            configured: isEmailConfigured(),
            provider: null,
            to: resolvedEmail,
            sentAt: null,
            lastAttemptAt: null
          },
          items: b.items,
          shipping: s,
          delivery: b.delivery,
          gift: b.gift || null,
          promoCode: totals.promoCode,
          totals,
          tracking: {
            carrier: 'Whirl Post',
            code: null,
            estimatedDays: b.delivery === 'express' ? '2-3 business days' : '5-7 business days'
          }
        };
        try {
          await colls.orders.insertOne({ ...order });
          inserted = order;
          break;
        } catch (err) {
          if (err && err.code === 11000) continue;
          throw err;
        }
      }
      if (!inserted) throw fail('Could not generate order ID. Please retry.', 500);

      if (provider !== 'none') {
        try {
          const session = await createHostedCheckout(provider, inserted, b.returnUrl, req);
          await colls.orders.updateOne({ id: inserted.id }, { $set: { paymentProvider: session.provider, paymentSessionId: session.sessionId } });
          return send(res, 201, {
            id: inserted.id,
            email: inserted.email,
            status: inserted.status,
            totals: inserted.totals,
            tracking: inserted.tracking,
            emailDelivery: publicEmailDelivery(inserted.emailDelivery),
            paymentUrl: session.paymentUrl
          });
        } catch (err) {
          await markOrderCancelledOrFailed(inserted.id, 'failed');
          throw err;
        }
      }

      const emailDelivery = await sendOrderConfirmationOnce(inserted.id, { catalog, baseUrl: requestOrigin(req) });
      return send(res, 201, {
        id: inserted.id,
        email: inserted.email,
        status: inserted.status,
        totals: inserted.totals,
        tracking: inserted.tracking,
        emailDelivery
      });
    }

    const retryMatch = url.match(/^\/api\/orders\/([\w-]+)\/retry$/);
    if (retryMatch && m === 'POST') {
      const b = await readBody(req);
      const o = await colls.orders.findOne({ id: retryMatch[1] });
      if (!o) return send(res, 404, { message: 'Order not found.' });
      if (o.status === 'paid') throw fail('This order is already paid.', 409);

      if (o.stockRestored) {
        await decrementStockAtomically(o.items);
        await colls.orders.updateOne({ id: o.id }, { $set: { stockRestored: false } });
      }

      const envProvider = detectPaymentProvider();
      const provider = envProvider !== 'none' ? envProvider : (o.paymentMode === 'online' ? 'demo' : 'none');
      if (provider !== 'none') {
        const session = await createHostedCheckout(provider, o, b.returnUrl, req);
        await colls.orders.updateOne({ id: o.id }, {
          $set: { status: 'pending_payment', paymentProvider: session.provider, paymentSessionId: session.sessionId }
        });
        return send(res, 200, { id: o.id, status: 'pending_payment', paymentUrl: session.paymentUrl });
      }

      if (o.status === 'cancelled' || o.status === 'failed' || o.status === 'pending_payment') {
        await colls.orders.updateOne({ id: o.id }, { $set: { status: 'received' } });
        o.status = 'received';
      }
      const emailDelivery = await sendOrderConfirmationOnce(o.id, { catalog: await listCatalog(), baseUrl: requestOrigin(req) });
      return send(res, 200, { id: o.id, status: o.status, emailDelivery });
    }

    const cancelMatch = url.match(/^\/api\/orders\/([\w-]+)\/cancel$/);
    if (cancelMatch && m === 'POST') {
      const [b, u] = await Promise.all([readBody(req), authUser(req)]);
      const o = await colls.orders.findOne({ id: cancelMatch[1] });
      if (!o) return send(res, 404, { message: 'Order not found.' });
      const ownsOrder = u && (o.userId === u.id || (o.email && u.email && o.email.toLowerCase() === u.email.toLowerCase()));
      const emailMatches = b && b.email && o.email && o.email.toLowerCase() === String(b.email).trim().toLowerCase();
      if (!ownsOrder && !emailMatches) throw fail('Please verify your order email to cancel.', 403);
      if (o.status === 'cancelled') return send(res, 200, { id: o.id, status: 'cancelled' });
      if (['shipped', 'delivered'].includes(o.status)) throw fail('Cannot cancel an order that has already shipped.', 409);

      const updated = await colls.orders.findOneAndUpdate(
        { id: o.id },
        { $set: { status: 'cancelled', cancelledAt: new Date().toISOString() } },
        { returnDocument: 'after', projection: { _id: 0 } }
      );
      await restoreStockIdempotently(o.id);
      if (isEmailConfigured()) {
        listCatalog().then(catalog => deliverEmailSafely(sendOrderStatusEmail, updated, { catalog, baseUrl: requestOrigin(req) })).catch(() => {});
      }
      return send(res, 200, { id: o.id, status: 'cancelled' });
    }

    const g = url.match(/^\/api\/orders\/([\w-]+)$/);
    if (g && m === 'GET') {
      const o = await colls.orders.findOne({ id: g[1] }, { projection: { _id: 0 } });
      if (!o) return send(res, 404, { message: 'Order not found.' });
      const em = query.get('email');
      if (em && o.email.toLowerCase() !== em.trim().toLowerCase()) return send(res, 404, { message: 'Order not found for that email.' });
      return send(res, 200, o);
    }

    if (url === '/api/notify' && m === 'POST') {
      const b = await readBody(req);
      if (!EMAIL.test(b.email || '')) throw fail('Please enter a valid email.');
      const prod = await colls.products.findOne({ id: b.productId });
      if (!prod) throw fail('Unknown product.');
      const doc = { productId: b.productId, finish: b.finish || null, email: b.email.trim().toLowerCase() };
      await colls.restockAlerts.updateOne(doc, { $setOnInsert: { ...doc, createdAt: new Date().toISOString() } }, { upsert: true });
      return send(res, 201, { ok: true });
    }

    if (url === '/api/contact' && m === 'POST') {
      const b = await readBody(req);
      if (!str(b.name, 80) || !EMAIL.test(b.email || '') || !str(b.message, 1500)) throw fail('Please fill out your name, a valid email, and a message.');
      const ticketId = 'TK-' + (10000 + crypto.randomInt(90000));
      await colls.contactTickets.insertOne({
        ticketId,
        name: b.name.trim(),
        email: b.email.trim(),
        orderId: b.orderId || null,
        topic: b.topic || 'General',
        message: b.message.trim(),
        createdAt: new Date().toISOString()
      });
      return send(res, 201, { ok: true, ticketId });
    }

    if (url === '/api/newsletter' && m === 'POST') {
      const b = await readBody(req);
      if (!EMAIL.test(b.email || '')) throw fail('Please enter a valid email.');
      const em = b.email.trim().toLowerCase();
      await colls.subscribers.updateOne({ email: em }, { $setOnInsert: { email: em, createdAt: new Date().toISOString() } }, { upsert: true });
      return send(res, 201, { ok: true });
    }

    send(res, 404, { message: 'Not found.' });
  };
}

function startHttpServer(apiHandler, port = PORT) {
  return new Promise(resolve => {
    const server = http.createServer(async (req, res) => {
      const u = new URL(req.url, 'http://localhost');
      const url = decodeURIComponent(u.pathname);
      if (url.startsWith('/api/') && applyCors(req, res)) return;
      try {
        if (url.startsWith('/api/')) return await apiHandler(req, res, url, u.searchParams);
        serveStatic(ROOT, req, res, url);
      } catch (e) {
        send(res, e.status || 500, { message: e.status ? e.message : 'Server error.' });
      }
    }).listen(port, () => resolve(server));
  });
}

async function getServerlessHandler() {
  if (!globalThis.__whirlAtlasPromise) {
    globalThis.__whirlAtlasPromise = (async () => {
      const uri = process.env.MONGODB_URI;
      const dbName = process.env.MONGODB_DB || 'whirl';
      if (!uri) throw fail('Server database is not configured.', 500);
      const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 10 });
      await client.connect();
      const store = await initDatabase(client, dbName);
      return { client, api: createApiHandler(store) };
    })().catch(err => {
      globalThis.__whirlAtlasPromise = null;
      throw err;
    });
  }
  const res = await globalThis.__whirlAtlasPromise;
  return res.api;
}

async function closeServerlessClient() {
  const p = globalThis.__whirlAtlasPromise;
  globalThis.__whirlAtlasPromise = null;
  if (!p) return;
  try {
    const res = await p;
    if (res && res.client) await res.client.close();
  } catch (e) {}
}

async function main() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || 'whirl';
  if (!uri) {
    console.error('Missing MONGODB_URI. Add it to .env (see .env.example) or set it in the environment.');
    process.exit(1);
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  const store = await initDatabase(client, dbName);
  const apiHandler = createApiHandler(store);
  const server = await startHttpServer(apiHandler, PORT);
  console.log(`Whirl running at http://localhost:${PORT} (MongoDB Atlas connected: ${dbName})`);

  const shutdown = async () => {
    try { server.close(); } catch (e) {}
    try { await client.close(); } catch (e) {}
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (require.main === module) {
  main().catch(err => {
    console.error('Failed to start Whirl server:', err.message);
    process.exit(1);
  });
}

module.exports = { initDatabase, createApiHandler, startHttpServer, getServerlessHandler, closeServerlessClient };
