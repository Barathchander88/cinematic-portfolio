// GET /api/auth/login - send the browser to GitHub to prove who it is.
// No scopes are asked for: the admin only needs your GitHub username.

import crypto from 'node:crypto';
import { CLIENT_ID, GH_WEB, SITE, STATE_COOKIE, cookie, missing, redirect, handle } from '../_lib.js';

export const GET = handle(async () => {
  if (missing().length) return redirect(`${SITE()}/admin/?error=not-configured`);
  const state = crypto.randomBytes(24).toString('base64url');
  const to = new URL(`${GH_WEB()}/login/oauth/authorize`);
  to.searchParams.set('client_id', CLIENT_ID());
  to.searchParams.set('redirect_uri', `${SITE()}/api/auth/callback`);
  to.searchParams.set('state', state);
  to.searchParams.set('allow_signup', 'false');
  // Lax, not Strict: GitHub's redirect back is a cross-site navigation
  return redirect(to.toString(), [cookie(STATE_COOKIE, state, { maxAge: 600, sameSite: 'Lax' })]);
});
