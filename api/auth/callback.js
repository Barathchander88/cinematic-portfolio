// GET /api/auth/callback - GitHub sends the browser back here with a one-time
// code. We swap it for a token, ask GitHub whose it is, revoke the token, and
// sign the admin in if that account is ADMIN_LOGIN.

import {
  CLIENT_ID, CLIENT_SECRET, GH_API, GH_WEB, SITE, STATE_COOKIE,
  clear, handle, isAdmin, missing, newSession, readCookie, redirect, safeEqual,
} from '../_lib.js';

const back = (error) => redirect(`${SITE()}/admin/${error ? `?error=${error}` : ''}`, [clear(STATE_COOKIE)]);

export const GET = handle(async (request) => {
  if (missing().length) return back('not-configured');
  const q = new URL(request.url).searchParams;
  const state = readCookie(request, STATE_COOKIE);
  if (!state || !q.get('state') || !safeEqual(state, q.get('state'))) return back('expired');
  if (!q.get('code')) return back('denied');

  const r = await fetch(`${GH_WEB()}/login/oauth/access_token`, {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json', 'user-agent': 'portfolio-admin' },
    body: JSON.stringify({
      client_id: CLIENT_ID(), client_secret: CLIENT_SECRET(),
      code: q.get('code'), redirect_uri: `${SITE()}/api/auth/callback`,
    }),
  });
  const tok = await r.json().catch(() => ({}));
  if (!tok.access_token) return back('github');

  const u = await fetch(`${GH_API()}/user`, {
    headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${tok.access_token}`, 'user-agent': 'portfolio-admin' },
  });
  const user = await u.json().catch(() => ({}));

  // the token was only needed to learn the username: revoke it right away
  await fetch(`${GH_API()}/applications/${CLIENT_ID()}/token`, {
    method: 'DELETE',
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Basic ${Buffer.from(`${CLIENT_ID()}:${CLIENT_SECRET()}`).toString('base64')}`,
      'content-type': 'application/json',
      'user-agent': 'portfolio-admin',
    },
    body: JSON.stringify({ access_token: tok.access_token }),
  }).catch(() => {});

  if (!u.ok || !user.login) return back('github');
  if (!isAdmin(user.login)) return back('not-allowed');
  return redirect(`${SITE()}/admin/`, [clear(STATE_COOKIE), newSession(user.login)]);
});
