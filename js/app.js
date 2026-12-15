const $ = s => document.querySelector(s);
let P = WHIRL.products;
const MOCK = WHIRL.api.mock, SK = 'whirl:';
const FREE_SHIP = 999, STD_SHIP = 49, EXP_SHIP = 99, ENGRAVE_FEE = 79;
const SUPPORT_EMAIL = (WHIRL.config && WHIRL.config.supportEmail) || 'support@whirlspinners.example';
const CURRENCY = (WHIRL.config && WHIRL.config.currency) || 'INR';
const r2 = n => Math.round(n * 100) / 100;
const idOf = i => P[i] ? P[i].id : null, ixOf = s => P.findIndex(p => p.id === s);

const enc = (k, v) => {
  try {
    const o = JSON.parse(v);
    if (k === 'cart') return JSON.stringify(o.map(l => ({ ...l, p: idOf(l.p) })));
    if (['wl', 'cmp', 'rv'].includes(k)) return JSON.stringify(o.map(idOf));
    if (k === 'tri') return JSON.stringify(o.map(x => typeof x === 'number' ? idOf(x) : (x && P[x.i] ? { id: idOf(x.i), f: x.f } : null)).filter(Boolean));
    if (k === 'order' && o && o.items) return JSON.stringify({ ...o, items: o.items.map(l => ({ ...l, p: idOf(l.p) })) });
  } catch (e) {}
  return v;
};

const dec = (k, v) => {
  try {
    const o = JSON.parse(v);
    if (k === 'cart') return JSON.stringify(o.map(l => ({ ...l, p: ixOf(l.p) })).filter(l => l.p >= 0));
    if (['wl', 'cmp', 'rv'].includes(k)) return JSON.stringify(o.map(ixOf).filter(i => i >= 0));
    if (k === 'tri') return JSON.stringify(o.map(x => {
      if (typeof x === 'string') { const idx = ixOf(x); return idx >= 0 ? { i: idx, f: P[idx].df ?? 0 } : null; }
      if (x && typeof x === 'object') { const idx = ixOf(x.id); return idx >= 0 ? { i: idx, f: Number.isInteger(x.f) && FN[x.f] ? x.f : (P[idx].df ?? 0) } : null; }
      return null;
    }).filter(Boolean));
    if (k === 'order' && o && o.items) return JSON.stringify({ ...o, items: o.items.map(l => ({ ...l, p: ixOf(l.p) })).filter(l => l.p >= 0) });
  } catch (e) {}
  return v;
};

const ls = (k, v) => {
  try {
    if (v === undefined) {
      const r = localStorage.getItem(SK + k);
      return r == null ? r : dec(k, r);
    }
    localStorage.setItem(SK + k, enc(k, v));
  } catch (e) {}
};
const ld = (k, d) => { try { return JSON.parse(ls(k)) ?? d; } catch (e) { return d; } };

const FN = [
  ['Graphite', ['#9aa0a8', '#2d3036']],
  ['Solar gold', ['#ffe27a', '#b07a14']],
  ['Glacier', ['#f0faff', '#6fa8d6']],
  ['Ember', ['#ff9a6b', '#c2261a']],
  ['Violet', ['#c8a7ff', '#4b1fa8']],
  ['Oil slick', ['#ff3fd0', '#1fe0a0', '#4a6bff']],
  ['Black oxide', ['#5a5d63', '#0c0d0f']],
  ['Brass', ['#f4da8a', '#94601a']],
  ['Chrome', ['#ffffff', '#aeb7bf', '#2b3238']],
  ['Rose gold', ['#fde1d6', '#a9553f', '#e9a58d']]
];
function mapDefaultFinishes() {
  P.forEach(p => {
    if (typeof p.df === 'string') {
      const i = FN.findIndex(f => f[0] === p.df);
      p.df = i < 0 ? undefined : i;
    }
  });
}
mapDefaultFinishes();

const TH = [
  ['plaster', '#f6f5ee', '#14a460'],
  ['soot', '#1c1b17', '#ffffb2'],
  ['neon', '#0b0620', '#ff3df2'],
  ['aurora', '#0b4a42', '#5cffc8'],
  ['terminal', '#04100a', '#7dff9b'],
  ['blueprint', '#2966b4', '#ffffb2']
];

const SH = {
  lobe: [a => `<rect x="-21" y="-79" width="42" height="79" rx="21" transform="rotate(${a})"/>`, a => `<circle cy="-58" r="13" transform="rotate(${a})"/>`, 33],
  star: [a => `<path d="M-20-12L0-90L20-12Z" transform="rotate(${a})"/>`, a => `<circle cy="-46" r="6" transform="rotate(${a})"/>`, 32],
  disc: [a => `<rect x="-6" y="-60" width="12" height="60" transform="rotate(${a})"/><circle cy="-62" r="28" transform="rotate(${a})"/>`, a => `<circle cy="-62" r="17" transform="rotate(${a})"/>`, 26],
  petal: [a => `<ellipse cy="-48" rx="25" ry="46" transform="rotate(${a})"/>`, a => `<circle cy="-62" r="10" transform="rotate(${a})"/>`, 30],
  blade: [a => `<path d="M-8 0C-10-40 20-80 74-72C50-62 36-40 30 0Z" transform="rotate(${a})"/>`, a => `<circle cx="30" cy="-44" r="7" transform="rotate(${a})"/>`, 28],
  ring: [a => `<rect x="-8" y="-72" width="16" height="72" transform="rotate(${a})"/>`, () => '', 30, i => `<circle r="73" fill="none" stroke="url(#g${i})" stroke-width="18"/>`],
  gear: [() => '', a => `<circle cy="-42" r="15" transform="rotate(${a})"/>`, 24, () => '<circle r="68"/>' + Array.from({ length: 12 }, (_, j) => `<rect x="-8" y="-86" width="16" height="22" rx="3" transform="rotate(${j * 30})"/>`).join('')]
};
SH.ballarm = [
  a => `<path d="M-13 0L-8-60L8-60L13 0Z" transform="rotate(${a})"/><circle cy="-72" r="21" transform="rotate(${a})"/>`,
  () => '', 34, 0,
  (id, b) => `<defs><radialGradient id="bc${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#aab3bd"/><stop offset=".65" stop-color="#14171b"/><stop offset="1" stop-color="#dfe5ea"/></radialGradient><radialGradient id="bu${id}" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#fafbfc"/><stop offset=".6" stop-color="#b9c0c8"/><stop offset="1" stop-color="#eef1f3"/></radialGradient></defs>${Array.from({ length: b }, (_, i) => `<circle cy="-72" r="15" fill="url(#bc${id})" transform="rotate(${i * 360 / b})"/>`).join('')}<circle r="37" fill="url(#bu${id})"/><g stroke="#000" stroke-opacity=".09">${Array.from({ length: 16 }, (_, j) => `<line y2="-36" transform="rotate(${j * 22.5})"/>`).join('')}</g><circle r="37" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2"/><circle r="6" fill="#fff" fill-opacity=".55"/>`
];
SH.crescent = [
  a => `<path d="M-7-26L-7-56C-34-58-52-74-54-96C-30-82-4-84 40-90C34-70 24-58 7-56L7-26Z" transform="rotate(${a}) scale(.82)"/>`,
  () => '', 44, 0,
  (id, b) => `<defs><radialGradient id="bx${id}" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#f6c6ff"/><stop offset=".45" stop-color="#b13df0"/><stop offset=".8" stop-color="#4f1590"/><stop offset="1" stop-color="#d98cff"/></radialGradient></defs>${Array.from({ length: b }, (_, i) => `<g transform="rotate(${i * 360 / b})"><circle cy="-38" r="6" fill="#f3d27a"/><circle cy="-38" r="3.4" fill="#4a2f10"/><circle cy="-39" r="1.2" fill="#fff" fill-opacity=".8"/></g>`).join('')}<circle r="33" fill="url(#bx${id})"/><circle r="33" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>`
];
const WP = 'M-16-46L-34-84Q0-96 34-84C48-84 54-74 50-62C45-70 36-68 28-66L16-46Z';
SH.wedge = [
  a => `<path d="${WP}" transform="rotate(${a})"/>`,
  (a, b) => [-52, -64, -76].map(y => `<circle cy="${y}" r="4.5" transform="rotate(${a + 180 / b})"/>`).join(''),
  44, () => '<circle r="80"/>',
  (id, b) => `<defs><radialGradient id="wh${id}" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></radialGradient></defs>${Array.from({ length: b }, (_, i) => `<path d="${WP}" fill="url(#g${id})" stroke="#000" stroke-opacity=".4" stroke-width="1.5" transform="rotate(${i * 360 / b})"/>`).join('')}<circle r="46" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="3"/><circle r="31" fill="url(#g${id})"/><circle r="31" fill="url(#wh${id})"/>`
];
SH.rotor = [
  () => '',
  a => `<rect x="-5" y="-78" width="10" height="26" rx="5" transform="rotate(${a})"/>` + (a ? '' : '<circle r="57" fill="none" stroke="#000" stroke-width="7"/>'),
  52, () => '<path d="M0-88A152.4 152.4 0 0 1 76.2 44A152.4 152.4 0 0 1-76.2 44A152.4 152.4 0 0 1 0-88Z"/>',
  id => `<defs><radialGradient id="rc${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#cfd6dc"/><stop offset=".75" stop-color="#2a3036"/><stop offset="1" stop-color="#f1f4f6"/></radialGradient></defs><circle r="53" fill="url(#g${id})"/><circle r="53" fill="url(#rc${id})" fill-opacity=".55"/><circle r="36" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="3"/><circle r="29" fill="url(#g${id})"/><circle r="29" fill="url(#rc${id})" fill-opacity=".5"/><g stroke="#20262b" stroke-width="3.5" stroke-linecap="round" fill="none">${[60, 180, 300].map(a => `<path d="M-8-22A23 23 0 0 1 8-22" transform="rotate(${a})"/>`).join('')}</g>${[0, 120, 240].map(a => `<path d="M-30-64Q-14-78 6-80" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="3" stroke-linecap="round" transform="rotate(${a})"/>`).join('')}`
];
['lobe', 'star', 'crescent', 'gear'].forEach(k => {
  const B = SH[k], g = s => `<g transform="scale(.8)">${s}</g>`;
  SH['kc_' + k] = [
    (a, b) => g(B[0](a, b)),
    (a, b) => g(B[1](a, b)),
    B[2] * 0.8,
    B[3] ? i => g(B[3](i)) : 0,
    (id, b) => g(B[4] ? B[4](id, b) : `<circle r="20" fill="url(#k${id})"/><circle r="9" fill="#222"/>`) + `<circle cy="-70" r="14" fill="none" stroke="#b4bcc4" stroke-width="4"/><circle cy="-70" r="14" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/>`
  ];
});

const svg = (b, c, id, k) => {
  const S = SH[k] || SH.lobe;
  let h = S[3] ? S[3](id) : '', m = '';
  for (let i = 0; i < b; i++) {
    const a = i * 360 / b;
    h += S[0](a, b);
    m += S[1](a, b);
  }
  return `<svg viewBox="-100 -100 200 200" aria-hidden="true"><defs><linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/>${c[2] ? `<stop offset=".5" stop-color="${c[2]}"/>` : ''}<stop offset="1" stop-color="${c[1]}"/></linearGradient><linearGradient id="k${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#777"/></linearGradient><mask id="m${id}"><rect x="-100" y="-100" width="200" height="200" fill="#fff"/><g fill="#000">${m}</g></mask></defs><g mask="url(#m${id})" fill="url(#g${id})">${h}<circle r="${S[2]}"/></g>${S[4] ? S[4](id, b) : `<circle r="20" fill="url(#k${id})"/><circle r="9" fill="#222"/>`}</svg>`;
};

const RATES = (WHIRL.config && WHIRL.config.rates) || { INR: 1, USD: 0.012, EUR: 0.011, GBP: 0.0094 };
let activeCur = (ls('cur') && RATES[ls('cur')]) ? ls('cur') : (RATES[CURRENCY] ? CURRENCY : 'INR');
const nfMap = {};
function getNf(cur) {
  const c = RATES[cur] ? cur : 'INR';
  if (!nfMap[c]) {
    try {
      nfMap[c] = new Intl.NumberFormat(undefined, { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch (e) {
      nfMap[c] = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
  }
  return nfMap[c];
}
const fmt = (n, cur = activeCur) => getNf(cur).format(Number(n) || 0).replace(/([.,]00)(?=[^\d]*$)/, '');
const cvAmt = (baseAmt, cur = activeCur) => {
  const rate = RATES[cur] || 1;
  return rate === 1 ? Number(baseAmt) || 0 : r2((Number(baseAmt) || 0) * rate);
};
const money = (baseAmt, cur = activeCur) => fmt(cvAmt(baseAmt, cur), cur);
const TGT = 600, MX = 7200;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const parseW = w => parseFloat(w) || 50;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let pi = 0, fi = 0, cart = ld('cart', []), unl = ls('unl') === '1', spinToken = ls('spinToken') || '', oiled = false;
let th = 0, om = 0, F = 0.55, drag = 0, last = performance.now();
let best = +ls('best') || 0, bestMap = ld('bestMap', {}), mx = 0, sp = 0, sv, pa = 0, pt = 0, tt;
let promoCode = ls('promoCode') || '', liveQuote = null, lastRemoved = null;
let user = null, afterAuth = 'profile', profTab = 'overview', myOrders = [];

function toast(s, onUndo) {
  const e = $('#ts');
  e.innerHTML = '';
  e.appendChild(document.createTextNode(s));
  if (typeof onUndo === 'function') {
    const b = document.createElement('button');
    b.textContent = 'Undo';
    b.style.cssText = 'margin-left:10px;background:var(--on);color:var(--acc);border:0;border-radius:999px;padding:2px 10px;font-weight:500';
    b.onclick = () => { onUndo(); e.classList.remove('on'); };
    e.appendChild(b);
  }
  e.classList.add('on');
  clearTimeout(tt);
  tt = setTimeout(() => e.classList.remove('on'), onUndo ? 4200 : 2600);
}
WHIRL.toast = toast;

const variantFor = (p, fIdx = fi) => (p && p.variants && FN[fIdx]) ? (p.variants[FN[fIdx][0]] || null) : null;
const stockFor = (p, fIdx = fi) => {
  if (!p) return 0;
  const v = variantFor(p, fIdx);
  if (v && v.stock != null) return v.stock;
  return p.stock;
};
const imageFor = (p, fIdx = fi) => {
  const v = variantFor(p, fIdx);
  return (v && v.image) || (p && p.image) || null;
};
const cartQty = (i, fIdx = null) => cart.reduce((s, l) => s + (l.p === i && (fIdx == null || l.f === fIdx) ? l.q : 0), 0);
const hasStock = (i, addQty = 1, fIdx = fi) => {
  const p = P[i];
  if (!p) return false;
  if (p.stock != null && cartQty(i) + addQty > p.stock) return false;
  const v = variantFor(p, fIdx);
  if (v && v.stock != null && cartQty(i, fIdx) + addQty > v.stock) return false;
  return true;
};
const stockBadge = (p, fIdx = fi) => {
  const s = stockFor(p, fIdx);
  return s === 0
    ? '<span class="stk out">Sold out</span>'
    : (s != null && s <= 5 ? `<span class="stk">Only ${s} left</span>` : '');
};
const starsHtml = (rating, count) => rating ? `<span class="star" aria-label="${rating} out of 5 stars">${'★'.repeat(Math.round(rating))}${'☆'.repeat(5 - Math.round(rating))}</span> <span class="mut">${rating.toFixed(1)}${count ? ` (${count})` : ''}</span>` : '';

function restockHtml(p, fIdx, idPrefix) {
  if (stockFor(p, fIdx) !== 0) return '';
  return `<div class="nst"><small>Out of stock in ${FN[fIdx][0]}. Get an alert when it returns:</small><form data-notify="${p.id}" data-nf="${FN[fIdx][0]}"><input id="${idPrefix}_em" type="email" placeholder="you@example.com" aria-label="Email for restock alert" required><button type="submit" class="ghost">Notify me</button></form></div>`;
}

document.addEventListener('submit', async e => {
  const nfForm = e.target.closest('[data-notify]');
  if (!nfForm) return;
  e.preventDefault();
  const inp = nfForm.querySelector('input'), btn = nfForm.querySelector('button');
  const em = (inp.value || '').trim();
  if (!EMAIL_RE.test(em)) return toast('Enter a valid email address');
  btn.disabled = true;
  try {
    await WHIRL.api.notifyRestock(nfForm.dataset.notify, nfForm.dataset.nf, em);
    inp.value = '';
    toast('We\u2019ll email you when it\u2019s back in stock.');
  } catch (err) {
    toast((err && err.message) || 'Could not save alert.');
  } finally {
    btn.disabled = false;
  }
});

let lp;
function show() {
  if (pi !== lp) {
    lp = pi;
    if (P[pi].df != null) fi = P[pi].df;
  }
  const p = P[pi], c = FN[fi][1], stVal = stockFor(p, fi);
  $('#sp').innerHTML = svg(p.b, c, 's', p.k);
  sv = $('#sp svg');
  F = p.f * (oiled ? 0.72 : 1);
  $('#nm').textContent = p.n;
  $('#dlk').href = '#spinner-' + p.id + '?finish=' + encodeURIComponent(FN[fi][0].toLowerCase());
  $('#tg').textContent = p.t;
  $('#pmeta').innerHTML = [stockBadge(p, fi), starsHtml(p.rating, p.reviewCount)].filter(Boolean).join(' ');
  $('#pr').textContent = money(p.p);
  const ad = $('#ad');
  ad.disabled = stVal === 0;
  ad.textContent = stVal === 0 ? 'Sold out' : 'Add to bag';
  $('#nst').innerHTML = restockHtml(p, fi, 'hero_n');
  $('#sx').innerHTML = [['Material', p.m], ['Arms', p.b], ['Weight', p.w], ['Bearing', p.g]]
    .map(a => `<div><dt>${a[0]}</dt><dd>${a[1]}</dd></div>`).join('');
  $('#pk').innerHTML = P.map((q, i) => `<button class="pk" data-i="${i}" aria-pressed="${i === pi}">${svg(q.b, q.df != null ? FN[q.df][1] : c, 'p' + i, q.k)}${q.n}<small>${q.stock === 0 ? 'Sold out' : money(q.p)}</small></button>`).join('');
  $('#fn').innerHTML = FN.map((f, i) => `<button data-f="${i}" aria-label="${f[0]}" aria-pressed="${i === fi}" style="background:linear-gradient(135deg,${f[1][0]},${f[1][1]})"></button>`).join('') + `<span class="mut">${FN[fi][0]}</span>`;
  const pBest = bestMap[p.id] || 0;
  $('#btl').textContent = 'Best (' + p.n + ')';
  $('#bt').textContent = pBest.toFixed(1) + 's';
  const w = $('#wr');
  w.classList.remove('pop');
  void w.offsetWidth;
  w.classList.add('pop');
  const pk = $('#pk'), ac = pk.querySelector('[aria-pressed=true]');
  if (ac) pk.scrollLeft = ac.offsetLeft - (pk.clientWidth - ac.offsetWidth) / 2;
}

$('#pk').onclick = e => {
  const b = e.target.closest('[data-i]');
  if (b) { pi = +b.dataset.i; sp = 0; show(); if (WHIRL.audio) WHIRL.audio.click(); }
};
$('#fn').onclick = e => {
  const b = e.target.closest('[data-f]');
  if (b) { fi = +b.dataset.f; show(); }
};

const st = $('#stage'), ang = e => {
  const r = st.getBoundingClientRect();
  return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI;
};
st.onpointerdown = e => { drag = 1; st.setPointerCapture(e.pointerId); pa = ang(e); pt = performance.now(); om = 0; };
st.onpointermove = e => {
  if (!drag) return;
  const a = ang(e), n = performance.now();
  let d = a - pa;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  th += d;
  om = Math.max(-MX, Math.min(MX, om * 0.6 + d / Math.max(0.008, (n - pt) / 1e3) * 0.4));
  pa = a;
  pt = n;
};
st.onpointerup = st.onpointercancel = () => {
  if (!drag) return;
  drag = 0;
  if (performance.now() - pt > 90) om = 0;
  else {
    if (Math.abs(om) > 900 && navigator.vibrate) navigator.vibrate(12);
    if (WHIRL.audio && Math.abs(om) > 200) WHIRL.audio.click();
  }
};
$('#fl').onclick = () => {
  om = Math.min(MX, Math.max(om, 0) + 1800);
  if (WHIRL.audio) WHIRL.audio.click();
};
st.addEventListener('keydown', e => {
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); $('#fl').click(); }
  else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); om = Math.min(MX, om + 500); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); om = Math.max(-MX, om - 500); }
});
$('#oil').onclick = () => {
  oiled = !oiled;
  const b = $('#oil');
  b.setAttribute('aria-pressed', String(oiled));
  b.textContent = oiled ? 'Oil: +1 drop' : 'Oil: Dry';
  F = P[pi].f * (oiled ? 0.72 : 1);
  if (WHIRL.audio) WHIRL.audio.click();
  toast(oiled ? 'Added 1 drop of bearing oil \u2014 lower friction' : 'Wiped bearing dry');
};
$('#snd').onclick = () => {
  if (!WHIRL.audio) return;
  const on = WHIRL.audio.toggle();
  const b = $('#snd');
  b.setAttribute('aria-pressed', String(on));
  b.textContent = on ? 'Sound: On' : 'Sound: Off';
  if (on) WHIRL.audio.click();
};

function tick(t) {
  const dt = Math.min(0.05, (t - last) / 1e3);
  last = t;
  if (!drag) {
    om *= Math.exp(-F * dt);
    if (Math.abs(om) < 3) om = 0;
    th += om * dt;
  }
  const r = Math.abs(om) / 6;
  const p = P[pi];
  if (!drag && r > 20) sp += dt;
  else if (r <= 20) sp = 0;
  if (sp > best) { best = sp; ls('best', best); }
  if (p && sp > (bestMap[p.id] || 0)) {
    bestMap[p.id] = r2(sp);
    ls('bestMap', JSON.stringify(bestMap));
  }
  if (r > mx) {
    mx = r;
    $('#up').textContent = Math.min(TGT, Math.round(mx)) + ' / ' + TGT;
    $('#um').style.width = Math.min(100, mx / TGT * 100) + '%';
    if (mx >= TGT && !unl) {
      unl = true;
      ls('unl', '1');
      toast('Unlocked: 10% off your bag');
      WHIRL.api.claimSpinReward(mx, p && p.id).then(res => {
        if (res && res.token) { spinToken = res.token; ls('spinToken', spinToken); }
      }).catch(() => {});
      cartR();
    }
  }
  if (sv) sv.style.transform = `rotate(${th}deg)`;
  if (WHIRL.audio) WHIRL.audio.update(r, p);
  $('#r').textContent = Math.round(r);
  $('#t').textContent = sp.toFixed(1) + 's';
  $('#bt').textContent = ((p && bestMap[p.id]) || 0).toFixed(1) + 's';
  $('#dl').style.setProperty('--p', Math.min(100, r / TGT * 100));
  const h = $('#ha');
  h.style.opacity = Math.min(0.6, r / 700);
  h.style.transform = `rotate(${th}deg)`;
  requestAnimationFrame(tick);
}

const GW = [['Kraft paper', 39], ['Matte black box', 59], ['Foil box', 79]];
let gift = ld('gift', { on: false, note: '', w: 0 }), ord = ld('order', null);
if (!GW[gift.w]) gift.w = 0;
const gSave = () => ls('gift', JSON.stringify(gift));
const CT = ['India', 'United States', 'United Kingdom', 'Canada', 'Australia'];
let dm = 0, adr = ld('adr', {});

const LOCAL_PROMOS = { WELCOME10: 0.1, WHIRL15: 0.15, FREESHIP: 'freeship' };
const tot = () => {
  const rate = RATES[activeCur] || 1;
  const cv = v => rate === 1 ? r2(v) : r2(v * rate);
  const sub = r2(cart.reduce((s, l) => s + P[l.p].p * l.q, 0));
  const trioQty = cart.reduce((s, l) => s + (l.t ? l.q : 0), 0);
  const d2 = trioQty >= 3 ? r2(cart.reduce((s, l) => s + (l.t ? P[l.p].p * l.q * 0.15 : 0), 0)) : 0;
  const d = r2(unl ? (sub - d2) * 0.1 : 0);
  let promoDiscount = 0, freeShipPromo = false, promoError = null;
  if (promoCode) {
    const rule = LOCAL_PROMOS[promoCode];
    if (typeof rule === 'number') promoDiscount = r2((sub - d2 - d) * rule);
    else if (rule === 'freeship') freeShipPromo = true;
    else if (MOCK) promoError = 'Invalid promo code.';
  }
  const g = gift.on && cart.length ? GW[gift.w][1] + (gift.eg ? ENGRAVE_FEE : 0) : 0;
  const net = r2(Math.max(0, sub - d - d2 - promoDiscount));
  const sh = cart.length ? (dm ? EXP_SHIP : ((net >= FREE_SHIP || freeShipPromo) ? 0 : STD_SHIP)) : 0;
  const base = {
    currency: activeCur, rate, freeShipThreshold: cv(FREE_SHIP),
    sub: cv(sub), d2: cv(d2), d: cv(d), promoDiscount: cv(promoDiscount),
    promoCode: promoError ? null : (promoCode || null), promoError,
    g: cv(g), sh: cv(sh), tax: 0, taxRate: 0,
    t: rate === 1 ? r2(net + g + sh) : r2(cv(net) + cv(g) + cv(sh))
  };
  if (liveQuote && !MOCK && (!liveQuote.currency || liveQuote.currency === activeCur)) {
    return {
      currency: liveQuote.currency || activeCur,
      rate: liveQuote.rate || rate,
      freeShipThreshold: liveQuote.freeShipThreshold ?? base.freeShipThreshold,
      sub: liveQuote.sub ?? base.sub,
      d2: liveQuote.d2 ?? base.d2,
      d: liveQuote.d ?? base.d,
      promoDiscount: liveQuote.promoDiscount ?? 0,
      promoCode: liveQuote.promoCode || null,
      promoError: liveQuote.promoError || null,
      g: liveQuote.g ?? base.g,
      sh: liveQuote.sh ?? base.sh,
      tax: liveQuote.tax ?? 0,
      taxRate: liveQuote.taxRate ?? 0,
      t: liveQuote.t ?? base.t
    };
  }
  return base;
};

let quoteTimer;
function scheduleQuote(onDone) {
  clearTimeout(quoteTimer);
  if (!cart.length || MOCK) {
    liveQuote = null;
    if (onDone) onDone();
    return;
  }
  quoteTimer = setTimeout(async () => {
    try {
      const q = await WHIRL.api.getQuote({
        items: cart.map(l => ({ productId: P[l.p].id, finish: FN[l.f][0], quantity: l.q, trio: !!l.t })),
        country: adr.co || CT[0],
        currency: activeCur,
        delivery: dm ? 'express' : 'standard',
        gift: gift.on ? { wrap: GW[gift.w][0], note: (gift.note || '').trim(), engraving: gift.eg ? (gift.et || '').trim() : null } : null,
        promo: unl ? { type: 'spin-reward', token: spinToken || undefined } : null,
        promoCode: promoCode || undefined
      });
      liveQuote = q;
      if (q && q.promoError) {
        $('#pm').innerHTML = `<span style="color:var(--err)">${esc(q.promoError)}</span>`;
      }
    } catch (e) {
      liveQuote = null;
    }
    if (onDone) onDone();
  }, 80);
}

function renderPromoMsg(t) {
  const pm = $('#pm');
  if (!pm) return;
  if (promoCode && t.promoError) {
    pm.innerHTML = `<span style="color:var(--err)">${esc(t.promoError)}</span>`;
  } else if (t.promoCode) {
    pm.innerHTML = `Applied <b>${esc(t.promoCode)}</b> <button type="button" id="prm" class="rm" aria-label="Remove promo code">×</button>`;
  } else {
    pm.textContent = '';
  }
}

function cartR(skipQuote) {
  let sub = 0, n = 0;
  $('#items').innerHTML = cart.length ? cart.map((l, i) => {
    const p = P[l.p];
    sub += p.p * l.q;
    n += l.q;
    const stLeft = stockFor(p, l.f);
    const atMax = !hasStock(l.p, 1, l.f);
    return `<div class="ln">${svg(p.b, FN[l.f][1], 'c' + i, p.k)}<div><b>${p.n}</b><small>${FN[l.f][0]}, ${p.m}${l.t ? ', trio set' : ''}</small>${stLeft === 0 ? '<small style="color:var(--err)">Sold out</small>' : ''}<span class="q"><button data-i="${i}" data-d="-1" aria-label="Remove one">−</button>${l.q}<button data-i="${i}" data-d="1" aria-label="Add one"${atMax ? ' disabled' : ''}>+</button><button class="rm" data-rm="${i}" aria-label="Remove ${p.n} from bag">×</button></span></div><b>${money(p.p * l.q)}</b></div>`;
  }).join('') : '<p class="mut">Your bag is empty. Pick a spinner and add it.</p>';
  $('#clr').hidden = !cart.length;
  $('#pf').hidden = !cart.length;
  if ($('#pc') && $('#pc').value !== promoCode) $('#pc').value = promoCode;
  if (!cart.length) liveQuote = null;
  const t = tot();
  const trioQty = cart.reduce((s, l) => s + (l.t ? l.q : 0), 0);
  $('#d2').innerHTML = t.d2
    ? `<span>Trio set, 15% off</span><span>−${fmt(t.d2)}</span>`
    : (trioQty > 0 && trioQty < 3 ? `<span class="mut">Trio set (add ${3 - trioQty} more for 15% off)</span><span class="mut">${fmt(0)}</span>` : '');
  $('#sb').textContent = fmt(t.sub);
  $('#dr').innerHTML = unl && sub ? `<span>Spin reward</span><span>−${fmt(t.d)}</span>` : '';
  $('#dp').innerHTML = t.promoDiscount ? `<span>Promo (${esc(t.promoCode)})</span><span>−${fmt(t.promoDiscount)}</span>` : '';
  $('#tx').innerHTML = t.tax ? `<span>Estimated tax</span><span>${fmt(t.tax)}</span>` : '';
  $('#tt').textContent = fmt(r2(Math.max(0, t.sub - t.d - t.d2 - t.promoDiscount) + t.g + t.tax));
  $('#cc').textContent = n;
  renderPromoMsg(t);
  ls('cart', JSON.stringify(cart));
  sug();
  giftR();
  fsR();
  if (!skipQuote && cart.length && !MOCK) {
    scheduleQuote(() => {
      cartR(true);
      if (!$('[data-v=checkout]').hidden) ckSummaryR();
    });
  } else if (!cart.length) {
    liveQuote = null;
  }
}

$('#items').onclick = e => {
  const rm = e.target.closest('[data-rm]');
  if (rm) {
    const idx = +rm.dataset.rm;
    const removed = cart.splice(idx, 1)[0];
    if (removed) {
      lastRemoved = { line: removed, idx };
      cartR();
      if (!$('[data-v=checkout]').hidden) ckR();
      toast('Removed ' + P[removed.p].n, () => {
        if (!lastRemoved) return;
        cart.splice(Math.min(lastRemoved.idx, cart.length), 0, lastRemoved.line);
        lastRemoved = null;
        cartR();
        if (!$('[data-v=checkout]').hidden) ckR();
      });
    }
    return;
  }
  const b = e.target.closest('[data-d]');
  if (!b) return;
  const idx = +b.dataset.i, delta = +b.dataset.d, l = cart[idx];
  if (!l) return;
  if (delta > 0 && !hasStock(l.p, delta, l.f)) return toast(`Only ${stockFor(P[l.p], l.f)} ${P[l.p].n} in stock`);
  l.q += delta;
  if (l.q < 1) cart.splice(idx, 1);
  cartR();
};

$('#clr').onclick = () => {
  if (!cart.length) return;
  const snapshot = cart.map(l => ({ ...l }));
  cart = [];
  cartR();
  toast('Bag cleared', () => { cart = snapshot; cartR(); });
};

$('#pf').onsubmit = e => {
  e.preventDefault();
  promoCode = ($('#pc').value || '').trim().toUpperCase();
  ls('promoCode', promoCode);
  liveQuote = null;
  cartR();
};
$('#pm').onclick = e => {
  if (e.target.id === 'prm') {
    promoCode = '';
    ls('promoCode', '');
    liveQuote = null;
    cartR();
    if (!$('[data-v=checkout]').hidden) ckR();
  }
};

const op = v => {
  const open = !!v;
  document.body.classList.toggle('open', open);
  $('#bg').setAttribute('aria-expanded', String(open));
  if (open) setTimeout(() => $('#cl').focus(), 20);
  else if ($('.drawer').contains(document.activeElement)) $('#bg').focus();
};
$('#bg').onclick = () => op(1);
$('#cl').onclick = $('#sc').onclick = () => op(0);

$('#go').onclick = () => {
  if (!cart.length) {
    if ($('#pm')) $('#pm').innerHTML = '<span style="color:var(--err)">Your bag is empty — add a spinner first.</span>';
    return toast('Add a spinner first');
  }
  const oos = cart.find(l => !l || !P[l.p] || stockFor(P[l.p], l.f) === 0 || !hasStock(l.p, 0, l.f));
  if (oos) {
    const nm = P[oos.p] ? P[oos.p].n : 'An item';
    if ($('#pm')) $('#pm').innerHTML = `<span style="color:var(--err)">${esc(nm)} exceeds available stock. Adjust your bag first.</span>`;
    return toast(`${nm} exceeds available stock. Adjust your bag first.`);
  }
  op(0);
  if (location.hash === '#checkout') route();
  else location.hash = 'checkout';
};

async function handleSubscribe(input, btn) {
  const v = input.value.trim();
  if (!EMAIL_RE.test(v)) return toast('Enter a valid email to get drop alerts');
  btn.disabled = true;
  try {
    await WHIRL.api.subscribe(v);
    input.value = '';
    toast('You\u2019re on the list. Watch your inbox for the next drop.');
  } catch (e) {
    toast(e.message || 'Could not subscribe. Please try again.');
  } finally {
    btn.disabled = false;
  }
}
$('#nlf').onsubmit = e => { e.preventDefault(); handleSubscribe($('#em'), $('#jn')); };
$('#nlf2').onsubmit = e => { e.preventDefault(); handleSubscribe($('#em2'), $('#jn2')); };

function closePopovers() {
  const thEl = $('#th'), thB = $('#thb'), mp = $('#morep'), mb = $('#moreb');
  if (thEl) thEl.hidden = true;
  if (thB) thB.setAttribute('aria-expanded', 'false');
  if (mp) mp.hidden = true;
  if (mb) mb.setAttribute('aria-expanded', 'false');
}

function theme(n, quiet) {
  document.documentElement.dataset.theme = n;
  ls('theme', n);
  document.querySelectorAll('#th button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === n)));
  const curT = TH.find(t => t[0] === n);
  if (curT && $('#thd')) $('#thd').style.background = `linear-gradient(135deg,${curT[1]} 50%,${curT[2]} 50%)`;
  closePopovers();
  if (!quiet) toast('Theme: ' + n);
}
$('#th').innerHTML = TH.map(t => `<button type="button" role="menuitemradio" data-t="${t[0]}" aria-pressed="false"><i style="background:linear-gradient(135deg,${t[1]} 50%,${t[2]} 50%)"></i><span>${t[0]}</span></button>`).join('');
$('#thb').onclick = e => {
  e.stopPropagation();
  const el = $('#th'), open = el.hidden;
  closePopovers();
  el.hidden = !open;
  $('#thb').setAttribute('aria-expanded', String(open));
};
$('#th').onclick = e => { const b = e.target.closest('[data-t]'); if (b) theme(b.dataset.t); };
const sv0 = ls('theme');
theme(sv0 && TH.some(t => t[0] === sv0) ? sv0 : 'plaster', 1);

const mt = ['Precision bearings', 'Hand-finished metal', 'Flick to test before you buy', 'Free returns for 30 days', 'Break 600 RPM for 10% off']
  .map(s => `<span>${s}</span>`).join('');
$('#mq').innerHTML = mt + mt + mt + mt;
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (document.body.classList.contains('open')) op(0);
    closePopovers();
  }
});
document.addEventListener('click', e => {
  if (!e.target.closest('.th-wrap') && !e.target.closest('.more-wrap')) closePopovers();
});

