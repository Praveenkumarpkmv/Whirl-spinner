/* Hosted payment orchestration: Stripe Checkout, Razorpay Payment Links, Demo gateway, and signed webhook verification. */
const crypto = require('crypto');
const { esc, fail } = require('./core');

function detectPaymentProvider() {
  const explicit = String(process.env.PAYMENT_PROVIDER || '').trim().toLowerCase();
  if (['stripe', 'razorpay', 'demo', 'none'].includes(explicit)) return explicit;
  if (process.env.STRIPE_SECRET_KEY) return 'stripe';
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) return 'razorpay';
  return 'none';
}

function sanitizeReturnUrl(rawUrl, req) {
  const proto = (req && req.headers && req.headers['x-forwarded-proto'] === 'https') || (req && req.socket && req.socket.encrypted) ? 'https' : 'http';
  const host = (req && req.headers && req.headers.host) || 'localhost:3100';
  const fallback = `${proto}://${host}/`;
  if (!rawUrl || typeof rawUrl !== 'string') return fallback;
  try {
    const parsed = new URL(rawUrl, fallback);
    const allowedExtra = String(process.env.ALLOWED_RETURN_ORIGINS || '')
      .split(',').map(s => s.trim()).filter(Boolean);
    if (parsed.host === host || allowedExtra.includes(parsed.origin)) {
      return parsed.origin + parsed.pathname;
    }
  } catch (e) {}
  return fallback;
}

function buildReturnUrls(baseReturnUrl, orderId) {
  const u1 = new URL(baseReturnUrl);
  u1.searchParams.set('order', orderId);
  const u2 = new URL(baseReturnUrl);
  u2.searchParams.set('order', orderId);
  u2.searchParams.set('payment', 'cancelled');
  return { successUrl: u1.toString(), cancelUrl: u2.toString() };
}

function getDemoSecret() {
  return process.env.PAYMENT_DEMO_SECRET || process.env.WHIRL_AUTH_SECRET || 'whirl-demo-pay-secret';
}

function signDemoPayToken(orderId, returnUrl) {
  const payload = Buffer.from(JSON.stringify({ orderId, returnUrl, exp: Date.now() + 30 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', getDemoSecret()).update(payload).digest('base64url');
  return payload + '.' + sig;
}

function verifyDemoPayToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', getDemoSecret()).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data || !data.orderId || !data.returnUrl || data.exp < Date.now()) return null;
    return data;
  } catch (e) { return null; }
}

async function createHostedCheckout(provider, order, rawReturnUrl, req) {
  const safeBase = sanitizeReturnUrl(rawReturnUrl, req);
  const { successUrl, cancelUrl } = buildReturnUrls(safeBase, order.id);
  const currency = String((order.totals && order.totals.currency) || 'INR').toUpperCase();
  const unitAmount = Math.max(100, Math.round(Number(order.totals.t || 0) * 100));

  if (provider === 'stripe') {
    const secret = process.env.STRIPE_SECRET_KEY;
    if (!secret) throw fail('Stripe is not configured.', 500);
    const params = new URLSearchParams();
    params.set('mode', 'payment');
    params.set('success_url', successUrl);
    params.set('cancel_url', cancelUrl);
    params.set('client_reference_id', order.id);
    params.set('customer_email', order.email);
    params.set('metadata[orderId]', order.id);
    params.set('line_items[0][quantity]', '1');
    params.set('line_items[0][price_data][currency]', currency.toLowerCase());
    params.set('line_items[0][price_data][unit_amount]', String(unitAmount));
    params.set('line_items[0][price_data][product_data][name]', `Whirl Order ${order.id}`);

    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString()
    });
    const data = await r.json();
    if (!r.ok || !data.url) throw fail((data.error && data.error.message) || 'Could not start Stripe Checkout.', 502);
    return { provider: 'stripe', sessionId: data.id, paymentUrl: data.url };
  }

  if (provider === 'razorpay') {
    const keyId = process.env.RAZORPAY_KEY_ID, keySec = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySec) throw fail('Razorpay is not configured.', 500);
    const auth = Buffer.from(`${keyId}:${keySec}`).toString('base64');
    const r = await fetch('https://api.razorpay.com/v1/payment_links', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: unitAmount,
        currency,
        reference_id: order.id,
        description: `Whirl Order ${order.id}`,
        customer: { name: (order.shipping && order.shipping.name) || 'Whirl Customer', email: order.email },
        callback_url: successUrl,
        callback_method: 'get'
      })
    });
    const data = await r.json();
    if (!r.ok || !data.short_url) throw fail((data.error && data.error.description) || 'Could not create Razorpay payment link.', 502);
    return { provider: 'razorpay', sessionId: data.id, paymentUrl: data.short_url };
  }

  if (provider === 'demo') {
    const token = signDemoPayToken(order.id, safeBase);
    return { provider: 'demo', sessionId: 'demo_' + order.id, paymentUrl: '/api/pay/session?token=' + encodeURIComponent(token) };
  }

  return null;
}

