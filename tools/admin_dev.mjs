// Local server for trying the admin: serves the site and runs api/*.js the
// way Vercel does (Web Request in, Response out).
//
//   GITHUB_CLIENT_ID=... GITHUB_CLIENT_SECRET=... GITHUB_TOKEN=... \
//   SESSION_SECRET=$(openssl rand -hex 32) node tools/admin_dev.mjs 5180
//
// then open http://localhost:5180/admin/. The OAuth App's callback must be
// http://localhost:5180/api/auth/callback for a local sign-in to work.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const API = path.join(ROOT, 'api');
const PORT = Number(process.argv[2] || 5180);
process.env.SITE_URL ||= `http://localhost:${PORT}`;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.webmanifest': 'application/manifest+json',
};
// the response headers vercel.json sets, so local runs get the same CSP
const RULES = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).headers
  .map((r) => ({ re: new RegExp(`^${r.source}$`), headers: r.headers }));
const vercelHeaders = (res, pathname) => {
  for (const r of RULES) if (r.re.test(pathname)) for (const { key, value } of r.headers) res.setHeader(key, value);
};
const HOP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'host']);

const read = (req) => new Promise((ok, no) => {
  const parts = [];
  req.on('data', (c) => parts.push(c));
  req.on('end', () => ok(Buffer.concat(parts)));
  req.on('error', no);
});

async function api(req, res, pathname) {
  const file = path.join(API, `${pathname.slice('/api/'.length)}.js`);
  if (!file.startsWith(API + path.sep) || path.basename(file).startsWith('_') || !fs.existsSync(file)) {
    res.writeHead(404, { 'content-type': 'application/json' }).end('{"error":"not found"}');
    return;
  }
  const mod = await import(pathToFileURL(file).href);
  const fn = mod[req.method];
  if (!fn) {
    res.writeHead(405).end();
    return;
  }
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (!HOP.has(k)) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await read(req);
  const r = await fn(new Request(`${process.env.SITE_URL}${req.url}`, { method: req.method, headers, body }));
  r.headers.forEach((v, k) => { if (k !== 'set-cookie') res.setHeader(k, v); });
  const cookies = r.headers.getSetCookie();
  if (cookies.length) res.setHeader('set-cookie', cookies);
  res.statusCode = r.status;
  res.end(Buffer.from(await r.arrayBuffer()));
}

function file(res, pathname) {
  let p = path.join(ROOT, decodeURIComponent(pathname));
  if (!p.startsWith(ROOT)) p = ROOT;
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) {
    res.writeHead(404, { 'content-type': TYPES['.html'] }).end(fs.readFileSync(path.join(ROOT, '404.html')));
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(p).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}

http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  vercelHeaders(res, pathname);
  try {
    if (pathname.startsWith('/api/')) await api(req, res, pathname);
    else if (pathname === '/admin') res.writeHead(308, { location: '/admin/' }).end();
    else file(res, pathname);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
}).listen(PORT, () => console.log(`admin dev server: ${process.env.SITE_URL}/admin/`));