const KN = { lobe: 'Lobed', star: 'Star', disc: 'Disc', petal: 'Petal', blade: 'Blade', ring: 'Ring', gear: 'Gear', ballarm: 'Ball arm', crescent: 'Crescent', wedge: 'Wedge', rotor: 'Rotor' };
const PG = [['shop', 'Shop'], ['collection', 'Collection'], ['keychains', 'Keychains'], ['trio', 'Build a trio'], ['compare', 'Compare'], ['quiz', 'Find mine'], ['gifts', 'Gift guide'], ['saved', 'Saved']];
const MORE_PG = [['lab', 'Lab'], ['journal', 'Journal'], ['track', 'Track order'], ['help', 'Help & FAQ'], ['contact', 'Contact us'], ['admin', 'Admin portal']];
let kf = 'all', mfFilter = '', bfFilter = '', pfFilter = '', inStockOnly = false;

const gl = p => 4.6 / p.f;
const add = (i, fIdx = fi) => {
  const p = P[i];
  const stVal = stockFor(p, fIdx);
  if (!p || stVal === 0) return toast((p ? p.n : 'Item') + ' is sold out');
  if (!hasStock(i, 1, fIdx)) return toast(`Only ${stVal} ${p.n} in stock`);
  const l = cart.find(x => x.p === i && x.f === fIdx && !x.t);
  l ? l.q++ : cart.push({ p: i, f: fIdx, q: 1 });
  cartR();
  toast(`${p.n} (${FN[fIdx][0]}) added to your bag`);
};
$('#ad').onclick = () => add(pi, fi);

$('#sn').innerHTML = PG.map(p => `<a href="#${p[0]}">${p[1]}</a>`).join('');
$('#morep').innerHTML = MORE_PG.map(p => `<a href="#${p[0]}" role="menuitem">${p[1]}</a>`).join('');
$('#moreb').onclick = e => {
  e.stopPropagation();
  const el = $('#morep'), open = el.hidden;
  closePopovers();
  el.hidden = !open;
  $('#moreb').setAttribute('aria-expanded', String(open));
};

let wl = ld('wl', []).filter(i => P[i]);
const card = (p, i, x) => {
  const cFin = p.df ?? fi;
  const stVal = stockFor(p, cFin);
  const sw = [cFin, 0, 1, 5, 7].filter((v, k, a) => a.indexOf(v) === k).slice(0, 4);
  return `<article class="cd" data-cid="${x + i}" style="position:relative"><button type="button" class="qv-btn" data-qv="${i}" data-f="${cFin}">Quick view</button><button class="hrt" data-h="${i}" aria-pressed="${wl.includes(i)}" aria-label="Save ${p.n}">♥</button><a class="dl" href="#spinner-${p.id}?finish=${encodeURIComponent(FN[cFin][0].toLowerCase())}">${svg(p.b, FN[cFin][1], x + i, p.k)}<b>${p.n}</b></a><span class="mut">${p.m}, ${p.b} arms</span><div class="csw" role="group" aria-label="Preview finish for ${p.n}">${sw.map(f => `<button type="button" data-cf="${f}" data-ci="${i}" data-sid="${x + i}" aria-label="${FN[f][0]}" aria-pressed="${f === cFin}" style="background:linear-gradient(135deg,${FN[f][1][0]},${FN[f][1][1]})"></button>`).join('')}</div><div class="pmeta">${stockBadge(p, cFin)}${p.rating ? starsHtml(p.rating, p.reviewCount) : ''}</div><div class="bar" title="Glide"><i style="width:${gl(p) / 21 * 100}%"></i></div><div class="price" style="font-size:24px">${money(p.p)}</div><div class="row"><button data-t="${i}">Try it</button><button class="a" data-a="${i}" data-f="${cFin}"${stVal === 0 ? ' disabled' : ''}>${stVal === 0 ? 'Sold out' : 'Add'}</button></div></article>`;
};

let qv = '', so = '', ti = -1;
const SO = {
  p: (a, b) => a[0].p - b[0].p,
  pd: (a, b) => b[0].p - a[0].p,
  g: (a, b) => gl(b[0]) - gl(a[0]),
  w: (a, b) => parseW(a[0].w) - parseW(b[0].w),
  r: (a, b) => (b[0].rating || 0) - (a[0].rating || 0)
};

function matchMaterial(m, f) {
  if (!f) return true;
  const s = m.toLowerCase();
  if (f === 'alloy') return s.includes('alloy');
  return s.includes(f);
}
function matchPrice(p, f) {
  if (!f) return true;
  if (f === 'u300') return p < 300;
  if (f === '300-700') return p >= 300 && p <= 700;
  if (f === '700+') return p > 700;
  return true;
}

function coll() {
  $('#ch').innerHTML = ['all', ...new Set(Object.values(KN))].map(k => `<button data-k="${k}" aria-pressed="${k === kf}">${k === 'all' ? 'All' : k}</button>`).join('');
  $('#gd').innerHTML = P.map((p, i) => [p, i])
    .filter(([p]) =>
      (kf === 'all' || KN[p.k || 'lobe'] === kf) &&
      (!qv || (p.n + ' ' + p.m + ' ' + KN[p.k || 'lobe']).toLowerCase().includes(qv)) &&
      matchMaterial(p.m, mfFilter) &&
      (!bfFilter || p.g === bfFilter) &&
      matchPrice(p.p, pfFilter) &&
      (!inStockOnly || p.stock !== 0)
    )
    .sort(SO[so] || (() => 0))
    .map(([p, i]) => card(p, i, 'k')).join('') || '<p class="mut">No spinners match your filters.</p>';
  $('#rc').textContent = $('#gd').querySelectorAll('.cd').length + ' of ' + P.length + ' spinners';
  $('#frst').hidden = !(kf !== 'all' || qv || so || mfFilter || bfFilter || pfFilter || inStockOnly);
}
$('#ch').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { kf = b.dataset.k; coll(); } };
$('#gd').onclick = e => {
  const t = e.target.closest('[data-t]'), a = e.target.closest('[data-a]');
  if (t) { pi = +t.dataset.t; show(); location.hash = 'shop'; }
  if (a) add(+a.dataset.a, a.dataset.f != null ? +a.dataset.f : fi);
};
$('#qs').oninput = e => { qv = e.target.value.trim().toLowerCase(); coll(); };
$('#so').onchange = e => { so = e.target.value; coll(); };
$('#fm').onchange = e => { mfFilter = e.target.value; coll(); };
$('#fbear').onchange = e => { bfFilter = e.target.value; coll(); };
$('#fp').onchange = e => { pfFilter = e.target.value; coll(); };
$('#fin').onchange = e => { inStockOnly = e.target.checked; coll(); };
$('#frst').onclick = () => {
  kf = 'all'; qv = ''; so = ''; mfFilter = ''; bfFilter = ''; pfFilter = ''; inStockOnly = false;
  $('#qs').value = ''; $('#so').value = ''; $('#fm').value = ''; $('#fbear').value = ''; $('#fp').value = ''; $('#fin').checked = false;
  coll();
};

const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const io = new IntersectionObserver(es => es.forEach(x => {
  if (x.isIntersecting) x.target.querySelectorAll('i[data-w]').forEach((b, k) => setTimeout(() => { b.style.width = b.dataset.w + '%'; }, k * 70));
}), { threshold: 0.2 });

function lab() {
  mountExploded($('#lab_exp'), 'lb');
  mountLabSim($('#lab_sim'));
  $('#bb').innerHTML = [
    ['R188 steel', 'The standard bearing. Smooth, affordable and a little noisy. A good first spinner.'],
    ['Hybrid', 'Steel races with ceramic balls. Lighter balls and less friction give a longer, quieter spin.'],
    ['Ceramic', 'Ceramic races and balls. Hard and low-friction, and it stays that way if you keep it clean.']
  ].map(a => `<div class="bx"><h3>${a[0]}</h3><p class="mut">${a[1]}</p></div>`).join('');
  $('#gl').innerHTML = [...P].sort((a, b) => gl(b) - gl(a)).map(p => `<div style="display:grid;grid-template-columns:90px 1fr 48px;gap:12px;align-items:center;margin:10px 0"><b>${p.n}</b><div class="bar"><i data-w="${gl(p) / 21 * 100}" style="width:${RM ? gl(p) / 21 * 100 : 0}%"></i></div><span class="mut">${gl(p).toFixed(0)} s</span></div>`).join('');
  const entries = Object.entries(bestMap).filter(([, sec]) => sec > 0).sort((a, b) => b[1] - a[1]);
  $('#rec').innerHTML = entries.length
    ? `<h2 style="margin-top:40px">Your stage records</h2><div class="cols">${entries.slice(0, 6).map(([id, sec]) => {
        const prod = P.find(x => x.id === id);
        return prod ? `<div class="bx"><h3>${prod.n}</h3><p class="mut" style="margin:0">Best spin: <b>${Number(sec).toFixed(1)} s</b></p></div>` : '';
      }).join('')}</div>`
    : '';
}

const SIM_METALS = {
  Aluminum: { mass: 0.78, density: '2.7 g/cm³', hz: 185, desc: 'Fast wind-up, feather feel' },
  'Stainless steel': { mass: 1.12, density: '7.9 g/cm³', hz: 145, desc: 'Crisp inertia, cool hand feel' },
  Brass: { mass: 1.28, density: '8.5 g/cm³', hz: 112, desc: 'Deepest hum, longest momentum' },
  Titanium: { mass: 0.94, density: '4.5 g/cm³', hz: 215, desc: 'Agile strength, crisp ring' }
};
const SIM_BEARS = {
  R188: { mu: 1.0, label: 'R188 Steel' },
  Hybrid: { mu: 0.72, label: 'Hybrid' },
  Ceramic: { mu: 0.48, label: 'Ceramic' }
};

