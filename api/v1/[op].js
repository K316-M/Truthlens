// Vercel Function: /api/v1/health, /api/v1/sources, /api/v1/check (used by the browser extension).
import { handleV1, CORS } from '../../backend/live/handler.js';

export default async function (req, res) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const out = await handleV1({ method: req.method, op: req.query.op, body: req.body, ip });
  for (const [k, v] of Object.entries(CORS)) res.setHeader(k, v);
  res.setHeader('Cache-Control', 'no-store');
  if (out.body === null) return res.status(out.status).end();
  res.status(out.status).json(out.body);
}
