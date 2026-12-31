// POST /api/auth/logout - forget the session cookie.

import { SESSION_COOKIE, clear, handle, json } from '../_lib.js';

export const POST = handle(async () => json({ ok: true }, 200, [clear(SESSION_COOKIE)]));