function mountLabSim(root) {
  if (!root || root.dataset.simMounted === '1') return;
  root.dataset.simMounted = '1';
  let metal = 'Brass', bear = 'Hybrid', oilDrop = false;

  const paint = () => {
    const m = SIM_METALS[metal], b = SIM_BEARS[bear];
    const fEff = (0.58 * b.mu * (oilDrop ? 0.72 : 1)) / m.mass;
    const coast = Math.log(100) / fEff;
    const fBase = (0.58 * 1.0) / SIM_METALS.Aluminum.mass;
    const W = 520, H = 210, PX = 38, PY = 18, PW = W - PX - 16, PH = H - PY - 28;
    const xOf = s => PX + (s / 25) * PW;
    const yOf = rpm => PY + (1 - Math.min(1000, rpm) / 1000) * PH;
    const pts = f => Array.from({ length: 51 }, (_, k) => {
      const s = k * 0.5;
      return `${xOf(s).toFixed(1)},${yOf(1000 * Math.exp(-f * s)).toFixed(1)}`;
    });
    const curvePts = pts(fEff);
    const basePts = pts(fBase);
    const areaPts = `${xOf(0).toFixed(1)},${yOf(0).toFixed(1)} ${curvePts.join(' ')} ${xOf(25).toFixed(1)},${yOf(0).toFixed(1)}`;
    const y600 = yOf(600).toFixed(1);
    const exactMatches = P.filter(p => p.m === metal && p.g === bear);
    const matches = (exactMatches.length ? exactMatches : P.filter(p => p.m === metal)).slice(0, 4);

    root.innerHTML = `<div class="sim-box">
      <div class="dh" style="margin-bottom:4px">
        <div><h2 style="margin:0;font-size:clamp(24px,3vw,32px)">Spin Decay &amp; Acoustics Simulator</h2><p class="mut" style="margin:4px 0 0">Compare how metal mass, bearing grade, and oil shape coast-down from 1,000 RPM.</p></div>
        <button type="button" class="ghost" data-sim-tone style="padding:8px 16px;font-size:14px">Preview ${m.hz} Hz hum</button>
      </div>
      <div class="sim-grid">
        <div>
          <div class="sim-group">
            <label class="mut">Body metal (${m.density} · ${m.desc})</label>
            <div class="chips" style="margin:0">${Object.keys(SIM_METALS).map(k => `<button type="button" data-sim-m="${k}" aria-pressed="${k === metal}">${k}</button>`).join('')}</div>
          </div>
          <div class="sim-group">
            <label class="mut">Bearing grade</label>
            <div class="chips" style="margin:0">${Object.entries(SIM_BEARS).map(([k, v]) => `<button type="button" data-sim-b="${k}" aria-pressed="${k === bear}">${v.label}</button>`).join('')}</div>
          </div>
          <div class="sim-group" style="margin-bottom:0">
            <label class="chk-pill"><input type="checkbox" data-sim-oil${oilDrop ? ' checked' : ''}>Add 1 drop bearing oil (−28% friction)</label>
          </div>
          <div class="sim-kpis">
            <div><small>Coast time</small><b>${coast.toFixed(1)} s</b></div>
            <div><small>Inertia factor</small><b>${m.mass.toFixed(2)}×</b></div>
            <div><small>Peak hum</small><b>${m.hz} Hz</b></div>
          </div>
        </div>
        <div class="sim-chart">
          <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="RPM decay curve over 25 seconds">
            <defs>
              <linearGradient id="simGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--acc)" stop-opacity=".35"/><stop offset="100%" stop-color="var(--acc)" stop-opacity="0"/></linearGradient>
            </defs>
            ${[0, 500, 1000].map(r => `<g><line x1="${PX}" y1="${yOf(r).toFixed(1)}" x2="${PX + PW}" y2="${yOf(r).toFixed(1)}" stroke="var(--line)" stroke-width="1"/><text x="${PX - 6}" y="${(yOf(r) + 4).toFixed(1)}" text-anchor="end" fill="var(--mut)" font-size="10">${r}</text></g>`).join('')}
            <line x1="${PX}" y1="${y600}" x2="${PX + PW}" y2="${y600}" stroke="var(--acc)" stroke-dasharray="4 4" stroke-opacity=".6"/>
            <text x="${PX + PW}" y="${+y600 - 4}" text-anchor="end" fill="var(--acc)" font-size="10">600 RPM reward</text>
            ${[0, 5, 10, 15, 20, 25].map(s => `<text x="${xOf(s).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="var(--mut)" font-size="10">${s}s</text>`).join('')}
            <polyline fill="none" stroke="var(--mut)" stroke-opacity=".45" stroke-width="1.6" stroke-dasharray="4 3" points="${basePts.join(' ')}"/>
            <polygon fill="url(#simGrad)" points="${areaPts}"/>
            <polyline fill="none" stroke="var(--acc)" stroke-width="2.6" stroke-linecap="round" points="${curvePts.join(' ')}"/>
            <circle cx="${xOf(Math.min(25, coast)).toFixed(1)}" cy="${yOf(10).toFixed(1)}" r="4" fill="var(--acc)"/>
          </svg>
          <div style="display:flex;justify-content:space-between;gap:12px;font-size:12px;color:var(--mut);margin-top:4px;flex-wrap:wrap">
            <span>Solid line: ${metal} · ${b.label}${oilDrop ? ' · +1 drop' : ''}</span>
            <span>Dashed: Aluminum R188 dry baseline</span>
          </div>
        </div>
      </div>
      <div class="sim-matches"><span class="mut" style="font-size:13px">${exactMatches.length ? 'Exact catalog matches:' : 'Made in ' + metal + ':'}</span>${matches.map(p => `<a class="sim-match" href="#spinner-${p.id}">${p.n} · ${p.g} · ${money(p.p)}</a>`).join('')}</div>
    </div>`;
  };

  paint();

  root.onclick = e => {
    const mBtn = e.target.closest('[data-sim-m]');
    if (mBtn) { metal = mBtn.dataset.simM; paint(); return; }
    const bBtn = e.target.closest('[data-sim-b]');
    if (bBtn) { bear = bBtn.dataset.simB; paint(); return; }
    if (e.target.closest('[data-sim-tone]')) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return toast('Audio synthesis unavailable in this browser');
        const ctx = new AC(), osc = ctx.createOscillator(), gain = ctx.createGain();
        const f = SIM_METALS[metal].hz;
        osc.type = bear === 'Ceramic' ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f * (bear === 'Ceramic' ? 1.15 : 1), ctx.currentTime);
        gain.gain.setValueAtTime(0.001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(oilDrop ? 0.06 : 0.11, ctx.currentTime + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.65);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(); osc.stop(ctx.currentTime + 0.68);
        setTimeout(() => { try { ctx.close(); } catch (err) {} }, 750);
      } catch (err) {}
    }
  };
  root.onchange = e => {
    if (e.target.matches('[data-sim-oil]')) { oilDrop = e.target.checked; paint(); }
  };
}

const JR = [
  ['How a bearing decides how long you spin', 'A spinner is a weight on a bearing. After you let go, only friction in the bearing and drag from the air slow it down. Smoother balls and cleaner races mean less friction, so the same flick lasts longer. That is why Halo and Nova are both lobed designs and still feel nothing alike. One drop of light bearing oil can change a spinner more than a new finish.'],
  ['Brass or titanium: weight you can hear', 'Brass is nearly twice as dense as titanium. That puts more mass at the tips, which gives a lower hum and a long, slow wind-down. Titanium is lighter, winds up faster and stays cool in the hand. If you spin in short bursts, start with titanium. If you want one patient spin, choose brass.'],
  ['Five ways to hold a spinner', 'Pinch the center between thumb and forefinger and flick an arm with your other hand. Rest it on a flat palm and push with a thumb. Set it on a table and flick it like a coin. Balance it on a fingertip. Or keep it going with small taps, which is how the stage on the Shop page works: drag around the edge and let go.']
];
const FQ = [
  ['Where do you ship, and what does it cost?', `We ship to India, the United States, the United Kingdom, Canada and Australia. Standard delivery takes 5 to 7 business days and is free on orders over ${money(FREE_SHIP)}, otherwise ${money(STD_SHIP)}. Express takes 2 to 3 business days for ${money(EXP_SHIP)}.`],
  ['What is your returns policy?', 'Return any unused spinner in its original packaging within 30 days of delivery for a refund of the item price.'],
  ['How do I unlock the spin reward?', 'Spin the stage past 600 RPM. The 10% discount then applies to your whole bag, and your progress is saved in this browser.'],
  ['Do you have promo codes?', 'Try WELCOME10 (10% off), WHIRL15 (15% off), or FREESHIP in the bag drawer or at checkout.'],
  ['How can I track an order?', 'Visit the Track order page with your order ID (like WH-12345) and email address to view live status and delivery updates.'],
  ['What does the bearing grade mean?', 'R188 is the standard steel bearing, Hybrid swaps in ceramic balls, and Ceramic is ceramic throughout. The Lab page shows how they differ.'],
  ['How do I look after a spinner?', 'Wipe it with a dry cloth, add one drop of light bearing oil to each bearing now and then, and keep it away from water and sand.'],
  ['How does the trio set work?', 'Pick any three spinners on the Build a trio page. Those three take 15% off, and the spin reward then takes 10% off what remains.'],
  ['Can I change the look of the site?', 'Yes. The six colored dots in the top bar switch themes, and your choice is saved in this browser.']
];
$('#jr').innerHTML = JR.map((a, i) => `<details${i ? '' : ' open'}><summary>${a[0]}</summary><p>${a[1]}</p></details>`).join('');
$('#fq').innerHTML = FQ.map(a => `<details><summary>${a[0]}</summary><p>${a[1]}</p></details>`).join('');

let tri = ld('tri', []).filter(x => x && P[x.i] && stockFor(P[x.i], x.f) !== 0).slice(0, 3);
function trio() {
  const full = r2(tri.reduce((s, slot) => s + P[slot.i].p, 0)), save = tri.length === 3 ? r2(full * 0.15) : 0;
  $('#tr').innerHTML = [0, 1, 2].map(slotIdx => {
    const slot = tri[slotIdx], p = slot && P[slot.i];
    if (!p) return '<div class="sl-wrap"><div class="sl">Pick a spinner</div></div>';
    const fin = FN[slot.f][1];
    return `<div class="sl-wrap"><button class="sl f" data-r="${slotIdx}" aria-label="Remove ${p.n}">${svg(p.b, fin, 't' + slotIdx, p.k)}<small>${p.n}</small></button><select class="sl-fin" data-tf="${slotIdx}" aria-label="Finish for ${p.n}">${FN.map((f, x) => `<option value="${x}"${x === slot.f ? ' selected' : ''}>${f[0]}</option>`).join('')}</select></div>`;
  }).join('');
  const shapes = new Set(tri.map(s => KN[P[s.i].k || 'lobe'])), mats = new Set(tri.map(s => P[s.i].m));
  const avgGlide = tri.length ? (tri.reduce((sum, s) => sum + gl(P[s.i]), 0) / tri.length).toFixed(0) : 0;
  const mixNote = tri.length ? `${shapes.size} shape${shapes.size === 1 ? '' : 's'} · ${mats.size} material${mats.size === 1 ? '' : 's'} · avg glide ${avgGlide} s` : '';
  $('#tb2').innerHTML = `<div><b class="price">${money(r2(full - save))}</b> <span class="mut">${save ? `<s>${money(full)}</s>, you save ${money(save)}` : `${3 - tri.length} more to go`}</span>${mixNote ? `<small class="mut" style="display:block;margin-top:4px">${mixNote}</small>` : ''}</div><div><button class="ghost" id="tclr"${!tri.length ? ' disabled' : ''}>Clear</button><button class="ghost" id="tshare"${!tri.length ? ' disabled' : ''}>Copy link</button><button class="ghost" id="sr">Surprise me</button><button class="btn" id="at"${tri.length < 3 ? ' disabled' : ''}>Add trio to bag</button></div>`;
  const pickedIds = tri.map(s => s.i);
  $('#tg2').innerHTML = P.map((p, i) => {
    const pFin = p.df ?? fi, fin = FN[pFin][1], isOn = pickedIds.includes(i), slotMatch = tri.find(s => s.i === i);
    const useFin = slotMatch ? FN[slotMatch.f][1] : fin;
    return `<button class="cd${isOn ? ' on' : ''}" data-p="${i}" aria-pressed="${isOn}"${p.stock === 0 ? ' disabled' : ''}>${svg(p.b, useFin, 'u' + i, p.k)}<b>${p.n}</b><span class="mut">${KN[p.k || 'lobe']}, ${p.m}</span>${stockBadge(p, pFin)}<span class="price" style="font-size:22px">${money(p.p)}</span></button>`;
  }).join('');
}
document.querySelector('[data-v=trio]').onchange = e => {
  const sel = e.target.closest('[data-tf]');
  if (!sel) return;
  const slotIdx = +sel.dataset.tf;
  if (tri[slotIdx]) {
    tri[slotIdx].f = +sel.value;
    ls('tri', JSON.stringify(tri));
    trio();
  }
};
document.querySelector('[data-v=trio]').onclick = e => {
  const r = e.target.closest('[data-r]'), c = e.target.closest('[data-p]'), id = e.target.id;
  if (r) tri.splice(+r.dataset.r, 1);
  else if (c) {
    const i = +c.dataset.p;
    if (P[i].stock === 0) return toast(P[i].n + ' is sold out');
    const x = tri.findIndex(s => s.i === i);
    if (x >= 0) tri.splice(x, 1);
    else if (tri.length < 3) tri.push({ i, f: P[i].df ?? fi });
    else toast('Your trio is full. Remove one first.');
  } else if (id === 'tclr') {
    tri = [];
  } else if (id === 'tshare' && tri.length) {
    const shareUrl = location.origin + location.pathname + '#trio?s=' + tri.map(s => P[s.i].id + ':' + encodeURIComponent(FN[s.f][0].toLowerCase())).join(',');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareUrl).then(() => toast('Trio link copied')).catch(() => toast(shareUrl));
    } else toast(shareUrl);
    return;
  } else if (id === 'sr') {
    const avail = P.map((p, i) => [p, i]).filter(a => a[0].stock !== 0);
    const ks = [...new Set(avail.map(a => a[0].k || 'lobe'))].sort(() => Math.random() - 0.5).slice(0, 3);
    tri = ks.map(k => {
      const o = avail.filter(a => (a[0].k || 'lobe') === k).map(a => a[1]);
      const idx = o[Math.random() * o.length | 0];
      return { i: idx, f: P[idx].df ?? fi };
    });
  } else if (id === 'at' && tri.length === 3) {
    const out = tri.find(slot => !hasStock(slot.i, 1, slot.f));
    if (out != null && cart.find(x => x.p === out.i && x.f === out.f && !x.t) == null) {
      return toast(`${P[out.i].n} does not have enough stock left`);
    }
    tri.forEach(slot => {
      const s = cart.findIndex(x => x.p === slot.i && x.f === slot.f && !x.t);
      if (s >= 0 && --cart[s].q < 1) cart.splice(s, 1);
      if (!hasStock(slot.i, 1, slot.f)) return;
      const l = cart.find(x => x.p === slot.i && x.f === slot.f && x.t);
      l ? l.q++ : cart.push({ p: slot.i, f: slot.f, q: 1, t: 1 });
    });
    tri = [];
    cartR();
    toast('Trio added to your bag, 15% off');
    op(1);
  } else return;
  ls('tri', JSON.stringify(tri));
  trio();
};

const KD = {
  lobe: 'A rounded lobe on every arm, the classic silhouette. Forgiving to start and easy to keep balanced.',
  star: 'Sharp points that cut the air and catch the light. A little more drag than a rounded arm, and plenty of visual snap.',
  disc: 'Heavy discs at the ends of slim arms put the weight far from the center, so it winds up slowly and holds its speed.',
  petal: 'Wide petals with a pinhole in each. The open shape turns into a blur of flower as it spins.',
  blade: 'Hooked blades sweep one way, so the shape reads as motion even when it is still.',
  ring: 'A continuous outer ring on spokes works like a flywheel and keeps the spin steady.',
  gear: 'A toothed rim and cutouts give it a mechanical look and a tactile edge under the thumb.',
  ballarm: 'Slim arms end in polished steel spheres, so the weight sits far from the center of a machined cap. It spins slowly and steadily.',
  crescent: 'Hooked crescent blades with riveted arms sweep around the hub. The flat plated faces catch light like a mirror.',
  wedge: 'Faceted wedges ride on a perforated spoke ring around a domed hub. Each face reflects its own color.',
  rotor: 'A rounded triangle with slotted corners and a deep center ring. The smooth, polished faces keep the spin steady.'
};
const BD = {
  R188: 'R188 steel bearing. Smooth and dependable, with a little audible hum.',
  Hybrid: 'Hybrid bearing. Ceramic balls in steel races give a longer, quieter spin.',
  Ceramic: 'Ceramic bearing. The lowest friction in the range, so it keeps going the longest.'
};
['lobe', 'star', 'crescent', 'gear'].forEach(k => {
  KN['kc_' + k] = 'Keychain';
  KD['kc_' + k] = 'A pocket-size version of a full-size shape, with a steel split ring through one arm. Light enough to clip to keys or a bag zip.';
});
const sz = p => KN[p.k || 'lobe'] === 'Keychain' ? 'about 62 mm across' : 'about 78 mm across';
const care = p => (/Brass/.test(p.m) ? 'Wipe with a dry cloth. Brass darkens to a warm patina; buff it gently if you want it bright.' : /plated/i.test(p.m) ? 'Wipe with a soft dry cloth. Avoid solvents and scratches to protect the plating.' : /aluminum/i.test(p.m) ? 'Wipe with a damp cloth and dry it. Skip abrasive cleaners, which can wear the anodized color.' : /steel/i.test(p.m) ? 'Wipe dry after handling and keep it away from salt water.' : 'A damp cloth is all it needs.') + (p.g === 'Ceramic' ? ' Keep the bearing clean and dry; it needs no oil.' : ' Add one drop of light bearing oil now and then.');
const mf = m => /Brass/.test(m) ? 'Warm and heavy, with a patina that builds over time.' : /steel/i.test(m) ? 'Cool, dense and punchy.' : /zinc/i.test(m) ? 'Dense and cool, with a mirror-bright plated finish.' : /Titanium/.test(m) ? 'Light for its strength and always cool to hold.' : 'Light and quick to start.';
const SPR = p => [['Material', p.m], ['Shape', KN[p.k || 'lobe']], ['Size', sz(p)], ['Finish', FN[fi][0]], ['Arms', p.b], ['Weight', p.w], ['Bearing', p.g], ['Glide here', gl(p).toFixed(0) + ' s']]
  .map(a => `<div><dt>${a[0]}</dt><dd>${a[1]}</dd></div>`).join('');

let di = -1, detView = 'stage', rv = ld('rv', []).filter(i => P[i]);
const rcard = (j, fin, x) => {
  const q = P[j];
  return `<a class="cd dl" href="#spinner-${q.id}">${svg(q.b, fin, x + j, q.k)}<b>${q.n}</b><span class="mut">${KN[q.k || 'lobe']}, ${money(q.p)}</span></a>`;
};

async function loadReviews(p) {
  const box = $('#rev-box');
  if (!box) return;
  try {
    const data = await WHIRL.api.getReviews(p.id);
    p.rating = data.averageRating || p.rating;
    p.reviewCount = data.count || 0;
    const list = data.reviews || [];
    box.innerHTML = `<div class="dg" style="align-items:start;margin:16px 0 32px"><div class="bx"><h3 style="margin-bottom:4px">Customer reviews</h3><p class="mut" style="margin:0 0 12px">${list.length ? `${starsHtml(data.averageRating, list.length)}` : 'No reviews yet. Be the first to review ' + p.n + '.'}</p>${list.map(r => `<div class="rev-card"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span><b>${r.name}</b>${r.verified ? '<span class="adm-pill ok" style="margin-left:6px">✓ Verified buyer</span>' : ''}</span><span class="star">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span></div><p class="mut" style="margin:6px 0 0">${r.comment}</p></div>`).join('')}</div><form class="bx" id="rev-form" novalidate><h3>Write a review</h3><label class="fl">Your name<input id="rv_n" maxlength="60" value="${esc(user ? user.name : '')}" required></label><label class="fl">Rating<select id="rv_r"><option value="5">5 — Love it</option><option value="4">4 — Great</option><option value="3">3 — Good</option><option value="2">2 — Fair</option><option value="1">1 — Poor</option></select></label><label class="fl">Review<textarea id="rv_c" rows="3" maxlength="400" required placeholder="How does it spin and feel?"></textarea></label><button type="submit" class="btn" id="rv_b">Submit review</button><p id="rv_m" class="mut" style="font-size:14px;margin:8px 0 0"></p></form></div>`;
    $('#rev-form').onsubmit = async e => {
      e.preventDefault();
      const nm = $('#rv_n').value.trim(), cm = $('#rv_c').value.trim(), rt = +$('#rv_r').value, msg = $('#rv_m'), btn = $('#rv_b');
      if (!nm || !cm) { msg.textContent = 'Please enter your name and review.'; return; }
      btn.disabled = true;
      msg.textContent = '';
      try {
        await WHIRL.api.addReview(p.id, { name: nm, rating: rt, comment: cm });
        toast('Thank you for your review.');
        loadReviews(p);
      } catch (err) {
        msg.textContent = (err && err.message) || 'Could not post review.';
      } finally {
        btn.disabled = false;
      }
    };
  } catch (e) {
    box.innerHTML = '';
  }
}

let detLight = 35, detGloss = false, detOm = 0, detTh = 0, detRaf = 0, detLast = 0, detDrag = 0, detPa = 0, detPt = 0;
function stopDetStage() {
  if (detRaf) { cancelAnimationFrame(detRaf); detRaf = 0; }
  detOm = 0; detDrag = 0;
}
function applyDetLighting() {
  const sh = $('#dt_sheen'), deg = $('#dt_ldeg'), glBtn = $('#dt_gloss'), stg = $('#dt_stage');
  const rad = detLight * Math.PI / 180;
  const x = (50 + Math.cos(rad) * 28).toFixed(1), y = (50 + Math.sin(rad) * 28).toFixed(1);
  if (sh) {
    sh.style.background = `radial-gradient(circle at ${x}% ${y}%, rgba(255,255,255,${detGloss ? '.82' : '.42'}), transparent ${detGloss ? '48%' : '60%'})`;
  }
  if (stg && !RM) {
    const rx = (-Math.sin(rad) * (detGloss ? 8 : 5)).toFixed(2), ry = (Math.cos(rad) * (detGloss ? 8 : 5)).toFixed(2);
    stg.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
  }
  if (deg) deg.textContent = detLight + '°';
  if (glBtn) { glBtn.setAttribute('aria-pressed', String(detGloss)); glBtn.textContent = detGloss ? 'Gloss' : 'Satin'; }
}
function startDetStageLoop() {
  if (detRaf || detView !== 'stage') return;
  detLast = performance.now();
  const step = t => {
    if (detView !== 'stage' || $('[data-v=detail]').hidden) { detRaf = 0; return; }
    const dt = Math.min(0.05, Math.max(0.004, (t - detLast) / 1000));
    detLast = t;
    const p = P[di];
    if (!detDrag && p) {
      detOm *= Math.exp(-p.f * dt);
      if (Math.abs(detOm) < 3) detOm = 0;
      detTh += detOm * dt;
    }
    const svEl = $('#dt_stage svg');
    if (svEl && !RM) svEl.style.transform = `rotate(${detTh}deg)`;
    const rpmEl = $('#dt_rpm');
    if (rpmEl) rpmEl.textContent = String(Math.round(Math.abs(detOm) / 6));
    if (detDrag || Math.abs(detOm) > 0) detRaf = requestAnimationFrame(step);
    else detRaf = 0;
  };
  detRaf = requestAnimationFrame(step);
}

function det(i, requestedFinish) {
  if (requestedFinish) {
    const idx = FN.findIndex(f => f[0].toLowerCase() === requestedFinish.toLowerCase());
    if (idx >= 0) fi = idx;
  } else if (i !== di && P[i].df != null) {
    fi = P[i].df;
  }
  if (i !== di) { detView = 'stage'; stopDetStage(); detTh = 0; }
  di = i;
  rv = [i, ...rv.filter(x => x !== i)].slice(0, 6);
  ls('rv', JSON.stringify(rv));
  const p = P[i], k = p.k || 'lobe', fin = FN[fi][1], stVal = stockFor(p, fi), img = imageFor(p, fi);
  if (!img) detView = 'stage';
  if (detView !== 'stage') stopDetStage();
  const seen = new Set([k]), rel = [];
  P.forEach((q, j) => {
    const t = q.k || 'lobe';
    if (!seen.has(t) && rel.length < 3) { seen.add(t); rel.push(j); }
  });
  const stgControls = detView === 'stage'
    ? `<div class="det-ctrls"><div class="det-row"><button type="button" class="btn" id="dt_flick" style="padding:8px 18px;font-size:14px">Flick here</button><span class="mut" style="font-size:14px"><b id="dt_rpm" style="color:var(--ink)">${Math.round(Math.abs(detOm) / 6)}</b> RPM · drag or tilt light</span><button type="button" class="ghost" id="dt_gloss" aria-pressed="${detGloss}" style="padding:6px 14px;font-size:13px">${detGloss ? 'Gloss' : 'Satin'}</button></div><label class="det-light">Light angle <input type="range" id="dt_lang" min="0" max="360" value="${detLight}" aria-label="Finish light angle"><span id="dt_ldeg">${detLight}°</span></label></div>`
    : '';
  $('#dt').innerHTML = `<a href="#collection" class="mut">Back to collection</a><div class="dg"><div style="text-align:center">${img ? `<div class="vtabs"><button data-dv="stage" aria-pressed="${detView === 'stage'}">Stage render</button><button data-dv="photo" aria-pressed="${detView === 'photo'}">Photo</button></div>` : ''}<div class="big${detView === 'stage' ? ' is-stage' : ''}" id="dt_stage">${detView === 'photo' && img ? `<img src="${esc(img)}" alt="${p.n} in ${FN[fi][0]}">` : `${svg(p.b, fin, 'dv', p.k)}<div class="det-sheen" id="dt_sheen"></div>`}</div>${stgControls}</div><div><h1>${p.n}</h1><p class="sub">${p.t}</p><div class="pmeta">${stockBadge(p, fi)}${p.rating ? starsHtml(p.rating, p.reviewCount) : ''}</div><div class="fin" role="group" aria-label="Finish" style="margin-top:20px">${FN.map((f, x) => `<button data-f="${x}" aria-label="${f[0]}" aria-pressed="${x === fi}" style="background:linear-gradient(135deg,${f[1][0]},${f[1][1]})"></button>`).join('')}<span class="mut">${FN[fi][0]}</span></div><div class="buy"><div class="price">${money(p.p)}</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="ghost" data-t="${i}">Try on hero stage</button><button class="ghost" data-c="${i}">Compare</button><button class="ghost hs" data-h="${i}" aria-pressed="${wl.includes(i)}" aria-label="Save for later"></button><button class="ghost" data-share="1">Copy link</button><button class="btn" data-a="${i}"${stVal === 0 ? ' disabled' : ''}>${stVal === 0 ? 'Sold out' : 'Add to bag'}</button></div></div>${restockHtml(p, fi, 'det_n')}<dl>${SPR(p)}</dl></div></div><div class="cols"><div class="bx"><h3>Design</h3><p class="mut">${KD[k] || KD.lobe}</p></div><div class="bx"><h3>Material</h3><p class="mut">${p.m}. ${mf(p.m)}</p></div><div class="bx"><h3>Bearing</h3><p class="mut">${BD[p.g] || (p.g + ' bearing.')}</p></div><div class="bx"><h3>Care</h3><p class="mut">${care(p)}</p></div><div class="bx"><h3>Delivery and returns</h3><p class="mut">Free standard shipping on orders over ${money(FREE_SHIP)}. Return any unused spinner within 30 days.</p></div></div><h2>Spec card</h2><section class="sheet"><div class="sv">${svg(p.b, fin, 'sh', p.k)}</div><div><b class="logo">whirl<i>.</i></b><h2 style="margin:4px 0">${p.n}</h2><p class="mut" style="margin:0">${p.t}</p><dl>${SPR(p)}</dl><p class="mut" style="margin:0">${FN[fi][0]} finish, ${money(p.p)}</p></div><button class="ghost noprint" data-pr="1">Print this card</button></section><h2>Reviews</h2><div id="rev-box"></div>${rv.length > 1 ? `<h2>Recently viewed</h2><div class="grid" style="margin:16px 0 40px">${rv.slice(1, 5).map(j => rcard(j, fin, 'r')).join('')}</div>` : ''}<h2>Pairs well with</h2><div class="grid" style="margin-top:16px">${rel.map(j => rcard(j, fin, 'e')).join('')}</div>`;
  if (detView === 'stage') applyDetLighting();
  const sb = $('#sticky_buy');
  if (sb) {
    sb.innerHTML = `<div><small class="mut">${p.n} · ${FN[fi][0]}</small><b>${money(p.p)}</b></div><button class="btn" data-sa-det="${i}"${stVal === 0 ? ' disabled' : ''}>${stVal === 0 ? 'Sold out' : 'Add to bag'}</button>`;
    sb.onclick = () => add(i, fi);
  }
  loadReviews(p);
}

$('#dt').onclick = e => {
  if (e.target.id === 'dt_flick') {
    detOm = Math.min(MX, Math.max(detOm, 0) + 1800);
    if (WHIRL.audio) WHIRL.audio.click();
    startDetStageLoop();
    return;
  }
  if (e.target.id === 'dt_gloss') { detGloss = !detGloss; applyDetLighting(); return; }
  const t = e.target.closest('[data-t]'), a = e.target.closest('[data-a]'), f = e.target.closest('[data-f]'), c = e.target.closest('[data-c]'), pr = e.target.closest('[data-pr]'), sh = e.target.closest('[data-share]'), dv = e.target.closest('[data-dv]');
  if (pr) { try { print(); } catch (x) { toast('Printing is not available here. Open this page in your browser to print.'); } }
  else if (dv) { detView = dv.dataset.dv; det(di); }
  else if (sh) {
    const p = P[di];
    const url = location.origin + location.pathname + '#spinner-' + p.id + '?finish=' + encodeURIComponent(FN[fi][0].toLowerCase());
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => toast('Link copied')).catch(() => toast(url));
    } else toast(url);
  }
  else if (t) { pi = +t.dataset.t; show(); location.hash = 'shop'; }
  else if (a) add(+a.dataset.a, fi);
  else if (c) cmpAdd(+c.dataset.c);
  else if (f) { fi = +f.dataset.f; show(); det(di, FN[fi][0]); }
};
$('#dt').oninput = e => {
  if (e.target.id === 'dt_lang') { detLight = +e.target.value; applyDetLighting(); }
};
const dtAng = e => {
  const r = $('#dt_stage').getBoundingClientRect();
  return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI;
};
$('#dt').onpointerdown = e => {
  const stg = e.target.closest('#dt_stage');
  if (!stg || detView !== 'stage') return;
  detDrag = 1;
  try { stg.setPointerCapture(e.pointerId); } catch (err) {}
  detPa = dtAng(e); detPt = performance.now(); detOm = 0;
  startDetStageLoop();
};
$('#dt').onpointermove = e => {
  if (!detDrag) return;
  const a = dtAng(e), n = performance.now();
  let d = a - detPa;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  detTh += d;
  detOm = Math.max(-MX, Math.min(MX, detOm * 0.6 + d / Math.max(0.008, (n - detPt) / 1000) * 0.4));
  detPa = a; detPt = n;
};
$('#dt').onpointerup = $('#dt').onpointercancel = () => {
  if (!detDrag) return;
  detDrag = 0;
  if (performance.now() - detPt > 90) detOm = 0;
  else if (WHIRL.audio && Math.abs(detOm) > 200) WHIRL.audio.click();
};

if (!RM) {
  const z = () => { st.style.setProperty('--mx', 0); st.style.setProperty('--my', 0); };
  st.addEventListener('pointermove', e => {
    if (drag || e.pointerType !== 'mouse') return;
    const r = st.getBoundingClientRect();
    st.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5) * 2);
    st.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5) * 2);
  });
  st.addEventListener('pointerleave', z);
  st.addEventListener('pointerdown', z);
}

let cmp = ld('cmp', [0, 4, 5]).filter(i => P[i]).slice(0, 3);
const cmpSave = () => ls('cmp', JSON.stringify(cmp));
function cmpAdd(i) {
  if (!cmp.includes(i)) {
    if (cmp.length >= 3) cmp.shift();
    cmp.push(i);
    cmpSave();
  }
  location.hash = 'compare';
}
let cmpRaceState = [], cmpRaceRaf = 0, cmpRaceLast = 0;
function stopCompareRace() {
  if (cmpRaceRaf) { cancelAnimationFrame(cmpRaceRaf); cmpRaceRaf = 0; }
}
function resetCompareRace() {
  stopCompareRace();
  cmpRaceState.forEach(l => {
    l.om = 0; l.th = 0; l.sec = 0; l.done = false;
    if (l.svgEl) l.svgEl.style.transform = '';
    if (l.rpmEl) l.rpmEl.textContent = '0';
    if (l.secEl) l.secEl.textContent = '0.0s';
    if (l.barEl) l.barEl.style.width = '0%';
    if (l.laneEl) l.laneEl.classList.remove('is-win');
    if (l.winEl) l.winEl.hidden = true;
  });
}
function startCompareRace() {
  stopCompareRace();
  if (!cmpRaceState.length) return;
  cmpRaceState.forEach(l => {
    l.om = 6000; l.sec = 0; l.done = false;
    if (l.laneEl) l.laneEl.classList.remove('is-win');
    if (l.winEl) l.winEl.hidden = true;
  });
  cmpRaceLast = performance.now();
  const step = t => {
    const dt = Math.min(0.05, Math.max(0.004, (t - cmpRaceLast) / 1000));
    cmpRaceLast = t;
    let active = 0;
    cmpRaceState.forEach(l => {
      if (l.om > 0) {
        active++;
        l.om *= Math.exp(-l.p.f * dt);
        l.sec += dt;
        l.th += l.om * dt;
        if (Math.abs(l.om) < 60) { l.om = 0; l.done = true; }
      }
      const rpm = Math.round(Math.abs(l.om) / 6);
      if (!RM && l.svgEl) l.svgEl.style.transform = `rotate(${l.th}deg)`;
      if (l.rpmEl) l.rpmEl.textContent = String(rpm);
      if (l.secEl) l.secEl.textContent = l.sec.toFixed(1) + 's';
      if (l.barEl) l.barEl.style.width = Math.min(100, (rpm / 1000) * 100) + '%';
    });
    if (cmpRaceState.length > 1) {
      const lead = [...cmpRaceState].sort((a, b) => (b.sec - a.sec) || (b.om - a.om))[0];
      cmpRaceState.forEach(l => {
        const isWin = l === lead && lead.sec > 0;
        if (l.laneEl) l.laneEl.classList.toggle('is-win', isWin);
        if (l.winEl) {
          l.winEl.hidden = !isWin;
          l.winEl.textContent = active ? 'Leading' : 'Winner';
        }
      });
    }
    if (active > 0) cmpRaceRaf = requestAnimationFrame(step);
    else cmpRaceRaf = 0;
  };
  cmpRaceRaf = requestAnimationFrame(step);
}

function cmpR() {
  stopCompareRace();
  const fin = FN[fi][1];
  $('#cp').innerHTML = P.map((p, i) => `<button data-c="${i}" aria-pressed="${cmp.includes(i)}">${p.n}</button>`).join('');
  if (!cmp.length) { $('#cmp_race').innerHTML = ''; $('#cv').innerHTML = '<p class="mut">Pick a spinner above to start comparing.</p>'; return; }
  const ps = cmp.map(i => P[i]);
  $('#cmp_race').innerHTML = `<div class="race-box">
    <div class="race-hd">
      <div><h2>Head-to-Head Spin-Off</h2><span class="mut">Launch at 1,000 RPM simultaneously and watch bearing friction decide the winner.</span></div>
      <div class="race-act"><button type="button" class="btn" id="cmp_flick" style="padding:10px 20px">Flick all simultaneously</button><button type="button" class="ghost" id="cmp_rst" style="padding:10px 16px">Reset</button></div>
    </div>
    <div class="race-grid" style="--n:${ps.length}">
      ${ps.map(p => `<div class="race-lane" data-rlane="${p.id}">
        <span class="race-win" data-rwin hidden>Leader</span>
        <div class="race-dial">${svg(p.b, p.df != null ? FN[p.df][1] : fin, 'rc' + p.id, p.k)}</div>
        <div><b>${p.n}</b><small class="mut" style="display:block">${p.m} · ${p.g}</small></div>
        <div class="race-kpis"><div><b data-rrpm>0</b><small>RPM</small></div><div><b data-rsec>0.0s</b><small>Coast</small></div><div><b>${gl(p).toFixed(0)}s</b><small>Est. max</small></div></div>
        <div class="bar"><i data-rbar style="width:0%"></i></div>
      </div>`).join('')}
    </div>
  </div>`;
  cmpRaceState = ps.map(p => {
    const lane = $(`[data-rlane="${p.id}"]`);
    return {
      p, om: 0, th: 0, sec: 0, done: false,
      laneEl: lane,
      svgEl: lane && lane.querySelector('.race-dial svg'),
      rpmEl: lane && lane.querySelector('[data-rrpm]'),
      secEl: lane && lane.querySelector('[data-rsec]'),
      barEl: lane && lane.querySelector('[data-rbar]'),
      winEl: lane && lane.querySelector('[data-rwin]')
    };
  });
  const rows = [
    ['Price', p => money(p.p), p => p.p, -1, 'Lowest'],
    ['Weight', p => p.w, p => parseW(p.w), -1, 'Lightest'],
    ['Glide here', p => gl(p).toFixed(0) + ' s', gl, 1, 'Longest'],
    ['Arms', p => p.b],
    ['Size', sz],
    ['Shape', p => KN[p.k || 'lobe']],
    ['Material', p => p.m],
    ['Bearing', p => p.g]
  ];
  const head = ps.map(p => {
    const idx = P.indexOf(p);
    return `<div class="ch"><button type="button" class="cmp-rm" data-rc="${idx}" aria-label="Remove ${p.n} from compare" title="Remove">×</button><a class="dl" href="#spinner-${p.id}">${svg(p.b, fin, 'cx' + p.id, p.k)}<b>${p.n}</b></a></div>`;
  }).join('');
  const body = rows.map(r => {
    const v = r[2] ? ps.map(r[2]) : [], b = r[2] ? (r[3] > 0 ? Math.max(...v) : Math.min(...v)) : 0;
    return `<div class="rl">${r[0]}</div>` + ps.map((p, j) => `<div>${r[1](p)}${r[2] && ps.length > 1 && v[j] === b ? `<span class="tg">${r[4]}</span>` : ''}</div>`).join('');
  }).join('');
  const foot = ps.map(p => {
    const idx = P.indexOf(p);
    return `<div class="cmp-act"><button class="btn" data-a="${idx}"${p.stock === 0 ? ' disabled' : ''}>${p.stock === 0 ? 'Sold out' : 'Add to bag'}</button><button type="button" class="ghost cmp-rm-btn" data-rc="${idx}">Remove</button></div>`;
  }).join('');
  $('#cv').innerHTML = `<div class="cmp" style="--n:${ps.length}"><div></div>${head}${body}<div></div>${foot}</div>`;
}
document.querySelector('[data-v=compare]').onclick = e => {
  if (e.target.id === 'cmp_flick') { startCompareRace(); return; }
  if (e.target.id === 'cmp_rst') { resetCompareRace(); return; }
  const c = e.target.closest('[data-c]'), a = e.target.closest('[data-a]'), rc = e.target.closest('[data-rc]');
  if (rc) {
    const i = +rc.dataset.rc, x = cmp.indexOf(i);
    if (x >= 0) {
      cmp.splice(x, 1);
      cmpSave();
      cmpR();
      toast('Removed ' + P[i].n + ' from compare');
    }
  } else if (c) {
    const i = +c.dataset.c, x = cmp.indexOf(i);
    if (x >= 0) cmp.splice(x, 1);
    else if (cmp.length < 3) cmp.push(i);
    else toast('Compare holds three. Remove one first.');
    cmpSave();
    cmpR();
  } else if (a) add(+a.dataset.a);
};

let qa = [];
const QZ = [
  ['How long should one flick last?', [['A quick burst', 7], ['A few seconds', 11], ['As long as possible', 21]]],
  ['How should it feel in your hand?', [['Light and fast', 38], ['Somewhere in between', 55], ['Solid and heavy', 80]]],
  ['Which look do you reach for?', [['Soft and round', ['lobe', 'petal', 'disc', 'kc_lobe']], ['Sharp and fast', ['star', 'blade', 'crescent', 'wedge', 'kc_star', 'kc_crescent']], ['Mechanical', ['ring', 'gear', 'ballarm', 'rotor', 'kc_gear']]]],
  ['What is your budget?', [['Under ' + money(500), 500], ['Up to ' + money(800), 800], ['No limit', 1000]]],
  ['Where will it live?', [['On my desk', 0], ['On my keys', 1], ['In my hand all day', 0]]]
];
function quizR() {
  const n = qa.length, c = $('#qz');
  if (n < QZ.length) {
    const q = QZ[n];
    c.innerHTML = `<p class="mut">Question ${n + 1} of ${QZ.length}</p><div class="mt"><i style="width:${n / QZ.length * 100}%"></i></div><h2 style="margin:20px 0">${q[0]}</h2><div class="cols" style="margin-top:0">${q[1].map((o, i) => `<button class="bx qo" data-o="${i}"><h3>${o[0]}</h3></button>`).join('')}</div>${n ? '<button class="ghost" data-b="1">Back</button>' : ''}`;
    return;
  }
  const sc = P.map((p, i) => [-Math.abs(gl(p) - QZ[0][1][qa[0]][1]) / 3 - Math.abs(parseW(p.w) - QZ[1][1][qa[1]][1]) / 10 + (QZ[2][1][qa[2]][1].includes(p.k || 'lobe') ? 3 : 0) - (p.p > QZ[3][1][qa[3]][1] ? 100 : 0) + (QZ[4][1][qa[4]][1] ? (KN[p.k || 'lobe'] === 'Keychain' ? 8 : -4) : (KN[p.k || 'lobe'] === 'Keychain' ? -8 : 0)) - (p.stock === 0 ? 50 : 0), i]).sort((a, b) => b[0] - a[0]);
  const i = sc[0][1], p = P[i], o = P[sc[1][1]], fin = FN[fi][1];
  c.innerHTML = `<div class="dg"><div class="big">${svg(p.b, fin, 'qz', p.k)}</div><div><p class="mut">Your match</p><h2 style="font-size:clamp(46px,8vw,84px);margin:0">${p.n}</h2><p class="sub">${p.t}</p>${stockBadge(p)}<p>${KN[p.k || 'lobe']} shape in ${p.m.toLowerCase()}, ${p.w}. It glides about ${gl(p).toFixed(0)} s here and costs ${money(p.p)}.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="ghost" data-t="${i}">Try it on the stage</button><button class="btn" data-a="${i}"${p.stock === 0 ? ' disabled' : ''}>${p.stock === 0 ? 'Sold out' : 'Add to bag'}</button></div><p class="mut" style="margin-top:20px">Also consider <a href="#spinner-${o.id}" style="color:var(--ink)">${o.n}</a>. Read the <a href="#spinner-${p.id}" style="color:var(--ink)">full spec sheet</a> or <a href="#quiz" data-re="1" style="color:var(--ink)">retake the quiz</a>.</p></div></div>`;
}
$('#qz').onclick = e => {
  const o = e.target.closest('[data-o]'), b = e.target.closest('[data-b]'), t = e.target.closest('[data-t]'), a = e.target.closest('[data-a]'), r = e.target.closest('[data-re]');
  if (o) { qa.push(+o.dataset.o); quizR(); }
  else if (b) { qa.pop(); quizR(); }
  else if (t) { pi = +t.dataset.t; show(); location.hash = 'shop'; }
  else if (a) add(+a.dataset.a);
  else if (r) { e.preventDefault(); qa = []; quizR(); }
};

const dsk = () => [...new Set(cart.filter(l => !l.t).map(l => l.p))];
function sug() {
  const el = $('#sg');
  if (!el) return;
  const ds = dsk();
  if (!ds.length || cart.some(l => l.t)) { el.innerHTML = ''; return; }
  const need = 3 - Math.min(3, ds.length);
  el.innerHTML = `<div class="bx" style="margin:0 0 12px;padding:14px"><b>Make it a trio</b><p class="mut" style="margin:4px 0 10px">${need ? `Add ${need} more in different shapes and save 15% on all three.` : 'Group three of these as a trio and save 15% on them.'}</p><button class="ghost" id="sgb">Build the trio</button></div>`;
}
$('#sg').onclick = e => {
  if (e.target.id !== 'sgb') return;
  const ks = new Set(ds.map(s => P[s.i].k || 'lobe'));
  const firstLine = cart.find(l => !l.t);
  if (firstLine) fi = firstLine.f;
  const slots = ds.map(i => ({ i, f: fi }));
  P.forEach((p, i) => {
    const k = p.k || 'lobe';
    if (slots.length < 3 && p.stock !== 0 && !ks.has(k)) { ks.add(k); slots.push({ i, f: p.df ?? fi }); }
  });
  tri = slots;
  ls('tri', JSON.stringify(tri));
  show();
  op(0);
  location.hash === '#trio' ? trio() : (location.hash = 'trio');
};

function capPreviewHtml(prefix) {
  const finIdx = cart.length ? cart[0].f : fi;
  const fin = FN[finIdx] || FN[0];
  const txt = (gift.et || '').trim();
  return `<div class="cap-prev">
    <svg viewBox="0 0 80 80" role="img" aria-label="Live center-cap engraving preview">
      <defs>
        <radialGradient id="${prefix}capg" cx="35%" cy="30%" r="72%"><stop offset="0%" stop-color="${fin[1][0]}"/><stop offset="100%" stop-color="${fin[1][1]}"/></radialGradient>
      </defs>
      <circle cx="40" cy="40" r="36" fill="url(#${prefix}capg)" stroke="#00000045" stroke-width="1.5"/>
      <circle cx="40" cy="40" r="29" fill="none" stroke="#ffffff40" stroke-width="1"/>
      <text id="${prefix}cap_txt" x="40" y="43" text-anchor="middle" fill="#111" fill-opacity=".86" font-size="${txt.length > 10 ? 7.5 : 9.5}" font-weight="600" font-family="'Space Mono',monospace" letter-spacing=".5">${esc(txt || 'YOUR TEXT')}</text>
      <text x="40" y="42.4" text-anchor="middle" fill="#fff" fill-opacity=".35" font-size="${txt.length > 10 ? 7.5 : 9.5}" font-weight="600" font-family="'Space Mono',monospace" letter-spacing=".5" id="${prefix}cap_hl">${esc(txt || 'YOUR TEXT')}</text>
    </svg>
    <div class="cap-meta">
      <b>Live cap preview (${fin[0]})</b>
      <small id="${prefix}cap_cnt">${txt ? `“${esc(txt)}” · ${txt.length}/16 chars` : 'Type above to preview laser etching (0/16)'}</small>
    </div>
  </div>`;
}
function syncCapPreview(prefix) {
  const txt = (gift.et || '').trim();
  const szPx = txt.length > 10 ? '7.5' : '9.5';
  ['cap_txt', 'cap_hl'].forEach(k => {
    const el = $('#' + prefix + k);
    if (el) { el.textContent = txt || 'YOUR TEXT'; el.setAttribute('font-size', szPx); }
  });
  const cnt = $('#' + prefix + 'cap_cnt');
  if (cnt) cnt.textContent = txt ? `“${txt}” · ${txt.length}/16 chars` : 'Type above to preview laser etching (0/16)';
}
function giftFieldsHtml(prefix) {
  return `<label style="display:flex;gap:10px;align-items:center;cursor:pointer"><input type="checkbox" id="${prefix}gc"${gift.on ? ' checked' : ''}><b>This is a gift</b></label>${gift.on ? `<div class="chips" style="margin:12px 0 8px">${GW.map((w, i) => `<button type="button" data-w="${i}" aria-pressed="${i === gift.w}">${w[0]}, ${money(w[1])}</button>`).join('')}</div><textarea id="${prefix}gn" maxlength="140" rows="2" placeholder="Add a note, up to 140 characters" aria-label="Gift note">${esc(gift.note)}</textarea><label style="display:flex;gap:10px;align-items:center;margin-top:10px;cursor:pointer"><input type="checkbox" id="${prefix}ge"${gift.eg ? ' checked' : ''}>Engrave a short message, ${money(ENGRAVE_FEE)}</label>${gift.eg ? `<input id="${prefix}gt" maxlength="16" placeholder="Up to 16 characters" aria-label="Engraving text" value="${esc(gift.et || '')}" style="margin-top:8px;width:100%;background:none;color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:10px;font:inherit">${capPreviewHtml(prefix)}` : ''}` : ''}`;
}

function giftR() {
  const el = $('#gf');
  if (!cart.length) { el.innerHTML = ''; $('#gw').innerHTML = ''; return; }
  el.innerHTML = `<div class="bx" style="margin:0 0 12px;padding:14px">${giftFieldsHtml('')}</div>`;
  $('#gw').innerHTML = gift.on ? `<span>Gift wrap${gift.eg ? ' and engraving' : ''}, ${GW[gift.w][0].toLowerCase()}</span><span>${money(GW[gift.w][1] + (gift.eg ? ENGRAVE_FEE : 0))}</span>` : '';
}
$('#gf').onchange = e => {
  if (e.target.id === 'gc') { gift.on = e.target.checked; gSave(); cartR(); }
  else if (e.target.id === 'ge') { gift.eg = e.target.checked; gSave(); cartR(); }
};
$('#gf').onclick = e => {
  const b = e.target.closest('[data-w]');
  if (b) { gift.w = +b.dataset.w; gSave(); cartR(); }
};
$('#gf').oninput = e => {
  if (e.target.id === 'gn') { gift.note = e.target.value; gSave(); }
  else if (e.target.id === 'gt') { gift.et = e.target.value; gSave(); syncCapPreview(''); syncCapPreview('ck_'); }
};

const DLV_STAGES = [
  { key: 'received', label: 'Order received', sub: 'Logged & queued', headline: 'Order confirmed & queued' },
  { key: 'processing', label: 'Packing on bench', sub: 'Bearing QC & wrap', headline: 'Inspecting bearings & packing' },
  { key: 'shipped', label: 'On the way', sub: 'Out with courier', headline: 'On the way to your city' },
  { key: 'delivered', label: 'Delivered', sub: 'Arrived safely', headline: 'Delivered — enjoy the spin' }
];
const DLV_ICONS = {
  0: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
  1: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.79 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09c-.72-.02-1.25.4-1.51 1Z"/></svg>',
  2: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="14" height="12" rx="2"/><polygon points="15 8 20 8 23 12 23 16 15 16 15 8"/><circle cx="5.5" cy="18" r="2"/><circle cx="18.5" cy="18" r="2"/></svg>',
  3: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'
};

function deliveryStageOf(status, isWarn) {
  if (isWarn) return 0;
  if (status === 'delivered') return 3;
  if (status === 'shipped') return 2;
  if (status === 'processing') return 1;
  return 0;
}

function deliveryTrackerHtml(o) {
  const isWarn = o.paymentCancelled || ['cancelled', 'failed', 'pending_payment'].includes(o.status);
  const stage = deliveryStageOf(o.status, isWarn);
  const pct = (stage / 3) * 100;
  const st = DLV_STAGES[stage];
  const carrier = (o.tracking && o.tracking.carrier) || 'Whirl Post';
  const eta = (o.tracking && o.tracking.estimatedDays) || (o.ship && o.ship.m === 'Express' ? '2–3 business days' : '5–7 business days');
  const code = o.tracking && o.tracking.code;
  const city = o.ship && o.ship.ci;
  const desc = isWarn
    ? (o.paymentCancelled ? 'Payment was cancelled — retry above to resume dispatch.' : (o.status === 'cancelled' ? 'Order cancelled — any reserved stock has been released.' : 'Awaiting payment confirmation before dispatch.'))
    : stage === 2
      ? `In transit with ${esc(carrier)}${city ? ' toward ' + esc(city) : ''} · Estimated ${esc(eta)}.`
      : stage === 3
        ? `Handed off cleanly at ${city ? esc(city) : 'your destination'}. Ready to spin.`
        : st.headline === DLV_STAGES[0].headline
          ? `Order logged for ${city ? esc(city) : 'dispatch'} · Estimated delivery ${esc(eta)}.`
          : `Balancing & inspecting before ${esc(carrier)} pickup.`;

  return `<section class="dlv-card${isWarn ? ' is-warn' : ''}${stage === 3 ? ' is-done' : ''}" data-stage="${stage}" aria-label="Delivery progress">
    <div class="dlv-head">
      <div>
        <div class="dlv-live"><span class="dlv-dot"></span><span>${isWarn ? 'Action needed' : 'Live delivery status'}</span></div>
        <h3>${isWarn ? esc(o.paymentCancelled ? 'Payment cancelled' : String(o.status || 'pending').replace(/_/g, ' ')) : esc(st.headline)}</h3>
        <p class="dlv-sub">${desc}</p>
      </div>
      <div class="dlv-tools">
        ${!MOCK ? `<button type="button" class="ghost dlv-ref" data-dlv-refresh="${esc(o.id)}">Refresh</button>` : ''}
      </div>
    </div>
    <div class="dlv-rail">
      <div class="dlv-track">
        <div class="dlv-fill" style="width:${pct.toFixed(2)}%"></div>
        ${stage === 2 ? `<div class="dlv-road" style="left:${pct.toFixed(2)}%"></div>` : ''}
        <div class="dlv-mover" style="left:${pct.toFixed(2)}%">${DLV_ICONS[stage]}</div>
      </div>
    </div>
    <div class="dlv-stops">
      ${DLV_STAGES.map((s, idx) => `<div class="dlv-stop${idx < stage ? ' is-done' : ''}${idx === stage ? ' is-act' : ''}"><b>${idx + 1}. ${s.label}</b><small>${s.sub}</small></div>`).join('')}
    </div>
    <div class="dlv-foot">
      <span>Carrier: <b>${esc(carrier)}</b> (${esc(o.ship ? o.ship.m : 'Standard')}) · ETA ${esc(eta)}</span>
      <span>${code ? `Tracking ID: <code>${esc(code)}</code>` : 'Tracking code assigned at dispatch'}</span>
    </div>
  </section>`;
}

function renderOrderDetails(o, targetEl) {
  const ocur = o.currency || activeCur;
  const r = (a, b, c) => `<div${c ? ' class="g"' : ''}><span>${a}</span><span>${b}</span></div>`;
  const isWarn = o.paymentCancelled || ['cancelled', 'failed', 'pending_payment'].includes(o.status);
  const statusLabel = o.paymentCancelled ? 'Payment cancelled' : String(o.status || 'received').replace(/_/g, ' ');
  const emailSent = Boolean(o.emailDelivery && o.emailDelivery.sent && o.email);
  targetEl._orderData = o;
  const canCancel = !o.paymentCancelled && ['received', 'pending_payment', 'failed'].includes(o.status);
  targetEl.innerHTML = `<span class="badge${isWarn ? ' warn' : ''}">${esc(statusLabel)}</span><h1>Order ${esc(o.id)}${isWarn ? '' : ' is in.'}</h1><p class="sub">${isWarn ? (o.status === 'cancelled' ? 'This order was cancelled and any reserved stock has been released.' : 'Payment was not completed. You can retry payment below or review your order details.') : (emailSent ? `Thank you for your order. We\u2019ve emailed your order summary to ${esc(o.email)}.` : 'Thank you for your order. We\u2019ll send updates to your email.')}${MOCK ? ' (No backend is connected, so this order is stored in your browser only.)' : ''}</p>${(isWarn && o.status !== 'cancelled') ? `<div class="alert-err" style="margin:0 0 20px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><span>Your order is saved, but payment has not gone through yet.</span><button class="btn" id="retryPay" data-oid="${esc(o.id)}">Retry payment</button></div>` : ''}${deliveryTrackerHtml(o)}<div class="dg" style="align-items:start"><div>${o.items.map((l, i) => {
    const p = P[l.p];
    return `<div class="ln">${svg(p.b, FN[l.f][1], 'o' + i, p.k)}<div><b>${p.n}</b><small>${FN[l.f][0]}, ${p.m}${l.t ? ', trio set' : ''}</small><small>Quantity ${l.q}</small></div><b>${money(p.p * l.q, ocur)}</b></div>`;
  }).join('')}</div><div><div class="bx"><h3>Summary</h3><p class="mut" style="margin:0 0 8px">Placed on ${esc(o.when)}</p><div class="tot">${r('Subtotal', fmt(o.sub, ocur))}${o.d2 ? r('Trio set, 15% off', '−' + fmt(o.d2, ocur)) : ''}${o.d ? r('Spin reward', '−' + fmt(o.d, ocur)) : ''}${o.promoDiscount ? r('Promo' + (o.promoCode ? ' (' + esc(o.promoCode) + ')' : ''), '−' + fmt(o.promoDiscount, ocur)) : ''}${o.g ? r('Gift wrap' + (o.gift && o.gift.eg != null ? ' and engraving' : '') + (o.gift && o.gift.w ? ', ' + esc(o.gift.w.toLowerCase()) : ''), fmt(o.g, ocur)) : ''}${r('Shipping, ' + esc(o.ship ? o.ship.m.toLowerCase() : 'standard'), o.sh ? fmt(o.sh, ocur) : 'Free')}${o.tax ? r('Tax', fmt(o.tax, ocur)) : ''}${r('Total', fmt(o.t, ocur), 1)}</div></div>${o.ship ? `<div class="bx" style="margin-top:16px"><h3>Shipping to</h3><p class="mut" style="margin:0">${esc(o.ship.nm)}<br>${esc(o.ship.a1)}<br>${esc(o.ship.ci)} ${esc(o.ship.zp)}<br>${esc(o.ship.co)}</p></div>` : ''}${o.gift ? `<div class="bx" style="margin-top:16px"><h3>Gift note</h3><p class="mut" style="margin:0">${o.gift.note ? '“' + esc(o.gift.note) + '”' : 'No note added.'}</p>${o.gift.eg != null ? `<p class="mut" style="margin:8px 0 0">Engraving: ${o.gift.eg ? '“' + esc(o.gift.eg) + '”' : 'text to be confirmed'}</p>` : ''}</div>` : ''}<div class="ord-acts"><button type="button" class="btn" data-inv-dl="${esc(o.id)}">Download invoice</button><button type="button" class="ghost" data-inv-view="${esc(o.id)}">Preview invoice</button><button type="button" class="ghost" data-ord-reord="${esc(o.id)}">Buy again</button>${canCancel ? `<button type="button" class="ghost" data-ord-can="${esc(o.id)}" style="color:var(--err)">Cancel order</button>` : ''}<a class="ghost" href="#shop" style="display:inline-block;text-decoration:none">Keep shopping</a></div></div></div>`;
}

function reorderOrder(o) {
  if (!o || !Array.isArray(o.items) || !o.items.length) return;
  let added = 0;
  o.items.forEach(l => {
    const idx = l.p != null ? l.p : ixOf(l.productId);
    const fIdx = l.f != null ? l.f : Math.max(0, FN.findIndex(f => f[0] === l.finish));
    const q = Math.max(1, Math.floor(+(l.q || l.quantity || 1)));
    const p = P[idx];
    if (!p || stockFor(p, fIdx) === 0) return;
    let put = 0;
    for (let k = 0; k < q; k++) {
      if (!hasStock(idx, 1, fIdx)) break;
      const ex = cart.find(x => x.p === idx && x.f === fIdx && !!x.t === !!(l.t || l.trio));
      if (ex) ex.q++;
      else cart.push({ p: idx, f: fIdx, q: 1, ...(l.t || l.trio ? { t: 1 } : {}) });
      put++;
    }
    if (put) added += put;
  });
  cartR();
  if (!added) return toast('Those spinners are currently out of stock.');
  toast(`Added ${added} item${added === 1 ? '' : 's'} to your bag`);
  op(1);
}

function wrapSvgLines(str, maxChars = 34) {
  const words = String(str || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) { cur = w; continue; }
    if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

function invoiceStatusText(o) {
  if (o.paymentCancelled) return 'Payment Cancelled';
  const s = String(o.status || 'received').toLowerCase();
  if (s === 'delivered') return 'Delivered';
  if (['shipped', 'in_transit', 'out_for_delivery'].includes(s)) return 'On the Way';
  if (['packing', 'processing', 'balanced'].includes(s)) return 'Packing in Studio';
  if (s === 'pending_payment') return 'Payment Pending';
  if (s === 'failed' || s === 'cancelled') return 'Cancelled';
  return 'Confirmed & Queued';
}

function invoiceSvgString(o) {
  const W = 840;
  const ocur = o.currency || activeCur;
  const oId = String(o.id || 'WH-00000');
  const isWarn = Boolean(o.paymentCancelled || ['cancelled', 'failed', 'pending_payment'].includes(o.status));
  const statusTxt = invoiceStatusText(o);
  const etaRaw = (o.tracking && o.tracking.estimatedDays) || (o.ship && o.ship.m === 'Express' ? '2 – 3 Business Days' : '5 – 7 Business Days');
  const carrierBase = (o.tracking && o.tracking.carrier) || 'Whirl Post';
  const shipTier = o.ship && o.ship.m ? o.ship.m : 'Standard';
  const carrierLine = carrierBase + (carrierBase.toLowerCase().includes(shipTier.toLowerCase()) ? '' : ` (${shipTier})`);
  const orderDate = (() => {
    if (o.createdAt) {
      const d = new Date(o.createdAt);
      if (!Number.isNaN(d.getTime())) return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    const str = String(o.when || '').trim();
    return str.replace(/January|February|March|April|August|September|October|November|December/g, m => m.slice(0, 3)) || new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  })();

  const FF = "system-ui,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
  const pillText = 'Order ' + oId;
  const pillW = Math.max(136, Math.min(240, Math.round(28 + pillText.length * 7.8)));
  const pillX = 788 - pillW;
  const stPillW = Math.max(136, Math.min(182, Math.round(26 + statusTxt.length * 6.8)));

  const billLines = [];
  if (o.ship) {
    if (o.ship.nm) billLines.push({ t: o.ship.nm, b: true });
    wrapSvgLines(o.ship.a1, 34).forEach(ln => billLines.push({ t: ln, b: false }));
    const ciZp = [o.ship.ci, o.ship.zp].filter(Boolean).join(' ');
    if (ciZp) billLines.push({ t: ciZp, b: false });
    if (o.ship.co) billLines.push({ t: o.ship.co, b: false });
  } else {
    billLines.push({ t: 'Whirl Customer', b: true });
    if (o.email) billLines.push({ t: o.email, b: false });
  }
  const billEnd = 248 + Math.max(3, billLines.length) * 20;
  const carrierEnd = o.tracking && o.tracking.number ? 308 : 288;
  const tblY = Math.max(330, Math.max(billEnd, carrierEnd) + 22);

  let curY = tblY + 38;
  const itemRowsSvg = (o.items || []).map((l, idx) => {
    const p = P[l.p];
    if (!p) return '';
    const ry = curY;
    const rowH = 62;
    curY += rowH;
    const rawSvg = svg(p.b, FN[l.f][1], 'invs_' + idx, p.k);
    const innerSvg = rawSvg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    const subSpec = `${FN[l.f][0]}, ${p.m}${l.t ? ', trio set' : ''}`;
    const q = l.q || 1;
    return `<g>
      <svg x="66" y="${ry + 10}" width="42" height="42" viewBox="-100 -100 200 200">${innerSvg}</svg>
      <text x="122" y="${ry + 27}" font-size="14.5" font-weight="700" fill="#121611">${esc(p.n)}</text>
      <text x="122" y="${ry + 45}" font-size="12" fill="#565f54">${esc(subSpec)}</text>
      <text x="492" y="${ry + 36}" text-anchor="middle" font-size="14" font-weight="500" fill="#1e241d">${q}</text>
      <text x="642" y="${ry + 36}" text-anchor="end" font-size="14" font-weight="500" fill="#1e241d">${esc(money(p.p, ocur))}</text>
      <text x="772" y="${ry + 36}" text-anchor="end" font-size="14.5" font-weight="700" fill="#121611">${esc(money(p.p * q, ocur))}</text>
      <line x1="52" y1="${ry + rowH}" x2="788" y2="${ry + rowH}" stroke="#e2e6da" stroke-width="1"/>
    </g>`;
  }).join('');

  const botY = curY + 28;
  const sumRows = [['Subtotal', fmt(o.sub, ocur)]];
  if (o.d2) sumRows.push(['Trio set, 15% off', '−' + fmt(o.d2, ocur)]);
  if (o.d) sumRows.push(['Spin reward', '−' + fmt(o.d, ocur)]);
  if (o.promoDiscount) sumRows.push(['Promo' + (o.promoCode ? ' (' + o.promoCode + ')' : ''), '−' + fmt(o.promoDiscount, ocur)]);
  if (o.g) sumRows.push(['Gift wrap' + (o.gift && o.gift.eg != null ? ' & engraving' : '') + (o.gift && o.gift.w ? ', ' + o.gift.w.toLowerCase() : ''), fmt(o.g, ocur)]);
  sumRows.push(['Shipping, ' + shipTier.toLowerCase(), o.sh ? fmt(o.sh, ocur) : 'Free']);
  if (o.tax) sumRows.push(['Tax', fmt(o.tax, ocur)]);

  const sumHeaderH = 48;
  const sumRowsH = sumRows.length * 26;
  const sumBoxH = sumHeaderH + sumRowsH + 64;
  const sumTotalY = botY + sumHeaderH + sumRowsH + 38;
  const sumBoxEnd = botY + sumBoxH;

  let giftSvg = '';
  let leftEnd = botY + 95;
  if (o.gift) {
    let gy = botY + 114;
    const gLines = [];
    if (o.gift.w) gLines.push('Wrap: ' + o.gift.w);
    if (o.gift.eg != null) gLines.push('Engraving: ' + (o.gift.eg ? '“' + o.gift.eg + '”' : 'TBD'));
    if (o.gift.note) wrapSvgLines('Note: “' + o.gift.note + '”', 32).slice(0, 2).forEach(ln => gLines.push(ln));
    if (gLines.length) {
      giftSvg = `<text x="52" y="${gy}" font-size="13.5" font-weight="700" fill="#121611">Gift Details</text>` +
        gLines.map((ln, idx) => `<text x="52" y="${gy + 19 + idx * 17}" font-size="12" fill="#4f564c">${esc(ln)}</text>`).join('');
      leftEnd = gy + 19 + gLines.length * 17;
    }
  }

  const H = Math.max(1188, Math.max(leftEnd, sumBoxEnd) + 210);
  const footY = H - 155;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${FF}">
  <defs>
    <clipPath id="invPageClip"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath>
    <linearGradient id="invWaveG" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#3c7d52"/>
      <stop offset="100%" stop-color="#194d30"/>
    </linearGradient>
  </defs>
  <g clip-path="url(#invPageClip)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="#fbfaf2"/>

    <!-- Brand & Header -->
    <text x="52" y="72" font-size="44" font-weight="800" fill="#121611" letter-spacing="-1.6">whirl<tspan fill="#18874b">.</tspan></text>
    <text x="52" y="96" font-size="14" font-weight="500" fill="#4b5248">Premium Fidget Spinners &amp; Accessories</text>

    <text x="788" y="66" text-anchor="end" font-size="32" font-weight="800" fill="#194b2e" letter-spacing="1">INVOICE</text>
    <rect x="${pillX}" y="78" width="${pillW}" height="28" rx="14" fill="#e7ede0"/>
    <text x="${pillX + pillW / 2}" y="97" text-anchor="middle" font-size="13.5" font-weight="700" fill="#1b4d30">${esc(pillText)}</text>

    <!-- Metadata Strip -->
    <rect x="52" y="124" width="736" height="72" rx="12" fill="#edf2e6" stroke="#dce4d4" stroke-width="1"/>
    <line x1="297" y1="138" x2="297" y2="182" stroke="#d5ddd0" stroke-width="1"/>
    <line x1="543" y1="138" x2="543" y2="182" stroke="#d5ddd0" stroke-width="1"/>

    <!-- Calendar icon -->
    <g transform="translate(72, 146)" fill="none" stroke="#1b4d30" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="0" y="3" width="22" height="20" rx="4"/>
      <line x1="6" y1="0" x2="6" y2="6"/><line x1="16" y1="0" x2="16" y2="6"/>
      <line x1="0" y1="10" x2="22" y2="10"/>
      <circle cx="7" cy="15" r="1" fill="#1b4d30"/><circle cx="11" cy="15" r="1" fill="#1b4d30"/><circle cx="15" cy="15" r="1" fill="#1b4d30"/>
    </g>
    <text x="108" y="152" font-size="12" font-weight="500" fill="#4f564c">Order Date</text>
    <text x="108" y="173" font-size="15.5" font-weight="700" fill="#121611">${esc(orderDate)}</text>

    <!-- Truck icon -->
    <g transform="translate(317, 147)" fill="none" stroke="#1b4d30" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M1 3h14v13H1zM15 8h5l3 3v5h-8z"/>
      <circle cx="6" cy="18.5" r="2.2"/><circle cx="19" cy="18.5" r="2.2"/>
    </g>
    <text x="354" y="152" font-size="12" font-weight="500" fill="#4f564c">Estimated Delivery</text>
    <text x="354" y="173" font-size="15" font-weight="700" fill="#121611">${esc(etaRaw)}</text>

    <!-- Box icon -->
    <g transform="translate(563, 145)" fill="none" stroke="#1b4d30" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M11 1.5L21 7v11l-10 5.5L1 18V7z"/>
      <path d="M1 7l10 5.5L21 7M11 12.5v11"/>
    </g>
    <text x="598" y="149" font-size="12" font-weight="500" fill="#4f564c">Order Status</text>
    <rect x="598" y="157" width="${stPillW}" height="24" rx="12" fill="${isWarn ? '#b45309' : '#237a47'}"/>
    <text x="${598 + stPillW / 2}" y="173.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="#ffffff">${esc(statusTxt)}</text>

    <!-- Bill To & Carrier -->
    <text x="52" y="232" font-size="15" font-weight="700" fill="#121611">Bill To</text>
    ${billLines.map((ln, idx) => `<text x="52" y="${254 + idx * 20}" font-size="14" font-weight="${ln.b ? '700' : '400'}" fill="${ln.b ? '#121611' : '#353c34'}">${esc(ln.t)}</text>`).join('')}

    <text x="558" y="232" font-size="15" font-weight="700" fill="#121611">Carrier</text>
    <text x="558" y="254" font-size="14.5" font-weight="700" fill="#121611">${esc(carrierLine)}</text>
    <text x="558" y="274" font-size="13.5" fill="#353c34">ETA: ${esc(etaRaw.toLowerCase())}</text>
    ${o.tracking && o.tracking.number ? `<text x="558" y="294" font-size="12.5" fill="#4f564c">Tracking: ${esc(o.tracking.number)}</text>` : ''}

    <!-- Line Items Table Header -->
    <rect x="52" y="${tblY}" width="736" height="36" rx="8" fill="#e7ede0"/>
    <text x="66" y="${tblY + 23}" font-size="13.5" font-weight="700" fill="#1c241b">Item</text>
    <text x="492" y="${tblY + 23}" text-anchor="middle" font-size="13.5" font-weight="700" fill="#1c241b">Quantity</text>
    <text x="642" y="${tblY + 23}" text-anchor="end" font-size="13.5" font-weight="700" fill="#1c241b">Price</text>
    <text x="772" y="${tblY + 23}" text-anchor="end" font-size="13.5" font-weight="700" fill="#1c241b">Total</text>

    ${itemRowsSvg}

    <!-- Payment Method & Gift Notes -->
    <g transform="translate(52, ${botY + 8})" fill="none" stroke="#1b4d30" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="0" y="0" width="22" height="16" rx="3"/>
      <line x1="0" y1="6" x2="22" y2="6"/>
      <line x1="4" y1="11" x2="9" y2="11"/>
    </g>
    <text x="84" y="${botY + 21}" font-size="14.5" font-weight="700" fill="#121611">Payment Method</text>
    <text x="84" y="${botY + 42}" font-size="13.5" font-weight="500" fill="#2b322a">${isWarn ? 'Payment Pending / Retry Available' : 'Paid via Online Payment'}</text>
    <text x="84" y="${botY + 60}" font-size="12.5" fill="#545e52">(UPI / Card / Net Banking)</text>
    ${giftSvg}

    <line x1="364" y1="${botY + 12}" x2="364" y2="${sumBoxEnd - 12}" stroke="#e2e6da" stroke-width="1"/>

    <!-- Order Summary Card -->
    <rect x="398" y="${botY}" width="390" height="${sumBoxH}" rx="12" fill="#fbfaf2" stroke="#dce2d2" stroke-width="1.2"/>
    <text x="422" y="${botY + 32}" font-size="16" font-weight="700" fill="#121611">Order Summary</text>
    ${sumRows.map((rw, idx) => `<text x="422" y="${botY + 60 + idx * 26}" font-size="13.5" fill="#2d342c">${esc(rw[0])}</text><text x="764" y="${botY + 60 + idx * 26}" text-anchor="end" font-size="13.5" font-weight="600" fill="#121611">${esc(rw[1])}</text>`).join('')}
    <line x1="422" y1="${sumTotalY - 26}" x2="764" y2="${sumTotalY - 26}" stroke="#dde2d4" stroke-width="1"/>
    <text x="422" y="${sumTotalY + 4}" font-size="18.5" font-weight="800" fill="#121611">Total</text>
    <text x="764" y="${sumTotalY + 5}" text-anchor="end" font-size="22" font-weight="800" fill="#1b5434">${esc(fmt(o.t, ocur))}</text>

    <!-- Bottom Thank You & Support -->
    <text x="52" y="${footY}" font-family="'Snell Roundhand','Segoe Script','Brush Script MT',Georgia,serif" font-style="italic" font-weight="700" font-size="34" fill="#1b4d30">Thank you!</text>
    <path d="M54 ${footY + 9} Q124 ${footY + 3} 198 ${footY + 7}" fill="none" stroke="#28824d" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M210 ${footY + 5} L222 ${footY + 2} M212 ${footY + 11} L226 ${footY + 9}" stroke="#6ca67c" stroke-width="1.8" stroke-linecap="round"/>

    <text x="52" y="${footY + 44}" font-size="14.5" font-weight="700" fill="#121611">Thank you for your order!</text>
    <text x="52" y="${footY + 65}" font-size="12.5" fill="#4e564c">We’ll send updates to your email as your order</text>
    <text x="52" y="${footY + 83}" font-size="12.5" fill="#4e564c">moves to packing, shipping, and delivery.</text>

    <line x1="418" y1="${footY + 10}" x2="418" y2="${footY + 88}" stroke="#dce2d5" stroke-width="1"/>

    <g transform="translate(460, ${footY + 18})" fill="none" stroke="#1b4d30" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 13v-2a8 8 0 0 1 16 0v2"/>
      <rect x="1" y="12" width="4" height="6" rx="1.5"/>
      <rect x="17" y="12" width="4" height="6" rx="1.5"/>
      <path d="M19 18v1a3 3 0 0 1-3 3h-3"/>
    </g>
    <text x="494" y="${footY + 31}" font-size="14.5" font-weight="700" fill="#121611">Need help?</text>
    <text x="494" y="${footY + 52}" font-size="13" fill="#4e564c">Contact our support team at</text>
    <text x="494" y="${footY + 71}" font-size="13.5" font-weight="700" fill="#121611">support@whirl.in</text>

    <!-- Bottom-right Accent Wave -->
    <path d="M360 ${H} C495 ${H - 20}, 625 ${H - 60}, 840 ${H - 118} L840 ${H} Z" fill="#c7d9c4"/>
    <path d="M465 ${H} C590 ${H - 18}, 700 ${H - 52}, 840 ${H - 96} L840 ${H} Z" fill="#6ca074"/>
    <path d="M590 ${H} C690 ${H - 12}, 765 ${H - 36}, 840 ${H - 68} L840 ${H} Z" fill="url(#invWaveG)"/>
  </g>
</svg>`;
}

function jpegDataUrlToPdfBlob(dataUrl, imgW, imgH) {
  const b64 = dataUrl.split(',')[1] || '';
  const bin = atob(b64);
  const imgBytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) imgBytes[i] = bin.charCodeAt(i);

  const pageW = 595.28;
  const pageH = Math.round((imgH / imgW) * pageW * 100) / 100;
  const contentStr = `q\n${pageW.toFixed(2)} 0 0 ${pageH.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
  const enc = new TextEncoder();
  const contentBytes = enc.encode(contentStr);

  const parts = [];
  const offsets = [0];
  let total = 0;
  const pushStr = s => { const b = enc.encode(s); parts.push(b); total += b.length; };
  const pushBytes = b => { parts.push(b); total += b.length; };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');
  offsets.push(total);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  offsets.push(total);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  offsets.push(total);
  pushStr(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>\nendobj\n`);
  offsets.push(total);
  pushStr(`4 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  pushBytes(contentBytes);
  pushStr('\nendstream\nendobj\n');
  offsets.push(total);
  pushStr(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`);
  pushBytes(imgBytes);
  pushStr('\nendstream\nendobj\n');

  const xrefPos = total;
  let xref = `xref\n0 6\n0000000000 65535 f \n`;
  for (let i = 1; i <= 5; i++) xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  pushStr(xref);
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  const out = new Uint8Array(total);
  let ptr = 0;
  for (const p of parts) { out.set(p, ptr); ptr += p.length; }
  return new Blob([out], { type: 'application/pdf' });
}

