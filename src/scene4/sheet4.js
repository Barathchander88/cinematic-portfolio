// The project sheet: what a card opens into. One dialog, built once, filled
// per project from projects4.js. Screenshots on the left (or on top, on
// phones), the story on the right: number, name, what it does, what I did,
// the stack, and the links. Esc / the close button / the backdrop close it;
// arrow keys and the footer step through the projects in card order.

import { PROJECTS } from './projects4.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// the project page's address, as tools/build_seo.mjs names it
const slug = (n) => n.toLowerCase().replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function initSheet(cardEls, cards) {
  const root = document.createElement('div');
  root.className = 'pj';
  root.id = 'projectSheet';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'pjTitle');
  root.innerHTML = `
    <div class="pj__veil" data-close></div>
    <article class="pj__panel">
      <button class="pj__close" type="button" data-close aria-label="Close project">
        <span aria-hidden="true">Esc</span><i aria-hidden="true"></i>
      </button>
      <div class="pj__media">
        <figure class="pj__shot"><img id="pjShot" alt=""></figure>
        <div class="pj__thumbs" id="pjThumbs"></div>
      </div>
      <div class="pj__text">
        <p class="pj__num" id="pjNum"></p>
        <p class="pj__kicker" id="pjKicker"></p>
        <h3 class="pj__title" id="pjTitle"></h3>
        <p class="pj__line" id="pjLine"></p>
        <p class="pj__desc" id="pjDesc"></p>
        <dl class="pj__facts" id="pjFacts"></dl>
        <ul class="pj__stack" id="pjStack" aria-label="Built with"></ul>
        <p class="pj__links" id="pjLinks"></p>
      </div>
      <nav class="pj__nav" aria-label="More projects">
        <button type="button" data-step="-1"><span aria-hidden="true">&larr;</span> Prev</button>
        <span id="pjCount" aria-live="polite"></span>
        <button type="button" data-step="1">Next <span aria-hidden="true">&rarr;</span></button>
      </nav>
    </article>`;
  document.body.appendChild(root);

  const $ = (id) => root.querySelector('#' + id);
  const shot = $('pjShot');
  let cur = -1;
  let opener = null;

  function show(i) {
    const n = cards.length;
    cur = (i + n) % n;
    const c = cards[cur];
    const p = PROJECTS[c.id] || {};
    const shots = (p.shots && p.shots.length) ? p.shots
      : [`public/projects/${c.id}.webp`];

    $('pjNum').textContent = String(cur + 1).padStart(2, '0');
    $('pjKicker').textContent = p.name || '';
    $('pjTitle').textContent = c.title;
    $('pjLine').textContent = p.line || '';
    $('pjDesc').textContent = p.desc || '';
    $('pjFacts').innerHTML = (p.facts || [])
      .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    $('pjStack').innerHTML = (p.stack || [])
      .map((s) => `<li>${esc(s)}</li>`).join('');
    const links = [];
    if (p.live) links.push(`<a href="${esc(p.live)}" target="_blank" rel="noopener">Visit live site <span aria-hidden="true">&#8599;</span></a>`);
    if (p.repo) links.push(`<a href="${esc(p.repo)}" target="_blank" rel="noopener">Source on GitHub <span aria-hidden="true">&#8599;</span></a>`);
    if (p.proof) links.push(`<a href="${esc(p.proof.url)}" target="_blank" rel="noopener">${esc(p.proof.label)} <span aria-hidden="true">&#8599;</span></a>`);
    if (p.study) links.push(`<a href="projects/${slug(p.name)}/">Read the case study <span aria-hidden="true">&rarr;</span></a>`);
    if (!links.length && p.note) links.push(`<span class="pj__note">${esc(p.note)}</span>`);
    $('pjLinks').innerHTML = links.join('');
    $('pjCount').textContent = `${String(cur + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;

    const isCard = !(p.shots && p.shots.length);
    root.classList.toggle('is-cardart', isCard);
    setShot(shots[0], `${p.name || c.title} — screenshot`);
    const th = $('pjThumbs');
    th.innerHTML = shots.length > 1 ? shots.map((s, k) =>
      `<button type="button" data-shot="${k}" class="${k ? '' : 'is-on'}" aria-label="Screenshot ${k + 1}">`
      + `<img src="${esc(s)}" alt="" loading="lazy"></button>`).join('') : '';
    th.onclick = (e) => {
      const b = e.target.closest('[data-shot]');
      if (!b) return;
      th.querySelectorAll('button').forEach((x) => x.classList.toggle('is-on', x === b));
      setShot(shots[+b.dataset.shot], shot.alt);
    };
  }

  function setShot(src, alt) {
    shot.classList.remove('is-in');
    shot.onload = () => requestAnimationFrame(() => shot.classList.add('is-in'));
    shot.alt = alt;
    shot.src = src;
    if (shot.complete) requestAnimationFrame(() => shot.classList.add('is-in'));
  }

  function open(i, from) {
    opener = from || document.activeElement;
    show(i);
    root.hidden = false;
    document.documentElement.classList.add('pj-open');
    requestAnimationFrame(() => {
      root.classList.add('is-open');
      root.querySelector('.pj__close').focus({ preventScroll: true });
    });
  }

  function close() {
    if (root.hidden) return;
    root.classList.remove('is-open');
    document.documentElement.classList.remove('pj-open');
    setTimeout(() => { root.hidden = true; }, 420);
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) close();
    const st = e.target.closest('[data-step]');
    if (st) show(cur + Number(st.dataset.step));
  });
  document.addEventListener('keydown', (e) => {
    if (root.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') show(cur + 1);
    else if (e.key === 'ArrowLeft') show(cur - 1);
    else if (e.key === 'Tab') {
      // keep focus inside the dialog
      const f = [...root.querySelectorAll('button, a[href]')].filter((x) => x.offsetParent);
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  cardEls.forEach((el, i) => el.addEventListener('click', () => open(i, el)));
  return { open, close };
}
