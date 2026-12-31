// The project sheet: what a card opens into. One dialog, built once, filled
// per project from projects4.js. Screenshots on the left (or on top, on
// phones), the story on the right: number, name, what it does, what I did,
// the stack, the links and, when the project has one, its whole case study.
// Esc / the close button / the backdrop close it; arrow keys and the footer
// step through every project in the admin's order (room and "More work").

const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// The case study, in the sheet's own type: problem and solution as prose,
// the pipeline as a numbered rail, then safeguards, verification and lessons.
// A link to the project's plain page (the shareable, search-indexed copy)
// closes it.
function studyHtml(p) {
  const st = p.study;
  const sec = (h, body) => (body ? `<section><h4>${esc(h)}</h4>${body}</section>` : '');
  const ul = (xs) => (xs && xs.length ? `<ul class="pj__checks">${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  const flow = st.flow && st.flow.length ? `<ol class="pj__flow">${st.flow.map(([step, d, lane]) =>
    `<li><b>${esc(step)}${lane ? ` <em>${esc(lane)}</em>` : ''}</b>${d ? `<span>${esc(d)}</span>` : ''}</li>`).join('')}</ol>` : '';
  return sec('The problem', st.problem && `<p>${esc(st.problem)}</p>`)
    + sec('The solution', st.solution && `<p>${esc(st.solution)}</p>`)
    + sec('How it works', flow)
    + sec('Engineering safeguards', ul(st.safeguards))
    + sec('Verification', ul(st.verified))
    + sec('Lessons learned', ul(st.lessons))
    + `<p class="pj__page"><a href="projects/${slug(p.name)}/">Open as a page <span aria-hidden="true">&#8599;</span></a></p>`;
}

// the project page's address, as tools/build_seo.mjs names it
const slug = (n) => n.toLowerCase().replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// a project's picture when it has no screenshots: its More-work cover, its
// room sprite, or the site's share image
export const artOf = (p) => p.cover || (p.slot ? `public/projects/${p.id}.webp` : 'public/og.jpg');

/**
 * list: every project, in order. triggers: [element, project id] pairs that
 * open the sheet on that project.
 */
export function initSheet(list, triggers) {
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
        <div class="pj__study" id="pjStudy"></div>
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
    const n = list.length;
    cur = (i + n) % n;
    const p = list[cur];
    const shots = (p.shots && p.shots.length) ? p.shots : [artOf(p)];

    $('pjNum').textContent = String(cur + 1).padStart(2, '0');
    $('pjKicker').textContent = p.name || '';
    $('pjTitle').textContent = p.title || p.name;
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
    // The note ("Private repository") stands in for the outside links, so it
    // shows whenever there are none, even when a case study link follows.
    if (!links.length && p.note) links.push(`<span class="pj__note">${esc(p.note)}</span>`);
    if (p.study) links.push(`<a href="#pjStudy" data-study>Case study <span aria-hidden="true">&darr;</span></a>`);
    $('pjLinks').innerHTML = links.join('');
    $('pjStudy').innerHTML = p.study ? studyHtml(p) : '';
    root.querySelector('.pj__text').scrollTop = 0;
    $('pjCount').textContent = `${String(cur + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
    root.setAttribute('aria-label', p.name || p.title || 'Project');

    const isCard = !(p.shots && p.shots.length);
    root.classList.toggle('is-cardart', isCard);
    setShot(shots[0], `${p.name || p.title} — ${isCard ? 'project artwork' : 'screenshot'}`);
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
    if (e.target.closest('[data-study]')) {
      e.preventDefault();
      $('pjStudy').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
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

  const at = new Map(list.map((p, i) => [p.id, i]));
  for (const [el, id] of triggers) {
    if (at.has(id)) el.addEventListener('click', () => open(at.get(id), el));
  }
  return { open, close };
}