let activeInvoiceOrder = null;
async function downloadInvoicePdf(o, btn) {
  if (!o) return;
  const orig = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = 'Generating PDF…'; }
  try {
    const svgStr = invoiceSvgString(o);
    const mH = svgStr.match(/height="(\d+)"/);
    const w = 840;
    const h = mH ? +mH[1] : 1188;
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.decoding = 'async';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('Could not render invoice image.'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    });
    ctx.fillStyle = '#fbfaf2';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const jpegUrl = canvas.toDataURL('image/jpeg', 0.94);
    const pdfBlob = jpegDataUrlToPdfBlob(jpegUrl, canvas.width, canvas.height);
    const url = URL.createObjectURL(pdfBlob);
    const a = document.createElement('a');
    const safeId = String(o.id || 'order').replace(/[^a-zA-Z0-9_-]+/g, '');
    const fname = `whirl-invoice-${safeId}.pdf`;
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast(`Downloaded ${fname}`);
  } catch (err) {
    toast((err && err.message) || 'Could not generate invoice PDF.');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = orig; }
  }
}

function closeInvoiceModal() {
  const m = $('#invm');
  if (m) m.hidden = true;
}

function openInvoiceModal(o) {
  const m = $('#invm');
  if (!m || !o) return;
  activeInvoiceOrder = o;
  m.hidden = false;
  m.innerHTML = `<div class="inv-modal"><div class="inv-top"><b style="font-size:18px">Invoice · Order ${esc(o.id)}</b><div><button type="button" class="btn" id="inv_dl">Download PDF</button><button type="button" class="x" id="inv_close" aria-label="Close invoice">×</button></div></div><div class="inv-sheet">${invoiceSvgString(o)}</div></div>`;
}

if ($('#invm')) {
  $('#invm').onclick = e => {
    if (e.target.id === 'invm' || e.target.id === 'inv_close') { closeInvoiceModal(); return; }
    if (e.target.id === 'inv_dl' && activeInvoiceOrder) downloadInvoicePdf(activeInvoiceOrder, e.target);
  };
}

let ordSyncTmr = null;
function stopOrderLiveSync() {
  if (ordSyncTmr) { clearInterval(ordSyncTmr); ordSyncTmr = null; }
}
async function syncOrderContainer(containerEl) {
  if (MOCK || !containerEl || !containerEl._orderData || !containerEl._orderData.id) return;
  const cur = containerEl._orderData;
  try {
    const fresh = await WHIRL.api.getOrder(cur.id, cur.email || undefined);
    const mapped = mapApiOrderToView(fresh, cur.paymentCancelled ? 'cancelled' : null);
    if (!mapped.emailDelivery && cur.emailDelivery) mapped.emailDelivery = cur.emailDelivery;
    const prevKey = JSON.stringify([cur.status, cur.tracking]);
    const nextKey = JSON.stringify([mapped.status, mapped.tracking]);
    if (prevKey !== nextKey) {
      if (containerEl.id === 'od') { ord = mapped; ls('order', JSON.stringify(ord)); }
      renderOrderDetails(mapped, containerEl);
    }
  } catch (e) {}
}
function startOrderLiveSync(containerEl) {
  stopOrderLiveSync();
  if (MOCK || !containerEl) return;
  ordSyncTmr = setInterval(() => {
    if (document.visibilityState === 'hidden') return;
    const h = location.hash.slice(1).split('?')[0];
    if (h !== 'order' && h !== 'track') { stopOrderLiveSync(); return; }
    syncOrderContainer(containerEl);
  }, 8000);
}

function ordR() {
  if (!ord) return;
  renderOrderDetails(ord, $('#od'));
  syncOrderContainer($('#od'));
  startOrderLiveSync($('#od'));
}

function updateDeliveryCard(card, o) {
  if (!card || !o) return;
  const isWarn = o.paymentCancelled || ['cancelled', 'failed', 'pending_payment'].includes(o.status);
  const stage = deliveryStageOf(o.status, isWarn);
  const pct = ((stage / 3) * 100).toFixed(2) + '%';
  const st = DLV_STAGES[stage];
  const carrier = (o.tracking && o.tracking.carrier) || 'Whirl Post';
  const eta = (o.tracking && o.tracking.estimatedDays) || (o.ship && o.ship.m === 'Express' ? '2–3 business days' : '5–7 business days');
  const city = o.ship && o.ship.ci;
  const desc = isWarn
    ? (o.paymentCancelled ? 'Payment was cancelled — retry above to resume dispatch.' : (o.status === 'cancelled' ? 'Order cancelled — any reserved stock has been released.' : 'Awaiting payment confirmation before dispatch.'))
    : stage === 2
      ? `In transit with ${carrier}${city ? ' toward ' + city : ''} · Estimated ${eta}.`
      : stage === 3
        ? `Handed off cleanly at ${city || 'your destination'}. Ready to spin.`
        : st.headline === DLV_STAGES[0].headline
          ? `Order logged for ${city || 'dispatch'} · Estimated delivery ${eta}.`
          : `Balancing & inspecting before ${carrier} pickup.`;

  card.dataset.stage = String(stage);
  card.classList.toggle('is-warn', Boolean(isWarn));
  card.classList.toggle('is-done', stage === 3);
  const liveLbl = card.querySelector('.dlv-live span:last-child');
  if (liveLbl) liveLbl.textContent = isWarn ? 'Action needed' : 'Live delivery status';
  const h3 = card.querySelector('.dlv-head h3');
  if (h3) h3.textContent = isWarn ? String(o.paymentCancelled ? 'Payment cancelled' : (o.status || 'pending')).replace(/_/g, ' ') : st.headline;
  const sub = card.querySelector('.dlv-sub');
  if (sub) sub.textContent = desc;
  const fill = card.querySelector('.dlv-fill');
  if (fill) fill.style.width = pct;
  const mover = card.querySelector('.dlv-mover');
  if (mover) { mover.style.left = pct; mover.innerHTML = DLV_ICONS[stage]; }
  const track = card.querySelector('.dlv-track');
  if (track) {
    let road = track.querySelector('.dlv-road');
    if (stage === 2) {
      if (!road) { road = document.createElement('div'); road.className = 'dlv-road'; track.insertBefore(road, mover); }
      road.style.left = pct;
    } else if (road) road.remove();
  }
  card.querySelectorAll('.dlv-stop').forEach((el, idx) => {
    el.classList.toggle('is-done', idx < stage);
    el.classList.toggle('is-act', idx === stage);
  });
}

