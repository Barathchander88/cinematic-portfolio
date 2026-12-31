// POST /api/upload {path, data} - store one image (base64) as a git blob.
// The image joins the site when the next save commits it.

import { fail, gh, guard, handle, json, readBody, repoPath } from './_lib.js';
import { UPLOAD_PATH } from './_content.js';

const MAX = 3 * 1024 * 1024;
const MAGIC = {
  jpg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  webp: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
};

export const POST = handle(async (request) => {
  guard(request, { write: true });
  const { path, data } = await readBody(request, Math.ceil(MAX * 1.4) + 1024);
  if (typeof path !== 'string' || !UPLOAD_PATH.test(path)) throw fail(422, 'Bad image name.');
  if (typeof data !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(data)) throw fail(422, 'Bad image data.');
  const bytes = Buffer.from(data, 'base64');
  if (!bytes.length || bytes.length > MAX) throw fail(413, 'Images must be under 3 MB.');
  if (!MAGIC[path.split('.').pop()](bytes)) throw fail(422, 'That file is not the image type its name says.');
  const blob = await gh(repoPath('/git/blobs'), { method: 'POST', body: { content: data, encoding: 'base64' } });
  return json({ path, sha: blob.sha, bytes: bytes.length });
});
