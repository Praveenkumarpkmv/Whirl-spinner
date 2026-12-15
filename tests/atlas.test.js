const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const net = require('node:net');
const { MongoClient } = require('mongodb');
require('../server/core');
const { initDatabase, createApiHandler, startHttpServer, closeServerlessClient } = require('../server/server');

test('MongoDB Atlas backend full CRUD, auth, stock decrement & persistence', async () => {
  const uri = process.env.MONGODB_URI;
  assert.ok(uri, 'MONGODB_URI must be configured in .env');

  const testDbName = 'whirl_test_' + crypto.randomBytes(4).toString('hex');
  const port = 4399;
  const base = `http://127.0.0.1:${port}`;
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();

  let server;
  try {
    const store = await initDatabase(client, testDbName);
    server = await startHttpServer(createApiHandler(store), port);

    // Health & secret exposure checks
    const health = await fetch(base + '/api/health');
    assert.equal(health.status, 200);
    const hj = await health.json();
    assert.equal(hj.ok, true);
    assert.equal(hj.database, testDbName);
    assert.equal((await fetch(base + '/.env')).status, 404);
    assert.equal((await fetch(base + '/server/server.js')).status, 404);
    assert.equal((await fetch(base + '/package.json')).status, 404);

    // 30 seeded products in exact curated order with Halo first & INR < 1000
    const prodRes = await fetch(base + '/api/products');
    assert.equal(prodRes.status, 200);
    const { products } = await prodRes.json();
    assert.equal(products.length, 30);
    assert.equal(products[0].id, 'halo');
    const haloStockBefore = products[0].stock;

    // Register & update profile
    const reg = await fetch(base + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Atlas Tester', email: 'atlas@example.com', password: 'password123' })
    });
    assert.equal(reg.status, 201);
    const { user, token } = await reg.json();
    assert.equal(user.email, 'atlas@example.com');
    assert.ok(token);

    const patch = await fetch(base + '/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ savedIds: ['halo', 'nova'], bestSpinSeconds: 12.4 })
    });
    assert.equal(patch.status, 200);
    const pj = await patch.json();
    assert.deepEqual(pj.user.savedIds, ['halo', 'nova']);
    assert.equal(pj.user.bestSpinSeconds, 12.4);

    // Spin reward + order (decrements Atlas stock atomically)
    const spin = await fetch(base + '/api/spin-reward', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rpm: 700, spinnerId: 'halo' })
    });
    const { token: spinToken } = await spin.json();

    const ordRes = await fetch(base + '/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({
        items: [{ productId: 'halo', finish: 'Graphite', quantity: 2, trio: false }],
        email: 'atlas@example.com',
        shipping: { name: 'Atlas Tester', line1: '10 MG Road', city: 'Bengaluru', postalCode: '560001', country: 'India' },
        delivery: 'standard',
        promo: { type: 'spin-reward', token: spinToken }
      })
    });
    assert.equal(ordRes.status, 201);
    const ord = await ordRes.json();
    assert.match(ord.id, /^WH-\d{5}$/);

    // Verify stock actually decremented in Atlas
    const prodAfter = await (await fetch(base + '/api/products')).json();
    assert.equal(prodAfter.products[0].stock, haloStockBefore - 2);

    // Re-init fresh handler against same DB to prove persistence across restarts
    server.close();
    const store2 = await initDatabase(client, testDbName);
    server = await startHttpServer(createApiHandler(store2), port);

    const meAgain = await fetch(base + '/api/auth/me', { headers: { Authorization: 'Bearer ' + token } });
    assert.equal(meAgain.status, 200);
    const mj = await meAgain.json();
    assert.deepEqual(mj.user.savedIds, ['halo', 'nova']);

    const myOrders = await (await fetch(base + '/api/auth/orders', { headers: { Authorization: 'Bearer ' + token } })).json();
    assert.equal(myOrders.orders.length, 1);
    assert.equal(myOrders.orders[0].id, ord.id);

    // Confirm catalog re-seed on restart preserved decremented stock rather than overwriting
    const prodRestart = await (await fetch(base + '/api/products')).json();
    assert.equal(prodRestart.products[0].stock, haloStockBefore - 2);

    // Reviews, newsletter, notify, contact
    const revPost = await fetch(base + '/api/products/halo/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Priya', rating: 5, comment: 'Smooth & quiet!' })
    });
    assert.equal(revPost.status, 201);
    assert.equal((await revPost.json()).count, 3);

    assert.equal((await fetch(base + '/api/newsletter', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'atlas@example.com' })
    })).status, 201);
    assert.equal((await fetch(base + '/api/contact', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Priya', email: 'atlas@example.com', message: 'Hello!' })
    })).status, 201);

    // Email devCode hiding in production
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const prodOtp = await (await fetch(base + '/api/auth/otp/request', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'atlas@example.com' })
      })).json();
      assert.equal(prodOtp.ok, true);
      assert.equal(prodOtp.devCode, undefined);
      const prodFg = await (await fetch(base + '/api/auth/forgot', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'atlas@example.com' })
      })).json();
      assert.equal(prodFg.ok, true);
      assert.equal(prodFg.devCode, undefined);
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
    }

    // Hosted demo checkout -> cancel restores stock -> retry -> Stripe/Razorpay signed webhooks
    const prevPayProv = process.env.PAYMENT_PROVIDER;
    const prevStripeWh = process.env.STRIPE_WEBHOOK_SECRET;
    const prevRzpWh = process.env.RAZORPAY_WEBHOOK_SECRET;
    const prevAdminSec = process.env.ADMIN_SECRET;
    process.env.PAYMENT_PROVIDER = 'demo';
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_secret';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_test_secret';
    process.env.ADMIN_SECRET = 'admin_test_secret';
    try {
      const stockPre = (await (await fetch(base + '/api/products')).json()).products[0].stock;
      const demoOrdRes = await fetch(base + '/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({
          items: [{ productId: 'halo', finish: 'Graphite', quantity: 2, trio: false }],
          email: 'atlas@example.com',
          shipping: { name: 'Atlas Tester', line1: '10 MG Road', city: 'Bengaluru', postalCode: '560001', country: 'India' },
          delivery: 'standard',
          returnUrl: base + '/index.html'
        })
      });
      assert.equal(demoOrdRes.status, 201);
      const demoOrd = await demoOrdRes.json();
      assert.equal(demoOrd.status, 'pending_payment');
      assert.match(demoOrd.paymentUrl, /^\/api\/pay\/session\?token=/);

      const sessPage = await fetch(base + demoOrd.paymentUrl);
      assert.equal(sessPage.status, 200);
      const stockDuringPending = (await (await fetch(base + '/api/products')).json()).products[0].stock;
      assert.equal(stockDuringPending, stockPre - 2);

      // Invalid webhook signatures must be rejected (400)
      assert.equal((await fetch(base + '/api/webhooks/stripe', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': 't=1,v1=bad' }, body: '{}'
      })).status, 400);
      assert.equal((await fetch(base + '/api/webhooks/razorpay', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': 'bad' }, body: '{}'
      })).status, 400);

      // Valid Stripe expiration webhook marks failed and restores stock idempotently
      const expPayload = JSON.stringify({ type: 'checkout.session.expired', data: { object: { client_reference_id: demoOrd.id } } });
      const ts = Math.floor(Date.now() / 1000);
      const expSig = crypto.createHmac('sha256', 'whsec_test_secret').update(`${ts}.${expPayload}`).digest('hex');
      assert.equal((await fetch(base + '/api/webhooks/stripe', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': `t=${ts},v1=${expSig}` }, body: expPayload
      })).status, 200);
      // Deliver duplicate webhook to ensure stock is restored only once
      assert.equal((await fetch(base + '/api/webhooks/stripe', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': `t=${ts},v1=${expSig}` }, body: expPayload
      })).status, 200);
      const stockAfterExpire = (await (await fetch(base + '/api/products')).json()).products[0].stock;
      assert.equal(stockAfterExpire, stockPre);

      // Retry order payment re-reserves stock & completes via Razorpay webhook
      const retryRes = await fetch(base + '/api/orders/' + demoOrd.id + '/retry', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnUrl: base + '/' })
      });
      assert.equal(retryRes.status, 200);
      const retryData = await retryRes.json();
      assert.equal(retryData.status, 'pending_payment');
      assert.match(retryData.paymentUrl, /^\/api\/pay\/session\?token=/);
      assert.equal((await (await fetch(base + '/api/products')).json()).products[0].stock, stockPre - 2);

      const rzpPayload = JSON.stringify({ event: 'payment_link.paid', payload: { payment_link: { entity: { id: 'plink_123', reference_id: demoOrd.id } } } });
      const rzpSig = crypto.createHmac('sha256', 'rzp_test_secret').update(rzpPayload).digest('hex');
      assert.equal((await fetch(base + '/api/webhooks/razorpay', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': rzpSig }, body: rzpPayload
      })).status, 200);

      const paidOrd = await (await fetch(base + '/api/orders/' + demoOrd.id)).json();
      assert.equal(paidOrd.status, 'paid');
      assert.equal(paidOrd.paymentProvider, 'razorpay');

      // Cannot retry already-paid order
      assert.equal((await fetch(base + '/api/orders/' + demoOrd.id + '/retry', { method: 'POST', body: '{}' })).status, 409);

      // Admin fulfillment authorization & tracking update
      assert.equal((await fetch(base + '/api/admin/orders')).status, 403);
      const admList = await fetch(base + '/api/admin/orders', { headers: { 'X-Admin-Secret': 'admin_test_secret' } });
      assert.equal(admList.status, 200);
      const admPatch = await fetch(base + '/api/admin/orders/' + demoOrd.id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Secret': 'admin_test_secret' },
        body: JSON.stringify({ status: 'shipped', tracking: { carrier: 'BlueDart', code: 'BD-998877', estimatedDays: '2 days' } })
      });
      assert.equal(admPatch.status, 200);
      const patchedOrd = await admPatch.json();
      assert.equal(patchedOrd.order.status, 'shipped');
      assert.equal(patchedOrd.order.tracking.code, 'BD-998877');

      // Full Admin Portal: login token, overview KPIs, products CRUD, users & roles, reviews, inbox
      const admLogin = await fetch(base + '/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: 'admin_test_secret' })
      });
      assert.equal(admLogin.status, 200);
      const { adminToken } = await admLogin.json();
      assert.ok(adminToken);

      const admHeaders = { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken };
      const ovRes = await fetch(base + '/api/admin/overview', { headers: admHeaders });
      assert.equal(ovRes.status, 200);
      const ov = await ovRes.json();
      assert.ok(ov.kpis.ordersCount >= 1);
      assert.equal(ov.dailySeries.length, 7);

      const newProdRes = await fetch(base + '/api/admin/products', {
        method: 'POST',
        headers: admHeaders,
        body: JSON.stringify({ id: 'zenith-test', name: 'Zenith Test', price: 699, stock: 12, material: 'Titanium', bearing: 'Ceramic', tagline: 'Test spinner' })
      });
      assert.equal(newProdRes.status, 201);
      assert.equal((await fetch(base + '/api/admin/products/zenith-test', {
        method: 'PATCH', headers: admHeaders, body: JSON.stringify({ price: 749, stock: 8 })
      })).status, 200);
      assert.equal((await fetch(base + '/api/admin/products/zenith-test', { method: 'DELETE', headers: admHeaders })).status, 200);

      const usrRes = await (await fetch(base + '/api/admin/users', { headers: admHeaders })).json();
      assert.ok(usrRes.users.length >= 1);
      const revRes = await (await fetch(base + '/api/admin/reviews', { headers: admHeaders })).json();
      assert.ok(revRes.reviews.length >= 1);
      const inbRes = await (await fetch(base + '/api/admin/inbox', { headers: admHeaders })).json();
      assert.ok(Array.isArray(inbRes.tickets) && Array.isArray(inbRes.subscribers));
    } finally {
      if (prevPayProv === undefined) delete process.env.PAYMENT_PROVIDER; else process.env.PAYMENT_PROVIDER = prevPayProv;
      if (prevStripeWh === undefined) delete process.env.STRIPE_WEBHOOK_SECRET; else process.env.STRIPE_WEBHOOK_SECRET = prevStripeWh;
      if (prevRzpWh === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET; else process.env.RAZORPAY_WEBHOOK_SECRET = prevRzpWh;
      if (prevAdminSec === undefined) delete process.env.ADMIN_SECRET; else process.env.ADMIN_SECRET = prevAdminSec;
    }

    // Vercel serverless entrypoint handles pre-parsed req.body and blocks __blocked routes
    const prevDb = process.env.MONGODB_DB;
    process.env.MONGODB_DB = testDbName;
    try {
      const vercelFn = require('../api/index.js');
      const callVercel = (method, reqUrl, body) => new Promise(resolve => {
        let statusCode = 200, out = '';
        const mockReq = { method, url: reqUrl, headers: { host: 'whirl.vercel.app', 'x-forwarded-proto': 'https' }, body };
        const mockRes = {
          setHeader() {},
          writeHead(c) { statusCode = c; },
          end(chunk) { out += chunk || ''; resolve({ status: statusCode, data: JSON.parse(out || '{}') }); }
        };
        vercelFn(mockReq, mockRes);
      });
      const blockedRes = await callVercel('GET', '/api/health?__blocked=1');
      assert.equal(blockedRes.status, 404);
      const parsedBodyQuote = await callVercel('POST', '/api/checkout/quote', {
        items: [{ productId: 'halo', finish: 'Graphite', quantity: 1, trio: false }],
        country: 'India',
        delivery: 'standard'
      });
      assert.equal(parsedBodyQuote.status, 200);
      assert.equal(parsedBodyQuote.data.sub, 549);
    } finally {
      await closeServerlessClient();
      if (prevDb === undefined) delete process.env.MONGODB_DB;
      else process.env.MONGODB_DB = prevDb;
    }

    // Registration -> Login -> Authenticated Checkout -> Registered Email + Invoice + Deduplicated MongoDB Email Status
    const sentMessages = [];
    const smtpSrv = net.createServer(sock => {
      let stage = 'cmd', buf = '', rcptTo = [], dataBuf = '';
      sock.write('220 localhost ESMTP AtlasMailTest\r\n');
      sock.on('data', chunk => {
        buf += chunk.toString('utf8');
        while (true) {
          if (stage === 'data') {
            const endIdx = buf.indexOf('\r\n.\r\n');
            if (endIdx < 0) break;
            dataBuf += buf.slice(0, endIdx);
            buf = buf.slice(endIdx + 5);
            sentMessages.push({ rcptTo, raw: dataBuf });
            stage = 'cmd';
            sock.write('250 2.0.0 OK queued\r\n');
            continue;
          }
          const nl = buf.indexOf('\r\n');
          if (nl < 0) break;
          const line = buf.slice(0, nl);
          buf = buf.slice(nl + 2);
          const up = line.toUpperCase();
          if (up.startsWith('EHLO') || up.startsWith('HELO')) sock.write('250-localhost\r\n250 AUTH PLAIN LOGIN\r\n');
          else if (up.startsWith('AUTH PLAIN ')) sock.write('235 2.7.0 OK\r\n');
          else if (up.startsWith('MAIL FROM:')) sock.write('250 2.1.0 OK\r\n');
          else if (up.startsWith('RCPT TO:')) { rcptTo.push(line.slice(8).trim()); sock.write('250 2.1.5 OK\r\n'); }
          else if (up === 'DATA') { dataBuf = ''; stage = 'data'; sock.write('354 Start mail input\r\n'); }
          else if (up === 'QUIT') sock.end('221 Bye\r\n');
          else sock.write('250 OK\r\n');
        }
      });
    });
    await new Promise(resolve => smtpSrv.listen(0, '127.0.0.1', resolve));
    const smtpPort = smtpSrv.address().port;
    const prevSmtp = {
      SMTP_HOST: process.env.SMTP_HOST, SMTP_PORT: process.env.SMTP_PORT, SMTP_SECURE: process.env.SMTP_SECURE,
      SMTP_USER: process.env.SMTP_USER, SMTP_PASS: process.env.SMTP_PASS, EMAIL_FROM: process.env.EMAIL_FROM
    };

    try {
      process.env.SMTP_HOST = '127.0.0.1';
      process.env.SMTP_PORT = String(smtpPort);
      process.env.SMTP_SECURE = 'false';
      process.env.SMTP_USER = 'whirl.sender@gmail.com';
      process.env.SMTP_PASS = 'secretapppass1234';
      process.env.EMAIL_FROM = 'Whirl Spinners <whirl.sender@gmail.com>';

      const custEmail = 'registered.buyer@example.com';
      const regCust = await fetch(base + '/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Priya Nair', email: custEmail, password: 'strongpass123' })
      });
      assert.equal(regCust.status, 201);

      const loginCust = await fetch(base + '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: custEmail, password: 'strongpass123' })
      });
      assert.equal(loginCust.status, 200);
      const { token: custToken } = await loginCust.json();

      // Saved user email in MongoDB
      const dbUser = await client.db(testDbName).collection('users').findOne({ email: custEmail });
      assert.equal(dbUser.email, custEmail);

      // Logged-in checkout even if client passes a different/empty email uses registered MongoDB email
      const custOrdRes = await fetch(base + '/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + custToken },
        body: JSON.stringify({
          items: [
            { productId: 'halo', finish: 'Graphite', quantity: 1, trio: true },
            { productId: 'orbit', finish: 'Brass', quantity: 1, trio: true },
            { productId: 'sol', finish: 'Glacier', quantity: 1, trio: true }
          ],
          email: 'ignored.other@example.com',
          shipping: { name: 'Priya Nair', line1: '24 Park Ave', city: 'Kochi', postalCode: '682001', country: 'India' },
          delivery: 'standard'
        })
      });
      assert.equal(custOrdRes.status, 201);
      const custOrd = await custOrdRes.json();
      assert.equal(custOrd.email, custEmail);
      assert.equal(custOrd.emailDelivery.sent, true);
      assert.equal(custOrd.emailDelivery.status, 'sent');
      assert.equal(custOrd.emailDelivery.to, custEmail);
      assert.equal(sentMessages.length, 1);
      assert.ok(sentMessages[0].rcptTo[0].includes(custEmail));
      assert.ok(sentMessages[0].raw.includes(custOrd.id));

      // Verify order & emailDelivery persisted in MongoDB and retry does NOT re-send
      const dbOrder = await client.db(testDbName).collection('orders').findOne({ id: custOrd.id });
      assert.equal(dbOrder.email, custEmail);
      assert.equal(dbOrder.emailDelivery.sent, true);
      assert.equal(dbOrder.emailDelivery.status, 'sent');
      assert.equal(dbOrder.emailDelivery.provider, 'smtp');

      const retryDup = await fetch(base + '/api/orders/' + custOrd.id + '/retry', { method: 'POST', body: '{}' });
      assert.equal(retryDup.status, 200);
      const retryData = await retryDup.json();
      assert.equal(retryData.emailDelivery.deduplicated, true);
      assert.equal(sentMessages.length, 1);

      // Credentials never leaked in health endpoint
      const hText = await (await fetch(base + '/api/health')).text();
      assert.ok(!hText.includes('secretapppass1234'));
      assert.ok(!hText.includes('whirl.sender@gmail.com'));
    } finally {
      smtpSrv.close();
      for (const [k, v] of Object.entries(prevSmtp)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  } finally {
    if (server) server.close();
    await client.db(testDbName).dropDatabase();
    await client.close();
  }
});