async function handleOrderPanelClick(e, containerEl) {
  const invDl = e.target.closest('[data-inv-dl]');
  if (invDl && containerEl._orderData) {
    downloadInvoicePdf(containerEl._orderData, invDl);
    return;
  }
  const invView = e.target.closest('[data-inv-view]');
  if (invView && containerEl._orderData) {
    openInvoiceModal(containerEl._orderData);
    return;
  }
  const reordBtn = e.target.closest('[data-ord-reord]');
  if (reordBtn && containerEl._orderData) {
    reorderOrder(containerEl._orderData);
    return;
  }
  const canBtn = e.target.closest('[data-ord-can]');
  if (canBtn && containerEl._orderData) {
    const oid = canBtn.dataset.ordCan;
    if (!confirm(`Cancel order ${oid}? Reserved stock will be released.`)) return;
    canBtn.disabled = true;
    try {
      await WHIRL.api.cancelOrder(oid, containerEl._orderData.email || undefined);
      containerEl._orderData.status = 'cancelled';
      if (containerEl.id === 'od') { ord = containerEl._orderData; ls('order', JSON.stringify(ord)); }
      renderOrderDetails(containerEl._orderData, containerEl);
      WHIRL.api.getProducts().then(fresh => { P = fresh; WHIRL.products = fresh; mapDefaultFinishes(); show(); }).catch(() => {});
      toast(`Order ${oid} cancelled`);
    } catch (err) {
      toast((err && err.message) || 'Could not cancel order.');
      canBtn.disabled = false;
    }
    return;
  }
  const refBtn = e.target.closest('[data-dlv-refresh]');
  if (refBtn && containerEl._orderData) {
    refBtn.disabled = true;
    try {
      const fresh = await WHIRL.api.getOrder(refBtn.dataset.dlvRefresh, containerEl._orderData.email || undefined);
      const mapped = mapApiOrderToView(fresh);
      if (containerEl.id === 'od') { ord = mapped; ls('order', JSON.stringify(ord)); }
      renderOrderDetails(mapped, containerEl);
      toast('Delivery status refreshed');
    } catch (err) {
      toast((err && err.message) || 'Could not refresh status.');
    } finally {
      refBtn.disabled = false;
    }
    return;
  }
  const btn = e.target.closest('#retryPay');
  if (!btn) return;
  btn.disabled = true;
  try {
    const res = await WHIRL.api.retryOrderPayment(btn.dataset.oid);
    if (res.paymentUrl && (/^https?:\/\//i.test(res.paymentUrl) || res.paymentUrl.startsWith('/'))) {
      location.href = res.paymentUrl;
      return;
    }
    const targetOrd = containerEl._orderData || ord;
    if (targetOrd) {
      targetOrd.paymentCancelled = false;
      targetOrd.status = res.status || 'received';
      if (containerEl.id === 'od') { ord = targetOrd; ls('order', JSON.stringify(ord)); }
      renderOrderDetails(targetOrd, containerEl);
    }
    toast('Order payment status updated.');
  } catch (err) {
    toast((err && err.message) || 'Could not retry payment.');
  } finally {
    btn.disabled = false;
  }
}

$('#od').onclick = e => handleOrderPanelClick(e, $('#od'));
$('#trk').onclick = e => {
  const resBox = $('#tr_res');
  if (resBox && resBox.contains(e.target)) handleOrderPanelClick(e, resBox);
};

function ckSummaryR() {
  const t = tot(), R = (a, b, c) => `<div${c ? ' class="g"' : ''}><span>${a}</span><span>${b}</span></div>`;
  $('#cs').innerHTML = `<div class="bx"><h3>Your order</h3>${cart.map((l, i) => {
    const p = P[l.p];
    return `<div class="ln">${svg(p.b, FN[l.f][1], 'ck' + i, p.k)}<div><b>${p.n}</b><small>${FN[l.f][0]}${l.t ? ', trio set' : ''}</small><small>Quantity ${l.q}</small></div><b>${money(p.p * l.q)}</b></div>`;
  }).join('')}<form id="ck_pf" class="pf" style="margin-top:12px" novalidate><input id="ck_pc" type="text" placeholder="Promo code" aria-label="Promo code" value="${esc(promoCode)}"><button type="submit" class="ghost">Apply</button></form>${promoCode && t.promoError ? `<p style="color:var(--err);font-size:13px;margin:0 0 8px">${esc(t.promoError)}</p>` : ''}<div class="tot" style="margin-top:12px">${R('Subtotal', fmt(t.sub))}${t.d2 ? R('Trio set, 15% off', '−' + fmt(t.d2)) : ''}${t.d ? R('Spin reward', '−' + fmt(t.d)) : ''}${t.promoDiscount ? R('Promo (' + esc(t.promoCode) + ')', '−' + fmt(t.promoDiscount)) : ''}${t.g ? R('Gift wrap' + (gift.eg ? ' and engraving' : ''), fmt(t.g)) : ''}${R('Shipping', t.sh ? fmt(t.sh) : 'Free')}${t.tax ? R('Tax', fmt(t.tax)) : ''}${R('Total', fmt(t.t), 1)}</div></div>`;
  const po = $('#po');
  if (po) po.textContent = (payMode === 'online' ? 'Continue to payment, ' : 'Place order, ') + fmt(t.t);
}

let payMode = 'online';
function ckR() {
  const t = tot();
  if (user) {
    const ush = user.shipping || {};
    if (user.email) adr.em = user.email;
    if (!adr.nm && (ush.nm || user.name)) adr.nm = ush.nm || user.name;
    if (!adr.a1 && ush.a1) adr.a1 = ush.a1;
    if (!adr.ci && ush.ci) adr.ci = ush.ci;
    if (!adr.zp && ush.zp) adr.zp = ush.zp;
    if (!adr.co && ush.co) adr.co = ush.co;
  }
  const f = (k, l, ty, ac) => `<label class="fl" id="fl_${k}">${l}<input id="f_${k}" type="${ty || 'text'}" autocomplete="${ac || 'off'}" value="${esc(adr[k] || '')}" required><span class="fe" id="fe_${k}"></span></label>`;
  const authBanner = user
    ? `<div class="bx" style="margin-bottom:20px;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><span>Signed in as <b>${esc(user.name)}</b> (${esc(user.email)})</span><a href="#profile" class="mut">Manage profile</a></div>`
    : `<div class="bx" style="margin-bottom:20px;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><span class="mut">Have an account? Sign in to prefill your address and save this order.</span><a href="#login" id="ck_login" class="ghost" style="padding:6px 14px;text-decoration:none">Sign in</a></div>`;
  const net = r2(Math.max(0, t.sub - t.d - t.d2 - t.promoDiscount));
  const thr = t.freeShipThreshold || cvAmt(FREE_SHIP);
  $('#ck').innerHTML = `${authBanner}<form id="ckf" novalidate><h2 style="margin:0 0 12px">Contact</h2>${f('em', 'Email', 'email', 'email')}<h2 style="margin:24px 0 12px">Shipping address</h2>${f('nm', 'Full name', 'text', 'name')}${f('a1', 'Address', 'text', 'address-line1')}<div class="two">${f('ci', 'City', 'text', 'address-level2')}${f('zp', 'Postal code', 'text', 'postal-code')}</div><label class="fl" id="fl_co">Country<select id="f_co">${CT.map(c => `<option${c === (adr.co || CT[0]) ? ' selected' : ''}>${c}</option>`).join('')}</select></label><h2 style="margin:24px 0 12px">Gift options</h2><div class="bx" id="ck_gf" style="padding:14px">${giftFieldsHtml('ck_')}</div><h2 style="margin:24px 0 12px">Delivery</h2>${[['Standard', '5 to 7 business days', net >= thr ? 'Free' : money(STD_SHIP)], ['Express', '2 to 3 business days', money(EXP_SHIP)]].map((o, i) => `<label class="opt"><input type="radio" name="dm" value="${i}"${i === dm ? ' checked' : ''}><span><b>${o[0]}</b><small class="mut" style="display:block">${o[1]}</small></span><b>${o[2]}</b></label>`).join('')}<h2 style="margin:24px 0 12px">Payment</h2>${[['online', 'Pay Online (UPI / Card / Net Banking)', 'Opens hosted checkout page', 'Instant'], ['cod', 'Cash on Delivery', 'Pay when your spinner arrives', 'Available']].map(([val, title, sub, tag]) => `<label class="opt"><input type="radio" name="pmode" value="${val}"${payMode === val ? ' checked' : ''}><span><b>${title}</b><small class="mut" style="display:block">${sub}</small></span><b>${tag}</b></label>`).join('')}<button type="submit" class="btn" id="po" style="width:100%;margin-top:24px">${payMode === 'online' ? 'Continue to payment, ' : 'Place order, '}${fmt(t.t)}</button><p id="pn" role="alert" style="font-size:14px"></p></form>`;
  ckSummaryR();
  scheduleQuote(() => ckSummaryR());
}

function setFieldErr(k, msg) {
  const fl = $('#fl_' + k), fe = $('#fe_' + k);
  if (fl) fl.classList.toggle('inv', !!msg);
  if (fe) fe.textContent = msg || '';
}

$('#ck').oninput = e => {
  if (e.target.id === 'ck_gn') { gift.note = e.target.value; gSave(); return; }
  if (e.target.id === 'ck_gt') { gift.et = e.target.value; gSave(); syncCapPreview('ck_'); syncCapPreview(''); return; }
  if (e.target.id.startsWith('f_')) {
    const k = e.target.id.slice(2);
    adr[k] = e.target.value;
    ls('adr', JSON.stringify(adr));
    setFieldErr(k, '');
    const pn = $('#pn');
    if (pn) pn.textContent = '';
  }
};
$('#ck').onchange = e => {
  if (e.target.name === 'dm') { dm = +e.target.value; ckR(); }
  else if (e.target.name === 'pmode') { payMode = e.target.value; ckR(); }
  else if (e.target.id === 'f_co') { adr.co = e.target.value; ls('adr', JSON.stringify(adr)); scheduleQuote(() => ckSummaryR()); }
  else if (e.target.id === 'ck_gc') { gift.on = e.target.checked; gSave(); cartR(true); ckR(); }
  else if (e.target.id === 'ck_ge') { gift.eg = e.target.checked; gSave(); cartR(true); ckR(); }
};
$('#ck').onclick = e => {
  if (e.target.id === 'ck_login') { afterAuth = 'checkout'; return; }
  const b = e.target.closest('#ck_gf [data-w]');
  if (b) { gift.w = +b.dataset.w; gSave(); cartR(true); ckR(); }
};
$('#cs').onsubmit = e => {
  if (e.target.id !== 'ck_pf') return;
  e.preventDefault();
  promoCode = ($('#ck_pc').value || '').trim().toUpperCase();
  ls('promoCode', promoCode);
  liveQuote = null;
  cartR(true);
  scheduleQuote(() => ckSummaryR());
  ckSummaryR();
};
$('#ck').onsubmit = async e => {
  if (e.target.id !== 'ckf') return;
  e.preventDefault();
  const a = adr, pn = $('#pn'), btn = $('#po');
  const checks = [
    ['em', !EMAIL_RE.test((a.em || '').trim()), 'Enter a valid email address.'],
    ['nm', !(a.nm || '').trim(), 'Enter your full name.'],
    ['a1', !(a.a1 || '').trim(), 'Enter your street address.'],
    ['ci', !(a.ci || '').trim(), 'Enter your city.'],
    ['zp', !(a.zp || '').trim(), 'Enter your postal code.']
  ];
  let firstBad = null;
  checks.forEach(([k, bad, msg]) => {
    setFieldErr(k, bad ? msg : '');
    if (bad && !firstBad) firstBad = k;
  });
  if (firstBad) {
    pn.textContent = 'Please check the highlighted fields.';
    const inp = $('#f_' + firstBad);
    if (inp) inp.focus();
    return;
  }
  if (!cart.length) return;
  btn.disabled = true;
  pn.textContent = '';
  try {
    const t = tot();
    const sh = { name: a.nm.trim(), line1: a.a1.trim(), city: a.ci.trim(), postalCode: a.zp.trim(), country: a.co || CT[0] };
    const gf = gift.on ? { wrap: GW[gift.w][0], note: (gift.note || '').trim(), engraving: gift.eg ? (gift.et || '').trim() : null } : null;
    const res = await WHIRL.api.createOrder({
      items: cart.map(l => ({ productId: P[l.p].id, finish: FN[l.f][0], quantity: l.q, trio: !!l.t })),
      email: a.em.trim(),
      shipping: sh,
      country: sh.country,
      currency: activeCur,
      delivery: dm ? 'express' : 'standard',
      paymentMode: payMode,
      gift: gf,
      promo: unl ? { type: 'spin-reward', token: spinToken || undefined } : null,
      promoCode: promoCode || undefined,
      returnUrl: location.origin + location.pathname
    });
    if (res.paymentUrl && (/^https?:\/\//i.test(res.paymentUrl) || res.paymentUrl.startsWith('/'))) {
      cart = []; gift.on = false; gift.note = ''; gift.eg = false; gift.et = '';
      promoCode = ''; liveQuote = null; ls('promoCode', ''); gSave(); cartR();
      location.href = res.paymentUrl;
      return;
    }
    cart.forEach(l => {
      if (typeof P[l.p].stock === 'number') P[l.p].stock = Math.max(0, P[l.p].stock - l.q);
      const v = variantFor(P[l.p], l.f);
      if (v && typeof v.stock === 'number') v.stock = Math.max(0, v.stock - l.q);
    });
    ord = {
      id: res.id,
      email: res.email || a.em.trim(),
      status: res.status || 'received',
      currency: (res.totals && res.totals.currency) || activeCur,
      tracking: res.tracking || null,
      emailDelivery: res.emailDelivery || null,
      items: cart.map(l => ({ ...l })),
      ...t,
      ...(res.totals || {}),
      gift: gf ? { note: gf.note, w: gf.wrap, eg: gf.engraving } : null,
      ship: { ...a, co: sh.country, m: dm ? 'Express' : 'Standard' },
      when: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
    };
    ls('order', JSON.stringify(ord));
    cart = [];
    gift.on = false;
    gift.note = '';
    gift.eg = false;
    gift.et = '';
    promoCode = '';
    liveQuote = null;
    ls('promoCode', '');
    gSave();
    cartR();
    show();
    location.hash = 'order';
  } catch (err) {
    pn.textContent = (err && err.message) || 'Something went wrong. Please try again.';
    if (err && err.status === 409) {
      WHIRL.api.getProducts().then(fresh => { P = fresh; WHIRL.products = fresh; mapDefaultFinishes(); show(); cartR(true); }).catch(() => {});
    }
  } finally {
    btn.disabled = false;
  }
};

function mapApiOrderToView(o, payStatus) {
  const t = o.totals || {};
  return {
    id: o.id,
    email: o.email || '',
    status: o.status || 'received',
    currency: t.currency || o.currency || 'INR',
    paymentCancelled: payStatus === 'cancelled' || payStatus === 'failed',
    items: (o.items || []).map(l => ({ p: ixOf(l.productId), f: Math.max(0, FN.findIndex(f => f[0] === l.finish)), q: l.quantity, t: l.trio ? 1 : 0 })).filter(l => l.p >= 0),
    sub: t.sub || 0,
    d2: t.d2 || 0,
    d: t.d || 0,
    promoDiscount: t.promoDiscount || 0,
    promoCode: o.promoCode || t.promoCode || null,
    g: t.g || 0,
    sh: t.sh || 0,
    tax: t.tax || 0,
    t: t.t || 0,
    tracking: o.tracking || null,
    emailDelivery: o.emailDelivery || null,
    gift: o.gift ? { note: o.gift.note, w: o.gift.wrap, eg: o.gift.engraving } : null,
    ship: o.shipping ? { nm: o.shipping.name, a1: o.shipping.line1, ci: o.shipping.city, zp: o.shipping.postalCode, co: o.shipping.country, m: o.delivery === 'express' ? 'Express' : 'Standard' } : null,
    when: new Date(o.createdAt || Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
  };
}

async function trackR() {
  const preId = user && ord ? ord.id : '', preEm = user ? (adr.em || user.email || '') : '';
  const rightBox = user
    ? `<div class="bx" id="tr_list"><h3>Your orders</h3><p class="mut" style="margin:0">Loading your order history…</p></div>`
    : `<div class="bx" id="tr_list"><h3>Forgot your order ID?</h3><p class="mut" style="margin:0 0 14px">Sign in to view and track all of your past orders in one click—no need to remember an order number.</p><a href="#login" id="tr_login" class="ghost" style="display:inline-block;padding:8px 18px;text-decoration:none">Sign in to view orders</a></div>`;
  $('#trk').innerHTML = `<div class="dg" style="align-items:start"><form id="trf" class="bx" novalidate><h3 style="margin-top:0">Track by order ID</h3><div class="two"><label class="fl">Order ID<input id="tr_id" placeholder="WH-12345" value="${esc(preId)}" required></label><label class="fl">Email<input id="tr_em" type="email" placeholder="you@example.com" value="${esc(preEm)}"></label></div><button type="submit" class="btn" id="tr_b">Look up order</button><p id="tr_m" class="mut" style="margin:10px 0 0;font-size:14px"></p></form>${rightBox}</div><div id="tr_res" style="margin-top:24px"></div>`;
  const trLogin = $('#tr_login');
  if (trLogin) trLogin.onclick = () => { afterAuth = 'track'; };

  $('#trf').onsubmit = async e => {
    e.preventDefault();
    const id = $('#tr_id').value.trim(), em = $('#tr_em').value.trim(), msg = $('#tr_m'), btn = $('#tr_b'), out = $('#tr_res');
    if (!id) { msg.textContent = 'Enter your order ID.'; return; }
    btn.disabled = true;
    msg.textContent = '';
    out.innerHTML = '';
    try {
      const o = await WHIRL.api.getOrder(id, em || undefined);
      renderOrderDetails(mapApiOrderToView(o), out);
      startOrderLiveSync(out);
    } catch (err) {
      msg.innerHTML = `<span style="color:var(--err)">${esc((err && err.message) || 'Order not found.')}</span>`;
    } finally {
      btn.disabled = false;
    }
  };

  if (user) {
    const listBox = $('#tr_list');
    try {
      myOrders = await WHIRL.api.getMyOrders();
      if (!user || !listBox || !$('#trk').contains(listBox)) return;
      if (!myOrders.length) {
        listBox.innerHTML = '<h3>Your orders (0)</h3><p class="mut" style="margin:0">You haven’t placed any orders under this account yet.</p>';
        return;
      }
      listBox.innerHTML = `<h3 style="margin-top:0">Your orders (${myOrders.length})</h3><p class="mut" style="margin:0 0 8px;font-size:14px">Click any order below to inspect its status and delivery details.</p>${myOrders.map(o => {
        const dt = new Date(o.createdAt || Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
        const count = (o.items || []).reduce((s, l) => s + (l.quantity || 1), 0);
        const firstItem = o.items && o.items[0] ? (P.find(x => x.id === o.items[0].productId)?.n || o.items[0].productId) : 'Order';
        const itemsTxt = (o.items || []).length > 1 ? `${firstItem} + ${o.items.length - 1} more` : firstItem;
        const stLabel = String(o.status || 'received').replace(/_/g, ' ');
        return `<div class="ord-row"><div><b>${esc(o.id)}</b> <span class="badge" style="margin:0 0 0 8px">${esc(stLabel)}</span><small class="mut" style="display:block;margin-top:4px">${esc(dt)} · ${esc(itemsTxt)} (${count}) · ${fmt((o.totals && o.totals.t) || 0, (o.totals && o.totals.currency) || 'INR')}</small>${o.tracking && o.tracking.code ? `<small class="mut" style="display:block;margin-top:2px">Tracking: ${esc(o.tracking.code)}</small>` : ''}</div><button type="button" class="ghost" data-trk-id="${esc(o.id)}">Track</button></div>`;
      }).join('')}`;
      listBox.onclick = e => {
        const b = e.target.closest('[data-trk-id]');
        if (!b) return;
        const found = myOrders.find(x => x.id === b.dataset.trkId);
        if (!found) return;
        if ($('#tr_id')) $('#tr_id').value = found.id;
        if ($('#tr_em')) $('#tr_em').value = found.email || user.email || '';
        const out = $('#tr_res');
        if (out) {
          renderOrderDetails(mapApiOrderToView(found), out);
          syncOrderContainer(out);
          startOrderLiveSync(out);
          out.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
        }
      };
    } catch (err) {
      if (!user || !listBox || !$('#trk').contains(listBox)) return;
      if (err && err.status === 401) { clearAccountSessionState(); return; }
      listBox.innerHTML = `<h3>Your orders</h3><p class="alert-err">${esc((err && err.message) || 'Could not load your orders.')}</p>`;
    }
  }
}

function contactR() {
  const nm0 = user ? (adr.nm || user.name || '') : '', em0 = user ? (adr.em || user.email || '') : '', oid0 = user && ord ? ord.id : '';
  $('#ct').innerHTML = `<div class="dg" style="align-items:start"><form id="ctf" class="bx" novalidate><label class="fl">Name<input id="ct_n" maxlength="80" value="${esc(nm0)}" required></label><label class="fl">Email<input id="ct_e" type="email" value="${esc(em0)}" required></label><div class="two"><label class="fl">Topic<select id="ct_t"><option>Order question</option><option>Returns &amp; warranty</option><option>Custom finishes / gifts</option><option>Wholesale</option><option>Other</option></select></label><label class="fl">Order ID (optional)<input id="ct_o" placeholder="WH-12345" value="${esc(oid0)}"></label></div><label class="fl">Message<textarea id="ct_msg" rows="4" maxlength="1500" required placeholder="How can we help?"></textarea></label><button type="submit" class="btn" id="ct_b">Send message</button><div id="ct_res"></div></form><div class="bx"><h3>Direct support</h3><p class="mut">Email: <a href="mailto:${esc(SUPPORT_EMAIL)}" style="color:var(--ink)">${esc(SUPPORT_EMAIL)}</a><br>Hours: Monday to Friday, 9:00 AM to 6:00 PM.<br>Most messages get a reply within one business day.</p><h3 style="margin-top:20px">Before you write</h3><p class="mut">For order status, try <a href="#track" style="color:var(--ink)">Track order</a>. For shipping, returns, and bearing care, check <a href="#help" style="color:var(--ink)">Help &amp; FAQ</a>.</p></div></div>`;
  $('#ctf').onsubmit = async e => {
    e.preventDefault();
    const nm = $('#ct_n').value.trim(), em = $('#ct_e').value.trim(), tp = $('#ct_t').value, oid = $('#ct_o').value.trim(), mg = $('#ct_msg').value.trim();
    const btn = $('#ct_b'), resEl = $('#ct_res');
    if (!nm || !EMAIL_RE.test(em) || !mg) {
      resEl.innerHTML = '<p class="alert-err">Please enter your name, a valid email address, and a message.</p>';
      return;
    }
    btn.disabled = true;
    resEl.innerHTML = '';
    try {
      const r = await WHIRL.api.contact({ name: nm, email: em, topic: tp, orderId: oid || undefined, message: mg });
      $('#ct_msg').value = '';
      resEl.innerHTML = `<p class="alert-ok">Message received${r.ticketId ? ' (ticket ' + esc(r.ticketId) + ')' : ''}. We\u2019ll reply to ${esc(em)} soon.</p>`;
    } catch (err) {
      resEl.innerHTML = `<p class="alert-err">${esc((err && err.message) || 'Could not send message.')}</p>`;
    } finally {
      btn.disabled = false;
    }
  };
}

function legalR() {
  $('#pv').innerHTML = `<div class="prose"><p>Whirl respects your privacy. Here is what this storefront collects and why.</p><h2>Browser storage</h2><p>Your bag, saved spinners, compare list, preferred theme, spin-stage best times, and shipping form convenience values are stored locally in your browser under the <code>whirl:</code> prefix so you do not lose your session on reload.</p><h2>Orders &amp; contact details</h2><p>When you place an order or contact support, your name, email, shipping address, and gift instructions are sent to our API solely to fulfill your order and send status updates.</p><h2>Payments</h2><p>Whirl never collects or stores credit card numbers directly. Card payments are handled by a hosted payment provider.</p><h2>Drop alerts &amp; restock notifications</h2><p>If you subscribe to drop alerts or restock emails, your address is used only for those notifications. Write to <a href="mailto:${esc(SUPPORT_EMAIL)}" style="color:var(--ink)">${esc(SUPPORT_EMAIL)}</a> anytime to remove it.</p></div>`;
  $('#tm').innerHTML = `<div class="prose"><p>By ordering from Whirl, you agree to the terms below.</p><h2>Pricing &amp; availability</h2><p>All prices, promo discounts, shipping rates, taxes, and stock counts are verified by the server at checkout. Items with zero stock cannot be purchased.</p><h2>Shipping &amp; 30-day returns</h2><p>Standard shipping takes 5 to 7 business days (${money(STD_SHIP)}, or free over ${money(FREE_SHIP)}); Express takes 2 to 3 business days (${money(EXP_SHIP)}). Unused spinners in original packaging may be returned within 30 days of delivery for a refund of the item price.</p><h2>Custom engraving</h2><p>Custom-engraved gifts are made to order and cannot be returned unless the item arrives damaged or engraved incorrectly.</p><h2>Warranty</h2><p>Each spinner is inspected before dispatch. If a bearing or body arrives with a manufacturing defect, contact us within 30 days for a replacement.</p></div>`;
}
legalR();

function wlU() {
  document.querySelectorAll('[data-h]').forEach(b => b.setAttribute('aria-pressed', String(wl.includes(+b.dataset.h))));
  const a = document.querySelector('#sn a[href="#saved"]');
  if (a) a.textContent = 'Saved' + (wl.length ? ` (${wl.length})` : '');
  ls('wl', JSON.stringify(wl));
  if (!$('[data-v=saved]').hidden) savR();
}
const wlT = i => {
  const x = wl.indexOf(i);
  x >= 0 ? wl.splice(x, 1) : wl.push(i);
  toast(P[i].n + (x >= 0 ? ' removed from Saved' : ' saved for later'));
  wlU();
  if (user) WHIRL.api.updateMe({ savedIds: wl.map(j => P[j].id) }).then(u => { if (u) user = u; }).catch(() => {});
};
document.addEventListener('click', e => {
  const h = e.target.closest('[data-h]');
  if (h) { e.preventDefault(); wlT(+h.dataset.h); }
});

function savR() {
  $('#sd').innerHTML = wl.length ? wl.map(i => card(P[i], i, 'sv')).join('') : '<p class="mut">Tap the heart on any spinner to keep it here.</p>';
  $('#sa').hidden = !wl.length;
}
let szFullIdx = -1, szKcIdx = -1, szRefs = { coin: true, key: true, card: true };
const mmOf = p => {
  if (!p) return 76;
  if ((p.k || '').startsWith('kc_')) return p.b >= 4 ? 64 : 60;
  return p.m === 'Brass' || p.m === 'Stainless steel' ? 80 : 78;
};
function sizeR() {
  const fullList = P.map((p, i) => [p, i]).filter(([p]) => !(p.k || '').startsWith('kc_'));
  const kcList = P.map((p, i) => [p, i]).filter(([p]) => (p.k || '').startsWith('kc_'));
  if (!fullList.length || !kcList.length) { $('#sz').innerHTML = ''; return; }
  if (szFullIdx < 0 || !P[szFullIdx]) szFullIdx = (fullList.find(([p]) => p.n === 'Halo') || fullList[0])[1];
  if (szKcIdx < 0 || !P[szKcIdx]) szKcIdx = (kcList.find(([p]) => p.n === 'Pebble') || kcList[0])[1];
  const f = szFullIdx, k = szKcIdx, fp = P[f], kp = P[k];
  const fMm = mmOf(fp), kMm = mmOf(kp), scale = 2.05;
  const spinBox = (prod, idx, mm, cx, cy, tag) => {
    const px = mm * scale, fin = FN[prod.df ?? fi][1];
    return `<g>
      <line x1="${(cx - px / 2).toFixed(1)}" y1="${cy - px / 2 - 14}" x2="${(cx + px / 2).toFixed(1)}" y2="${cy - px / 2 - 14}" stroke="var(--acc)" stroke-width="1.4"/>
      <line x1="${(cx - px / 2).toFixed(1)}" y1="${cy - px / 2 - 19}" x2="${(cx - px / 2).toFixed(1)}" y2="${cy - px / 2 - 9}" stroke="var(--acc)" stroke-width="1.4"/>
      <line x1="${(cx + px / 2).toFixed(1)}" y1="${cy - px / 2 - 19}" x2="${(cx + px / 2).toFixed(1)}" y2="${cy - px / 2 - 9}" stroke="var(--acc)" stroke-width="1.4"/>
      <text x="${cx}" y="${cy - px / 2 - 22}" text-anchor="middle" fill="var(--acc)" font-size="11" font-weight="500">${mm} mm · ${prod.n}</text>
      <svg x="${(cx - px / 2).toFixed(1)}" y="${(cy - px / 2).toFixed(1)}" width="${px.toFixed(1)}" height="${px.toFixed(1)}" viewBox="-100 -100 200 200">${svg(prod.b, fin, 'szb' + tag + idx, prod.k).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>
    </g>`;
  };
  const coinMm = 25, coinR = (coinMm * scale) / 2;
  const keyMm = 55, keyW = keyMm * scale;
  const cardW = 85.6 * scale, cardH = 54 * scale;

  $('#sz').innerHTML = `<div class="sz-box">
    <div class="sz-ctrl">
      <label>Full-size model<select id="sz_full">${fullList.map(([p, i]) => `<option value="${i}"${i === f ? ' selected' : ''}>${p.n} (${mmOf(p)} mm · ${p.w})</option>`).join('')}</select></label>
      <label>Keychain model<select id="sz_kc">${kcList.map(([p, i]) => `<option value="${i}"${i === k ? ' selected' : ''}>${p.n} (${mmOf(p)} mm · ${p.w})</option>`).join('')}</select></label>
      <label class="chk-pill"><input type="checkbox" data-sz-ref="coin"${szRefs.coin ? ' checked' : ''}>25 mm coin</label>
      <label class="chk-pill"><input type="checkbox" data-sz-ref="key"${szRefs.key ? ' checked' : ''}>55 mm key</label>
      <label class="chk-pill"><input type="checkbox" data-sz-ref="card"${szRefs.card ? ' checked' : ''}>85.6 mm card</label>
    </div>
    <div class="sz-board">
      <svg viewBox="0 0 760 245" role="img" aria-label="True relative scale blueprint">
        ${spinBox(kp, k, kMm, 95, 118, 'k')}
        ${szRefs.coin ? `<g><circle cx="222" cy="118" r="${coinR.toFixed(1)}" fill="none" stroke="var(--ink)" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="3 2"/><text x="222" y="${118 - coinR - 10}" text-anchor="middle" fill="var(--mut)" font-size="10.5">25 mm coin</text></g>` : ''}
        ${szRefs.key ? `<g transform="translate(278,108)"><circle cx="14" cy="10" r="11" fill="none" stroke="var(--ink)" stroke-opacity=".55" stroke-width="1.5"/><circle cx="11" cy="10" r="3" fill="var(--bg)" stroke="var(--ink)" stroke-opacity=".4"/><path d="M24 6 H${keyW.toFixed(1)} V14 H${(keyW - 14).toFixed(1)} V11 H${(keyW - 22).toFixed(1)} V14 H24 Z" fill="none" stroke="var(--ink)" stroke-opacity=".55" stroke-width="1.4"/><text x="${(keyW / 2).toFixed(1)}" y="-8" text-anchor="middle" fill="var(--mut)" font-size="10.5">55 mm key</text></g>` : ''}
        ${spinBox(fp, f, fMm, 475, 118, 'f')}
        ${szRefs.card ? `<g><rect x="572" y="${(118 - cardH / 2).toFixed(1)}" width="${cardW.toFixed(1)}" height="${cardH.toFixed(1)}" rx="8" fill="none" stroke="var(--ink)" stroke-opacity=".45" stroke-width="1.5" stroke-dasharray="4 3"/><text x="${(572 + cardW / 2).toFixed(1)}" y="${(118 - cardH / 2 - 10).toFixed(1)}" text-anchor="middle" fill="var(--mut)" font-size="10.5">Card 85.6 × 54 mm</text></g>` : ''}
        <line x1="20" y1="224" x2="740" y2="224" stroke="var(--line)" stroke-width="1"/>
        ${Array.from({ length: 18 }, (_, t) => { const x = 20 + t * 20 * scale; return x <= 740 ? `<line x1="${x.toFixed(1)}" y1="220" x2="${x.toFixed(1)}" y2="228" stroke="var(--mut)" stroke-width="1"/><text x="${x.toFixed(1)}" y="240" text-anchor="middle" fill="var(--mut)" font-size="9">${t * 20}mm</text>` : ''; }).join('')}
      </svg>
    </div>
    <div class="sz-cards">
      ${[[f, 'Full-size', `${fMm} mm diameter · desk &amp; pocket`], [k, 'Keychain', `${kMm} mm diameter · split ring included`]]
        .map(([i, l, d]) => `<div class="bx" style="text-align:center"><div style="max-width:190px;margin:0 auto">${svg(P[i].b, FN[P[i].df ?? fi][1], 'szc' + i, P[i].k)}</div><h3 style="margin-top:12px">${l}: ${P[i].n}</h3><p class="mut" style="margin:0">${d}<br>${P[i].w}, ${money(P[i].p)}</p></div>`).join('')}
    </div>
  </div>`;
}
$('#sz').onchange = e => {
  if (e.target.id === 'sz_full') { szFullIdx = +e.target.value; sizeR(); }
  else if (e.target.id === 'sz_kc') { szKcIdx = +e.target.value; sizeR(); }
  else if (e.target.dataset.szRef) { szRefs[e.target.dataset.szRef] = e.target.checked; sizeR(); }
};
function kcR() {
  $('#kg').innerHTML = P.map((p, i) => [p, i]).filter(a => KN[a[0].k || 'lobe'] === 'Keychain').map(a => card(a[0], a[1], 'kc')).join('');
  sizeR();
}
$('#kg').onclick = $('#sd').onclick = e => {
  const t = e.target.closest('[data-t]'), a = e.target.closest('[data-a]');
  if (t) { pi = +t.dataset.t; show(); location.hash = 'shop'; }
  else if (a) add(+a.dataset.a, a.dataset.f != null ? +a.dataset.f : fi);
};
$('#sa').onclick = () => {
  let added = 0, skipped = 0;
  wl.forEach(i => {
    if (!hasStock(i, 1)) { skipped++; return; }
    const l = cart.find(x => x.p === i && x.f === fi && !x.t);
    l ? l.q++ : cart.push({ p: i, f: fi, q: 1 });
    added++;
  });
  cartR();
  if (!added) return toast('Saved spinners are sold out or already at stock limit');
  toast(skipped ? `Added ${added} to your bag (${skipped} skipped due to stock)` : 'Saved spinners added to your bag');
  op(1);
};

function fsR() {
  const el = $('#fs');
  if (!cart.length) { el.innerHTML = ''; return; }
  const t = tot(), n = r2(Math.max(0, t.sub - t.d - t.d2 - t.promoDiscount)), thr = t.freeShipThreshold || cvAmt(FREE_SHIP);
  el.innerHTML = n >= thr
    ? '<p class="mut" style="margin:0 0 12px;font-size:14px">You\u2019ve unlocked free standard shipping.</p>'
    : `<p class="mut" style="margin:0 0 6px;font-size:14px">Add ${fmt(r2(thr - n))} more for free standard shipping.</p><div class="mt" style="margin:0 0 12px"><i style="width:${n / thr * 100}%"></i></div>`;
}
wlU();

const TR = [
  ['#stage', 'Spin it', 'Drag around the dial or tap Flick. Break 600 RPM to unlock 10% off.'],
  ['#thb', 'Pick a theme', 'Six looks, from soft plaster to terminal green.'],
  ['#pk', 'Choose a spinner', 'Browse the range here, then open the full spec sheet.'],
  ['#bg', 'Your bag', 'Items, promo codes, gift wrap and free-shipping progress live here.']
];
function tour(n) {
  document.querySelectorAll('.tgt').forEach(e => e.classList.remove('tgt'));
  const el = $('#tp');
  if (n >= TR.length) { el.hidden = true; ls('tour', '1'); ti = -1; return; }
  ti = n;
  const t = TR[n], x = $(t[0]);
  x.classList.add('tgt');
  x.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' });
  el.hidden = false;
  el.innerHTML = `<b>${t[1]}</b><p>${t[2]}</p><div class="tr"><button class="ghost" data-s="1">Skip</button><span class="mut">${n + 1} of ${TR.length}</span><button class="btn" data-n="1">${n === TR.length - 1 ? 'Done' : 'Next'}</button></div>`;
}
$('#tp').onclick = e => { if (e.target.closest('[data-n]')) tour(ti + 1); else if (e.target.closest('[data-s]')) tour(TR.length); };
document.addEventListener('click', e => { if (e.target.closest('[data-tour]')) setTimeout(() => tour(0), 300); });

const GB = [
  ['Under ' + money(300), 'Pocket-size picks that make easy gifts.', 0, 300],
  [money(300) + ' to ' + money(600), 'Great value, from compact to full-size.', 300, 600],
  [money(600) + ' to ' + money(850), 'Brass, titanium and mirror finishes.', 600, 850],
  ['Over ' + money(850), 'Heavy, slow and built to be kept.', 850, 1e4]
];
function giR() {
  $('#gg').innerHTML = GB.map(([t, d, lo, hi]) => {
    const l = P.map((p, i) => [p, i]).filter(a => a[0].p >= lo && a[0].p < hi);
    return l.length ? `<h2 style="margin-top:40px">${t}</h2><p class="mut">${d}</p><div class="grid" style="margin-top:16px">${l.map(a => card(a[0], a[1], 'gi')).join('')}</div>` : '';
  }).join('');
}
function naR() {
  $('#nr').innerHTML = P.map((p, i) => [p, i]).filter(a => a[0].isNew).slice(0, 8).map(a => card(a[0], a[1], 'na')).join('');
}
$('#nr').onclick = $('#gg').onclick = e => {
  const t = e.target.closest('[data-t]'), a = e.target.closest('[data-a]');
  if (t) {
    pi = +t.dataset.t;
    show();
    if (location.hash === '' || location.hash === '#shop') scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' });
    else location.hash = 'shop';
  } else if (a) add(+a.dataset.a, a.dataset.f != null ? +a.dataset.f : fi);
};

const GQ = [
  ['What is your budget?', [['Under ' + money(300), 0, 300], [money(300) + ' to ' + money(600), 300, 600], [money(600) + ' to ' + money(850), 600, 850], ['Over ' + money(850), 850, 1e4]]],
  ['What are they like?', [['Calm and tidy', ['lobe', 'petal', 'disc', 'ring', 'rotor']], ['Bold and playful', ['star', 'blade', 'crescent', 'wedge']], ['Into gadgets', ['gear', 'ballarm', 'rotor', 'kc_gear']]]],
  ['Where will it live?', [['On a desk', 0], ['On their keys', 1]]]
];
let ga = [];
function gfR() {
  const n = ga.length, c = $('#gq');
  if (n < 3) {
    c.innerHTML = `<div class="bx"><p class="mut" style="margin:0">Gift finder, question ${n + 1} of 3</p><h3 style="margin:8px 0 12px">${GQ[n][0]}</h3><div class="chips" style="margin:0">${GQ[n][1].map((o, i) => `<button data-g="${i}">${o[0]}</button>`).join('')}</div>${n ? '<button class="ghost" data-gb="1" style="margin-top:12px">Back</button>' : ''}</div>`;
    return;
  }
  const bd = GQ[0][1][ga[0]], ks = GQ[1][1][ga[1]][1], kc = GQ[2][1][ga[2]][1];
  const l = P.map((p, i) => [p, i])
    .filter(a => a[0].p >= bd[1] && a[0].p < bd[2])
    .map(a => [(ks.includes(a[0].k || 'lobe') ? 3 : 0) + ((KN[a[0].k || 'lobe'] === 'Keychain') === !!kc ? 2 : -2) - (a[0].stock === 0 ? 5 : 0), ...a])
    .sort((x, y) => y[0] - x[0]).slice(0, 3);
  c.innerHTML = `<div class="bx"><h3 style="margin:0 0 4px">Our picks</h3><p class="mut" style="margin:0 0 12px">Wrap any of these from your bag and add a note or engraving.</p><div class="grid">${l.map(a => card(a[1], a[2], 'gf')).join('')}</div><button class="ghost" data-gr="1" style="margin-top:12px">Start over</button></div>`;
}
$('#gq').onclick = e => {
  const g = e.target.closest('[data-g]'), b = e.target.closest('[data-gb]'), r = e.target.closest('[data-gr]');
  if (g) { ga.push(+g.dataset.g); gfR(); }
  else if (b) { ga.pop(); gfR(); }
  else if (r) { ga = []; gfR(); }
  else $('#gg').onclick(e);
};

$('#dc').textContent = P.length + ' spinners, from keychains to heavy brass';
$('#dk').onclick = e => {
  const b = e.target.closest('[data-pk]');
  if (b) $('#pk').scrollBy({ left: +b.dataset.pk * $('#pk').clientWidth * 0.8, behavior: RM ? 'auto' : 'smooth' });
};

function updateSEO(v, dp) {
  const titles = {
    shop: 'Whirl: precision fidget spinners you can try before you buy',
    collection: 'Collection — Whirl Spinners',
    keychains: 'Keychain Spinners — Whirl',
    trio: 'Build a Trio (Save 15%) — Whirl',
    compare: 'Compare Spinners — Whirl',
    quiz: 'Find Your Spinner — Whirl',
    lab: 'The Spin Lab — Whirl',
    journal: 'Bench Journal — Whirl',
    gifts: 'Gift Guide — Whirl',
    saved: 'Saved Spinners — Whirl',
    checkout: 'Checkout — Whirl',
    order: 'Order Confirmation — Whirl',
    track: 'Track Your Order — Whirl',
    help: 'Help & FAQ — Whirl',
    contact: 'Contact Us — Whirl',
    privacy: 'Privacy Policy — Whirl',
    terms: 'Terms of Service — Whirl',
    login: 'Sign In — Whirl',
    register: 'Create Account — Whirl',
    forgot: 'Reset Password — Whirl',
    profile: 'Your Profile — Whirl'
  };
  let title = titles[v] || titles.shop;
  let desc = 'Fidget spinners in brass, titanium, steel and plated alloy, plus keychain spinners. Try each one on the test stage, compare, and order online.';
  let ldObj = { '@context': 'https://schema.org', '@type': 'Store', name: 'Whirl', description: desc };

  if (v === 'detail' && dp >= 0 && P[dp]) {
    const p = P[dp];
    title = p.n + ' — Whirl Spinners';
    desc = p.t || desc;
    ldObj = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.n,
      description: p.t,
      material: p.m,
      offers: {
        '@type': 'Offer',
        priceCurrency: CURRENCY,
        price: p.p,
        availability: p.stock === 0 ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock'
      }
    };
    if (p.rating && p.reviewCount) {
      ldObj.aggregateRating = { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: p.reviewCount };
    }
  }
  document.title = title;
  const md = document.querySelector('meta[name="description"]');
  if (md) md.setAttribute('content', desc);
  const lde = $('#ldjson');
  if (lde) lde.textContent = JSON.stringify(ldObj);
}

const initials = name => {
  const parts = String(name || 'W').trim().split(/\s+/).filter(Boolean);
  return ((parts[0] ? parts[0][0] : 'W') + (parts[1] ? parts[1][0] : '')).toUpperCase();
};

function updateAccountNav() {
  const ac = $('#ac'), fa = $('#f_acc');
  if (ac) {
    if (user) {
      ac.href = '#profile';
      ac.setAttribute('aria-label', 'Profile: ' + user.name);
      ac.innerHTML = `<span class="av">${esc(initials(user.name))}</span><span class="anm">${esc(user.name.split(' ')[0])}</span>`;
    } else {
      ac.href = '#login';
      ac.setAttribute('aria-label', 'Sign in');
      ac.textContent = 'Sign in';
    }
  }
  if (fa) {
    fa.href = user ? '#profile' : '#login';
    fa.textContent = user ? 'Your profile' : 'Sign in / Register';
  }
}

function clearAccountSessionState() {
  user = null;
  myOrders = [];
  ord = null;
  adr = {};
  wl = [];
  otpEmail = '';
  otpDevCode = '';
  otpSent = false;
  try {
    localStorage.removeItem(SK + 'order');
    localStorage.removeItem(SK + 'adr');
    localStorage.removeItem(SK + 'wl');
    localStorage.removeItem(SK + 'hasAuth');
  } catch (e) {}
  wlU();
  if ($('#od')) $('#od').innerHTML = '';
  if ($('#pfv')) $('#pfv').innerHTML = '';
  if ($('#tr_res')) $('#tr_res').innerHTML = '';
  trackR();
  updateAccountNav();
  cartR(true);
}

function hydrateFromUser(u) {
  user = u;
  if (u) {
    ls('hasAuth', '1');
    if (u.email && !adr.em) adr.em = u.email;
    const sh = u.shipping || {};
    if (sh.nm || u.name) adr.nm = adr.nm || sh.nm || u.name;
    if (sh.a1) adr.a1 = adr.a1 || sh.a1;
    if (sh.ci) adr.ci = adr.ci || sh.ci;
    if (sh.zp) adr.zp = adr.zp || sh.zp;
    if (sh.co) adr.co = adr.co || sh.co;
    ls('adr', JSON.stringify(adr));
    if (Array.isArray(u.savedIds) && u.savedIds.length) {
      let changed = false;
      u.savedIds.forEach(sid => {
        const idx = ixOf(sid);
        if (idx >= 0 && !wl.includes(idx)) { wl.push(idx); changed = true; }
      });
      if (changed) wlU();
    }
    if (u.bestSpinSeconds > best) { best = u.bestSpinSeconds; ls('best', best); }
  }
  updateAccountNav();
}

document.addEventListener('click', e => {
  const tog = e.target.closest('.pw-tog');
  if (!tog) return;
  const inp = tog.previousElementSibling;
  if (!inp) return;
  const showPw = inp.type === 'password';
  inp.type = showPw ? 'text' : 'password';
  tog.textContent = showPw ? 'Hide' : 'Show';
  tog.setAttribute('aria-pressed', String(showPw));
});

const pwField = (id, label, ac, placeholder) => `<label class="fl" id="fl_${id}">${label}<div class="pw-wrap"><input id="${id}" type="password" autocomplete="${ac}" placeholder="${placeholder || ''}" required><button type="button" class="pw-tog" aria-pressed="false">Show</button></div><span class="fe" id="fe_${id}"></span></label>`;

function pwScore(pw) {
  const s = String(pw || '');
  const len = s.length >= 8;
  const num = /\d/.test(s);
  const mix = /[A-Z]/.test(s) || /[^A-Za-z0-9]/.test(s);
  const long = s.length >= 12;
  let n = 0;
  if (len) n++;
  if (num) n++;
  if (mix) n++;
  if (long && num && mix) n++;
  return { n, len, num, mix, label: ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][n] };
}

function wirePwMeter(inputId, meterId) {
  const inp = $('#' + inputId), box = $('#' + meterId);
  if (!inp || !box) return;
  const upd = () => {
    const r = pwScore(inp.value);
    box.innerHTML = `<div class="pw-meter" data-s="${inp.value ? r.n : 0}"><i></i><i></i><i></i><i></i></div><div class="pw-reqs"><span class="${r.len ? 'ok' : ''}">${r.len ? '✓' : '○'} 8+ chars</span><span class="${r.num ? 'ok' : ''}">${r.num ? '✓' : '○'} Number</span><span class="${r.mix ? 'ok' : ''}">${r.mix ? '✓' : '○'} Uppercase or symbol</span>${inp.value ? `<span style="margin-left:auto">${r.label}</span>` : ''}</div>`;
  };
  inp.addEventListener('input', upd);
  upd();
}

function authSidePanel() {
  return `<aside class="auth-side"><div class="auth-rotor">${svg(3, FN[fi][1], 'au', 'rotor')}</div><h2 style="font-size:clamp(28px,3.2vw,38px);margin:0">Your bench, synced.</h2><p class="mut" style="margin:8px 0 0">Sign in once to keep your collection, spin records, and orders connected across devices.</p><ul class="auth-perks"><li><b>✓</b><span>Instant checkout with saved shipping addresses</span></li><li><b>✓</b><span>Live order tracking, receipts &amp; carrier updates</span></li><li><b>✓</b><span>Synced saved spinners &amp; 600 RPM reward progress</span></li><li><b>✓</b><span>Passwordless 6-digit email code or password sign-in</span></li></ul></aside>`;
}

const GOOGLE_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"/></svg>';
const GH_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2A10 10 0 0 0 8.84 21.5c.5.08.66-.23.66-.5v-1.69C6.73 19.91 6.14 18 6.14 18A2.69 2.69 0 0 0 5 16.5c-.91-.62.07-.6.07-.6a2.1 2.1 0 0 1 1.53 1.03 2.15 2.15 0 0 0 2.91.83 2.16 2.16 0 0 1 .63-1.34C8 16.17 5.62 15.31 5.62 11.5a3.87 3.87 0 0 1 1-2.7 3.58 3.58 0 0 1 .1-2.64s.84-.27 2.75 1a9.63 9.63 0 0 1 5 0c1.91-1.29 2.75-1 2.75-1a3.58 3.58 0 0 1 .1 2.64 3.87 3.87 0 0 1 1 2.7c0 3.81-2.34 4.66-4.57 4.91a2.39 2.39 0 0 1 .68 1.85V21c0 .27.16.59.67.5A10 10 0 0 0 12 2Z"/></svg>';

function oauthRowHtml() {
  return `<div class="or-sep">or continue with</div><div class="oauth-row"><button type="button" class="oauth-btn" data-oauth="google">${GOOGLE_SVG}Google</button><button type="button" class="oauth-btn" data-oauth="github">${GH_SVG}GitHub</button></div><div id="oauth_msg"></div>`;
}

document.addEventListener('click', async e => {
  const ob = e.target.closest('[data-oauth]');
  if (!ob) return;
  const prov = ob.dataset.oauth;
  ob.disabled = true;
  try {
    const res = await WHIRL.api.getOAuthUrl(prov);
    if (res && res.url && /^https?:\/\//i.test(res.url)) location.href = res.url;
    else toast((res && res.message) || 'Social sign-in is not configured yet.');
  } catch (err) {
    const box = $('#oauth_msg');
    if (box) box.innerHTML = `<p class="alert-err">${esc((err && err.message) || 'Social sign-in unavailable.')}</p>`;
    else toast((err && err.message) || 'Social sign-in unavailable.');
  } finally {
    ob.disabled = false;
  }
});

let loginMode = 'pw', otpEmail = '', otpDevCode = '', otpSent = false;
function loginR() {
  const isOtp = loginMode === 'otp';
  const formBody = !isOtp
    ? `<form id="lgf" novalidate><label class="fl" id="fl_lg_em">Email<input id="lg_em" type="email" autocomplete="email" value="${esc(adr.em || '')}" required><span class="fe" id="fe_lg_em"></span></label>${pwField('lg_pw', 'Password', 'current-password', 'Your password')}<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:4px 0 16px;font-size:14px"><label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" id="lg_rem" checked>Remember me</label><a href="#forgot" class="mut">Forgot password?</a></div><button type="submit" class="btn" id="lg_b" style="width:100%">Sign in</button><div id="lg_err"></div></form>`
    : (!otpSent
        ? `<form id="otpreq" novalidate><p class="mut" style="margin:0 0 14px;font-size:14px">We\u2019ll email a 6-digit one-time code so you can sign in without a password.</p><label class="fl" id="fl_otp_em">Email<input id="otp_em" type="email" autocomplete="email" value="${esc(otpEmail || adr.em || '')}" required><span class="fe" id="fe_otp_em"></span></label><button type="submit" class="btn" id="otp_rb" style="width:100%">Send 6-digit code</button><div id="lg_err"></div></form>`
        : `<form id="otpver" novalidate><p class="mut" style="margin:0 0 12px;font-size:14px">Code sent to <b>${esc(otpEmail)}</b> <button type="button" id="otp_chg" class="rm" style="font-size:13px;margin:0">Change</button></p>${otpDevCode ? `<div class="dev-hint">Dev mode code: <b>${esc(otpDevCode)}</b></div>` : ''}<label class="fl" id="fl_otp_cd" style="margin-top:12px">Verification code<input id="otp_cd" class="otp-inp" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code" required><span class="fe" id="fe_otp_cd"></span></label><label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-size:14px;margin-bottom:14px"><input type="checkbox" id="lg_rem" checked>Remember this device</label><button type="submit" class="btn" id="otp_vb" style="width:100%">Verify &amp; sign in</button><button type="button" class="ghost" id="otp_res" style="width:100%;margin-top:8px">Resend code</button><div id="lg_err"></div></form>`);

  $('#au_l').innerHTML = `<div class="auth-grid">${authSidePanel()}<div class="bx"><div class="auth-tabs"><a href="#login" aria-current="page">Sign in</a><a href="#register">Create account</a></div><h1 style="font-size:clamp(32px,4.5vw,44px);margin-bottom:6px">Welcome back.</h1><p class="mut" style="margin:0 0 16px">Choose password or one-time email code.</p><div class="auth-modes" role="group" aria-label="Sign-in method"><button type="button" data-lm="pw" aria-pressed="${!isOtp}">Password</button><button type="button" data-lm="otp" aria-pressed="${isOtp}">Email code</button></div>${formBody}${oauthRowHtml()}</div></div>`;

  $('#au_l').querySelectorAll('[data-lm]').forEach(b => {
    b.onclick = () => { loginMode = b.dataset.lm; otpSent = false; otpDevCode = ''; loginR(); };
  });

  if (!isOtp) {
    $('#lgf').onsubmit = async e => {
      e.preventDefault();
      const em = $('#lg_em').value.trim(), pw = $('#lg_pw').value, rem = $('#lg_rem').checked, errBox = $('#lg_err'), btn = $('#lg_b');
      setFieldErr('lg_em', !EMAIL_RE.test(em) ? 'Enter a valid email address.' : '');
      setFieldErr('lg_pw', !pw ? 'Enter your password.' : '');
      errBox.innerHTML = '';
      if (!EMAIL_RE.test(em) || !pw) return;
      btn.disabled = true;
      try {
        const res = await WHIRL.api.login({ email: em, password: pw, remember: rem });
        hydrateFromUser(res.user);
        toast('Signed in as ' + res.user.name);
        const dest = afterAuth || 'profile';
        afterAuth = 'profile';
        location.hash = dest;
      } catch (err) {
        errBox.innerHTML = `<p class="alert-err">${esc((err && err.message) || 'Sign in failed.')}</p>`;
      } finally {
        btn.disabled = false;
      }
    };
  } else if (!otpSent) {
    $('#otpreq').onsubmit = async e => {
      e.preventDefault();
      const em = $('#otp_em').value.trim(), errBox = $('#lg_err'), btn = $('#otp_rb');
      setFieldErr('otp_em', !EMAIL_RE.test(em) ? 'Enter a valid email address.' : '');
      errBox.innerHTML = '';
      if (!EMAIL_RE.test(em)) return;
      btn.disabled = true;
      try {
        const res = await WHIRL.api.requestOtp(em);
        otpEmail = em;
        otpDevCode = (res && res.devCode) || '';
        otpSent = true;
        toast('Verification code sent');
        loginR();
      } catch (err) {
        errBox.innerHTML = `<p class="alert-err">${esc((err && err.message) || 'Could not send code.')}</p>`;
      } finally {
        btn.disabled = false;
      }
    };
  } else {
    $('#otp_chg').onclick = () => { otpSent = false; otpDevCode = ''; loginR(); };
    $('#otp_res').onclick = async () => {
      const btn = $('#otp_res');
      btn.disabled = true;
      try {
        const res = await WHIRL.api.requestOtp(otpEmail);
        otpDevCode = (res && res.devCode) || '';
        toast('New code sent');
        loginR();
      } catch (err) {
        toast((err && err.message) || 'Could not resend code.');
      } finally {
        btn.disabled = false;
      }
    };
    $('#otpver').onsubmit = async e => {
      e.preventDefault();
      const cd = $('#otp_cd').value.trim(), rem = $('#lg_rem').checked, errBox = $('#lg_err'), btn = $('#otp_vb');
      setFieldErr('otp_cd', !/^\d{6}$/.test(cd) ? 'Enter the 6-digit code.' : '');
      errBox.innerHTML = '';
      if (!/^\d{6}$/.test(cd)) return;
      btn.disabled = true;
      try {
        const res = await WHIRL.api.verifyOtp(otpEmail, cd, rem);
        otpSent = false;
        otpDevCode = '';
        hydrateFromUser(res.user);
        toast('Signed in as ' + res.user.name);
        const dest = afterAuth || 'profile';
        afterAuth = 'profile';
        location.hash = dest;
      } catch (err) {
        errBox.innerHTML = `<p class="alert-err">${esc((err && err.message) || 'Invalid code.')}</p>`;
      } finally {
        btn.disabled = false;
      }
    };
  }
}

function regR() {
  $('#au_r').innerHTML = `<div class="auth-grid">${authSidePanel()}<div class="bx"><div class="auth-tabs"><a href="#login">Sign in</a><a href="#register" aria-current="page">Create account</a></div><h1 style="font-size:clamp(32px,4.5vw,44px);margin-bottom:6px">Create account.</h1><p class="mut" style="margin:0 0 18px">Save your favorite spinners, spin records, and shipping details.</p><form id="rgf" novalidate><label class="fl" id="fl_rg_nm">Full name<input id="rg_nm" maxlength="80" autocomplete="name" required><span class="fe" id="fe_rg_nm"></span></label><label class="fl" id="fl_rg_em">Email<input id="rg_em" type="email" autocomplete="email" required><span class="fe" id="fe_rg_em"></span></label>${pwField('rg_pw', 'Password (8+ characters)', 'new-password', 'At least 8 characters')}<div id="rg_meter"></div>${pwField('rg_pw2', 'Confirm password', 'new-password', 'Re-enter password')}<label style="display:flex;gap:10px;align-items:center;margin:8px 0 18px;cursor:pointer;font-size:14px"><input type="checkbox" id="rg_nl">Send me drop alerts &amp; new releases</label><button type="submit" class="btn" id="rg_b" style="width:100%">Create account</button><div id="rg_err"></div></form>${oauthRowHtml()}</div></div>`;
  wirePwMeter('rg_pw', 'rg_meter');
  $('#rgf').onsubmit = async e => {
    e.preventDefault();
    const nm = $('#rg_nm').value.trim(), em = $('#rg_em').value.trim(), pw = $('#rg_pw').value, pw2 = $('#rg_pw2').value;
    const errBox = $('#rg_err'), btn = $('#rg_b');
    setFieldErr('rg_nm', !nm ? 'Enter your name.' : '');
    setFieldErr('rg_em', !EMAIL_RE.test(em) ? 'Enter a valid email address.' : '');
    setFieldErr('rg_pw', pw.length < 8 ? 'Password must be at least 8 characters.' : '');
    setFieldErr('rg_pw2', pw !== pw2 ? 'Passwords do not match.' : '');
    errBox.innerHTML = '';
    if (!nm || !EMAIL_RE.test(em) || pw.length < 8 || pw !== pw2) return;
    btn.disabled = true;
    try {
      const res = await WHIRL.api.register({ name: nm, email: em, password: pw });
      if ($('#rg_nl').checked) WHIRL.api.subscribe(em).catch(() => {});
      hydrateFromUser(res.user);
      toast('Account created. Welcome to Whirl!');
      const dest = afterAuth || 'profile';
      afterAuth = 'profile';
      location.hash = dest;
    } catch (err) {
      errBox.innerHTML = `<p class="alert-err">${esc((err && err.message) || 'Could not create account.')}</p>`;
    } finally {
      btn.disabled = false;
    }
  };
}

let fgStep = 1, fgEmail = '', fgDevCode = '';
function forgotR() {
  const cardBody = fgStep === 1
    ? `<p class="mut" style="margin:0 0 20px">Enter your email address to receive a 6-digit password reset code.</p><form id="fgf" novalidate><label class="fl" id="fl_fg_em">Email<input id="fg_em" type="email" autocomplete="email" value="${esc(fgEmail || adr.em || '')}" required><span class="fe" id="fe_fg_em"></span></label><button type="submit" class="btn" id="fg_b" style="width:100%">Send reset code</button><div id="fg_res"></div></form>`
    : `<p class="mut" style="margin:0 0 12px">Enter the 6-digit code sent to <b>${esc(fgEmail)}</b> and choose a new password.</p>${fgDevCode ? `<div class="dev-hint">Dev mode reset code: <b>${esc(fgDevCode)}</b></div>` : ''}<form id="fgr" style="margin-top:14px" novalidate><label class="fl" id="fl_fg_cd">Reset code<input id="fg_cd" class="otp-inp" inputmode="numeric" maxlength="6" placeholder="000000" required><span class="fe" id="fe_fg_cd"></span></label>${pwField('fg_pw', 'New password (8+ characters)', 'new-password', 'At least 8 characters')}<div id="fg_meter"></div>${pwField('fg_pw2', 'Confirm new password', 'new-password', 'Re-enter password')}<button type="submit" class="btn" id="fg_rb" style="width:100%">Update password</button><div id="fg_res"></div></form>`;

  $('#au_f').innerHTML = `<div class="auth-grid">${authSidePanel()}<div class="bx"><h1 style="font-size:clamp(32px,4.5vw,44px);margin-bottom:6px">Reset password.</h1>${cardBody}<p style="margin:18px 0 0;text-align:center"><a href="#login" class="mut" id="fg_back">Back to sign in</a></p></div></div>`;
  $('#fg_back').onclick = () => { fgStep = 1; fgDevCode = ''; };

  if (fgStep === 1) {
    $('#fgf').onsubmit = async e => {
      e.preventDefault();
      const em = $('#fg_em').value.trim(), resEl = $('#fg_res'), btn = $('#fg_b');
      setFieldErr('fg_em', !EMAIL_RE.test(em) ? 'Enter a valid email address.' : '');
      if (!EMAIL_RE.test(em)) return;
      btn.disabled = true;
      resEl.innerHTML = '';
      try {
        const r = await WHIRL.api.forgotPassword(em);
        fgEmail = em;
        fgDevCode = (r && r.devCode) || '';
        fgStep = 2;
        toast('Reset code sent');
        forgotR();
      } catch (err) {
        resEl.innerHTML = `<p class="alert-err">${esc((err && err.message) || 'Could not process request.')}</p>`;
      } finally {
        btn.disabled = false;
      }
    };
  } else {
    wirePwMeter('fg_pw', 'fg_meter');
    $('#fgr').onsubmit = async e => {
      e.preventDefault();
      const cd = $('#fg_cd').value.trim(), p1 = $('#fg_pw').value, p2 = $('#fg_pw2').value, resEl = $('#fg_res'), btn = $('#fg_rb');
      setFieldErr('fg_cd', !/^\d{6}$/.test(cd) ? 'Enter the 6-digit code.' : '');
      setFieldErr('fg_pw', p1.length < 8 ? 'Password must be at least 8 characters.' : '');
      setFieldErr('fg_pw2', p1 !== p2 ? 'Passwords do not match.' : '');
      if (!/^\d{6}$/.test(cd) || p1.length < 8 || p1 !== p2) return;
      btn.disabled = true;
      resEl.innerHTML = '';
      try {
        await WHIRL.api.resetPassword(fgEmail, cd, p1);
        fgStep = 1;
        fgDevCode = '';
        loginMode = 'pw';
        otpSent = false;
        otpDevCode = '';
        toast('Password updated. Please sign in.');
        location.hash = 'login';
      } catch (err) {
        resEl.innerHTML = `<p class="alert-err">${esc((err && err.message) || 'Could not reset password.')}</p>`;
      } finally {
        btn.disabled = false;
      }
    };
  }
}

async function profileR() {
  if (!user) {
    afterAuth = 'profile';
    toast('Please sign in to view your profile.');
    location.hash = 'login';
    return;
  }
  const memberSince = new Date(user.createdAt || Date.now()).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  const sh = user.shipping || {};
  $('#pfv').innerHTML = `<div class="prof-hd"><div class="prof-id"><div class="prof-av">${esc(initials(user.name))}</div><div><h1 style="font-size:clamp(34px,5vw,52px);margin:0">${esc(user.name)}</h1><p class="mut" style="margin:2px 0 0">${esc(user.email)} · Member since ${esc(memberSince)}${user.role === 'admin' ? ' · Admin' : ''}</p></div></div><div style="display:flex;gap:8px;flex-wrap:wrap">${user.role === 'admin' ? '<a href="#admin" class="btn" style="text-decoration:none">Admin portal</a>' : ''}<button class="ghost" id="logoutBtn">Sign out</button></div></div><div class="ptabs" role="tablist"><button data-pt="overview" aria-pressed="${profTab === 'overview'}">Account &amp; address</button><button data-pt="orders" aria-pressed="${profTab === 'orders'}">Orders</button><button data-pt="saved" aria-pressed="${profTab === 'saved'}">Saved (${wl.length})</button><button data-pt="security" aria-pressed="${profTab === 'security'}">Security</button></div><div id="pt_body"></div>`;

  $('#logoutBtn').onclick = async () => {
    await WHIRL.api.logout();
    if (WHIRL.api.admin) WHIRL.api.admin.logout();
    clearAccountSessionState();
    toast('Signed out');
    location.hash = 'shop';
  };
  document.querySelectorAll('[data-pt]').forEach(b => {
    b.onclick = () => { profTab = b.dataset.pt; profileR(); };
  });

  const body = $('#pt_body');
  if (profTab === 'overview') {
    body.innerHTML = `<div class="prof-grid"><form id="profForm" class="bx" novalidate><h3>Profile &amp; default shipping</h3><div class="two"><label class="fl" id="fl_pf_nm">Full name<input id="pf_nm" maxlength="80" value="${esc(user.name)}" required><span class="fe" id="fe_pf_nm"></span></label><label class="fl" id="fl_pf_ph">Phone (optional)<input id="pf_ph" type="tel" maxlength="30" value="${esc(user.phone || '')}"></label></div><label class="fl" id="fl_pf_em">Email<input id="pf_em" type="email" value="${esc(user.email)}" required><span class="fe" id="fe_pf_em"></span></label><h3 style="margin-top:20px">Default shipping address</h3><label class="fl">Recipient name<input id="pf_snm" maxlength="200" value="${esc(sh.nm || user.name)}"></label><label class="fl">Street address<input id="pf_sa1" maxlength="200" value="${esc(sh.a1 || '')}"></label><div class="two"><label class="fl">City<input id="pf_sci" maxlength="200" value="${esc(sh.ci || '')}"></label><label class="fl">Postal code<input id="pf_szp" maxlength="40" value="${esc(sh.zp || '')}"></label></div><label class="fl">Country<select id="pf_sco">${CT.map(c => `<option${c === (sh.co || CT[0]) ? ' selected' : ''}>${c}</option>`).join('')}</select></label><button type="submit" class="btn" id="pf_b">Save changes</button><div id="pf_res"></div></form><div style="display:grid;gap:16px"><div class="bx"><h3>Stage stats</h3><dl style="margin:12px 0 0"><div><dt>Best spin time</dt><dd>${best.toFixed(1)} s</dd></div><div><dt>600 RPM reward</dt><dd>${unl ? 'Unlocked (10% off)' : 'Locked'}</dd></div><div><dt>Saved spinners</dt><dd>${wl.length}</dd></div><div><dt>Cart items</dt><dd>${cart.reduce((s, l) => s + l.q, 0)}</dd></div></dl></div><div class="bx"><h3>Quick actions</h3><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><a href="#shop" class="ghost" style="text-decoration:none">Spin stage</a><a href="#collection" class="ghost" style="text-decoration:none">Browse collection</a><a href="#track" class="ghost" style="text-decoration:none">Track an order</a></div></div></div></div>`;
    $('#profForm').onsubmit = async e => {
      e.preventDefault();
      const nm = $('#pf_nm').value.trim(), em = $('#pf_em').value.trim(), ph = $('#pf_ph').value.trim();
      const shipping = {
        name: $('#pf_snm').value.trim(),
        line1: $('#pf_sa1').value.trim(),
        city: $('#pf_sci').value.trim(),
        postalCode: $('#pf_szp').value.trim(),
        country: $('#pf_sco').value
      };
      setFieldErr('pf_nm', !nm ? 'Enter your name.' : '');
      setFieldErr('pf_em', !EMAIL_RE.test(em) ? 'Enter a valid email.' : '');
      if (!nm || !EMAIL_RE.test(em)) return;
      const btn = $('#pf_b'), resEl = $('#pf_res');
      btn.disabled = true;
      resEl.innerHTML = '';
      try {
        const updated = await WHIRL.api.updateMe({ name: nm, email: em, phone: ph, shipping });
        adr = { ...adr, em: updated.email, nm: updated.shipping.nm || updated.name, a1: updated.shipping.a1, ci: updated.shipping.ci, zp: updated.shipping.zp, co: updated.shipping.co };
        ls('adr', JSON.stringify(adr));
        hydrateFromUser(updated);
        const h1 = $('#pfv h1'), av = $('.prof-av');
        if (h1) h1.textContent = updated.name;
        if (av) av.textContent = initials(updated.name);
        resEl.innerHTML = '<p class="alert-ok">Profile saved.</p>';
        toast('Profile updated');
      } catch (err) {
        if (err && err.status === 401) {
          clearAccountSessionState(); afterAuth = 'profile';
          toast('Session expired. Please sign in again.'); location.hash = 'login'; return;
        }
        resEl.innerHTML = `<p class="alert-err">${esc((err && err.message) || 'Could not update profile.')}</p>`;
      } finally {
        btn.disabled = false;
      }
    };
  } else if (profTab === 'orders') {
    body.innerHTML = '<div class="bx"><p class="mut">Loading your orders…</p></div>';
    try {
      myOrders = await WHIRL.api.getMyOrders();
      if (!myOrders.length) {
        body.innerHTML = '<div class="bx"><h3>No orders yet</h3><p class="mut">When you place an order while signed in, it will appear here.</p><a href="#collection" class="btn" style="display:inline-block;text-decoration:none;margin-top:8px">Browse spinners</a></div>';
      } else {
        body.innerHTML = `<div class="bx"><h3>Order history (${myOrders.length})</h3>${myOrders.map(o => {
          const dt = new Date(o.createdAt || Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
          const count = (o.items || []).reduce((s, l) => s + (l.quantity || 1), 0);
          return `<div class="ord-row"><div><b>${esc(o.id)}</b> <span class="badge" style="margin:0 0 0 8px">${esc(o.status || 'received')}</span><small class="mut" style="display:block;margin-top:4px">${esc(dt)} · ${count} item${count === 1 ? '' : 's'} · ${fmt((o.totals && o.totals.t) || 0, (o.totals && o.totals.currency) || 'INR')}</small></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="ghost" data-vo-reord="${esc(o.id)}">Buy again</button><button type="button" class="ghost" data-vo-inv="${esc(o.id)}">Invoice</button><button type="button" class="ghost" data-vo="${esc(o.id)}">View receipt</button></div></div>`;
        }).join('')}</div>`;
        body.onclick = e => {
          const reBtn = e.target.closest('[data-vo-reord]');
          if (reBtn) {
            const found = myOrders.find(x => x.id === reBtn.dataset.voReord);
            if (found) reorderOrder(found);
            return;
          }
          const invBtn = e.target.closest('[data-vo-inv]');
          if (invBtn) {
            const found = myOrders.find(x => x.id === invBtn.dataset.voInv);
            if (found) openInvoiceModal(mapApiOrderToView(found));
            return;
          }
          const b = e.target.closest('[data-vo]');
          if (!b) return;
          const found = myOrders.find(x => x.id === b.dataset.vo);
          if (found) WHIRL.showOrder(found);
        };
      }
    } catch (err) {
      if (err && err.status === 401) {
        clearAccountSessionState();
        afterAuth = 'profile';
        toast('Session expired. Please sign in again.');
        location.hash = 'login';
        return;
      }
      body.innerHTML = `<div class="alert-err" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><span>${esc((err && err.message) || 'Could not load orders.')}</span><button type="button" class="ghost" id="ord_retry">Retry</button></div>`;
      const rb = $('#ord_retry');
      if (rb) rb.onclick = () => profileR();
    }
  } else if (profTab === 'saved') {
    body.innerHTML = wl.length
      ? `<div class="grid">${wl.map(i => card(P[i], i, 'pf')).join('')}</div>`
      : '<div class="bx"><h3>No saved spinners</h3><p class="mut">Tap the heart on any spinner to save it to your account.</p><a href="#collection" class="btn" style="display:inline-block;text-decoration:none;margin-top:8px">Explore collection</a></div>';
    body.onclick = e => {
      const t = e.target.closest('[data-t]'), a = e.target.closest('[data-a]');
      if (t) { pi = +t.dataset.t; show(); location.hash = 'shop'; }
      else if (a) add(+a.dataset.a, a.dataset.f != null ? +a.dataset.f : fi);
    };
  } else if (profTab === 'security') {
    const remembered = (() => { try { return !!localStorage.getItem('whirl:authToken'); } catch (e) { return true; } })();
    const lastSign = new Date(user.lastLoginAt || user.createdAt || Date.now()).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    body.innerHTML = `<div class="prof-grid"><form id="pwdForm" class="bx" novalidate><h3>Change password</h3>${pwField('pw_cur', 'Current password', 'current-password', 'Current password')}${pwField('pw_n1', 'New password (8+ characters)', 'new-password', 'At least 8 characters')}<div id="pw_meter"></div>${pwField('pw_n2', 'Confirm new password', 'new-password', 'Re-enter new password')}<button type="submit" class="btn" id="pw_b">Update password</button><div id="pw_res"></div></form><div class="bx"><h3>Active session</h3><p class="mut" style="margin:6px 0 14px">Last sign-in: ${esc(lastSign)}<br>Storage: ${remembered ? 'Remembered on this device' : 'This browser session only'}</p><button type="button" class="ghost" id="logoutAllBtn">Sign out all other devices</button><div id="la_res"></div></div></div>`;
    wirePwMeter('pw_n1', 'pw_meter');
    $('#logoutAllBtn').onclick = async () => {
      const b = $('#logoutAllBtn'), out = $('#la_res');
      b.disabled = true;
      out.innerHTML = '';
      try {
        await WHIRL.api.logoutAll();
        out.innerHTML = '<p class="alert-ok">Signed out all other devices.</p>';
        toast('Other sessions revoked');
      } catch (err) {
        out.innerHTML = `<p class="alert-err">${esc((err && err.message) || 'Could not revoke sessions.')}</p>`;
      } finally {
        b.disabled = false;
      }
    };
    $('#pwdForm').onsubmit = async e => {
      e.preventDefault();
      const cur = $('#pw_cur').value, n1 = $('#pw_n1').value, n2 = $('#pw_n2').value, resEl = $('#pw_res'), btn = $('#pw_b');
      setFieldErr('pw_cur', !cur ? 'Enter your current password.' : '');
      setFieldErr('pw_n1', n1.length < 8 ? 'New password must be at least 8 characters.' : '');
      setFieldErr('pw_n2', n1 !== n2 ? 'Passwords do not match.' : '');
      if (!cur || n1.length < 8 || n1 !== n2) return;
      btn.disabled = true;
      resEl.innerHTML = '';
      try {
        await WHIRL.api.changePassword(cur, n1);
        $('#pwdForm').reset();
        resEl.innerHTML = '<p class="alert-ok">Password updated.</p>';
        toast('Password updated');
      } catch (err) {
        if (err && err.status === 401) {
          clearAccountSessionState(); afterAuth = 'profile';
          toast('Session expired. Please sign in again.'); location.hash = 'login'; return;
        }
        resEl.innerHTML = `<p class="alert-err">${esc((err && err.message) || 'Could not update password.')}</p>`;
      } finally {
        btn.disabled = false;
      }
    };
  }
}

let admTab = 'overview', admOrdersQ = '', admOrdersSt = '', admProdQ = '', admProdSt = '', admUserQ = '', admNewOpen = false;
const ADM_STATUSES = ['received', 'pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'failed'];

function admDownloadCsv(rows, fname) {
  const escCsv = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const csv = rows.map(r => r.map(escCsv).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fname;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

let admAuthMode = 'secret', admSelOrders = new Set(), admAutoRef = false, admAutoTmr = null, npArms = 3, npFin = 0, npSlugManual = false;
const ADM_ICONS = {
  overview: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/></svg>',
  orders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3 8l9 5 9-5M12 13v9"/></svg>',
  products: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  reviews: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>'
};

function admAreaChartSvg(series) {
  const pts = series || [];
  if (!pts.length) return '';
  const W = 520, H = 170, padX = 28, padY = 20;
  const maxVal = Math.max(10, ...pts.map(d => d.revenue || 0));
  const stepX = pts.length > 1 ? (W - padX * 2) / (pts.length - 1) : 0;
  const coords = pts.map((d, idx) => {
    const x = padX + idx * stepX;
    const y = H - 28 - (((d.revenue || 0) / maxVal) * (H - padY - 34));
    return { x, y, d };
  });
  const lineD = coords.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaD = `${lineD} L${coords[coords.length - 1].x.toFixed(1)} ${H - 28} L${coords[0].x.toFixed(1)} ${H - 28} Z`;
  return `<svg class="adm-chart-svg" viewBox="0 0 ${W} ${H}" aria-label="7-day revenue trend">
    <defs><linearGradient id="admAreaG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--acc)" stop-opacity="0.38"/><stop offset="100%" stop-color="var(--acc)" stop-opacity="0.02"/></linearGradient></defs>
    <line x1="${padX}" y1="${H - 28}" x2="${W - padX}" y2="${H - 28}" stroke="var(--line)" stroke-width="1"/>
    <line x1="${padX}" y1="${padY}" x2="${W - padX}" y2="${padY}" stroke="var(--line)" stroke-dasharray="4 4" stroke-width="1"/>
    <path d="${areaD}" fill="url(#admAreaG)"/>
    <path d="${lineD}" fill="none" stroke="var(--acc)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    ${coords.map(p => `<g><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="var(--card)" stroke="var(--acc)" stroke-width="2.4"><title>${esc(p.d.date)}: ${esc(fmt(p.d.revenue || 0, 'INR'))} (${p.d.orders || 0} orders)</title></circle><text x="${p.x.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="11" fill="var(--mut)">${esc(p.d.label)}</text></g>`).join('')}
  </svg>`;
}

function admDonutSvg(statusCounts) {
  const groups = [
    { label: 'Received / Paid', keys: ['received', 'paid'], color: '#14a460' },
    { label: 'Processing', keys: ['processing'], color: '#0ea5e9' },
    { label: 'Shipped', keys: ['shipped'], color: '#8b5cf6' },
    { label: 'Delivered', keys: ['delivered'], color: '#15803d' },
    { label: 'Pending / Cancelled', keys: ['pending_payment', 'cancelled', 'failed'], color: '#f59e0b' }
  ].map(g => ({ ...g, count: g.keys.reduce((s, k) => s + (statusCounts[k] || 0), 0) }));
  const total = groups.reduce((s, g) => s + g.count, 0);
  const R = 52, C = 2 * Math.PI * R;
  let offset = 0;
  const arcs = total ? groups.filter(g => g.count > 0).map(g => {
    const len = (g.count / total) * C;
    const arc = `<circle cx="70" cy="70" r="${R}" fill="none" stroke="${g.color}" stroke-width="16" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 70 70)"/>`;
    offset += len;
    return arc;
  }).join('') : `<circle cx="70" cy="70" r="${R}" fill="none" stroke="var(--line)" stroke-width="16"/>`;

  return `<div class="adm-donut-wrap">
    <svg width="140" height="140" viewBox="0 0 140 140" aria-label="Orders by status">
      ${arcs}
      <text x="70" y="67" text-anchor="middle" font-size="22" font-weight="700" fill="var(--ink)">${total}</text>
      <text x="70" y="84" text-anchor="middle" font-size="11" fill="var(--mut)">orders</text>
    </svg>
    <div class="adm-donut-leg">${groups.map(g => `<div><span><i style="background:${g.color}"></i>${esc(g.label)}</span><b>${g.count}</b></div>`).join('')}</div>
  </div>`;
}

async function adminR() {
  const root = $('#adm');
  if (!root) return;
  if (admAutoTmr) { clearInterval(admAutoTmr); admAutoTmr = null; }
  if (MOCK) {
    root.innerHTML = `<div class="adm-gate"><h2>Admin Portal</h2><p class="mut">The Admin Portal requires the Node.js + MongoDB Atlas backend. Start the server with <code>npm start</code>.</p><a href="#shop" class="btn" style="display:inline-block;text-decoration:none;margin-top:8px">Back to store</a></div>`;
    return;
  }

  root.innerHTML = '<div class="bx"><p class="mut">Connecting to Whirl Command Center…</p></div>';
  let sess;
  try {
    sess = await WHIRL.api.admin.getSession();
  } catch (err) {
    const msg = err && err.status === 404
      ? 'Restart your backend server (Ctrl+C then npm start in /Users/praveenkumar/Documents/PP/whirl-site) so it loads the new Admin Portal API routes, then click Retry.'
      : ((err && err.message) || 'Could not reach admin API.');
    root.innerHTML = `<div class="adm-gate"><h2>Admin Portal</h2><div class="alert-err">${esc(msg)}</div><button type="button" class="btn" id="adm_retry" style="margin-top:12px">Retry</button></div>`;
    if ($('#adm_retry')) $('#adm_retry').onclick = () => adminR();
    return;
  }

  if (!sess || !sess.authorized) {
    root.innerHTML = `<div class="adm-gate">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span class="badge" style="margin:0">Command Center</span><span class="adm-live"><i></i>Atlas Ready</span></div>
      <h1 style="font-size:32px;margin:12px 0 6px">Whirl Admin</h1>
      <p class="mut" style="margin:0">Full-access store operations: live fulfillment, inventory matrix, customer roles, review moderation, and support.</p>
      <div class="adm-seg" role="tablist">
        <button type="button" data-amode="secret" aria-pressed="${admAuthMode === 'secret'}">Admin Secret</button>
        <button type="button" data-amode="user" aria-pressed="${admAuthMode === 'user'}">Admin Account</button>
      </div>
      ${admAuthMode === 'secret' ? `<form id="adm_sec_f" novalidate><label class="fl">Admin secret (<code>ADMIN_SECRET</code>)<input id="adm_sec" type="password" placeholder="${sess && !sess.secretConfigured ? 'Set ADMIN_SECRET in .env first' : 'Enter ADMIN_SECRET'}" autocomplete="current-password" required></label><button type="submit" class="btn" id="adm_sec_b" style="width:100%">Unlock Command Center</button><div id="adm_sec_msg"></div></form>`
      : `<form id="adm_usr_f" novalidate><label class="fl">Admin email<input id="adm_em" type="email" placeholder="admin@example.com" required></label><label class="fl">Password<input id="adm_pw" type="password" placeholder="Password" required></label><button type="submit" class="btn" id="adm_usr_b" style="width:100%">Sign in as Admin</button><div id="adm_usr_msg"></div></form>`}
    </div>`;

    root.querySelectorAll('[data-amode]').forEach(btn => {
      btn.onclick = () => { admAuthMode = btn.dataset.amode; adminR(); };
    });
    if ($('#adm_sec_f')) $('#adm_sec_f').onsubmit = async e => {
      e.preventDefault();
      const b = $('#adm_sec_b'), m = $('#adm_sec_msg'), sec = $('#adm_sec').value.trim();
      if (!sec) { m.innerHTML = '<p class="alert-err">Enter your admin secret.</p>'; return; }
      b.disabled = true; m.innerHTML = '';
      try {
        await WHIRL.api.admin.login({ secret: sec });
        toast('Command Center unlocked');
        adminR();
      } catch (err) {
        m.innerHTML = `<p class="alert-err">${esc((err && err.message) || 'Invalid admin secret.')}</p>`;
      } finally { b.disabled = false; }
    };
    if ($('#adm_usr_f')) $('#adm_usr_f').onsubmit = async e => {
      e.preventDefault();
      const b = $('#adm_usr_b'), m = $('#adm_usr_msg');
      const em = $('#adm_em').value.trim(), pw = $('#adm_pw').value;
      if (!em || !pw) { m.innerHTML = '<p class="alert-err">Enter your email and password.</p>'; return; }
      b.disabled = true; m.innerHTML = '';
      try {
        const res = await WHIRL.api.admin.login({ email: em, password: pw });
        if (res && res.user) hydrateFromUser(res.user);
        toast('Signed in as admin');
        adminR();
      } catch (err) {
        m.innerHTML = `<p class="alert-err">${esc((err && err.message) || 'Admin sign-in failed.')}</p>`;
      } finally { b.disabled = false; }
    };
    return;
  }

  let ov = null;
  try { ov = await WHIRL.api.admin.getOverview(); } catch (e) {}
  const k = (ov && ov.kpis) || {};
  const titles = {
    overview: ['Executive Overview', 'Live store revenue, fulfillment pulse, and top spinners'],
    orders: ['Orders & Fulfillment', 'Track, batch-update, export CSV, and resend invoices'],
    products: ['Catalog & Stock Matrix', 'Adjust pricing, inventory bars, finishes, and new drops'],
    users: ['Customers & Roles', 'Inspect buyer spend and promote admin accounts'],
    reviews: ['Reviews Moderation', 'Audit verified spinner ratings and remove spam'],
    inbox: ['Support Inbox & Alerts', 'Resolve customer tickets, restocks, and newsletter leads']
  };
  const [curTitle, curSub] = titles[admTab] || titles.overview;
  const navItems = [
    ['overview', 'Overview', ''],
    ['orders', 'Orders', k.ordersCount != null ? k.ordersCount : ''],
    ['products', 'Products', k.productsCount != null ? k.productsCount : ''],
    ['users', 'Customers', k.customersCount != null ? k.customersCount : ''],
    ['reviews', 'Reviews', k.reviewsCount != null ? k.reviewsCount : ''],
    ['inbox', 'Inbox', (k.openTicketsCount || 0) + (k.restockCount || 0) || '']
  ];

  root.innerHTML = `<div class="adm-shell">
    <aside class="adm-side">
      <div class="adm-brand"><strong>whirl<i>.</i> admin</strong><span class="adm-live"><i></i>Live</span></div>
      <nav class="adm-nav" role="tablist">${navItems.map(([id, lbl, cnt]) => `<button type="button" data-at="${id}" aria-selected="${admTab === id}"><span>${ADM_ICONS[id]}${esc(lbl)}</span>${cnt !== '' ? `<em>${cnt}</em>` : ''}</button>`).join('')}</nav>
      <div class="adm-sys">
        <div><span>MongoDB</span><b>${esc((ov && ov.system && ov.system.db) || 'connected')}</b></div>
        <div><span>Email</span><b>${ov && ov.emailHealth && ov.emailHealth.configured ? 'SMTP Active' : 'Pending'}</b></div>
        <div><span>Payments</span><b>${esc((ov && ov.system && ov.system.paymentProvider) || 'demo')}</b></div>
      </div>
    </aside>
    <div class="adm-main">
      <div class="adm-topbar">
        <div><small class="mut">Whirl Command Center · ${esc(sess.mode || 'authorized')}</small><h1>${esc(curTitle)}</h1><p class="mut" style="margin:2px 0 0;font-size:13.5px">${esc(curSub)}</p></div>
        <div class="adm-acts">
          <label class="adm-chk" title="Auto-refresh every 30s"><input type="checkbox" id="adm_auto"${admAutoRef ? ' checked' : ''}> Live 30s</label>
          <button type="button" class="ghost" id="adm_ref">Refresh</button>
          <a href="#shop" class="ghost" style="text-decoration:none">Storefront</a>
          <button type="button" class="ghost" id="adm_lock">Lock</button>
        </div>
      </div>
      <div id="adm_body"><div class="bx"><p class="mut">Loading ${esc(admTab)}…</p></div></div>
    </div>
  </div>`;

  $('#adm_ref').onclick = () => adminR();
  $('#adm_auto').onchange = e => {
    admAutoRef = e.target.checked;
    if (admAutoRef) {
      admAutoTmr = setInterval(() => {
        if (location.hash.slice(1).split('?')[0] === 'admin') adminR();
        else { clearInterval(admAutoTmr); admAutoTmr = null; }
      }, 30000);
      toast('Live 30s auto-refresh on');
    } else if (admAutoTmr) {
      clearInterval(admAutoTmr); admAutoTmr = null;
    }
  };
  if (admAutoRef) {
    admAutoTmr = setInterval(() => {
      if (location.hash.slice(1).split('?')[0] === 'admin') adminR();
      else { clearInterval(admAutoTmr); admAutoTmr = null; }
    }, 30000);
  }
  $('#adm_lock').onclick = async () => {
    WHIRL.api.admin.logout();
    if (user && user.role === 'admin') {
      await WHIRL.api.logout();
      clearAccountSessionState();
    }
    toast('Admin locked');
    adminR();
  };
  root.querySelectorAll('[data-at]').forEach(btn => {
    btn.onclick = () => { admTab = btn.dataset.at; adminR(); };
  });

  const body = $('#adm_body');
  try {
    if (admTab === 'overview') {
      const ovData = ov || await WHIRL.api.admin.getOverview();
      const kp = ovData.kpis || {};
      const recentRes = await WHIRL.api.admin.getOrders({ limit: 5 }).catch(() => ({ orders: [] }));
      const recOrders = recentRes.orders || [];
      body.innerHTML = `<div class="adm-kpis">
        <div class="adm-kpi"><div class="adm-kpi-top"><small>Active Revenue</small><span class="adm-kpi-ic">${ADM_ICONS.overview}</span></div><b>${esc(fmt(kp.revenue || 0, 'INR'))}</b><span>${kp.activeOrders || 0} active orders</span></div>
        <div class="adm-kpi"><div class="adm-kpi-top"><small>Avg Order Value</small><span class="adm-kpi-ic">${ADM_ICONS.orders}</span></div><b>${esc(fmt(kp.avgOrderValue || 0, 'INR'))}</b><span>${kp.ordersCount || 0} total orders</span></div>
        <div class="adm-kpi"><div class="adm-kpi-top"><small>Customers</small><span class="adm-kpi-ic">${ADM_ICONS.users}</span></div><b>${kp.customersCount || 0}</b><span>${kp.subscribersCount || 0} newsletter subs</span></div>
        <div class="adm-kpi"><div class="adm-kpi-top"><small>Stock Units</small><span class="adm-kpi-ic">${ADM_ICONS.products}</span></div><b>${kp.totalStock || 0}</b><span>${kp.lowStockCount || 0} low · ${kp.outOfStockCount || 0} sold out</span></div>
        <div class="adm-kpi"><div class="adm-kpi-top"><small>Store Rating</small><span class="adm-kpi-ic">${ADM_ICONS.reviews}</span></div><b>${kp.avgRating ? kp.avgRating + ' ★' : '—'}</b><span>${kp.reviewsCount || 0} customer reviews</span></div>
      </div>
      <div class="adm-grid">
        <div class="bx"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">7-Day Revenue Pulse</h3><span class="adm-pill ok">${(ovData.dailySeries || []).reduce((s, d) => s + (d.orders || 0), 0)} orders / 7d</span></div>${admAreaChartSvg(ovData.dailySeries)}</div>
        <div class="bx"><h3 style="margin:0">Fulfillment Breakdown</h3>${admDonutSvg(ovData.statusCounts || {})}</div>
      </div>
      <div class="adm-grid">
        <div class="bx"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><h3 style="margin:0">Recent Orders</h3><button type="button" class="ghost" id="adm_go_ord">Manage all →</button></div>${recOrders.length ? recOrders.map(o => `<div class="ord-row"><div><b>${esc(o.id)}</b> <span class="adm-pill">${esc(o.status || 'received')}</span><small class="mut" style="display:block">${esc(o.email)}</small></div><b>${esc(fmt((o.totals && o.totals.t) || 0, (o.totals && o.totals.currency) || 'INR'))}</b></div>`).join('') : '<p class="mut">No orders yet.</p>'}</div>
        <div class="bx"><h3 style="margin:0 0 8px">Top Performing Spinners</h3>${(ovData.topProducts || []).length ? ovData.topProducts.map(tp => `<div class="ord-row"><b>${esc(tp.name)}</b><span>${tp.units} sold · <b>${esc(fmt(tp.revenue || 0, 'INR'))}</b></span></div>`).join('') : '<p class="mut">No sales recorded yet.</p>'}</div>
      </div>`;
      if ($('#adm_go_ord')) $('#adm_go_ord').onclick = () => { admTab = 'orders'; adminR(); };
    } else if (admTab === 'orders') {
      const { orders } = await WHIRL.api.admin.getOrders({ status: admOrdersSt, q: admOrdersQ, limit: 150 });
      const chips = ['', 'received', 'processing', 'shipped', 'delivered', 'cancelled'];
      body.innerHTML = `<div class="adm-bar-tool">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <input id="adm_oq" type="search" placeholder="Search ID, email, name, tracking…" value="${esc(admOrdersQ)}">
          <div class="adm-chips">${chips.map(st => `<button type="button" data-oc="${st}" aria-pressed="${admOrdersSt === st}">${st ? esc(st.replace(/_/g, ' ')) : 'All'}</button>`).join('')}</div>
        </div>
        <div class="adm-acts"><span class="mut">${orders.length} order${orders.length === 1 ? '' : 's'}</span><button type="button" class="ghost" id="adm_csv">Export CSV</button></div>
      </div>
      ${admSelOrders.size ? `<div class="adm-bulk"><span><b>${admSelOrders.size}</b> order${admSelOrders.size === 1 ? '' : 's'} selected</span><div class="adm-acts"><select id="adm_blk_st">${ADM_STATUSES.map(st => `<option value="${st}">${esc(st.replace(/_/g, ' '))}</option>`).join('')}</select><button type="button" class="btn" id="adm_blk_go">Update selected</button><button type="button" class="ghost" id="adm_blk_clr">Clear</button></div></div>` : ''}
      <div class="adm-list">${orders.length ? orders.map(o => {
        const dt = new Date(o.createdAt || Date.now()).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
        const cur = (o.totals && o.totals.currency) || 'INR';
        const ed = o.emailDelivery;
        const edCls = ed && ed.sent ? 'ok' : (ed && ed.status === 'failed' ? 'warn' : '');
        const edLbl = ed && ed.sent ? `Email sent (${ed.provider || 'smtp'})` : (ed && ed.status === 'failed' ? 'Email failed' : 'Email pending');
        return `<div class="adm-card" data-oid="${esc(o.id)}"><div class="adm-top"><div style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" class="adm-ochk" data-osel="${esc(o.id)}"${admSelOrders.has(o.id) ? ' checked' : ''} aria-label="Select ${esc(o.id)}" style="margin-top:4px;accent-color:var(--acc)"><div><b>${esc(o.id)}</b> <span class="adm-pill">${esc(o.status || 'received')}</span> <span class="adm-pill ${edCls}">${esc(edLbl)}</span><small class="mut" style="display:block;margin-top:4px">${esc(dt)} · ${esc(o.email)} · ${(o.shipping && esc(o.shipping.name)) || 'Guest'} (${(o.shipping && esc(o.shipping.city)) || '—'})</small><small class="mut" style="display:block;margin-top:2px">${(o.items || []).map(l => `${esc(l.productId)} (${esc(l.finish)}) ×${l.quantity}`).join(', ')}</small></div></div><b style="font-size:18px">${esc(fmt((o.totals && o.totals.t) || 0, cur))}</b></div>
        <div class="adm-ctrls">
          <label>Status<select data-f="status">${ADM_STATUSES.map(st => `<option value="${st}"${o.status === st ? ' selected' : ''}>${esc(st.replace(/_/g, ' '))}</option>`).join('')}</select></label>
          <label>Carrier<input data-f="carrier" value="${esc((o.tracking && o.tracking.carrier) || 'Whirl Post')}"></label>
          <label>Tracking code<input data-f="code" placeholder="e.g. WP-99104" value="${esc((o.tracking && o.tracking.code) || '')}"></label>
          <label>ETA<input data-f="eta" value="${esc((o.tracking && o.tracking.estimatedDays) || '5-7 business days')}"></label>
        </div>
        <div class="adm-acts" style="justify-content:space-between">
          <label class="adm-chk"><input type="checkbox" data-f="notify" checked> Email customer on status change</label>
          <div class="adm-acts">
            <button type="button" class="btn" data-act="save">Save</button>
            <button type="button" class="ghost" data-act="inv">Invoice</button>
            <button type="button" class="ghost" data-act="mail">Resend email</button>
            <button type="button" class="ghost" data-act="del" style="color:var(--err)">Delete</button>
          </div>
        </div></div>`;
      }).join('') : '<div class="bx"><p class="mut">No orders match this filter.</p></div>'}</div>`;

      const oqEl = $('#adm_oq');
      if (oqEl) {
        let tmr;
        oqEl.oninput = () => { clearTimeout(tmr); tmr = setTimeout(() => { admOrdersQ = oqEl.value.trim(); adminR(); }, 300); };
      }
      body.querySelectorAll('[data-oc]').forEach(b => { b.onclick = () => { admOrdersSt = b.dataset.oc; adminR(); }; });
      if ($('#adm_blk_clr')) $('#adm_blk_clr').onclick = () => { admSelOrders.clear(); adminR(); };
      if ($('#adm_blk_go')) $('#adm_blk_go').onclick = async () => {
        const st = $('#adm_blk_st').value;
        $('#adm_blk_go').disabled = true;
        try {
          await Promise.all([...admSelOrders].map(id => WHIRL.api.admin.updateOrder(id, { status: st, notifyCustomer: false })));
          toast(`Updated ${admSelOrders.size} orders to ${st}`);
          admSelOrders.clear();
          adminR();
        } catch (err) {
          toast((err && err.message) || 'Bulk update failed.');
          $('#adm_blk_go').disabled = false;
        }
      };
      if ($('#adm_csv')) $('#adm_csv').onclick = () => {
        const hdr = ['Order ID', 'Date', 'Customer', 'Email', 'Status', 'Currency', 'Total', 'Carrier', 'Tracking', 'Email Sent'];
        const rows = [hdr, ...orders.map(o => [
          o.id, o.createdAt, (o.shipping && o.shipping.name) || '', o.email, o.status,
          (o.totals && o.totals.currency) || 'INR', (o.totals && o.totals.t) || 0,
          (o.tracking && o.tracking.carrier) || '', (o.tracking && o.tracking.code) || '',
          o.emailDelivery && o.emailDelivery.sent ? 'yes' : 'no'
        ])];
        admDownloadCsv(rows, `whirl-orders-${new Date().toISOString().slice(0, 10)}.csv`);
        toast('Exported CSV');
      };

      body.onchange = e => {
        const chk = e.target.closest('[data-osel]');
        if (chk) {
          if (chk.checked) admSelOrders.add(chk.dataset.osel);
          else admSelOrders.delete(chk.dataset.osel);
          adminR();
        }
      };
      body.onclick = async e => {
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        const card = btn.closest('[data-oid]');
        const oid = card && card.dataset.oid;
        const orderObj = orders.find(x => x.id === oid);
        if (!oid || !orderObj) return;
        const act = btn.dataset.act;
        if (act === 'inv') { openInvoiceModal(mapApiOrderToView(orderObj)); return; }
        btn.disabled = true;
        try {
          if (act === 'save') {
            const status = card.querySelector('[data-f="status"]').value;
            const carrier = card.querySelector('[data-f="carrier"]').value.trim();
            const code = card.querySelector('[data-f="code"]').value.trim();
            const estimatedDays = card.querySelector('[data-f="eta"]').value.trim();
            const notifyCustomer = card.querySelector('[data-f="notify"]').checked;
            const res = await WHIRL.api.admin.updateOrder(oid, { status, tracking: { carrier, code, estimatedDays }, notifyCustomer });
            toast(res.emailDelivery && res.emailDelivery.sent ? `Updated ${oid} & emailed customer` : `Updated ${oid}`);
            adminR();
          } else if (act === 'mail') {
            const res = await WHIRL.api.admin.resendOrderEmail(oid);
            toast(res.emailDelivery && res.emailDelivery.sent ? `Invoice email sent to ${orderObj.email}` : 'Email not configured in .env');
            adminR();
          } else if (act === 'del') {
            if (!confirm(`Delete order ${oid} permanently?`)) { btn.disabled = false; return; }
            await WHIRL.api.admin.deleteOrder(oid);
            admSelOrders.delete(oid);
            toast(`Deleted ${oid}`);
            adminR();
          }
        } catch (err) {
          toast((err && err.message) || 'Action failed.');
          btn.disabled = false;
        }
      };
    } else if (admTab === 'products') {
      const { products } = await WHIRL.api.admin.getProducts();
      const q = admProdQ.toLowerCase();
      const filtered = products.filter(p => {
        const matchQ = !q || p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q) || (p.material || '').toLowerCase().includes(q);
        const matchSt = !admProdSt || (admProdSt === 'low' ? (p.stock > 0 && p.stock <= 5) : p.stock === 0);
        return matchQ && matchSt;
      });
      body.innerHTML = `<div class="adm-bar-tool"><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="adm_pq" type="search" placeholder="Search name, ID, material…" value="${esc(admProdQ)}"><select id="adm_pst"><option value="">All stock levels</option><option value="low"${admProdSt === 'low' ? ' selected' : ''}>Low stock (1–5)</option><option value="out"${admProdSt === 'out' ? ' selected' : ''}>Sold out (0)</option></select></div><button type="button" class="btn" id="adm_new_tog">${admNewOpen ? 'Close form' : '+ New spinner'}</button></div>
      ${admNewOpen ? `<form id="adm_new_pf" class="adm-studio" novalidate>
        <div class="adm-studio-prev">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="adm-pill ok">Live Studio</span><span class="adm-pill" id="np_prev_badge">New</span></div>
          <div class="adm-studio-dial" id="np_prev_svg">${svg(npArms, (FN[npFin] || FN[0])[1], 'np_prev', 'lobe')}</div>
          <div>
            <b id="np_prev_nm" style="font-size:20px;display:block">Apex</b>
            <small class="mut" id="np_prev_spec" style="display:block;margin-top:2px">Titanium · Hybrid · 46 g</small>
            <b id="np_prev_pr" style="color:var(--acc);font-size:18px;display:block;margin-top:6px">₹599</b>
          </div>
          <div>
            <small class="mut" style="display:block;margin-bottom:6px">Arms &amp; default finish</small>
            <div class="adm-arms" id="np_arms">${[2, 3, 4, 5, 6].map(n => `<button type="button" data-npa="${n}" aria-pressed="${npArms === n}">${n}</button>`).join('')}</div>
            <div class="csw" id="np_fins" style="justify-content:center;margin-top:10px">${FN.slice(0, 8).map((f, x) => `<button type="button" data-npf="${x}" aria-label="${f[0]}" aria-pressed="${npFin === x}" style="background:linear-gradient(135deg,${f[1][0]},${f[1][1]})"></button>`).join('')}</div>
          </div>
        </div>
        <div class="adm-studio-form">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h3 style="margin:0;font-size:20px">New Drop Studio</h3><span class="mut" style="font-size:12.5px">Publishes live to catalog</span></div>
          <div class="adm-studio-grid2">
            <label>Spinner name<input id="np_nm" placeholder="e.g. Apex" required></label>
            <label>Slug ID<input id="np_id" placeholder="e.g. apex" required></label>
          </div>
          <div class="adm-studio-grid3">
            <label>Price (₹)<input id="np_pr" type="number" min="1" value="599" required></label>
            <label>Initial stock<input id="np_st" type="number" min="0" value="20" required></label>
            <label>Material<select id="np_mat"><option>Titanium</option><option>Brass</option><option>Stainless steel</option><option>Aluminum</option><option>Plated alloy</option></select></label>
          </div>
          <div class="adm-studio-grid3">
            <label>Bearing<select id="np_br"><option>Hybrid</option><option>R188</option><option>Ceramic</option></select></label>
            <label>Weight<input id="np_wt" value="46 g"></label>
            <label>Shape<select id="np_sh"><option value="lobe">Lobed</option><option value="star">Star</option><option value="disc">Disc</option><option value="petal">Petal</option><option value="blade">Blade</option><option value="ring">Ring</option><option value="gear">Gear</option><option value="wedge">Wedge</option><option value="rotor">Rotor</option><option value="kc_lobe">Keychain</option></select></label>
          </div>
          <label>Tagline<input id="np_tg" placeholder="Crisp pocket spinner with balanced weight and quiet glide." required></label>
          <div class="adm-studio-foot">
            <label class="adm-chk"><input id="np_new" type="checkbox" checked> Mark as New arrival</label>
            <div class="adm-acts">
              <button type="button" class="ghost" id="np_cancel">Cancel</button>
              <button type="submit" class="btn" id="np_sub">Create product</button>
            </div>
          </div>
        </div>
      </form>` : ''}
      <div class="adm-list">${filtered.map((p, idx) => {
        const pct = Math.min(100, Math.round((Number(p.stock || 0) / 25) * 100));
        const barCls = p.stock === 0 ? 'out' : (p.stock <= 5 ? 'low' : '');
        const fIdx = typeof p.defaultFinish === 'string' ? Math.max(0, FN.findIndex(f => f[0] === p.defaultFinish)) : (p.defaultFinish ?? 0);
        const varEntries = p.variants ? Object.entries(p.variants) : [];
        return `<div class="adm-card" data-pid="${esc(p.id)}"><div class="adm-top"><div class="adm-prod-hd"><div class="adm-prod-svg">${svg(p.arms || 3, (FN[fIdx] || FN[0])[1], 'admp' + idx, p.shape)}</div><div><b>${esc(p.name)}</b> <small class="mut">(${esc(p.id)} · ${esc(p.material || '')})</small> ${p.stock === 0 ? '<span class="adm-pill warn">Sold out</span>' : (p.stock <= 5 ? `<span class="adm-pill warn">Low: ${p.stock}</span>` : `<span class="adm-pill ok">${p.stock} in stock</span>`)}<div class="adm-stk-bar ${barCls}"><i style="width:${pct}%"></i></div><small class="mut" style="display:block;margin-top:4px">${p.rating ? `★ ${p.rating} (${p.reviewCount} reviews)` : 'No reviews yet'}</small></div></div><div class="adm-acts"><button type="button" class="ghost" data-pact="add5">+5 stock</button>${varEntries.length ? '<button type="button" class="ghost" data-pact="vars">Variants</button>' : ''}<button type="button" class="btn" data-pact="save">Save</button><button type="button" class="ghost" data-pact="del" style="color:var(--err)">Delete</button></div></div>
      <div class="adm-ctrls">
        <label>Name<input data-pf="name" value="${esc(p.name)}"></label>
        <label>Price (₹)<input data-pf="price" type="number" min="1" step="0.01" value="${p.price}"></label>
        <label>Stock<input data-pf="stock" type="number" min="0" value="${p.stock}"></label>
        <label>Bearing<input data-pf="bearing" value="${esc(p.bearing || '')}"></label>
        <label>Tagline<input data-pf="tagline" value="${esc(p.tagline || '')}"></label>
      </div>
      ${varEntries.length ? `<div class="adm-vars" hidden>${varEntries.map(([fn, vObj]) => `<label>${esc(fn)}<input type="number" min="0" data-pv="${esc(fn)}" value="${vObj && vObj.stock != null ? vObj.stock : p.stock}"></label>`).join('')}</div>` : ''}
      <label class="adm-chk"><input type="checkbox" data-pf="isNew"${p.isNew ? ' checked' : ''}> New arrival badge</label></div>`;
      }).join('')}</div>`;

      if ($('#adm_pq')) {
        let tmr;
        $('#adm_pq').oninput = e => { clearTimeout(tmr); tmr = setTimeout(() => { admProdQ = e.target.value.trim(); adminR(); }, 250); };
      }
      if ($('#adm_pst')) $('#adm_pst').onchange = e => { admProdSt = e.target.value; adminR(); };
      if ($('#adm_new_tog')) $('#adm_new_tog').onclick = () => { admNewOpen = !admNewOpen; npSlugManual = false; adminR(); };
      if ($('#np_cancel')) $('#np_cancel').onclick = () => { admNewOpen = false; adminR(); };
      if ($('#adm_new_pf')) {
        const syncStudioPreview = () => {
          const nm = ($('#np_nm').value || '').trim() || 'Apex';
          const pr = +$('#np_pr').value || 599;
          const mat = $('#np_mat').value || 'Titanium';
          const br = $('#np_br').value || 'Hybrid';
          const wt = ($('#np_wt').value || '').trim() || '46 g';
          const sh = $('#np_sh').value || 'lobe';
          if ($('#np_prev_nm')) $('#np_prev_nm').textContent = nm;
          if ($('#np_prev_spec')) $('#np_prev_spec').textContent = `${mat} · ${br} · ${wt}`;
          if ($('#np_prev_pr')) $('#np_prev_pr').textContent = fmt(pr, 'INR');
          if ($('#np_prev_badge')) $('#np_prev_badge').hidden = !$('#np_new').checked;
          if ($('#np_prev_svg')) $('#np_prev_svg').innerHTML = svg(npArms, (FN[npFin] || FN[0])[1], 'np_prev', sh);
        };
        $('#np_nm').oninput = () => {
          if (!npSlugManual && $('#np_id')) $('#np_id').value = $('#np_nm').value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
          syncStudioPreview();
        };
        $('#np_id').oninput = () => { npSlugManual = Boolean($('#np_id').value.trim()); };
        ['#np_pr', '#np_mat', '#np_br', '#np_wt', '#np_sh', '#np_new'].forEach(sel => {
          const el = $(sel);
          if (el) el.oninput = el.onchange = syncStudioPreview;
        });
        $('#np_arms').onclick = e => {
          const b = e.target.closest('[data-npa]');
          if (!b) return;
          npArms = +b.dataset.npa;
          $('#np_arms').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.npa === npArms)));
          syncStudioPreview();
        };
        $('#np_fins').onclick = e => {
          const b = e.target.closest('[data-npf]');
          if (!b) return;
          npFin = +b.dataset.npf;
          $('#np_fins').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.npf === npFin)));
          syncStudioPreview();
        };
        $('#adm_new_pf').onsubmit = async e => {
          e.preventDefault();
          const b = $('#np_sub'); b.disabled = true;
          try {
            await WHIRL.api.admin.createProduct({
              id: $('#np_id').value.trim(), name: $('#np_nm').value.trim(),
              arms: npArms, defaultFinish: FN[npFin] ? FN[npFin][0] : null,
              price: +$('#np_pr').value, stock: +$('#np_st').value,
              material: $('#np_mat').value.trim(), bearing: $('#np_br').value.trim(),
              weight: $('#np_wt').value.trim(), shape: $('#np_sh').value,
              tagline: $('#np_tg').value.trim(), isNew: $('#np_new').checked
            });
            admNewOpen = false;
            npSlugManual = false;
            WHIRL.api.getProducts().then(fresh => { P = fresh; WHIRL.products = fresh; mapDefaultFinishes(); show(); }).catch(() => {});
            toast('Product created');
            adminR();
          } catch (err) {
            toast((err && err.message) || 'Could not create product.');
            b.disabled = false;
          }
        };
      }

      body.onclick = async e => {
        const btn = e.target.closest('[data-pact]');
        if (!btn) return;
        const card = btn.closest('[data-pid]');
        const pid = card && card.dataset.pid;
        if (!pid) return;
        const act = btn.dataset.pact;
        if (act === 'vars') {
          const box = card.querySelector('.adm-vars');
          if (box) box.hidden = !box.hidden;
          return;
        }
        if (act === 'add5') {
          const stInp = card.querySelector('[data-pf="stock"]');
          if (stInp) stInp.value = Math.max(0, (+stInp.value || 0) + 5);
        }
        btn.disabled = true;
        try {
          if (act === 'save' || act === 'add5') {
            const variantsPatch = {};
            card.querySelectorAll('[data-pv]').forEach(inp => {
              variantsPatch[inp.dataset.pv] = { stock: Math.max(0, Math.floor(+inp.value || 0)) };
            });
            await WHIRL.api.admin.updateProduct(pid, {
              name: card.querySelector('[data-pf="name"]').value.trim(),
              price: +card.querySelector('[data-pf="price"]').value,
              stock: +card.querySelector('[data-pf="stock"]').value,
              bearing: card.querySelector('[data-pf="bearing"]').value.trim(),
              tagline: card.querySelector('[data-pf="tagline"]').value.trim(),
              isNew: card.querySelector('[data-pf="isNew"]').checked,
              ...(Object.keys(variantsPatch).length ? { variants: variantsPatch } : {})
            });
            WHIRL.api.getProducts().then(fresh => { P = fresh; WHIRL.products = fresh; mapDefaultFinishes(); show(); }).catch(() => {});
            toast(`Saved ${pid}`);
            adminR();
          } else if (act === 'del') {
            if (!confirm(`Delete product ${pid}?`)) { btn.disabled = false; return; }
            await WHIRL.api.admin.deleteProduct(pid);
            WHIRL.api.getProducts().then(fresh => { P = fresh; WHIRL.products = fresh; mapDefaultFinishes(); show(); }).catch(() => {});
            toast(`Deleted ${pid}`);
            adminR();
          }
        } catch (err) {
          toast((err && err.message) || 'Product update failed.');
          btn.disabled = false;
        }
      };
    } else if (admTab === 'users') {
      const { users } = await WHIRL.api.admin.getUsers();
      const q = admUserQ.toLowerCase();
      const list = users.filter(u => !q || (u.name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q));
      body.innerHTML = `<div class="adm-bar-tool"><input id="adm_uq" type="search" placeholder="Search customer name or email…" value="${esc(admUserQ)}"><span class="mut">${list.length} customer${list.length === 1 ? '' : 's'}</span></div>
      <div class="adm-list">${list.map(u => {
        const isAdm = u.role === 'admin';
        const dt = new Date(u.createdAt || Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
        return `<div class="adm-card" data-uid="${esc(u.id)}"><div class="adm-top"><div><b>${esc(u.name)}</b> <span class="adm-pill ${isAdm ? 'ok' : ''}">${esc(u.role || 'customer')}</span><small class="mut" style="display:block;margin-top:4px">${esc(u.email)} · Joined ${esc(dt)} · ${u.orderCount || 0} orders · ${esc(fmt(u.totalSpent || 0, 'INR'))} spent · Best ${Number(u.bestSpinSeconds || 0).toFixed(1)}s</small></div><button type="button" class="ghost" data-uact="${isAdm ? 'customer' : 'admin'}">${isAdm ? 'Demote to customer' : 'Promote to admin'}</button></div></div>`;
      }).join('')}</div>`;
      if ($('#adm_uq')) {
        let tmr;
        $('#adm_uq').oninput = e => { clearTimeout(tmr); tmr = setTimeout(() => { admUserQ = e.target.value.trim(); adminR(); }, 250); };
      }
      body.onclick = async e => {
        const b = e.target.closest('[data-uact]');
        if (!b) return;
        const uid = b.closest('[data-uid]').dataset.uid;
        b.disabled = true;
        try {
          await WHIRL.api.admin.updateUser(uid, { role: b.dataset.uact });
          toast('Customer role updated');
          adminR();
        } catch (err) {
          toast((err && err.message) || 'Could not update role.');
          b.disabled = false;
        }
      };
    } else if (admTab === 'reviews') {
      const { reviews } = await WHIRL.api.admin.getReviews();
      body.innerHTML = `<div class="adm-list">${reviews.length ? reviews.map(r => {
        const dt = new Date(r.createdAt || Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
        return `<div class="adm-card" data-rid="${esc(r.id)}"><div class="adm-top"><div><b>${esc(r.name)}</b> on <b>${esc(r.productId)}</b> · <span class="star">${'★'.repeat(r.rating || 5)}</span><p style="margin:6px 0 0">${esc(r.comment)}</p><small class="mut">${esc(dt)}</small></div><button type="button" class="ghost" data-rdel="${esc(r.id)}" style="color:var(--err)">Delete</button></div></div>`;
      }).join('') : '<div class="bx"><p class="mut">No reviews yet.</p></div>'}</div>`;
      body.onclick = async e => {
        const b = e.target.closest('[data-rdel]');
        if (!b) return;
        b.disabled = true;
        try {
          await WHIRL.api.admin.deleteReview(b.dataset.rdel);
          toast('Review deleted');
          adminR();
        } catch (err) {
          toast((err && err.message) || 'Could not delete review.');
          b.disabled = false;
        }
      };
    } else if (admTab === 'inbox') {
      const { tickets, restockAlerts, subscribers } = await WHIRL.api.admin.getInbox();
      body.innerHTML = `<div class="adm-grid">
        <div class="bx"><h3 style="margin-top:0">Support Tickets (${tickets.length})</h3>${tickets.length ? tickets.map(t => `<div class="ord-row"><div><b>${esc(t.ticketId)} · ${esc(t.topic || 'General')}</b> <span class="adm-pill ${t.status === 'resolved' ? 'ok' : ''}">${esc(t.status || 'open')}</span><small class="mut" style="display:block;margin-top:3px">${esc(t.name)} (${esc(t.email)})${t.orderId ? ' · Order ' + esc(t.orderId) : ''}</small><p style="margin:6px 0 0;font-size:13.5px">${esc(t.message)}</p></div><button type="button" class="ghost" data-tk="${esc(t.ticketId)}" data-nst="${t.status === 'resolved' ? 'open' : 'resolved'}">${t.status === 'resolved' ? 'Reopen' : 'Resolve'}</button></div>`).join('') : '<p class="mut">No support tickets yet.</p>'}</div>
        <div style="display:grid;gap:16px">
          <div class="bx"><h3 style="margin-top:0">Restock Alerts (${restockAlerts.length})</h3>${restockAlerts.length ? restockAlerts.map(a => `<div class="ord-row"><span><b>${esc(a.productId)}</b>${a.finish ? ' (' + esc(a.finish) + ')' : ''}</span><small class="mut">${esc(a.email)}</small></div>`).join('') : '<p class="mut">No restock alerts.</p>'}</div>
          <div class="bx"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px"><h3 style="margin:0">Newsletter (${subscribers.length})</h3>${subscribers.length ? '<button type="button" class="ghost" id="adm_copy_subs">Copy emails</button>' : ''}</div>${subscribers.length ? subscribers.map(s => `<div class="ord-row"><span>${esc(s.email)}</span><button type="button" class="ghost" data-sdel="${esc(s.email)}" style="color:var(--err)">Remove</button></div>`).join('') : '<p class="mut">No subscribers yet.</p>'}</div>
        </div>
      </div>`;
      if ($('#adm_copy_subs')) $('#adm_copy_subs').onclick = () => {
        navigator.clipboard.writeText(subscribers.map(s => s.email).join(', ')).then(() => toast('Copied subscriber emails')).catch(() => {});
      };
      body.onclick = async e => {
        const tk = e.target.closest('[data-tk]');
        if (tk) {
          tk.disabled = true;
          try { await WHIRL.api.admin.updateTicket(tk.dataset.tk, tk.dataset.nst); toast('Ticket updated'); adminR(); }
          catch (err) { toast((err && err.message) || 'Failed.'); tk.disabled = false; }
          return;
        }
        const sd = e.target.closest('[data-sdel]');
        if (sd) {
          sd.disabled = true;
          try { await WHIRL.api.admin.deleteSubscriber(sd.dataset.sdel); toast('Subscriber removed'); adminR(); }
          catch (err) { toast((err && err.message) || 'Failed.'); sd.disabled = false; }
        }
      };
    }
  } catch (err) {
    body.innerHTML = `<div class="alert-err">${esc((err && err.message) || 'Could not load admin data.')}</div>`;
  }
}

