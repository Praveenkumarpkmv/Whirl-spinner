# Whirl — Interactive E-Commerce Storefront

A full-stack, framework-free e-commerce web application for precision metal fidget spinners (`₹199–₹999`), built with vanilla HTML/CSS/JavaScript, custom SVG/physics engineering widgets, a Web Audio acoustic synthesizer, a **Node.js REST API**, and **MongoDB Atlas** persistence — ready for **Vercel** deployment.

## Highlights
- **Interactive Spin Stage & Acoustics:** Flick, drag, or keyboard-spin any of 30 spinners with exponential friction decay (`gl = 4.6 / friction`), bearing oil simulation (`-28%` friction), live Web Audio hum synthesis, and a `600 RPM` HMAC-signed discount reward.
- **Engineering & Product Showcase:**
  - **Exploded View (3D):** 9-layer isometric SVG assembly with interactive `Exploded ↔ Assembled` spread slider, bearing-grade switcher (`Steel`, `Hybrid`, `Ceramic`), and live assembled preview spin.
  - **Head-to-Head Compare Spin-Off:** Launch up to 3 spinners simultaneously at `1,000 RPM` and watch friction decay determine the winner.
  - **Spin Decay & Acoustics Simulator (The Lab):** Compare metals, bearing grades, and oil drops on a live `0–25s` RPM decay curve with synthesized tone previews.
  - **Detail Mini-Stage, Blueprint Size Guide & Engraving Preview:** Drag/flick and tilt specular light directly on spec sheets, compare keychain vs. full-size spinners against everyday objects on a millimeter ruler, and preview live laser-etched center caps in the bag & checkout.
- **Full-Stack Storefront & Auth:**
  - Password (`scrypt`) registration/login, 6-digit passwordless email OTP login, 2-step password reset, profile & saved address sync, persistent order history & tracking, stock-aware variants, promo codes (`WELCOME10`, `WHIRL15`, `FREESHIP`), and multi-currency conversion (`INR`, `USD`, `EUR`, `GBP`).
  - PWA offline shell (`manifest.webmanifest` + `sw.js`), self-hosted WOFF2 fonts, studio photography, and six instant color themes (`Plaster`, `Soot`, `Neon`, `Aurora`, `Terminal`, `Blueprint`).

---

## Project Structure
| Path | Purpose |
|---|---|
| `index.html` | Single-page storefront shell, SEO/JSON-LD tags, CSP |
| `css/styles.css` | Layout, component styles, and 6 CSS variable themes |
| `js/config.js` | Frontend configuration (`apiBase`, base `currency`, conversion `rates`, `supportEmail`) |
| `js/api.js` | Single network client (`Bearer` token + cookie credentials + XSS escaping) |
| `js/audio.js` | Web Audio API bearing & metal harmonic synthesizer |
| `js/main.js` | Clean-path URL router bootstrap & payment return handler |
| `js/app.js` | UI, physics stage, cart, checkout quotes, auth/profile, interactive widgets |
| `data/products.json` | 30-item spinner catalog used to seed MongoDB Atlas on first boot |
| `api/index.js` | Vercel Serverless Function entrypoint (`getServerlessHandler`) |
| `vercel.json` | Vercel routing, security headers, static caching, & sensitive-file protection |
| `server/core.js` | Shared pricing engine, token crypto, rate limiter + CORS, `.env` loader, static file handler |
| `server/email.js` | Nodemailer SMTP + Resend transactional emails (`devCode` strictly hidden in production) |
| `server/payments.js` | Hosted Checkout (Stripe, Razorpay, Demo sandbox) + HMAC webhook signature verification |
| `server/server.js` | MongoDB Atlas backend (seeding, atomic stock, webhooks, admin order fulfillment) |
| `server/dev-server.js` | In-memory reference server for running without MongoDB |
| `tests/api.test.js` | Unit + in-memory HTTP integration tests |
| `tests/atlas.test.js` | Live MongoDB Atlas CRUD, atomic stock, & restart-persistence tests |

---

## Run Locally
```bash
npm install
cp .env.example .env           # set MONGODB_URI, WHIRL_AUTH_SECRET, WHIRL_SPIN_SECRET
npm start                      # starts MongoDB Atlas backend at http://localhost:3100
```
Or run without a database (in-memory only):
```bash
npm run dev:memory
```
Open `http://localhost:3100` in your browser (do **not** open `index.html` via `file://` or VS Code Live Server `:5500`, which does not serve `/api/*`).

### Automated Tests
```bash
npm test                       # pricing, crypto, security & in-memory API suite
npm run test:atlas             # live MongoDB Atlas CRUD, serverless & persistence suite
```

---

## Deploy to GitHub & Vercel

1. **Before pushing to GitHub:**
   - Never commit `.env` (already excluded in `.gitignore`).
   - Rotate your MongoDB Atlas password if it was ever pasted in plain text during setup, and allow Vercel connections under **MongoDB Atlas → Network Access** (`0.0.0.0/0`, since Vercel serverless functions use dynamic IPs).
2. **Push to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial Whirl storefront with MongoDB Atlas & Vercel config"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
3. **Import in Vercel:**
   - Create a new project in [Vercel](https://vercel.com), import your GitHub repository, and keep **Framework Preset: Other** (no build command needed).
   - Add these **Environment Variables** in Vercel (`Project Settings → Environment Variables`):
     - `MONGODB_URI` — your MongoDB Atlas connection string
     - `MONGODB_DB` — `whirl`
     - `WHIRL_AUTH_SECRET` — long random hex string (`openssl rand -hex 32`)
     - `WHIRL_SPIN_SECRET` — long random hex string (`openssl rand -hex 32`)
     - *(Optional Email)* `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` (or `RESEND_API_KEY`) — `devCode` is automatically hidden in production unless `ALLOW_DEMO_OTP=true`
     - *(Optional Payments)* `PAYMENT_PROVIDER` (`stripe` | `razorpay` | `demo` | `none`), `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`, or `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` + `RAZORPAY_WEBHOOK_SECRET`
     - *(Optional Hardening & Admin)* `ADMIN_SECRET` (`X-Admin-Secret` header for `GET/PATCH /api/admin/orders`), `CORS_ORIGIN`
   - Deploy! On the first request, `api/index.js` automatically connects to Atlas, builds indexes, and seeds the 30-product catalog + initial reviews.

---

## API Overview
- **Health & Storefront:** `GET /api/health`, `GET /api/products`, `GET/POST /api/products/:id/reviews`, `POST /api/spin-reward`, `POST /api/checkout/quote`, `POST /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/retry`, `POST /api/notify`, `POST /api/contact`, `POST /api/newsletter`
- **Payments & Webhooks:** `POST /api/webhooks/stripe`, `POST /api/webhooks/razorpay`, `GET /api/pay/session`, `POST /api/pay/complete`
- **Auth, Profile & Admin:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/otp/request`, `POST /api/auth/otp/verify`, `POST /api/auth/forgot`, `POST /api/auth/reset`, `POST /api/auth/logout`, `POST /api/auth/logout-all`, `GET/PATCH /api/auth/me`, `POST /api/auth/password`, `GET /api/auth/orders`, `GET /api/admin/orders`, `PATCH /api/admin/orders/:id`
- All prices, trio discounts, spin rewards, promo codes, shipping fees, taxes, and inventory checks are computed and enforced server-side in `server/core.js`.