function verifyStripeSignature(rawBody, sigHeader, secret) {
  if (!rawBody || !sigHeader || !secret) return false;
  const parts = String(sigHeader).split(',').map(p => p.trim());
  let t = '';
  const sigs = [];
  for (const part of parts) {
    if (part.startsWith('t=')) t = part.slice(2);
    else if (part.startsWith('v1=')) sigs.push(part.slice(3));
  }
  if (!t || !sigs.length) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(t));
  if (!Number.isFinite(age) || age > 300) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex');
  return sigs.some(s => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

function verifyRazorpaySignature(rawBody, sigHeader, secret) {
  if (!rawBody || !sigHeader || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const sig = String(sigHeader).trim();
  return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

function renderDemoCheckoutHtml(order, token) {
  const t = order.totals || {};
  const cur = t.currency || 'INR';
  const sym = { INR: '₹', USD: '$', EUR: '€', GBP: '£' }[cur] || (cur + ' ');
  const total = Number(t.t || 0).toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sub = Number(t.sub || 0).toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const itemCount = (order.items || []).reduce((s, l) => s + (l.quantity || 1), 0);
  const ship = order.shipping || {};

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Complete payment — ${esc(order.id)} | Whirl</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f3f4ec;color:#121611;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;padding:20px}
.pay-wrap{width:min(820px,100%);background:#fbfaf2;border:1px solid #d5dacd;border-radius:20px;box-shadow:0 24px 60px rgba(0,0,0,.1);overflow:hidden}
.pay-hd{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:18px 26px;background:#edf2e6;border-bottom:1px solid #dce4d4}
.pay-logo{font-size:26px;font-weight:800;letter-spacing:-1px}.pay-logo i{color:#18874b;font-style:normal}
.pay-sec{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;background:#fff;border:1px solid #d5ddd0;font-size:12px;font-weight:600;color:#194b2e}
.pay-grid{display:grid;grid-template-columns:1.25fr .9fr;gap:24px;padding:24px 26px}
@media(max-width:720px){.pay-grid{grid-template-columns:1fr}}
.pm-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px}
.pm-rad{position:absolute;opacity:0;pointer-events:none}
.pm-lbl{display:grid;place-items:center;padding:10px 8px;border:1px solid #d5dacd;border-radius:12px;background:#fff;font-size:13px;font-weight:600;color:#4a5248;cursor:pointer;text-align:center}
#pm_upi:checked~.pm-tabs label[for=pm_upi],#pm_card:checked~.pm-tabs label[for=pm_card],#pm_nb:checked~.pm-tabs label[for=pm_nb]{border-color:#18874b;background:#edf5ef;color:#194b2e}
.pm-pane{display:none;background:#fff;border:1px solid #dce2d2;border-radius:14px;padding:16px}
#pm_upi:checked~.pm-panes .pane-upi,#pm_card:checked~.pm-panes .pane-card,#pm_nb:checked~.pm-panes .pane-nb{display:block}
.fld{display:grid;gap:4px;font-size:12.5px;color:#4f564c;margin-bottom:10px}
.fld input,.fld select{padding:10px 12px;border:1px solid #d5dacd;border-radius:10px;font:inherit;font-size:14px;background:#fbfaf2;color:#121611}
.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.upi-box{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
.upi-apps{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.upi-apps span{padding:4px 10px;border-radius:999px;border:1px solid #dce2d2;background:#f6f7f0;font-size:12px;font-weight:600;color:#194b2e}
.sum-card{background:#fff;border:1px solid #dce2d2;border-radius:14px;padding:18px;display:grid;gap:10px;align-self:start}
.sum-row{display:flex;justify-content:space-between;font-size:13.5px;color:#4a5248}
.sum-tot{display:flex;justify-content:space-between;padding-top:10px;border-top:1px solid #e2e6da;font-size:20px;font-weight:800;color:#194b2e}
.btn-pay{width:100%;padding:14px 20px;border-radius:999px;border:0;background:#18874b;color:#fff;font:inherit;font-size:15px;font-weight:700;cursor:pointer;margin-top:14px}
.btn-pay:hover{background:#14703e}
.btn-can{width:100%;padding:11px 18px;border-radius:999px;border:1px solid #d5dacd;background:transparent;color:#4a5248;font:inherit;font-size:14px;cursor:pointer;margin-top:8px}
</style></head>
<body>
<div class="pay-wrap">
  <div class="pay-hd">
    <div class="pay-logo">whirl<i>.</i> <span style="font-size:13px;font-weight:500;color:#4f564c;letter-spacing:0">Checkout</span></div>
    <span class="pay-sec">🔒 256-bit Encrypted · Order ${esc(order.id)}</span>
  </div>
  <form method="POST" action="/api/pay/complete" class="pay-grid">
    <input type="hidden" name="token" value="${esc(token)}">
    <div>
      <h2 style="margin:0 0 12px;font-size:19px">Choose payment method</h2>
      <input class="pm-rad" type="radio" name="method" id="pm_upi" value="UPI" checked>
      <input class="pm-rad" type="radio" name="method" id="pm_card" value="Card">
      <input class="pm-rad" type="radio" name="method" id="pm_nb" value="Net Banking">
      <div class="pm-tabs">
        <label class="pm-lbl" for="pm_upi">UPI / QR</label>
        <label class="pm-lbl" for="pm_card">Credit / Debit Card</label>
        <label class="pm-lbl" for="pm_nb">Net Banking</label>
      </div>
      <div class="pm-panes">
        <div class="pm-pane pane-upi">
          <div class="upi-box">
            <svg width="78" height="78" viewBox="0 0 36 36" aria-hidden="true" style="background:#fff;border:1px solid #dce2d2;border-radius:10px;padding:4px;flex-shrink:0"><rect x="2" y="2" width="10" height="10" fill="#121611"/><rect x="4" y="4" width="6" height="6" fill="#fff"/><rect x="5" y="5" width="4" height="4" fill="#18874b"/><rect x="24" y="2" width="10" height="10" fill="#121611"/><rect x="26" y="4" width="6" height="6" fill="#fff"/><rect x="27" y="5" width="4" height="4" fill="#18874b"/><rect x="2" y="24" width="10" height="10" fill="#121611"/><rect x="4" y="26" width="6" height="6" fill="#fff"/><rect x="5" y="27" width="4" height="4" fill="#18874b"/><path d="M15 4h3v3h-3zm4 4h3v3h-3zm-4 6h7v3h-7zm9 4h4v4h-4zm-9 4h3v5h-3zm5 5h6v3h-6zm-4 4h4v3h-4zm12-6h4v7h-4z" fill="#121611"/></svg>
            <div>
              <b style="font-size:14px">Instant UPI Payment</b>
              <div style="font-size:12.5px;color:#555e53;margin-top:2px">Scan QR or enter any UPI ID</div>
              <div class="upi-apps"><span>GPay</span><span>PhonePe</span><span>Paytm</span><span>BHIM</span></div>
            </div>
          </div>
          <label class="fld">UPI ID (optional for demo)<input name="upi" placeholder="yourname@okaxis" value=""></label>
        </div>
        <div class="pm-pane pane-card">
          <label class="fld">Card number<input placeholder="4242 •••• •••• 4242" maxlength="19"></label>
          <div class="two">
            <label class="fld">Expiry<input placeholder="12 / 28" maxlength="7"></label>
            <label class="fld">CVV<input type="password" placeholder="•••" maxlength="4"></label>
          </div>
          <label class="fld">Name on card<input placeholder="${esc(ship.name || 'Cardholder name')}"></label>
        </div>
        <div class="pm-pane pane-nb">
          <label class="fld">Select your bank<select name="bank"><option>HDFC Bank</option><option>ICICI Bank</option><option>State Bank of India</option><option>Axis Bank</option><option>Kotak Mahindra Bank</option></select></label>
          <p style="margin:6px 0 0;font-size:12.5px;color:#555e53">You will authorize ${esc(sym)}${esc(total)} cleanly in sandbox mode.</p>
        </div>
      </div>
      <button type="submit" name="action" value="paid" class="btn-pay">Pay ${esc(sym)}${esc(total)} Now</button>
      <button type="submit" name="action" value="cancelled" class="btn-can">Cancel &amp; Return to Whirl</button>
    </div>
    <div class="sum-card">
      <b style="font-size:15px">Order Summary</b>
      <div class="sum-row"><span>Order ID</span><b>${esc(order.id)}</b></div>
      <div class="sum-row"><span>Items (${itemCount})</span><b>${esc(sym)}${esc(sub)}</b></div>
      <div class="sum-row"><span>Shipping</span><b>${t.sh ? esc(sym) + esc(t.sh) : 'Free'}</b></div>
      ${t.tax ? `<div class="sum-row"><span>Tax</span><b>${esc(sym)}${esc(t.tax)}</b></div>` : ''}
      <div class="sum-tot"><span>Total due</span><span>${esc(sym)}${esc(total)}</span></div>
      <div style="padding-top:10px;border-top:1px dashed #dce2d2;font-size:12.5px;color:#555e53;line-height:1.5">
        <b>Receipt to:</b> ${esc(order.email)}<br>
        ${ship.name ? `<b>Ship to:</b> ${esc(ship.name)}, ${esc(ship.city || '')}` : ''}
      </div>
    </div>
  </form>
</div></body></html>`;
}

module.exports = {
  detectPaymentProvider, sanitizeReturnUrl, buildReturnUrls,
  signDemoPayToken, verifyDemoPayToken, createHostedCheckout,
  verifyStripeSignature, verifyRazorpaySignature, renderDemoCheckoutHtml
};