const EXTRA_ROUTES = ['lab', 'journal', 'track', 'help', 'contact', 'privacy', 'terms', 'login', 'register', 'forgot', 'profile', 'admin'];
function route() {
  closePopovers();
  const raw = location.hash.slice(1);
  const [h, qsPart] = raw.split('?');
  const hParams = new URLSearchParams(qsPart || '');
  const dp = P.findIndex(p => 'spinner-' + p.id === h);
  if (h.startsWith('spinner-') && dp < 0) toast('Spinner not found.');
  if (h === 'checkout' && !cart.length) toast('Your bag is empty.');
  const valid = PG.some(p => p[0] === h) || EXTRA_ROUTES.includes(h) || (h === 'order' && ord) || (h === 'checkout' && cart.length);
  const v = valid ? h : dp >= 0 ? 'detail' : 'shop';
  if (v !== 'compare') stopCompareRace();
  if (v !== 'detail') stopDetStage();
  if (v !== 'order' && v !== 'track') stopOrderLiveSync();
  document.querySelectorAll('[data-v]').forEach(e => { e.hidden = e.dataset.v !== v; });
  document.querySelectorAll('#sn a, #morep a').forEach(a => a.getAttribute('href') === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if ($('#moreb')) $('#moreb').style.borderColor = MORE_PG.some(p => p[0] === v) ? 'var(--acc)' : '';
  if ($('#sticky_buy')) $('#sticky_buy').hidden = v !== 'detail';
  if (v === 'collection') coll();
  if (v === 'lab') { lab(); const g = $('#gl'); io.unobserve(g); io.observe(g); }
  if (v === 'compare') cmpR();
  if (v === 'quiz') { qa = []; quizR(); }
  if (v === 'order') ordR();
  if (v === 'checkout') ckR();
  if (v === 'saved') savR();
  if (v === 'keychains') kcR();
  if (v === 'gifts') { ga = []; gfR(); giR(); }
  if (v === 'track') trackR();
  if (v === 'contact') contactR();
  if (v === 'login') loginR();
  if (v === 'register') regR();
  if (v === 'forgot') forgotR();
  if (v === 'profile') profileR();
  if (v === 'admin') adminR();
  if (v === 'shop') naR();
  if (v !== 'shop' && ti >= 0) tour(TR.length);
  if (v === 'shop' && !ls('tour') && ti < 0) setTimeout(() => { if (location.hash === '' || location.hash === '#shop') tour(0); }, 1200);
  if (v === 'trio') {
    const sParam = hParams.get('s');
    if (sParam) {
      const parsed = sParam.split(',').map(part => {
        const [pid, finRaw] = part.split(':');
        const idx = ixOf(pid);
        if (idx < 0 || P[idx].stock === 0) return null;
        const finDec = decodeURIComponent(finRaw || '').toLowerCase();
        let fIdx = FN.findIndex(f => f[0].toLowerCase() === finDec);
        if (fIdx < 0 && /^\d+$/.test(finRaw || '') && FN[+finRaw]) fIdx = +finRaw;
        return { i: idx, f: fIdx >= 0 ? fIdx : (P[idx].df ?? fi) };
      }).filter(Boolean).slice(0, 3);
      if (parsed.length) {
        tri = parsed;
        ls('tri', JSON.stringify(tri));
      }
    }
    trio();
  }
  if (v === 'detail') det(dp, hParams.get('finish'));
  updateSEO(v, dp);
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
updateAccountNav();
route();
show();
cartR();
$('#up').textContent = unl ? 'Unlocked' : '0 / ' + TGT;
if (unl) $('#um').style.width = '100%';
requestAnimationFrame(tick);

if (WHIRL.api.hasToken() || !MOCK) {
  WHIRL.api.getMe().then(u => {
    if (!u) {
      if (ls('hasAuth') === '1') clearAccountSessionState();
      return;
    }
    hydrateFromUser(u);
    const curHash = location.hash.slice(1).split('?')[0];
    if (['profile', 'checkout', 'contact', 'track'].includes(curHash)) route();
  }).catch(() => {});
} else if (ls('hasAuth') === '1') {
  clearAccountSessionState();
}

$('#fb').textContent = '\u00a9 ' + new Date().getFullYear() + ' Whirl. All rights reserved.' + (MOCK ? ' No backend connected: orders are stored in this browser only.' : '');

/* --- Card Swatches, Quick View, Global Search (Cmd+K), and Currency Switcher --- */
document.addEventListener('click', e => {
  const sw = e.target.closest('.csw button[data-cf]');
  if (sw) {
    e.preventDefault();
    e.stopPropagation();
    const cf = +sw.dataset.cf, ci = +sw.dataset.ci, sid = sw.dataset.sid;
    const art = sw.closest('article.cd');
    if (!art) return;
    const p = P[ci];
    const link = art.querySelector('a.dl');
    if (link) {
      link.href = `#spinner-${p.id}?finish=${encodeURIComponent(FN[cf][0].toLowerCase())}`;
      const oldSvg = link.querySelector('svg');
      if (oldSvg) oldSvg.outerHTML = svg(p.b, FN[cf][1], sid, p.k);
    }
    const addBtn = art.querySelector('[data-a]');
    if (addBtn) {
      addBtn.dataset.f = String(cf);
      const stVal = stockFor(p, cf);
      addBtn.disabled = stVal === 0;
      addBtn.textContent = stVal === 0 ? 'Sold out' : 'Add';
    }
    const qvBtn = art.querySelector('[data-qv]');
    if (qvBtn) qvBtn.dataset.f = String(cf);
    art.querySelectorAll('.csw button').forEach(b => b.setAttribute('aria-pressed', String(b === sw)));
    return;
  }
  const qv = e.target.closest('[data-qv]');
  if (qv) {
    e.preventDefault();
    e.stopPropagation();
    openQuickView(+qv.dataset.qv, qv.dataset.f != null ? +qv.dataset.f : fi);
  }
});

let qvIdx = 0, qvFin = 0, qvMode = 'stage';
function openQuickView(i, fIdx) {
  qvIdx = i;
  qvFin = fIdx != null ? fIdx : (P[i].df ?? fi);
  qvMode = 'stage';
  renderQuickView();
}
function closeQuickView() {
  const m = $('#qvm');
  if (m) m.hidden = true;
}
function renderQuickView() {
  const m = $('#qvm'), p = P[qvIdx];
  if (!m || !p) return;
  const stVal = stockFor(p, qvFin), img = imageFor(p, qvFin);
  if (!img) qvMode = 'stage';
  m.hidden = false;
  m.innerHTML = `<div class="modal-card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><span class="mut">${KN[p.k || 'lobe']} · ${p.m}</span><button type="button" class="x" id="qv_close" aria-label="Close quick view">×</button></div><div class="qv-grid"><div style="text-align:center">${img ? `<div class="vtabs"><button type="button" data-qvm="stage" aria-pressed="${qvMode === 'stage'}">Stage render</button><button type="button" data-qvm="photo" aria-pressed="${qvMode === 'photo'}">Photo</button></div>` : ''}<div class="big">${qvMode === 'photo' && img ? `<img src="${esc(img)}" alt="${p.n} in ${FN[qvFin][0]}">` : svg(p.b, FN[qvFin][1], 'qv' + qvIdx, p.k)}</div></div><div><h2 style="font-size:32px;margin:0 0 6px">${p.n}</h2><p class="mut" style="margin:0 0 10px">${p.t}</p><div class="pmeta" style="margin-bottom:12px">${stockBadge(p, qvFin)}${p.rating ? starsHtml(p.rating, p.reviewCount) : ''}</div><div class="fin" style="margin-bottom:14px">${FN.map((f, x) => `<button type="button" data-qvf="${x}" aria-label="${f[0]}" aria-pressed="${x === qvFin}" style="background:linear-gradient(135deg,${f[1][0]},${f[1][1]})"></button>`).join('')}<span class="mut">${FN[qvFin][0]}</span></div><dl style="margin:0 0 16px"><div><dt>Arms</dt><dd>${p.b}</dd></div><div><dt>Weight</dt><dd>${p.w}</dd></div><div><dt>Bearing</dt><dd>${p.g}</dd></div><div><dt>Glide here</dt><dd>${gl(p).toFixed(0)} s</dd></div></dl><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><b class="price" style="font-size:28px">${money(p.p)}</b><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="ghost" id="qv_try">Try on stage</button><button type="button" class="btn" id="qv_add"${stVal === 0 ? ' disabled' : ''}>${stVal === 0 ? 'Sold out' : 'Add to bag'}</button></div></div><p style="margin:12px 0 0;font-size:14px"><a href="#spinner-${p.id}?finish=${encodeURIComponent(FN[qvFin][0].toLowerCase())}" id="qv_full" style="color:var(--ink)">Open full spec sheet →</a></p></div></div></div>`;
}
$('#qvm').onclick = e => {
  if (e.target.id === 'qvm' || e.target.id === 'qv_close' || e.target.id === 'qv_full') { closeQuickView(); return; }
  const md = e.target.closest('[data-qvm]');
  if (md) { qvMode = md.dataset.qvm; renderQuickView(); return; }
  const f = e.target.closest('[data-qvf]');
  if (f) { qvFin = +f.dataset.qvf; renderQuickView(); return; }
  if (e.target.id === 'qv_try') { pi = qvIdx; fi = qvFin; show(); closeQuickView(); location.hash = 'shop'; return; }
  if (e.target.id === 'qv_add') { add(qvIdx, qvFin); closeQuickView(); }
};

let qsTerm = '', qsSel = 0;
function openSearch() {
  const m = $('#qsr');
  if (!m) return;
  qsTerm = '';
  qsSel = 0;
  m.hidden = false;
  m.innerHTML = `<div class="modal-card"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px"><b>Quick search</b><button type="button" class="x" id="qs_close" aria-label="Close search">×</button></div><input id="qs_m" class="qs-inp" type="search" placeholder="Search spinners, materials, shapes, or FAQ…" aria-label="Search site" autocomplete="off"><div id="qs_res" class="qs-list" role="listbox"></div></div>`;
  renderSearchResults();
  setTimeout(() => { const inp = $('#qs_m'); if (inp) inp.focus(); }, 10);
}
function closeSearch() {
  const m = $('#qsr');
  if (m) m.hidden = true;
}
function getSearchMatches() {
  const q = qsTerm.trim().toLowerCase();
  const prodHits = P.map((p, i) => ({ p, i }))
    .filter(({ p }) => !q || (p.n + ' ' + p.m + ' ' + KN[p.k || 'lobe'] + ' ' + p.g + ' ' + p.t).toLowerCase().includes(q))
    .slice(0, 7)
    .map(({ p, i }) => ({
      type: 'product',
      href: `#spinner-${p.id}?finish=${encodeURIComponent(FN[p.df ?? fi][0].toLowerCase())}`,
      title: p.n,
      sub: `${KN[p.k || 'lobe']} · ${p.m} · ${money(p.p)}`,
      svgHtml: svg(p.b, FN[p.df ?? fi][1], 'sr' + i, p.k)
    }));
  const faqHits = q ? FQ.filter(f => (f[0] + ' ' + f[1]).toLowerCase().includes(q)).slice(0, 3).map(f => ({
    type: 'faq',
    href: '#help',
    title: f[0],
    sub: 'Help & FAQ',
    svgHtml: ''
  })) : [];
  return [...prodHits, ...faqHits];
}
function renderSearchResults() {
  const res = $('#qs_res');
  if (!res) return;
  const items = getSearchMatches();
  if (qsSel >= items.length) qsSel = Math.max(0, items.length - 1);
  res.innerHTML = items.length
    ? items.map((it, idx) => `<a class="qs-item" href="${it.href}" role="option" aria-selected="${idx === qsSel}">${it.svgHtml || '<span style="width:40px;text-align:center;color:var(--acc)">?</span>'}<div><b>${it.title}</b><small class="mut" style="display:block">${it.sub}</small></div></a>`).join('')
    : '<p class="mut" style="margin:8px 0">No matches found.</p>';
}
$('#srcb').onclick = openSearch;
$('#qsr').onclick = e => {
  if (e.target.id === 'qsr' || e.target.id === 'qs_close') { closeSearch(); return; }
  if (e.target.closest('.qs-item')) closeSearch();
};
$('#qsr').oninput = e => {
  if (e.target.id === 'qs_m') { qsTerm = e.target.value; qsSel = 0; renderSearchResults(); }
};
$('#qsr').onkeydown = e => {
  const items = getSearchMatches();
  if (e.key === 'ArrowDown') { e.preventDefault(); qsSel = Math.min(items.length - 1, qsSel + 1); renderSearchResults(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); qsSel = Math.max(0, qsSel - 1); renderSearchResults(); }
  else if (e.key === 'Enter' && items[qsSel]) { e.preventDefault(); location.hash = items[qsSel].href; closeSearch(); }
};

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeSearch(); closeQuickView(); closeInvoiceModal(); }
  const inField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement && document.activeElement.tagName);
  if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !inField)) {
    e.preventDefault();
    if ($('#qsr').hidden) openSearch(); else closeSearch();
  }
});

