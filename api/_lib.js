// Shared helpers for the admin API (/api/*). The leading underscore keeps
// Vercel from turning this file into an endpoint.
//
// How the admin works:
//   - You sign in with GitHub (an OAuth App, identity only: no scopes, the
//     GitHub token is thrown away). Only ADMIN_LOGIN may sign in.
//   - The session is an HMAC-signed, HttpOnly cookie. Nothing is stored.
//   - Saving commits content/*.json (and any uploaded images) to the repo
//     with GITHUB_TOKEN, a fine-grained token limited to this one repository.
//   - Vercel builds every commit: tools/build_seo.mjs turns the content into
//     the film's data, the plain pages, the sitemap and llms.txt.
//
// Environment (Vercel -> Settings -> Environment Variables):
//   GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET   the OAuth App
//   GITHUB_TOKEN                             fine-grained, this repo, Contents: read & write
//   SESSION_SECRET                           32+ random characters (openssl rand -hex 32)
//   ADMIN_LOGIN     optional, default Barathchander88 (comma-separate several)
//   REPO, BRANCH    optional, default Barathchander88/cinematic-portfolio, main
//   SITE_URL        optional, default https://barathchander.is-a.dev
//   GITHUB_API, GITHUB_WEB   only for local testing against a fake GitHub

import crypto from 'node:crypto';

const env = (k, d = '') => (process.env[k] || '').trim() || d;

export const SITE = () => env('SITE_URL', 'https://barathchander.is-a.dev').replace(/\/+$/, '');
export const REPO = () => env('REPO', 'Barathchander88/cinematic-portfolio');
export const BRANCH = () => env('BRANCH', 'main');
export const GH_API = () => env('GITHUB_API', 'https://api.github.com');
export const GH_WEB = () => env('GITHUB_WEB', 'https://github.com');
export const CLIENT_ID = () => env('GITHUB_CLIENT_ID');
export const CLIENT_SECRET = () => env('GITHUB_CLIENT_SECRET');
const admins = () => env('ADMIN_LOGIN', 'Barathchander88').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
export const isAdmin = (login) => admins().includes(String(login || '').toLowerCase());

// the variables that must be set before the admin can work (names only)
export function missing() {
  const out = ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'GITHUB_TOKEN', 'SESSION_SECRET'].filter((k) => !env(k));
  if (env('SESSION_SECRET') && env('SESSION_SECRET').length < 32) out.push('SESSION_SECRET (32+ characters)');
  return out;
}

// ------------------------------------------------------------- responses --
const NO_STORE = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' };

export function json(data, status = 200, cookies = []) {
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', ...NO_STORE });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(JSON.stringify(data), { status, headers: h });
}

export function redirect(to, cookies = []) {
  const h = new Headers({ location: to, ...NO_STORE });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(null, { status: 302, headers: h });
}

// one handler wrapper: any thrown error becomes a JSON error the admin shows
export const handle = (fn) => async (request) => {
  try {
    return await fn(request);
  } catch (e) {
    if (!e.expose) console.error(e);
    return json({ error: e.expose ? e.message : 'Something went wrong on the server.', detail: e.expose ? undefined : String(e.message || e).slice(0, 300) }, e.status || 500);
  }
};

export function fail(status, message) {
  const e = new Error(message);
  e.status = status;
  e.expose = true;
  return e;
}

// --------------------------------------------------------------- cookies --
export const SESSION_COOKIE = '__Host-adm';
export const STATE_COOKIE = '__Host-adm_state';
const SESSION_HOURS = 8;

export function cookie(name, value, { maxAge, sameSite = 'Strict' } = {}) {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=${sameSite}${maxAge != null ? `; Max-Age=${maxAge}` : ''}`;
}
export const clear = (name) => cookie(name, '', { maxAge: 0 });

export function readCookie(request, name) {
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return '';
}

const mac = (data) => crypto.createHmac('sha256', env('SESSION_SECRET')).update(data).digest('base64url');
export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function newSession(login) {
  const data = Buffer.from(JSON.stringify({ login, exp: Date.now() + SESSION_HOURS * 3600e3 })).toString('base64url');
  return cookie(SESSION_COOKIE, `${data}.${mac(data)}`, { maxAge: SESSION_HOURS * 3600 });
}

export function session(request) {
  if (!env('SESSION_SECRET')) return null;
  const [data, sig] = readCookie(request, SESSION_COOKIE).split('.');
  if (!data || !sig || !safeEqual(sig, mac(data))) return null;
  try {
    const s = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    return s.exp > Date.now() && isAdmin(s.login) ? s : null;
  } catch {
    return null;
  }
}

// every content endpoint: configured, signed in, and - for writes - called by
// the admin page itself (same origin + a header a plain form cannot send)
export function guard(request, { write = false } = {}) {
  const gaps = missing();
  if (gaps.length) throw fail(503, `The admin is not set up yet. Missing: ${gaps.join(', ')}`);
  const s = session(request);
  if (!s) throw fail(401, 'Signed out. Sign in again.');
  if (write) {
    const origin = request.headers.get('origin') || '';
    if (origin !== SITE() || request.headers.get('x-requested-with') !== 'admin') throw fail(403, 'Refused: not sent by the admin page.');
  }
  return s;
}

export async function readBody(request, limit) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > limit) throw fail(413, 'Too large.');
  const text = await request.text();
  if (text.length > limit) throw fail(413, 'Too large.');
  try {
    return JSON.parse(text);
  } catch {
    throw fail(400, 'Bad JSON.');
  }
}

// ---------------------------------------------------------------- GitHub --
export async function gh(path, { method = 'GET', body, token = env('GITHUB_TOKEN') } = {}) {
  const r = await fetch(GH_API() + path, {
    method,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'x-github-api-version': '2022-11-28',
      'user-agent': 'portfolio-admin',
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok) {
    const e = fail(r.status === 401 || r.status === 403 ? 502 : r.status, `GitHub said ${r.status}${data?.message ? `: ${data.message}` : ''} (${method} ${path.split('?')[0]})`);
    e.github = r.status;
    throw e;
  }
  return data;
}

export const repoPath = (p) => `/repos/${REPO()}${p}`;

// git's own blob id, so the admin can track file versions without a refetch
export function blobSha(text) {
  const buf = Buffer.from(text, 'utf8');
  return crypto.createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
}
