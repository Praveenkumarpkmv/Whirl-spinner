const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const { price, signSpinToken, verifySpinToken } = require('../server/dev-server.js');
const { buildOrderConfirmationEmail, buildOrderStatusEmail, sendOrderConfirmationEmail } = require('../server/email.js');

test('spin-reward token signs and rejects tampering', () => {
  const tok = signSpinToken(640);
  assert.equal(verifySpinToken(tok), true);
  assert.equal(verifySpinToken(tok + 'x'), false);
  assert.equal(verifySpinToken('bad.token'), false);
  const low = signSpinToken(500);
  assert.equal(verifySpinToken(low), false);
});

test('price() computes trio, spin reward, promo code, gift, shipping, and tax', () => {
  const tok = signSpinToken(650);
  const q = price({
    items: [
      { productId: 'halo', finish: 'Graphite', quantity: 1, trio: true },
      { productId: 'orbit', finish: 'Brass', quantity: 1, trio: true },
      { productId: 'sol', finish: 'Glacier', quantity: 1, trio: true }
    ],
    country: 'United Kingdom',
    delivery: 'standard',
    gift: { wrap: 'Kraft paper', note: 'Enjoy', engraving: 'AZ' },
    promo: { type: 'spin-reward', token: tok },
    promoCode: 'WELCOME10'
  }, true);

  // sub = 549 + 479 + 649 = 1677; d2 = 251.55; d = 142.55; promo = 128.29; net = 1154.61; g = 118; sh = 0; tax = 20% of 1272.61 = 254.52
  assert.equal(q.sub, 1677);
  assert.equal(q.d2, 251.55);
  assert.equal(q.d, 142.55);
  assert.equal(q.promoDiscount, 128.29);
  assert.equal(q.g, 118);
  assert.equal(q.sh, 0);
  assert.equal(q.tax, 254.52);
  assert.equal(q.t, 1527.13);
});

test('price() requires at least 3 trio items for the 15% trio discount', () => {
  const partial = price({
    items: [
      { productId: 'halo', finish: 'Graphite', quantity: 1, trio: true },
      { productId: 'orbit', finish: 'Brass', quantity: 1, trio: true }
    ],
    country: 'United States',
    delivery: 'standard'
  });
  assert.equal(partial.d2, 0);
});

test('price() supports multi-currency conversion', () => {
  const q = price({
    items: [{ productId: 'halo', finish: 'Graphite', quantity: 1, trio: false }],
    country: 'United States',
    delivery: 'standard',
    currency: 'USD'
  });
  assert.equal(q.currency, 'USD');
  assert.equal(q.sub, 6.59);
  assert.equal(q.sh, 0.59);
  assert.equal(q.t, 7.18);
});

test('price() rejects split-line quantities exceeding product stock', () => {
  assert.throws(() => price({
    items: [
      { productId: 'halo', finish: 'Graphite', quantity: 20, trio: false },
      { productId: 'halo', finish: 'Brass', quantity: 10, trio: false }
    ],
    country: 'United States',
    delivery: 'standard'
  }), err => err.status === 409);
});