function syncCurrencyLabels() {
  if ($('#fp')) {
    $('#fp').innerHTML = `<option value="">Any price</option><option value="u300">Under ${money(300)}</option><option value="300-700">${money(300)} to ${money(700)}</option><option value="700+">${money(700)} and up</option>`;
    $('#fp').value = pfFilter;
  }
  GB.splice(0, GB.length,
    ['Under ' + money(300), 'Pocket-size picks that make easy gifts.', 0, 300],
    [money(300) + ' to ' + money(600), 'Great value, from compact to full-size.', 300, 600],
    [money(600) + ' to ' + money(850), 'Brass, titanium and mirror finishes.', 600, 850],
    ['Over ' + money(850), 'Heavy, slow and built to be kept.', 850, 1e4]
  );
  GQ[0][1] = [['Under ' + money(300), 0, 300], [money(300) + ' to ' + money(600), 300, 600], [money(600) + ' to ' + money(850), 600, 850], ['Over ' + money(850), 850, 1e4]];
  QZ[3][1] = [['Under ' + money(500), 500], ['Up to ' + money(800), 800], ['No limit', 1000]];
  FQ[0][1] = `We ship to India, the United States, the United Kingdom, Canada and Australia. Standard delivery takes 5 to 7 business days and is free on orders over ${money(FREE_SHIP)}, otherwise ${money(STD_SHIP)}. Express takes 2 to 3 business days for ${money(EXP_SHIP)}.`;
  $('#fq').innerHTML = FQ.map(a => `<details><summary>${a[0]}</summary><p>${a[1]}</p></details>`).join('');
  legalR();
}
syncCurrencyLabels();

