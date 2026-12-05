// Vercel Function: /api/state, /api/check, /api/open, /api/settings, /api/advance, /api/report, /api/reset
import { handle } from '../backend/api.js';

export default async function (req, res) {
  const { op, ...query } = req.query || {};
  const out = await handle({ method: req.method, op, query, body: req.body });
  res.setHeader('Cache-Control', 'no-store');
  res.status(out.status).json(out.body);
}
