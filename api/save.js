// POST /api/save - commit the admin's changes to GitHub in one commit.
//
//   { files:   { "content/projects.json": {...}, ... }   only the changed ones
//     base:    { "content/projects.json": "<blob sha when loaded>", ... }
//     uploads: [ { path: "public/uploads/<id>/<name>.jpg", sha } ]
//     message: "what changed" }
//
// A file that changed on GitHub since the admin loaded it is a clash (409):
// nothing is written. Vercel then builds the commit and the site updates.

import { BRANCH, blobSha, fail, gh, guard, handle, json, readBody, repoPath } from './_lib.js';
import { FILES, UPLOAD_PATH, serialise } from './_content.js';

export const POST = handle(async (request) => {
  const who = guard(request, { write: true });
  const body = await readBody(request, 1024 * 1024);
  const files = body && typeof body.files === 'object' && body.files ? body.files : {};
  const base = body && typeof body.base === 'object' && body.base ? body.base : {};
  const uploads = Array.isArray(body?.uploads) ? body.uploads : [];
  const paths = Object.keys(files);
  if (!paths.length && !uploads.length) throw fail(400, 'Nothing to save.');
  if (uploads.length > 40) throw fail(400, 'Too many images in one save.');

  const tree = [];
  const out = {};
  for (const path of paths) {
    if (!FILES[path]) throw fail(400, `Not an editable file: ${path}`);
    FILES[path](files[path]);
    const text = serialise(files[path]);
    tree.push({ path, mode: '100644', type: 'blob', content: text });
    out[path] = blobSha(text);
  }
  for (const u of uploads) {
    if (!u || typeof u.path !== 'string' || !UPLOAD_PATH.test(u.path) || !/^[0-9a-f]{40}$/.test(String(u.sha))) {
      throw fail(400, 'Bad image in the save.');
    }
    tree.push({ path: u.path, mode: '100644', type: 'blob', sha: u.sha });
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const ref = await gh(repoPath(`/git/ref/heads/${BRANCH()}`));
    const head = ref.object.sha;
    if (paths.length) {
      const dir = await gh(repoPath(`/contents/content?ref=${head}`));
      for (const path of paths) {
        const now = (Array.isArray(dir) ? dir : []).find((e) => e.path === path)?.sha || null;
        if ((base[path] || null) !== now) {
          throw fail(409, `${path.replace('content/', '')} was changed somewhere else since you opened the admin. Reload to get the latest, then make your change again.`);
        }
      }
    }
    const parent = await gh(repoPath(`/git/commits/${head}`));
    const t = await gh(repoPath('/git/trees'), { method: 'POST', body: { base_tree: parent.tree.sha, tree } });
    const message = `${String(body.message || 'Update content').replace(/[\r\n]+/g, ' ').slice(0, 120)}\n\nSaved from the portfolio admin by ${who.login}.`;
    const c = await gh(repoPath('/git/commits'), { method: 'POST', body: { message, tree: t.sha, parents: [head] } });
    try {
      await gh(repoPath(`/git/refs/heads/${BRANCH()}`), { method: 'PATCH', body: { sha: c.sha, force: false } });
      return json({ commit: c.sha, files: out });
    } catch (e) {
      // someone pushed in between: go round once more on the new head
      if (e.github !== 422 || attempt) throw e;
    }
  }
  throw fail(409, 'The repository kept moving. Try again.');
});
