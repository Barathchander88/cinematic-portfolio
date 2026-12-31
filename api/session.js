// GET /api/session - is the admin set up, and who is signed in?

import { REPO, BRANCH, handle, json, missing, session } from './_lib.js';

export const GET = handle(async (request) => {
  const gaps = missing();
  if (gaps.length) return json({ configured: false, missing: gaps });
  const s = session(request);
  return json({ configured: true, login: s ? s.login : null, repo: REPO(), branch: BRANCH() }, s ? 200 : 401);
});
