// Tab presence: while the visitor is on another tab, the favicon flips
// between the portrait and the red B mark and the title calls them back.
// Nothing on the page itself changes. Background tabs throttle timers to
// about once a second, which is exactly the flip rate we want anyway.

const FACE = '/public/icons/favicon-32.png';
const MARK = '/public/favicon.svg';
const AWAY = ['Come back ↩ — BARATH', '◉ Still rolling… — BARATH'];
const BACK = 'Welcome back — BARATH';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const icons = [...document.querySelectorAll('link[rel="icon"]')];
const orig = icons.map((l) => [l.href, l.type]);
let title = document.title;
let timer = 0;
let restore = 0;
let tick = 0;
let isAway = false;

function setIcon(href, type) {
  for (const l of icons) { l.href = href; l.type = type; }
}

function away() {
  clearTimeout(restore);
  if (!document.title.startsWith('Welcome back')) title = document.title;
  isAway = true;
  tick = 0;
  document.title = AWAY[0];
  if (still) return;
  clearInterval(timer);
  timer = setInterval(() => {
    tick++;
    document.title = AWAY[(tick >> 1) % AWAY.length];
    const face = tick % 2 === 0;
    setIcon(face ? FACE : MARK, face ? 'image/png' : 'image/svg+xml');
  }, 1000);
}

function back() {
  if (!isAway) return;
  isAway = false;
  clearInterval(timer);
  icons.forEach((l, i) => { [l.href, l.type] = orig[i]; });
  document.title = BACK;
  restore = setTimeout(() => { document.title = title; }, 1600);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) away();
  else back();
});