test('full HTTP API integration against dev-server', async () => {
  const srv = spawn('node', [path.join(__dirname, '../server/dev-server.js')], {
    env: { ...process.env, PORT: '4231' }
  });

  await new Promise((resolve, reject) => {
    srv.stdout.once('data', resolve);
    srv.stderr.once('data', d => reject(new Error(d.toString())));
  });

  try {
    const base = 'http://127.0.0.1:4231';

    // Static, PWA, fonts, product photos & security checks
    assert.equal((await fetch(base + '/')).status, 200);
    assert.equal((await fetch(base + '/collection')).status, 200);
    assert.equal((await fetch(base + '/manifest.webmanifest')).status, 200);
    assert.equal((await fetch(base + '/sw.js')).status, 200);
    assert.equal((await fetch(base + '/og-image.png')).status, 200);
    assert.equal((await fetch(base + '/icons/icon-192.png')).status, 200);
    assert.equal((await fetch(base + '/fonts/outfit-latin.woff2')).status, 200);
    assert.equal((await fetch(base + '/images/products/halo.jpg')).status, 200);
    assert.equal((await fetch(base + '/server/dev-server.js')).status, 404);
    assert.equal((await fetch(base + '/tests/api.test.js')).status, 404);
    assert.equal((await fetch(base + '/.env')).status, 404);
    assert.equal((await fetch(base + '/package.json')).status, 404);

    // Products & verify all 30 product studio photos exist and return HTTP 200 & prices < 1000
    const prodRes = await fetch(base + '/api/products');
    assert.equal(prodRes.status, 200);
    const { products } = await prodRes.json();
    assert.equal(products.length, 30);
    for (const p of products) {
      assert.ok(p.price > 0 && p.price < 1000, `Expected price < 1000 for ${p.id}, got ${p.price}`);
      assert.ok(p.image, 'Missing image field for ' + p.id);
      const imgRes = await fetch(base + '/' + p.image.replace(/^\//, ''));
      assert.equal(imgRes.status, 200, 'Failed image fetch for ' + p.id);
    }

    // Reviews
    const revPost = await fetch(base + '/api/products/halo/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Sam <script>', rating: 5, comment: 'Great balance!' })
    });
    assert.equal(revPost.status, 201);
    const revData = await revPost.json();
    assert.equal(revData.review.name, 'Sam &lt;script&gt;');

    // Spin reward + quote + order
    const spinRes = await fetch(base + '/api/spin-reward', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rpm: 700, spinnerId: 'halo' })
    });
    assert.equal(spinRes.status, 200);
    const { token } = await spinRes.json();
    assert.ok(token);

    const quoteRes = await fetch(base + '/api/checkout/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ productId: 'halo', finish: 'Graphite', quantity: 1, trio: false }],
        country: 'United States',
        delivery: 'standard',
        promo: { type: 'spin-reward', token },
        promoCode: 'FREESHIP'
      })
    });
    assert.equal(quoteRes.status, 200);
    const quote = await quoteRes.json();
    assert.equal(quote.sh, 0);
    assert.equal(quote.t, 494.1);

    const ordRes = await fetch(base + '/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ productId: 'halo', finish: 'Graphite', quantity: 1, trio: false }],
        email: 'sam@example.com',
        shipping: { name: 'Sam', line1: '10 Main St', city: 'Austin', postalCode: '78701', country: 'United States' },
        delivery: 'standard',
        promo: { type: 'spin-reward', token },
        promoCode: 'FREESHIP'
      })
    });
    assert.equal(ordRes.status, 201);
    const ord = await ordRes.json();

    // Order tracking with email check
    assert.equal((await fetch(base + '/api/orders/' + ord.id + '?email=wrong@example.com')).status, 404);
    assert.equal((await fetch(base + '/api/orders/' + ord.id + '?email=sam@example.com')).status, 200);

    // Retry payment, notify, contact, newsletter
    assert.equal((await fetch(base + '/api/orders/' + ord.id + '/retry', { method: 'POST', body: '{}' })).status, 200);
    assert.equal((await fetch(base + '/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'halo', finish: 'Graphite', email: 'sam@example.com' })
    })).status, 201);
    assert.equal((await fetch(base + '/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Sam', email: 'sam@example.com', topic: 'Order question', message: 'Hi!' })
    })).status, 201);
    assert.equal((await fetch(base + '/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sam@example.com' })
    })).status, 201);

    // Auth & Profile flow
    assert.equal((await fetch(base + '/api/auth/me')).status, 401);

    const regRes = await fetch(base + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Alex Rivera', email: 'alex@example.com', password: 'password123' })
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.ok(regData.token);
    assert.equal(regData.user.email, 'alex@example.com');

    // Duplicate email rejected
    assert.equal((await fetch(base + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Alex 2', email: 'alex@example.com', password: 'password123' })
    })).status, 409);

    // Update profile & address
    const patchRes = await fetch(base + '/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + regData.token },
      body: JSON.stringify({
        phone: '+1 555 0199',
        savedIds: ['halo', 'nova'],
        shipping: { name: 'Alex Rivera', line1: '742 Evergreen Terrace', city: 'Springfield', postalCode: '94107', country: 'United States' }
      })
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.user.shipping.city, 'Springfield');
    assert.deepEqual(patched.user.savedIds, ['halo', 'nova']);

    // Place order as signed-in user and check order history
    const uOrdRes = await fetch(base + '/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + regData.token },
      body: JSON.stringify({
        items: [{ productId: 'nova', finish: 'Graphite', quantity: 1, trio: false }],
        email: 'alex@example.com',
        shipping: { name: 'Alex Rivera', line1: '742 Evergreen Terrace', city: 'Springfield', postalCode: '94107', country: 'United States' },
        delivery: 'standard'
      })
    });
    assert.equal(uOrdRes.status, 201);
    const uOrd = await uOrdRes.json();
    assert.ok(uOrd.tracking);

    const histRes = await fetch(base + '/api/auth/orders', {
      headers: { Authorization: 'Bearer ' + regData.token }
    });
    assert.equal(histRes.status, 200);
    const hist = await histRes.json();
    assert.equal(hist.orders.length, 1);
    assert.equal(hist.orders[0].id, uOrd.id);

    // Verified buyer review + order cancel restores stock
    const vRev = await fetch(base + '/api/products/nova/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + regData.token },
      body: JSON.stringify({ name: 'Alex Rivera', rating: 5, comment: 'Verified buyer review!' })
    });
    assert.equal(vRev.status, 201);
    assert.equal((await vRev.json()).review.verified, true);

    const canRes = await fetch(base + '/api/orders/' + uOrd.id + '/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + regData.token },
      body: '{}'
    });
    assert.equal(canRes.status, 200);
    assert.equal((await canRes.json()).status, 'cancelled');

    // Change password and login with new password
    assert.equal((await fetch(base + '/api/auth/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + regData.token },
      body: JSON.stringify({ currentPassword: 'password123', newPassword: 'newpassword456' })
    })).status, 200);

    assert.equal((await fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex@example.com', password: 'password123' })
    })).status, 401);

    const loginRes = await fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex@example.com', password: 'newpassword456' })
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();

    // Logout all other devices revokes old token and issues fresh token
    const laRes = await fetch(base + '/api/auth/logout-all', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + loginData.token }
    });
    assert.equal(laRes.status, 200);
    const laData = await laRes.json();
    assert.equal((await fetch(base + '/api/auth/me', { headers: { Authorization: 'Bearer ' + loginData.token } })).status, 401);
    assert.equal((await fetch(base + '/api/auth/me', { headers: { Authorization: 'Bearer ' + laData.token } })).status, 200);

    // Passwordless email OTP login
    const otpReq = await fetch(base + '/api/auth/otp/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'otpuser@example.com' })
    });
    assert.equal(otpReq.status, 200);
    const { devCode } = await otpReq.json();
    assert.match(devCode, /^\d{6}$/);
    const otpVer = await fetch(base + '/api/auth/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'otpuser@example.com', code: devCode })
    });
    assert.equal(otpVer.status, 200);
    const otpUser = await otpVer.json();
    assert.equal(otpUser.user.email, 'otpuser@example.com');

    // Forgot + Reset password with 6-digit code
    const fgReq = await fetch(base + '/api/auth/forgot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex@example.com' })
    });
    assert.equal(fgReq.status, 200);
    const fgData = await fgReq.json();
    const rstRes = await fetch(base + '/api/auth/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex@example.com', code: fgData.devCode, newPassword: 'resetpassword789' })
    });
    assert.equal(rstRes.status, 200);
    assert.equal((await fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex@example.com', password: 'resetpassword789' })
    })).status, 200);
  } finally {
    srv.kill();
  }
});

