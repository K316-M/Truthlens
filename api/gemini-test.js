// Test only (branch backendtest): open /api/gemini-test to see whether the Gemini API key works.
import { geminiTest } from '../backend-test/gemini.js';

export default async function handler(req, res) {
  const out = await geminiTest();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(out.ok ? 200 : out.key_set ? 502 : 500).send(JSON.stringify(out, null, 2));
}
