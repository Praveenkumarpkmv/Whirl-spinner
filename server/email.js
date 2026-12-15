/* Transactional email service: supports Nodemailer SMTP and Resend HTTP API. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { RATES } = require('./core');

let cachedTransporter = null;
let cachedKey = '';
let defaultCatalogCache = null;

const CURRENCY_SYM = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };

function loadDefaultCatalog() {
  if (defaultCatalogCache) return defaultCatalogCache;
  try {
    const raw = fs.readFileSync(path.join(__dirname, '..', 'data', 'products.json'), 'utf8');
    defaultCatalogCache = JSON.parse(raw).products || [];
  } catch (e) {
    defaultCatalogCache = [];
  }
  return defaultCatalogCache;
}

function getSmtpConfig() {
  const host = String(process.env.SMTP_HOST || '').trim();
  const user = String(process.env.SMTP_USER || '').trim();
  let pass = String(process.env.SMTP_PASS || '').trim();
  if (!host || !user || !pass) return null;
  if (host.toLowerCase().includes('gmail') && /^[a-z0-9]{4}(?:\s+[a-z0-9]{4}){3}$/i.test(pass)) {
    pass = pass.replace(/\s+/g, '');
  }
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  return { host, port, secure, user, pass };
}

function isEmailConfigured() {
  return Boolean(getSmtpConfig() || String(process.env.RESEND_API_KEY || '').trim());
}

function getSmtpTransporter() {
  const cfg = getSmtpConfig();
  if (!cfg) return null;
  const passDigest = crypto.createHash('sha256').update(cfg.pass).digest('hex').slice(0, 12);
  const key = `${cfg.host}:${cfg.port}:${cfg.secure}:${cfg.user}:${passDigest}`;
  if (!cachedTransporter || cachedKey !== key) {
    cachedTransporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000
    });
    cachedKey = key;
  }
  return cachedTransporter;
}

async function verifyEmailTransport() {
  const smtp = getSmtpTransporter();
  if (smtp) {
    await smtp.verify();
    return { configured: true, ok: true, provider: 'smtp' };
  }
  if (String(process.env.RESEND_API_KEY || '').trim()) {
    return { configured: true, ok: true, provider: 'resend' };
  }
  return { configured: false, ok: false, provider: null };
}

function sanitizeEmailError(err) {
  const msg = String((err && (err.code || err.responseCode || err.message)) || 'delivery_failed');
  return msg.slice(0, 120);
}

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmtMoney(amount, currency = 'INR') {
  const cur = CURRENCY_SYM[currency] ? currency : 'INR';
  const sym = CURRENCY_SYM[cur];
  const n = Math.round(Number(amount || 0) * 100) / 100;
  const isWhole = Math.abs(n - Math.round(n)) < 0.001 && cur === 'INR';
  const str = isWhole
    ? Math.round(n).toLocaleString('en-IN')
    : n.toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sym}${str}`;
}

function resolveOrderItems(order, catalog) {
  const list = Array.isArray(catalog) && catalog.length ? catalog : loadDefaultCatalog();
  const totals = order.totals || {};
  const cur = totals.currency && RATES[totals.currency] ? totals.currency : 'INR';
  const rate = totals.rate || RATES[cur] || 1;
  return (order.items || []).map(l => {
    const prod = list.find(p => p.id === l.productId);
    const qty = Math.max(1, Math.floor(Number(l.quantity || 1)));
    const baseUnit = prod ? Number(prod.price || 0) : 0;
    const unitPrice = Math.round(baseUnit * rate * 100) / 100;
    const lineTotal = Math.round(unitPrice * qty * 100) / 100;
    return {
      productId: l.productId,
      name: (prod && prod.name) || String(l.productId || 'Spinner'),
      material: (prod && prod.material) || '',
      finish: l.finish || '',
      trio: Boolean(l.trio),
      quantity: qty,
      unitPrice,
      lineTotal
    };
  });
}

function buildSummaryLines(order, cur) {
  const t = order.totals || {};
  const tier = order.delivery === 'express' ? 'Express' : 'Standard';
  const rows = [['Subtotal', fmtMoney(t.sub || 0, cur)]];
  if (t.d2) rows.push(['Trio set, 15% off', '−' + fmtMoney(t.d2, cur)]);
  if (t.d) rows.push(['Spin reward', '−' + fmtMoney(t.d, cur)]);
  if (t.promoDiscount) rows.push([`Promo${order.promoCode ? ' (' + order.promoCode + ')' : ''}`, '−' + fmtMoney(t.promoDiscount, cur)]);
  if (t.g) rows.push([`Gift wrap${order.gift && order.gift.engraving != null ? ' & engraving' : ''}`, fmtMoney(t.g, cur)]);
  rows.push([`Shipping (${tier.toLowerCase()})`, t.sh ? fmtMoney(t.sh, cur) : 'Free']);
  if (t.tax) rows.push(['Tax', fmtMoney(t.tax, cur)]);
  return { rows, total: fmtMoney(t.t || 0, cur) };
}

function formatOrderDate(createdAt) {
  const d = createdAt ? new Date(createdAt) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatStatusBadge(status) {
  const s = String(status || 'received').toLowerCase();
  if (s === 'paid') return { label: 'Paid & Confirmed', bg: '#237a47' };
  if (s === 'processing' || s === 'packing') return { label: 'Packing in Studio', bg: '#237a47' };
  if (s === 'shipped') return { label: 'On the Way', bg: '#1d5a35' };
  if (s === 'delivered') return { label: 'Delivered', bg: '#155e34' };
  if (s === 'cancelled' || s === 'failed' || s === 'pending_payment') {
    return { label: s.replace(/_/g, ' ').replace(/\b\w/g, m => m.toUpperCase()), bg: '#b45309' };
  }
  return { label: 'Confirmed & Queued', bg: '#237a47' };
}

function buildOrderEmailShell({ heading, intro, badgeLabel, badgeBg, order, items, cur, summary, baseUrl, extraNote }) {
  const ship = order.shipping || {};
  const tracking = order.tracking || {};
  const carrier = tracking.carrier || 'Whirl Post';
  const tier = order.delivery === 'express' ? 'Express' : 'Standard';
  const eta = tracking.estimatedDays || (order.delivery === 'express' ? '2–3 business days' : '5–7 business days');
  const dt = formatOrderDate(order.createdAt);
  const trackUrl = baseUrl ? `${String(baseUrl).replace(/\/+$/, '')}/#track` : '';

  const itemRowsHtml = items.map(it => `
    <tr>
      <td style="padding:12px 10px;border-bottom:1px solid #e4e8dc">
        <div style="font-size:14px;font-weight:700;color:#121611">${escapeHtml(it.name)}</div>
        <div style="font-size:12px;color:#5a6358;margin-top:2px">${escapeHtml([it.finish, it.material, it.trio ? 'trio set' : ''].filter(Boolean).join(', '))}</div>
      </td>
      <td align="center" style="padding:12px 10px;border-bottom:1px solid #e4e8dc;font-size:14px;color:#1e241d">${it.quantity}</td>
      <td align="right" style="padding:12px 10px;border-bottom:1px solid #e4e8dc;font-size:14px;color:#1e241d">${it.unitPrice ? escapeHtml(fmtMoney(it.unitPrice, cur)) : '—'}</td>
      <td align="right" style="padding:12px 10px;border-bottom:1px solid #e4e8dc;font-size:14px;font-weight:700;color:#121611">${it.lineTotal ? escapeHtml(fmtMoney(it.lineTotal, cur)) : '—'}</td>
    </tr>`).join('');

  const summaryRowsHtml = summary.rows.map(([k, v]) => `
    <tr>
      <td style="padding:4px 0;font-size:13px;color:#4a5248">${escapeHtml(k)}</td>
      <td align="right" style="padding:4px 0;font-size:13px;font-weight:600;color:#121611">${escapeHtml(v)}</td>
    </tr>`).join('');

  const html = `<!doctype html><html><body style="margin:0;padding:24px 12px;background:#f2f3ea;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#121611">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#fbfaf2;border:1px solid #dce2d2;border-radius:16px;overflow:hidden">
    <tr>
      <td style="padding:26px 28px 18px;border-bottom:1px solid #e5eadc">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td>
              <div style="font-size:30px;font-weight:800;letter-spacing:-1px;color:#121611">whirl<span style="color:#18874b">.</span></div>
              <div style="font-size:12px;color:#555e53;margin-top:2px">Precision Fidget Spinners &amp; Accessories</div>
            </td>
            <td align="right" valign="top">
              <div style="font-size:18px;font-weight:800;color:#194b2e;letter-spacing:.8px;margin-bottom:4px">INVOICE</div>
              <span style="display:inline-block;padding:5px 14px;border-radius:999px;background:#e7ede0;color:#194b2e;font-size:12px;font-weight:700">Order ${escapeHtml(order.id)}</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px 8px">
        <h1 style="margin:0 0 8px;font-size:22px;line-height:1.25;color:#121611">${escapeHtml(heading)}</h1>
        <p style="margin:0 0 18px;font-size:14.5px;line-height:1.6;color:#3d443b">${escapeHtml(intro)}</p>
        ${extraNote ? `<p style="margin:0 0 18px;padding:10px 14px;background:#edf2e6;border-radius:10px;font-size:13px;color:#1b4d30">${escapeHtml(extraNote)}</p>` : ''}
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#edf2e6;border:1px solid #dce4d4;border-radius:12px">
          <tr>
            <td style="padding:12px 14px;width:33%">
              <div style="font-size:11px;color:#555e53">Order Date</div>
              <div style="font-size:13.5px;font-weight:700;color:#121611;margin-top:3px">${escapeHtml(dt)}</div>
            </td>
            <td style="padding:12px 14px;width:34%;border-left:1px solid #d5ddd0;border-right:1px solid #d5ddd0">
              <div style="font-size:11px;color:#555e53">Estimated Delivery</div>
              <div style="font-size:13.5px;font-weight:700;color:#121611;margin-top:3px">${escapeHtml(eta)}</div>
            </td>
            <td style="padding:12px 14px;width:33%">
              <div style="font-size:11px;color:#555e53">Order Status</div>
              <div style="margin-top:4px"><span style="display:inline-block;padding:3px 10px;border-radius:999px;background:${badgeBg};color:#ffffff;font-size:11px;font-weight:700">${escapeHtml(badgeLabel)}</span></div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 28px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">
          <tr style="background:#e7ede0">
            <th align="left" style="padding:10px;font-size:12px;color:#1c241b;border-radius:6px 0 0 6px">Item</th>
            <th align="center" style="padding:10px;font-size:12px;color:#1c241b">Quantity</th>
            <th align="right" style="padding:10px;font-size:12px;color:#1c241b">Price</th>
            <th align="right" style="padding:10px;font-size:12px;color:#1c241b;border-radius:0 6px 6px 0">Total</th>
          </tr>
          ${itemRowsHtml}
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:4px 28px 22px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td valign="top" style="width:46%;padding-right:14px">
              <div style="font-size:13px;font-weight:700;color:#121611;margin-bottom:6px">Bill &amp; Ship To</div>
              <div style="font-size:13px;line-height:1.55;color:#41493f">
                ${ship.name ? `<strong>${escapeHtml(ship.name)}</strong><br>` : ''}
                ${ship.line1 ? `${escapeHtml(ship.line1)}<br>` : ''}
                ${ship.city || ship.postalCode ? `${escapeHtml([ship.city, ship.postalCode].filter(Boolean).join(' '))}<br>` : ''}
                ${ship.country ? escapeHtml(ship.country) : ''}
              </div>
              <div style="font-size:12px;color:#555e53;margin-top:10px">Carrier: <b>${escapeHtml(carrier)} (${escapeHtml(tier)})</b><br>ETA: ${escapeHtml(eta)}${tracking.code ? `<br>Tracking: <code>${escapeHtml(tracking.code)}</code>` : ''}</div>
              ${order.gift ? `<div style="font-size:12px;color:#555e53;margin-top:8px">Gift wrap: ${escapeHtml(order.gift.wrap || 'Yes')}${order.gift.engraving ? ` · Engraving: “${escapeHtml(order.gift.engraving)}”` : ''}${order.gift.note ? `<br>Note: “${escapeHtml(order.gift.note)}”` : ''}</div>` : ''}
            </td>
            <td valign="top" style="width:54%;background:#ffffff;border:1px solid #dce2d2;border-radius:12px;padding:14px 16px">
              <div style="font-size:14px;font-weight:700;color:#121611;margin-bottom:8px">Order Summary</div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                ${summaryRowsHtml}
                <tr>
                  <td colspan="2" style="padding:8px 0 4px;border-top:1px solid #e2e6da"></td>
                </tr>
                <tr>
                  <td style="font-size:16px;font-weight:800;color:#121611">Total</td>
                  <td align="right" style="font-size:17px;font-weight:800;color:#194b2e">${escapeHtml(summary.total)}</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 28px 26px;background:#edf2e6;border-top:1px solid #dce4d4">
        ${trackUrl ? `<div style="margin-bottom:14px"><a href="${escapeHtml(trackUrl)}" style="display:inline-block;padding:10px 20px;border-radius:999px;background:#19874c;color:#ffffff;font-size:13.5px;font-weight:700;text-decoration:none">Track order &amp; download invoice →</a></div>` : ''}
        <div style="font-size:15px;font-weight:700;color:#194b2e;margin-bottom:4px">Thank you for your order!</div>
        <div style="font-size:12.5px;line-height:1.5;color:#4a5248">This email serves as your official confirmation and invoice for Order <b>${escapeHtml(order.id)}</b>. Need help? Contact <a href="mailto:support@whirl.in" style="color:#194b2e;font-weight:600">support@whirl.in</a>.</div>
      </td>
    </tr>
  </table>
</body></html>`;

  return html;
}

function buildOrderConfirmationEmail(order, options = {}) {
  const cur = (order.totals && order.totals.currency) || 'INR';
  const items = resolveOrderItems(order, options.catalog);
  const summary = buildSummaryLines(order, cur);
  const fullName = order.shipping && order.shipping.name ? order.shipping.name.trim() : '';
  const firstName = fullName ? fullName.split(/\s+/)[0] : '';
  const statusInfo = formatStatusBadge(order.status);
  const greeting = firstName ? `Thank you for your order, ${firstName}!` : 'Thank you for your order!';
  const intro = 'We’ve received your Whirl order and our workshop team is preparing your spinners for balancing, bearing inspection, and dispatch. We’ll send updates to your email as it moves to packing, shipping, and delivery.';

  const itemsText = items.map(it =>
    `- ${it.name} (${[it.finish, it.material, it.trio ? 'trio set' : ''].filter(Boolean).join(', ')}) × ${it.quantity}${it.unitPrice ? ` @ ${fmtMoney(it.unitPrice, cur)} = ${fmtMoney(it.lineTotal, cur)}` : ''}`
  ).join('\n');
  const summaryText = summary.rows.map(([k, v]) => `${k}: ${v}`).join('\n') + `\nTotal: ${summary.total}`;
  const ship = order.shipping || {};
  const addrText = ship.line1 ? `\n\nShipping details (${order.delivery === 'express' ? 'Express' : 'Standard'}):\n${ship.name || ''}\n${ship.line1}\n${[ship.city, ship.postalCode].filter(Boolean).join(' ')}\n${ship.country || ''}` : '';
  const trackLine = options.baseUrl ? `\n\nTrack your order & download invoice: ${String(options.baseUrl).replace(/\/+$/, '')}/#track` : '';

  const text = `${greeting}\n\n${intro}\n\nOrder ID: ${order.id}\nStatus: ${statusInfo.label}\n\nInvoice Items:\n${itemsText}\n\n${summaryText}${addrText}${trackLine}\n\nThank you for your order!\nNeed help? support@whirl.in`;

  const html = buildOrderEmailShell({
    heading: greeting,
    intro,
    badgeLabel: statusInfo.label,
    badgeBg: statusInfo.bg,
    order,
    items,
    cur,
    summary,
    baseUrl: options.baseUrl
  });

  return {
    subject: `Order confirmed & Invoice: ${order.id} — Whirl Spinners`,
    text,
    html
  };
}

function buildOrderStatusEmail(order, options = {}) {
  const cur = (order.totals && order.totals.currency) || 'INR';
  const items = resolveOrderItems(order, options.catalog);
  const summary = buildSummaryLines(order, cur);
  const s = String(order.status || 'received').toLowerCase();
  const fullName = order.shipping && order.shipping.name ? order.shipping.name.trim() : '';
  const firstName = fullName ? fullName.split(/\s+/)[0] : '';
  const nameTag = firstName ? `, ${firstName}` : '';
  const statusInfo = formatStatusBadge(s);
  const trackingCode = order.tracking && order.tracking.code;

  let subject = `Order update (${order.id}): ${statusInfo.label} — Whirl`;
  let heading = `Your order update${nameTag}`;
  let intro = `Your order ${order.id} is now ${statusInfo.label.toLowerCase()}. Thank you for your patience and for choosing Whirl.`;

  if (s === 'processing' || s === 'packing') {
    subject = `Packing in studio: ${order.id} — Whirl`;
    heading = `We’re hand-checking your order${nameTag}`;
    intro = `Our workshop is balancing your spinners and inspecting the bearings for Order ${order.id}. We’ll email you again as soon as ${order.tracking && order.tracking.carrier ? order.tracking.carrier : 'the courier'} picks it up.`;
  } else if (s === 'shipped') {
    subject = `On the way! Order ${order.id} has shipped — Whirl`;
    heading = `Great news${nameTag} — your order is on the way!`;
    intro = `Order ${order.id} has left our studio with ${order.tracking && order.tracking.carrier ? order.tracking.carrier : 'Whirl Post'}.${trackingCode ? ` Tracking number: ${trackingCode}.` : ''} Thank you again for spinning with us!`;
  } else if (s === 'delivered') {
    subject = `Delivered! Enjoy your Whirl order (${order.id})`;
    heading = `Your order has arrived${nameTag}!`;
    intro = `Order ${order.id} has been marked delivered. Thank you so much for supporting Whirl — we hope you love the spin!`;
  } else if (s === 'cancelled') {
    subject = `Order cancelled: ${order.id} — Whirl`;
    heading = `Order ${order.id} was cancelled`;
    intro = `Your order ${order.id} has been cancelled and reserved stock has been released. Reach out to support@whirl.in if you have any questions.`;
  }

  const itemsText = items.map(it => `- ${it.name} (${it.finish}) × ${it.quantity}`).join('\n');
  const text = `${heading}\n\n${intro}\n\nOrder ID: ${order.id}\nStatus: ${statusInfo.label}${trackingCode ? `\nTracking: ${trackingCode}` : ''}\n\nItems:\n${itemsText}\n\nTotal: ${summary.total}\n\nThank you for spinning with Whirl!\nsupport@whirl.in`;

  const html = buildOrderEmailShell({
    heading,
    intro,
    badgeLabel: statusInfo.label,
    badgeBg: statusInfo.bg,
    order,
    items,
    cur,
    summary,
    baseUrl: options.baseUrl,
    extraNote: trackingCode ? `Tracking number: ${trackingCode}` : ''
  });

  return { subject, text, html };
}

async function sendEmail({ to, subject, text, html }) {
  const smtpCfg = getSmtpConfig();
  const fromEnv = String(process.env.EMAIL_FROM || '').trim();
  const from = fromEnv || (smtpCfg ? `Whirl Spinners <${smtpCfg.user}>` : 'Whirl Spinners <no-reply@whirl.in>');
  const smtp = getSmtpTransporter();
  if (smtp) {
    await smtp.sendMail({ from, to, subject, text, html: html || `<pre>${escapeHtml(text)}</pre>` });
    return { sent: true, provider: 'smtp', configured: true };
  }

  const resendKey = String(process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + resendKey },
      body: JSON.stringify({ from, to: [to], subject, text, html })
    });
    if (!res.ok) throw new Error('Resend API error (' + res.status + ')');
    return { sent: true, provider: 'resend', configured: true };
  }

  return { sent: false, provider: null, configured: false };
}

function shouldExposeDevCode(emailSent) {
  if (emailSent) return false;
  if (process.env.ALLOW_DEMO_OTP === 'true') return true;
  if (process.env.ALLOW_DEMO_OTP === 'false' || process.env.HIDE_DEV_CODE === 'true') return false;
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') return false;
  return true;
}

async function sendOtpCodeEmail(to, code) {
  return sendEmail({
    to,
    subject: `Your Whirl sign-in code: ${code}`,
    text: `Your 6-digit Whirl sign-in code is ${code}. It expires in 10 minutes.`,
    html: `<div style="font-family:sans-serif;max-width:480px;padding:24px"><h2>Sign in to Whirl</h2><p>Use this 6-digit verification code within 10 minutes:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0">${escapeHtml(code)}</p><p style="color:#666;font-size:13px">If you didn’t request this code, you can safely ignore this email.</p></div>`
  });
}

async function sendResetCodeEmail(to, code) {
  return sendEmail({
    to,
    subject: `Reset your Whirl password: ${code}`,
    text: `Your 6-digit Whirl password reset code is ${code}. It expires in 15 minutes.`,
    html: `<div style="font-family:sans-serif;max-width:480px;padding:24px"><h2>Reset your password</h2><p>Enter this 6-digit reset code within 15 minutes:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0">${escapeHtml(code)}</p><p style="color:#666;font-size:13px">If you didn’t request a password reset, you can safely ignore this email.</p></div>`
  });
}

async function sendOrderConfirmationEmail(order, options = {}) {
  const mail = buildOrderConfirmationEmail(order, options);
  const res = await sendEmail({ to: order.email, ...mail });
  return { ...res, to: order.email, subject: mail.subject };
}

async function sendOrderStatusEmail(order, options = {}) {
  const mail = buildOrderStatusEmail(order, options);
  const res = await sendEmail({ to: order.email, ...mail });
  return { ...res, to: order.email, subject: mail.subject };
}

module.exports = {
  isEmailConfigured,
  verifyEmailTransport,
  sanitizeEmailError,
  sendEmail,
  shouldExposeDevCode,
  sendOtpCodeEmail,
  sendResetCodeEmail,
  buildOrderConfirmationEmail,
  buildOrderStatusEmail,
  sendOrderConfirmationEmail,
  sendOrderStatusEmail
};
