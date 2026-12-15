/* Vercel Serverless Function entrypoint for all /api/* routes.
   Reuses cached MongoDB Atlas connection pool across warm invocations. */
const { send, applyCors } = require('../server/core');
const { getServerlessHandler } = require('../server/server');

module.exports = async (req, res) => {
  const host = (req.headers && req.headers.host) || 'localhost';
  const u = new URL(req.url || '/', 'https://' + host);
  const url = decodeURIComponent(u.pathname);
  if (u.searchParams.get('__blocked') || !url.startsWith('/api/')) {
    return send(res, 404, { message: 'Not found.' });
  }
  if (applyCors(req, res)) return;
  try {
    const api = await getServerlessHandler();
    await api(req, res, url, u.searchParams);
  } catch (e) {
    send(res, e.status || 500, { message: e.status ? e.message : 'Server error.' });
  }
};
