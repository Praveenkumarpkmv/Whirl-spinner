/* Whirl runtime config. Edit this file only; the app code reads it.
   apiBase: URL prefix of your backend API (e.g. "https://api.example.com/v1").
   Leave it "" to run with no backend (products come from data/products.json, orders stay in the browser). */
window.WHIRL = {
  config: {
    apiBase: '/api',
    currency: 'INR',
    rates: { INR: 1, USD: 0.012, EUR: 0.011, GBP: 0.0094 },
    credentials: 'same-origin',
    cookieAuth: false,
    timeoutMs: 15000,
    supportEmail: 'support@whirlspinners.example'
  }
};