const curSel = $('#cur_sel');
if (curSel) {
  curSel.value = activeCur;
  curSel.onchange = () => {
    activeCur = curSel.value;
    ls('cur', activeCur);
    liveQuote = null;
    syncCurrencyLabels();
    show();
    cartR();
    route();
    toast('Currency: ' + activeCur);
  };
}

WHIRL.showOrder = (o, payStatus) => {
  if (!o || !o.id) return;
  ord = mapApiOrderToView(o, payStatus);
  ls('order', JSON.stringify(ord));
  if (!ord.paymentCancelled && ord.status !== 'cancelled' && ord.status !== 'failed') {
    cart = [];
    gift.on = false;
    gift.note = '';
    gift.eg = false;
    gift.et = '';
    promoCode = '';
    liveQuote = null;
    ls('promoCode', '');
    gSave();
    cartR();
  }
  if (location.hash === '#order') route();
  else location.hash = 'order';
};

const EXP_PARTS = [
  { id: 'top-cap', name: 'Top Cap (Button)', group: 'Caps', material: 'CNC machined alloy', role: 'Finger grip & lock — male threaded stem screws directly into the inner race stack.', impact: 'Concave dish geometry keeps finger pads centered without touching the rotating frame.' },
  { id: 'top-washer', name: 'Washer (Top)', group: 'Shim', material: '304 stainless steel', role: 'Distributes axial clamping load and reduces friction between cap and inner race.', impact: 'Prevents metal-on-metal binding when tightening buttons.' },
  { id: 'body', name: 'Body / Frame (3-Arm)', group: 'Body', material: 'Bead-blasted aluminum / brass / Ti', role: 'Main outer mass structure holding the center bearing bore and balanced perimeter weights.', impact: 'Higher rim density puts angular momentum farther out for longer coast-down.' },
  { id: 'outer-race', name: 'Outer Race', group: 'Bearing', material: '52100 chrome steel / ZrO₂ ceramic', role: 'Outer precision-ground ring press-fit into the spinner body hub.', impact: 'Roundness down to ABEC-7 tolerances eliminates wobble vibration.' },
  { id: 'balls', name: 'Balls (8 Precision Spheres)', group: 'Bearing', material: 'Chrome steel or Si₃N₄ ceramic', role: 'Low-friction rolling elements carrying radial and axial loads between races.', impact: 'Silicon-nitride ceramic balls are 58% lighter and smoother than steel, cutting drag.' },
  { id: 'cage', name: 'Cage / Retainer', group: 'Bearing', material: 'Nylon PA66 or stamped steel', role: 'Keeps all 8 rolling balls evenly spaced so spheres never collide inside the raceway.', impact: 'Open-shield dry retainer keeps viscous drag near zero.' },
  { id: 'inner-race', name: 'Inner Race', group: 'Bearing', material: 'Hardened bearing steel / ceramic', role: 'Inner grooved track clamped tightly between the top and bottom buttons.', impact: 'Held stationary by your fingers while the outer frame rotates freely around it.' },
  { id: 'bot-washer', name: 'Washer (Bottom)', group: 'Shim', material: '304 stainless steel', role: 'Balances clamping force and sets consistent cap clearance on the lower face.', impact: 'Maintains axial play clearance so caps never rub the frame.' },
  { id: 'bot-cap', name: 'Bottom Cap (Button)', group: 'Caps', material: 'CNC machined alloy', role: 'Female threaded lower button that locks the full bearing and frame stack.', impact: 'Tool-free twist disassembly lets you clean or oil the R188 bearing in seconds.' }
];

const EXP_BEARINGS = {
  R188: { label: 'R188 Steel', note: '8 chrome steel balls · crisp feedback · ~7 s stage glide', ball: ['#ffffff', '#9aa4b0', '#2a3038'], race: ['#707985', '#f2f6fb', '#424a54', '#b6c0cc'] },
  Hybrid: { label: 'Hybrid Ceramic', note: 'Steel races + black Si₃N₄ balls · quieter & faster · ~11 s glide', ball: ['#d2dfec', '#3b434f', '#0a0d12'], race: ['#707985', '#f2f6fb', '#424a54', '#b6c0cc'] },
  Ceramic: { label: 'Full Ceramic', note: 'Ceramic races + Si₃N₄ balls · zero oil needed · ~21 s glide', ball: ['#c9d6e6', '#2b323d', '#07090c'], race: ['#323946', '#667285', '#1d222b', '#495262'] }
};

function expMarkup(uid, bearingKey, selId) {
  const b = EXP_BEARINGS[bearingKey] || EXP_BEARINGS.Hybrid;
  const g = k => `${uid}_${k}`;
  const arm3 = [0, 120, 240].map(a => `<g transform="rotate(${a})"><path d="M-24 0 L-19 -62 A24 24 0 1 1 19 -62 L24 0 Z"/></g>`).join('');
  const holes3 = [0, 120, 240].map(a => `<circle cx="0" cy="-64" r="16" transform="rotate(${a})"/>`).join('');
  const outerSeats = [0, 120, 240].map(a => `<g transform="rotate(${a})"><circle cx="0" cy="-64" r="20" fill="none" stroke="url(#${g('st')})" stroke-width="4.5" opacity=".88"/><circle cx="0" cy="-64" r="16.5" fill="none" stroke="#0c0f14" stroke-width="1.5"/></g>`).join('');
  const ballPts = Array.from({ length: 8 }, (_, i) => {
    const rad = ((i * 45) + 22.5) * Math.PI / 180;
    return { x: 295 + Math.cos(rad) * 32, y: 344 + Math.sin(rad) * 10.5, z: Math.sin(rad) };
  }).sort((x, y) => x.z - y.z);
  const cageSlots = [22, 56, 90, 124, 158].map(deg => {
    const r = deg * Math.PI / 180;
    const x = 295 + Math.cos(r) * 33;
    const y = 403 + Math.sin(r) * 8;
    return `<rect x="${(x - 4.5).toFixed(1)}" y="${(y - 3).toFixed(1)}" width="9" height="6" rx="1.5" fill="#0d1117" stroke="#667182" stroke-width=".6"/>`;
  }).join('');
  const guideYs = [
    ['top-cap', 58], ['top-washer', 120], ['body', 194], ['outer-race', 286],
    ['balls', 344], ['cage', 398], ['inner-race', 448], ['bot-washer', 494], ['bot-cap', 538]
  ];
  return `
  <div class="exp-hd">
    <div>
      <p class="exp-eyebrow">Precision Engineering</p>
      <h2>Exploded View (3D)</h2>
      <p class="exp-sub">Inspect every machined layer, toggle assembled view, or switch bearing grade.</p>
    </div>
    <div class="exp-ctrls">
      <div class="exp-seg" role="group" aria-label="View mode">
        <button type="button" data-exp-mode="1" aria-pressed="true">Exploded</button>
        <button type="button" data-exp-mode="0" aria-pressed="false">Assembled</button>
      </div>
      <label class="exp-rng">Spread <input type="range" min="0" max="100" value="100" data-exp-range aria-label="Explode spread percentage"><span data-exp-pct>100%</span></label>
      <div class="exp-seg" role="group" aria-label="Bearing material">
        ${Object.entries(EXP_BEARINGS).map(([k]) => `<button type="button" data-exp-bear="${k}" aria-pressed="${k === bearingKey}">${k === 'R188' ? 'Steel' : k}</button>`).join('')}
      </div>
    </div>
  </div>
  <div class="exp-grid">
    <div class="exp-stage">
      <svg class="exp-svg" viewBox="0 0 470 580" role="img" aria-label="Interactive 3D exploded diagram of a Whirl fidget spinner">
        <defs>
          <radialGradient id="${g('cap')}" cx="38%" cy="32%" r="72%"><stop offset="0%" stop-color="#4e5663"/><stop offset="52%" stop-color="#222730"/><stop offset="100%" stop-color="#0b0d12"/></radialGradient>
          <linearGradient id="${g('edge')}" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#171a21"/><stop offset="28%" stop-color="#586170"/><stop offset="56%" stop-color="#1d212a"/><stop offset="85%" stop-color="#3f4653"/><stop offset="100%" stop-color="#111419"/></linearGradient>
          <linearGradient id="${g('st')}" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="${b.race[0]}"/><stop offset="30%" stop-color="${b.race[1]}"/><stop offset="58%" stop-color="${b.race[2]}"/><stop offset="86%" stop-color="${b.race[3]}"/><stop offset="100%" stop-color="${b.race[0]}"/></linearGradient>
          <linearGradient id="${g('sh')}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#f2f6fb"/><stop offset="48%" stop-color="#8b95a3"/><stop offset="100%" stop-color="#464e59"/></linearGradient>
          <radialGradient id="${g('bl')}" cx="33%" cy="28%" r="70%"><stop offset="0%" stop-color="${b.ball[0]}"/><stop offset="45%" stop-color="${b.ball[1]}"/><stop offset="100%" stop-color="${b.ball[2]}"/></radialGradient>
          <linearGradient id="${g('cg')}" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#14181f"/><stop offset="35%" stop-color="#3a4250"/><stop offset="70%" stop-color="#181d25"/><stop offset="100%" stop-color="#29303b"/></linearGradient>
          <linearGradient id="${g('bd')}" x1="15%" y1="0%" x2="85%" y2="100%"><stop offset="0%" stop-color="#444c59"/><stop offset="48%" stop-color="#20252e"/><stop offset="100%" stop-color="#0e1116"/></linearGradient>
          <mask id="${g('bm')}"><rect x="-130" y="-130" width="260" height="260" fill="#fff"/><circle cx="0" cy="0" r="24" fill="#000"/>${holes3}</mask>
        </defs>

        <line x1="295" y1="54" x2="295" y2="554" stroke="#ffffff33" stroke-width="1.2" stroke-dasharray="4 4"/>

        <g class="exp-inset-btn" data-exp-spin tabindex="0" role="button" aria-label="Click assembled spinner preview to spin">
          <rect x="14" y="102" width="128" height="162" rx="14" fill="#0b0e14" fill-opacity=".68" stroke="#ffffff26"/>
          <g transform="translate(78 172)">
            <g class="exp-inset-spin">
              <circle cx="0" cy="0" r="50" fill="none" stroke="#ffffff0d"/>
              <g fill="url(#${g('bd')})" stroke="#6b7687" stroke-width="1.2" transform="scale(.56)" mask="url(#${g('bm')})">${arm3}<circle cx="0" cy="0" r="34"/></g>
              <g transform="scale(.56)">${outerSeats}</g>
              <circle cx="0" cy="0" r="14" fill="url(#${g('cap')})" stroke="#7c8798" stroke-width="1"/>
            </g>
          </g>
          <text x="78" y="240" text-anchor="middle" fill="#eef2f7" font-size="11.5" font-weight="500">Assembled Spinner</text>
          <text x="78" y="255" text-anchor="middle" fill="#8f9bad" font-size="10">Click to test spin</text>
        </g>

        <g class="exp-guides">
          <path d="M172 280 H156 V456 H172" fill="none" stroke="#6aa9ff" stroke-width="1.4" opacity=".8"/>
          <line x1="142" y1="368" x2="156" y2="368" stroke="#6aa9ff" stroke-width="1.4" opacity=".8"/>
          <rect x="16" y="346" width="126" height="44" rx="9" fill="#0d1522" stroke="#6aa9ff" stroke-opacity=".65"/>
          <text x="79" y="365" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="500">${b.label}</text>
          <text x="79" y="380" text-anchor="middle" fill="#8cbfff" font-size="10">Bearing Stack</text>
        </g>

        <g class="exp-guides">
          ${guideYs.map(([id, y]) => {
            const rx = id === 'body' ? 378 : 344;
            return `<circle cx="${rx}" cy="${y}" r="2.6" fill="${id === selId ? '#fff' : '#8da2bd'}"/><polyline points="${rx},${y} 458,${y}" fill="none" stroke="#ffffff38" stroke-width="1"/>`;
          }).join('')}
        </g>

        <g class="exp-part" data-exp-part="bot-cap" style="--dy:-306px">
          <rect x="287" y="544" width="16" height="16" rx="2" fill="url(#${g('edge')})" stroke="#4c5563" stroke-width=".8"/>
          <path d="M251 536 V546 A44 15 0 0 0 339 546 V536 Z" fill="url(#${g('edge')})" stroke="#646e7e" stroke-width=".9"/>
          <ellipse cx="295" cy="536" rx="44" ry="15" fill="url(#${g('cap')})" stroke="#7d8796" stroke-width="1"/>
          <ellipse cx="295" cy="536" rx="34" ry="10.5" fill="none" stroke="#ffffff22" stroke-width="1"/>
        </g>

        <g class="exp-part" data-exp-part="bot-washer" style="--dy:-278px">
          <path d="M267 494 V498 A28 9.5 0 0 0 323 498 V494 Z" fill="url(#${g('st')})"/>
          <path fill-rule="evenodd" d="M295 484.5 A28 9.5 0 1 0 295.1 484.5 Z M295 490 A11 3.8 0 1 1 294.9 490 Z" fill="url(#${g('sh')})" stroke="#cfd7e2" stroke-width=".7"/>
        </g>

        <g class="exp-part" data-exp-part="inner-race" style="--dy:-242px">
          <path d="M270 448 V462 A25 8.5 0 0 0 320 462 V448 Z" fill="url(#${g('st')})" stroke="#454d59" stroke-width=".8"/>
          <ellipse cx="295" cy="448" rx="25" ry="8.5" fill="url(#${g('sh')})" stroke="#e5ebf3" stroke-width=".9"/>
          <ellipse cx="295" cy="448" rx="13.5" ry="4.5" fill="#0d1118" stroke="#8b95a3" stroke-width=".8"/>
        </g>

        <g class="exp-part" data-exp-part="cage" style="--dy:-192px">
          <path d="M259 396 V409 A36 12 0 0 0 331 409 V396 Z" fill="url(#${g('cg')})" stroke="#5d6776" stroke-width=".8"/>
          <path fill-rule="evenodd" d="M295 384 A36 12 0 1 0 295.1 384 Z M295 387.5 A27 9 0 1 1 294.9 387.5 Z" fill="#2c333f" stroke="#768295" stroke-width=".8"/>
          ${cageSlots}
        </g>

        <g class="exp-part" data-exp-part="balls" style="--dy:-138px">
          <ellipse cx="295" cy="344" rx="32" ry="10.5" fill="none" stroke="#ffffff1c" stroke-dasharray="3 3"/>
          ${ballPts.map(pt => `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="6.4" fill="url(#${g('bl')})" stroke="#0a0d12" stroke-width=".7"/>`).join('')}
        </g>

        <g class="exp-part" data-exp-part="outer-race" style="--dy:-84px">
          <path d="M253 284 V304 A42 14 0 0 0 337 304 V284 Z" fill="url(#${g('st')})" stroke="#4e5664" stroke-width=".9"/>
          <path fill-rule="evenodd" d="M295 270 A42 14 0 1 0 295.1 270 Z M295 273 A33.5 11 0 1 1 294.9 273 Z" fill="url(#${g('sh')})" stroke="#edf2f8" stroke-width=".8"/>
          <path d="M261.5 284 V295 A33.5 11 0 0 0 328.5 295 V284" fill="none" stroke="#2d3440" stroke-width="1"/>
        </g>

        <g class="exp-part" data-exp-part="body" style="--dy:0px">
          <ellipse cx="295" cy="236" rx="92" ry="44" fill="#000" fill-opacity=".42"/>
          <g transform="translate(295 204) scale(1 .55)">
            <g transform="translate(0 26)" fill="#0d1016" stroke="#2c333f" stroke-width="2" mask="url(#${g('bm')})">${arm3}<circle cx="0" cy="0" r="35"/></g>
            <g fill="url(#${g('bd')})" stroke="#7c8799" stroke-width="2" mask="url(#${g('bm')})">${arm3}<circle cx="0" cy="0" r="35"/></g>
            ${outerSeats}
            <circle cx="0" cy="0" r="26" fill="none" stroke="#9aa5b5" stroke-width="2"/>
          </g>
        </g>

        <g class="exp-part" data-exp-part="top-washer" style="--dy:84px">
          <path d="M267 120 V124 A28 9.5 0 0 0 323 124 V120 Z" fill="url(#${g('st')})"/>
          <path fill-rule="evenodd" d="M295 110.5 A28 9.5 0 1 0 295.1 110.5 Z M295 116 A11 3.8 0 1 1 294.9 116 Z" fill="url(#${g('sh')})" stroke="#cfd7e2" stroke-width=".7"/>
        </g>

        <g class="exp-part" data-exp-part="top-cap" style="--dy:138px">
          <rect x="287" y="70" width="16" height="22" rx="2" fill="url(#${g('edge')})" stroke="#4c5563" stroke-width=".8"/>
          <path d="M287 76 H303 M287 80 H303 M287 84 H303 M287 88 H303" stroke="#111419" stroke-width="1.1"/>
          <path d="M251 56 V66 A44 15 0 0 0 339 66 V56 Z" fill="url(#${g('edge')})" stroke="#687283" stroke-width=".9"/>
          <ellipse cx="295" cy="56" rx="44" ry="15" fill="url(#${g('cap')})" stroke="#8792a3" stroke-width="1"/>
          <ellipse cx="295" cy="56" rx="34" ry="10.5" fill="none" stroke="#ffffff26" stroke-width="1"/>
        </g>
      </svg>
    </div>

    <div class="exp-list" role="listbox" aria-label="Spinner parts">
      ${EXP_PARTS.map(pt => `<button type="button" class="exp-item" data-exp-part="${pt.id}" aria-pressed="${pt.id === selId}"><div><b>${pt.name}</b><small>${pt.role.split(' — ')[0]}</small></div><span class="exp-tag">${pt.group}</span></button>`).join('')}
    </div>
  </div>
  <div class="exp-spec" data-exp-spec></div>`;
}

function mountExploded(root, uid) {
  if (!root || root.dataset.mounted === uid) return;
  root.dataset.mounted = uid;
  let bearingKey = 'Hybrid';
  let selId = 'balls';
  let spread = 1;

  const applySpread = () => {
    const svg = root.querySelector('.exp-svg');
    const rng = root.querySelector('[data-exp-range]');
    const pct = root.querySelector('[data-exp-pct]');
    if (svg) svg.style.setProperty('--exp', spread);
    if (rng) rng.value = Math.round(spread * 100);
    if (pct) pct.textContent = Math.round(spread * 100) + '%';
    root.querySelectorAll('[data-exp-mode]').forEach(btn => {
      btn.setAttribute('aria-pressed', String((+btn.dataset.expMode === 1 && spread >= 0.5) || (+btn.dataset.expMode === 0 && spread < 0.5)));
    });
  };

  const applySelection = () => {
    const pt = EXP_PARTS.find(x => x.id === selId) || EXP_PARTS[0];
    const b = EXP_BEARINGS[bearingKey];
    const svg = root.querySelector('.exp-svg');
    if (svg) svg.classList.toggle('has-sel', Boolean(selId));
    root.querySelectorAll('.exp-part').forEach(el => el.classList.toggle('is-on', el.dataset.expPart === selId));
    root.querySelectorAll('.exp-item').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.expPart === selId)));
    const spec = root.querySelector('[data-exp-spec]');
    if (spec) {
      spec.innerHTML = `<div><b>${pt.name}</b><p>${pt.role} ${pt.impact}</p></div><div class="exp-spec-meta"><span class="exp-pill">${pt.material}</span><span class="exp-pill">${b.note}</span></div>`;
    }
  };

  const paint = () => {
    root.innerHTML = `<div class="exp-box">${expMarkup(uid, bearingKey, selId)}</div>`;
    applySpread();
    applySelection();
  };

  paint();

  root.onclick = e => {
    const mode = e.target.closest('[data-exp-mode]');
    if (mode) { spread = +mode.dataset.expMode; applySpread(); return; }
    const bear = e.target.closest('[data-exp-bear]');
    if (bear) { bearingKey = bear.dataset.expBear; paint(); return; }
    const spinBtn = e.target.closest('[data-exp-spin]');
    if (spinBtn) {
      spinBtn.classList.toggle('spinning');
      return;
    }
    const part = e.target.closest('[data-exp-part]');
    if (part) {
      selId = part.dataset.expPart;
      applySelection();
    }
  };

  root.oninput = e => {
    const rng = e.target.closest('[data-exp-range]');
    if (rng) { spread = Math.max(0, Math.min(1, +rng.value / 100)); applySpread(); }
  };

  root.onkeydown = e => {
    const spinBtn = e.target.closest('[data-exp-spin]');
    if (spinBtn && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      spinBtn.classList.toggle('spinning');
    }
  };
}

mountExploded($('#shop_exp'), 'sh');