test('buildOrderConfirmationEmail and buildOrderStatusEmail include items, thank-you, and escaped details', () => {
  const sampleOrder = {
    id: 'WH-84219',
    status: 'received',
    createdAt: '2026-12-10T08:00:00.000Z',
    email: 'buyer@example.com',
    delivery: 'standard',
    shipping: { name: 'Praveen <Kumar>', line1: '2 Muthaiyan Nagar', city: 'Erode', postalCode: '638115', country: 'India' },
    items: [
      { productId: 'halo', finish: 'Graphite', quantity: 1, trio: false },
      { productId: 'meridian', finish: 'Brass', quantity: 2, trio: true }
    ],
    gift: { wrap: 'Matte black box', note: 'Happy spin!', engraving: 'PK' },
    totals: { currency: 'INR', rate: 1, sub: 2507, d2: 0, d: 0, promoDiscount: 0, g: 138, sh: 0, tax: 476.1, t: 3121.1 },
    tracking: { carrier: 'Whirl Post', code: 'WP-9910', estimatedDays: '5-7 business days' }
  };

  const conf = buildOrderConfirmationEmail(sampleOrder, { baseUrl: 'https://whirl.example.com' });
  assert.match(conf.subject, /WH-84219/);
  assert.match(conf.html, /Thank you for your order, Praveen/);
  assert.match(conf.html, /Praveen &lt;Kumar&gt;/);
  assert.ok(!conf.html.includes('Praveen <Kumar>'));
  assert.match(conf.html, /Order Date/);
  assert.match(conf.html, /INVOICE/);
  assert.match(conf.html, /Halo/);
  assert.match(conf.html, /Meridian/);
  assert.match(conf.html, /₹3,121\.10/);
  assert.match(conf.html, /https:\/\/whirl\.example\.com\/#track/);
  assert.match(conf.text, /Thank you for your order, Praveen/);
  assert.match(conf.text, /Halo/);
  assert.match(conf.text, /Unit|@/);

  const shipMail = buildOrderStatusEmail({ ...sampleOrder, status: 'shipped' }, { baseUrl: 'https://whirl.example.com' });
  assert.match(shipMail.subject, /on the way/i);
  assert.match(shipMail.html, /WP-9910/);
  assert.match(shipMail.html, /on the way/i);
});

test('Nodemailer SMTP transport authenticates and sends complete invoice email over TCP', async () => {
  const received = [];
  const smtpSrv = net.createServer(sock => {
    let stage = 'cmd', buf = '', authUser = '', mailFrom = '', rcptTo = [], dataBuf = '';
    sock.write('220 localhost ESMTP MockSMTP\r\n');
    sock.on('data', chunk => {
      buf += chunk.toString('utf8');
      while (true) {
        if (stage === 'data') {
          const endIdx = buf.indexOf('\r\n.\r\n');
          if (endIdx < 0) break;
          dataBuf += buf.slice(0, endIdx);
          buf = buf.slice(endIdx + 5);
          received.push({ authUser, mailFrom, rcptTo, raw: dataBuf });
          stage = 'cmd';
          sock.write('250 2.0.0 OK queued\r\n');
          continue;
        }
        const nl = buf.indexOf('\r\n');
        if (nl < 0) break;
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 2);
        const up = line.toUpperCase();
        if (up.startsWith('EHLO') || up.startsWith('HELO')) {
          sock.write('250-localhost\r\n250 AUTH PLAIN LOGIN\r\n');
        } else if (up.startsWith('AUTH PLAIN ')) {
          authUser = Buffer.from(line.slice(11).trim(), 'base64').toString('utf8');
          sock.write('235 2.7.0 Authentication successful\r\n');
        } else if (up.startsWith('MAIL FROM:')) {
          mailFrom = line.slice(10).trim();
          sock.write('250 2.1.0 OK\r\n');
        } else if (up.startsWith('RCPT TO:')) {
          rcptTo.push(line.slice(8).trim());
          sock.write('250 2.1.5 OK\r\n');
        } else if (up === 'DATA') {
          dataBuf = '';
          stage = 'data';
          sock.write('354 End data with <CR><LF>.<CR><LF>\r\n');
        } else if (up === 'QUIT') {
          sock.end('221 2.0.0 Bye\r\n');
        } else {
          sock.write('250 OK\r\n');
        }
      }
    });
  });

  await new Promise(resolve => smtpSrv.listen(0, '127.0.0.1', resolve));
  const port = smtpSrv.address().port;
  const prev = {
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_SECURE: process.env.SMTP_SECURE,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    EMAIL_FROM: process.env.EMAIL_FROM
  };

  try {
    process.env.SMTP_HOST = '127.0.0.1';
    process.env.SMTP_PORT = String(port);
    process.env.SMTP_SECURE = 'false';
    process.env.SMTP_USER = 'store@gmail.com';
    process.env.SMTP_PASS = 'abcd efgh ijkl mnop';
    process.env.EMAIL_FROM = 'Whirl Store <store@gmail.com>';

    const res = await sendOrderConfirmationEmail({
      id: 'WH-77410',
      status: 'received',
      createdAt: '2026-12-10T09:00:00.000Z',
      email: 'customer@example.com',
      delivery: 'express',
      shipping: { name: 'Anita Rao', line1: '18 Anna Salai', city: 'Chennai', postalCode: '600002', country: 'India' },
      items: [{ productId: 'halo', finish: 'Graphite', quantity: 2, trio: false }],
      totals: { currency: 'INR', rate: 1, sub: 1098, d2: 0, d: 109.8, promoDiscount: 0, g: 0, sh: 99, tax: 177.88, t: 1265.08 },
      tracking: { carrier: 'Whirl Post', estimatedDays: '2-3 business days' }
    });

    assert.equal(res.sent, true);
    assert.equal(res.provider, 'smtp');
    assert.equal(received.length, 1);
    assert.ok(received[0].rcptTo[0].includes('customer@example.com'));
    assert.ok(received[0].raw.includes('WH-77410'));
    assert.ok(received[0].raw.includes('Halo'));
    assert.ok(received[0].raw.includes('Anita Rao'));
    assert.ok(!received[0].raw.includes('mnop'));
  } finally {
    smtpSrv.close();
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});
