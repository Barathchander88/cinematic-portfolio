import fs from 'node:fs';

// Tell Bing (and the other IndexNow engines: Yandex, Seznam, Naver...) that
// the site changed, so they re-crawl it now instead of whenever they get to it.
// Run after a production deploy:   node tools/indexnow.mjs
//
// The key below is public by design: IndexNow proves ownership by fetching
// https://<site>/<key>.txt, which is committed at the repo root.

const SITE = 'https://barathchander.is-a.dev/';
const KEY = '2ca6b38e94f9808fbcee040ec5f495c5';
// every page in the sitemap, plus the plain-text profiles
const sitemap = fs.readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  .concat([`${SITE}llms.txt`, `${SITE}llms-full.txt`]);

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host: new URL(SITE).host,
    key: KEY,
    keyLocation: `${SITE}${KEY}.txt`,
    urlList: urls,
  }),
});
console.log(`indexnow: HTTP ${res.status} ${res.statusText} for ${urls.length} url(s)`);
if (res.status >= 300) process.exit(1);
