// GET /api/content - the three content files as they are on GitHub right now,
// with each file's version (blob sha) so a save can spot a clash.

import { BRANCH, guard, gh, handle, json, repoPath } from './_lib.js';
import { FILES } from './_content.js';

export const GET = handle(async (request) => {
  guard(request);
  const ref = await gh(repoPath(`/git/ref/heads/${BRANCH()}`));
  const head = ref.object.sha;
  const dir = await gh(repoPath(`/contents/content?ref=${head}`));
  const files = {};
  await Promise.all(Object.keys(FILES).map(async (path) => {
    const entry = (Array.isArray(dir) ? dir : []).find((e) => e.path === path);
    if (!entry) return;
    const blob = await gh(repoPath(`/git/blobs/${entry.sha}`));
    files[path] = { sha: entry.sha, data: JSON.parse(Buffer.from(blob.content, 'base64').toString('utf8')) };
  }));
  return json({ head, files });
});
