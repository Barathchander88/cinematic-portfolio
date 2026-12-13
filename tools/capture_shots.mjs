// Captures project screenshots for the project sheet (src/scene4/sheet4.js):
// a real 1440x900 viewport in the system Chrome (throwaway profile, driven by
// playwright-core), three frames per site - the top, then two scrolls down -
// saved as public/projects/shots/<card>-<n>.jpg.
//
//   PW=<path to playwright-core> node tools/capture_shots.mjs [card ...]
//
// Local projects must already be running on the ports listed below.

import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
// PW=/path/to/node_modules/playwright-core when it isn't installed here
const { chromium } = require(process.env.PW || 'playwright-core');

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const OUT = path.join(ROOT, 'public', 'projects', 'shots');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export const TARGETS = {
  p01_timeless: 'http://localhost:5191/',
  p02_game: 'https://refixsystem.com/',
  p03_build: 'http://localhost:3001/',
  p04_driven: 'http://localhost:5193/',
  p06_sound: 'file://' + path.join(os.homedir(), 'Documents/index.html'),
  p07_food: 'https://jewel-dusky.vercel.app/',
  p09_space: 'https://laaraasourcingindia.vercel.app/',
  p11_cleaner: 'http://localhost:5194/',
  p13_learning: 'http://localhost:5195/',
  p14_aqua: 'http://localhost:5192/',
};

const only = process.argv.slice(2);
const cards = only.length ? only : Object.keys(TARGETS);
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1,
  colorScheme: 'dark', reducedMotion: 'no-preference',
});
for (const card of cards) {
  const page = await ctx.newPage();
  try {
    await page.goto(TARGETS[card], { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(2500);
    // dismiss promo / cookie popups so they don't cover the page
    await page.keyboard.press('Escape').catch(() => {});
    for (const sel of ['[aria-label*="close" i]', 'button:has-text("Maybe later")',
      'button:has-text("No thanks")', 'button:has-text("Accept")', 'button:has-text("Got it")']) {
      const b = page.locator(sel).first();
      if (await b.isVisible().catch(() => false)) {
        await b.click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(600);
      }
    }
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    const stops = [0, 0.33, 0.62].map((f) => Math.round(Math.max(0, total - 900) * f));
    const seen = new Set();
    let n = 0;
    for (const y of stops) {
      if (seen.has(y)) continue;
      seen.add(y);
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await page.waitForTimeout(1600);
      n += 1;
      await page.screenshot({ path: path.join(OUT, `${card}-${n}.jpg`), type: 'jpeg', quality: 86 });
    }
    console.log(card.padEnd(13), n, 'frame(s)', 'page', total, 'px');
  } catch (e) {
    console.log(card.padEnd(13), 'FAILED', e.message.split('\n')[0]);
  }
  await page.close();
}
await browser.close();
