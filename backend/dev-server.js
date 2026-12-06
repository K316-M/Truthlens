// Local dev server: npm run dev → http://localhost:3000
// Serves frontend/ as static files and the same /api/* handler Vercel uses. Without Redis env vars, data lives in memory.
// The AI key is read from a git-ignored .env file (GEMINI_API_KEY=...) by npm run dev.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from './api.js';
import { kind } from './store.js';
import { handleV1, CORS } from './live/handler.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'frontend'), PORT = +process.env.PORT || 3000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
// Top-level pages, browser modules in lib/ and photos in img/ (new files there work without editing this list).
const isPublic = p => /^\/[a-z-]+\.html$/.test(p) || /^\/lib\/[a-z-]+\.js$/.test(p) || /^\/img\/[a-z-]+\.jpg$/.test(p);

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), m = u.pathname.match(/^\/api\/([a-z]+)$/), v1 = u.pathname.match(/^\/api\/v1\/([a-z]+)$/);
  if (v1) { // the browser extension's API (real news feeds)
    let body = '';
    for await (const c of req) { body += c; if (body.length > 1e5) break; }
    const out = await handleV1({ method: req.method, op: v1[1], body, ip: req.socket.remoteAddress || '' });
    res.writeHead(out.status, { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(out.body === null ? '' : JSON.stringify(out.body));
  }
  if (m) {
    let body = '';
    for await (const c of req) { body += c; if (body.length > 1e5) break; }
    const out = await handle({ method: req.method, op: m[1], query: Object.fromEntries(u.searchParams), body });
    res.writeHead(out.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(out.body));
  }
  let p = u.pathname === '/' ? '/desktop.html' : u.pathname; // no index page: the root opens the desktop simulation
  if (!extname(p)) p += '.html'; // same clean URLs as vercel.json
  p = normalize(p).replace(/\\/g, '/');
  if (!isPublic(p)) { res.writeHead(404); return res.end('Not found'); }
  try {
    const data = await readFile(join(ROOT, p));
    res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(PORT, () => console.log(`Truthlens on http://localhost:${PORT}  (storage: ${kind})`));
