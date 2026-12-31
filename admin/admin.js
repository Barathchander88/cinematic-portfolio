// Portfolio admin: edit content/*.json, then publish. Publishing commits to
// GitHub through /api/save; Vercel rebuilds the site from that commit and
// every place the content appears (the film, the popups, the More work row,
// /projects/, /about/, the sitemap, llms.txt) picks it up. See api/_lib.js.
//
// All page text is set with textContent, never innerHTML.

import { CARDS } from '/src/scene4/layout4.js';

const SLOTS = new Set(CARDS.map((c) => c.id));
const FILES = { projects: 'content/projects.json', profile: 'content/profile.json', timeline: 'content/timeline.json' };
const TABS = [
  ['projects', 'Projects', ['projects']],
  ['profile', 'Profile & links', ['profile']],
  ['career', 'Experience & education', ['profile']],
  ['timeline', 'Timeline', ['timeline']],
  ['certs', 'Certificates & tools', ['profile']],
];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const state = {
  files: {},   // what is being edited
  saved: {},   // JSON text of the last published version (for discard / dirty checks)
  base: {},    // blob sha per path, as loaded: the server refuses a save over a newer file
  uploads: [], // images uploaded this session: { path, sha }
  blobs: {},   // path -> local preview URL until the site has the image
  tab: 'projects',
  sel: null,
  busy: false,
};

// ------------------------------------------------------------------ dom --
const PROPS = new Set(['value', 'checked', 'disabled', 'hidden', 'type', 'rows', 'min', 'max']);
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (PROPS.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
  return el;
}
const $ = (id) => document.getElementById(id);
const app = $('app');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const src = (path) => state.blobs[path] || `/${path}`;
const slug = (name) => name.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ------------------------------------------------------------------ api --
async function api(path, body) {
  const r = await fetch(`/api/${path}`, {
    method: body ? 'POST' : 'GET',
    credentials: 'same-origin',
    headers: { 'x-requested-with': 'admin', ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(data.error || `The server answered ${r.status}.`);
    e.status = r.status;
    throw e;
  }
  return data;
}

// --------------------------------------------------------- dirty state --
// empty text, empty lists and empty groups are dropped before comparing or
// saving, so clearing a field you never filled is not a change
function clean(v) {
  if (v == null) return undefined;
  if (Array.isArray(v)) {
    const a = v.map(clean).filter((x) => x !== undefined);
    return a.length ? a : undefined;
  }
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) {
      const c = clean(x);
      if (c !== undefined) o[k] = c;
    }
    return Object.keys(o).length ? o : undefined;
  }
  if (typeof v === 'string') return v.trim() ? v.trim() : undefined;
  return v;
}
const same = (a, b) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));
const dirty = () => Object.keys(FILES).filter((k) => !same(state.files[k], JSON.parse(state.saved[k])));

// changed(): an edit happened. paint(): refresh buttons and dots, but leave
// an error, a build in progress or a "live" message in place until the next edit
let barTimer = 0;
let edited = false;
function paint() {
  cancelAnimationFrame(barTimer);
  barTimer = requestAnimationFrame(paintBar);
}
function changed() {
  edited = true;
  paint();
}

function bar(text, tone = '') {
  const el = $('barState');
  el.replaceChildren(...[text].flat());
  el.className = `bar__state${tone ? ` is-${tone}` : ''}`;
}

function paintBar() {
  if (state.busy) return;
  const d = dirty();
  $('publish').disabled = !d.length;
  $('discard').disabled = !d.length;
  document.querySelectorAll('.nav__tab').forEach((b) => {
    const files = TABS.find((t) => t[0] === b.dataset.tab)[2];
    b.classList.toggle('is-dirty', files.some((f) => d.includes(f)));
  });
  const sticky = /is-(err|busy|ok)/.test($('barState').className) && !edited;
  edited = false;
  if (sticky) return;
  const names = { projects: 'Projects', profile: 'Profile', timeline: 'Timeline' };
  if (d.length) bar(`Unsaved changes: ${d.map((k) => names[k]).join(', ')}`, 'dirty');
  else bar('Everything is published.');
}

// --------------------------------------------------------------- fields --
// every field writes straight into the content object it was given
function field(obj, key, label, o = {}) {
  const value = obj[key] ?? '';
  const attrs = {
    value: o.num ? String(value) : value,
    disabled: o.disabled,
    placeholder: o.placeholder,
    maxlength: o.max,
    type: o.area ? undefined : (o.type || 'text'),
    rows: o.area ? (o.rows || 3) : undefined,
    oninput: (e) => {
      const v = e.target.value;
      obj[key] = o.num ? (v === '' ? '' : Number(v)) : v;
      o.onInput?.(v);
      changed();
    },
  };
  const input = h(o.area ? 'textarea' : 'input', attrs);
  const el = wrap(label, input, o.hint, { wide: o.wide, need: o.need });
  el.input = input;
  return el;
}

// label + control + hint; the hint is announced as the field's description
let uid = 0;
function wrap(label, control, hint, { wide = false, need = false } = {}) {
  const id = `f${++uid}`;
  control.id = id;
  if (need) control.required = true;
  const help = hint ? h('small', { class: 'f__hint', id: `${id}h` }, hint) : '';
  if (help) control.setAttribute('aria-describedby', help.id);
  return h('div', { class: `f${wide ? ' f--wide' : ''}` },
    h('label', { class: 'f__label', for: id }, label, need ? h('em', { 'aria-hidden': 'true' }, ' *') : ''),
    control, help);
}

// a list of short words, typed as "a, b, c"
function tags(obj, key, label, o = {}) {
  const input = h(o.area ? 'textarea' : 'input', {
    value: (obj[key] || []).join(', '),
    rows: o.area ? 3 : undefined,
    placeholder: o.placeholder,
    oninput: (e) => { obj[key] = e.target.value.split(',').map((s) => s.trim()).filter(Boolean); changed(); },
  });
  return wrap(label, input, o.hint || 'Separate with commas.', { wide: o.wide });
}

// a list of sentences, one per line
function lines(obj, key, label, hint) {
  return wrap(label, h('textarea', {
    rows: 4,
    value: (obj[key] || []).join('\n'),
    oninput: (e) => { obj[key] = e.target.value.split('\n').map((s) => s.trim()).filter(Boolean); changed(); },
  }), hint || 'One per line.', { wide: true });
}

const sec = (title, ...kids) => h('section', { class: 'sec' }, h('h3', {}, title), ...kids);
const grid = (...kids) => h('div', { class: 'grid' }, ...kids);
const icon = (label, text, onclick, disabled) => h('button', { type: 'button', class: 'icon-btn', 'aria-label': label, title: label, onclick, disabled }, text);

// rows you can add, move and remove; `item` draws one row's fields
function repeater(obj, key, { label, add, make, item, hint }) {
  const box = h('div', { class: 'rep' });
  const draw = () => {
    const arr = Array.isArray(obj[key]) ? obj[key] : (obj[key] = []);
    const move = (i, d) => { [arr[i], arr[i + d]] = [arr[i + d], arr[i]]; changed(); draw(); };
    box.replaceChildren(
      label ? h('p', { class: 'rep__label' }, label) : '',
      hint ? h('small', { class: 'f__hint' }, hint) : '',
      ...arr.map((it, i) => h('div', { class: 'rep__item' },
        h('div', { class: 'rep__body' }, item(it, i, arr)),
        h('div', { class: 'rep__tools' },
          icon('Move up', '↑', () => move(i, -1), i === 0),
          icon('Move down', '↓', () => move(i, 1), i === arr.length - 1),
          icon('Remove', '×', () => { arr.splice(i, 1); changed(); draw(); })))),
      h('button', { type: 'button', class: 'btn btn--small', onclick: () => { arr.push(make()); changed(); draw(); box.querySelector('.rep__item:last-of-type input, .rep__item:last-of-type textarea')?.focus(); } }, `+ ${add}`));
  };
  draw();
  return box;
}

// ---------------------------------------------------------------- images --
async function toJpeg(file, max = 1600) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = h('canvas', { width: Math.round(bmp.width * s), height: Math.round(bmp.height * s) });
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not read that image.'))), 'image/jpeg', 0.86));
}
const b64 = (blob) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1]);
  r.onerror = () => rej(new Error('Could not read that image.'));
  r.readAsDataURL(blob);
});

async function upload(file, folder) {
  if (!/^image\//.test(file.type)) throw new Error('Pick an image file.');
  const jpg = await toJpeg(file);
  const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const path = `public/uploads/${folder.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 40)}/${name}.jpg`;
  const r = await api('upload', { path, data: await b64(jpg) });
  state.uploads.push({ path, sha: r.sha });
  state.blobs[path] = URL.createObjectURL(jpg);
  return path;
}

// one image slot: preview, upload / replace, remove
function imageField({ label, folder, get, set, empty = 'No image', hint, wide }) {
  const el = h('div', { class: `img${wide ? ' f--wide' : ''}` });
  const draw = (note = '', tone = '') => {
    const v = get();
    const file = h('input', {
      type: 'file', accept: 'image/*', class: 'sr',
      onchange: async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        draw('Uploading…');
        try {
          set(await upload(f, folder));
          changed();
          draw();
        } catch (err) {
          draw(err.message, 'err');
        }
      },
    });
    el.replaceChildren(
      label ? h('span', { class: 'f__label' }, label) : '',
      h('div', { class: 'img__box' }, v ? h('img', { src: src(v), alt: '' }) : h('span', { class: 'img__empty' }, empty)),
      h('div', { class: 'img__tools' },
        h('label', { class: 'btn btn--small' }, v ? 'Replace' : 'Upload', file),
        v ? h('button', { type: 'button', class: 'btn btn--small btn--quiet', onclick: () => { set(''); changed(); draw(); } }, 'Remove') : ''),
      note ? h('small', { class: `f__hint${tone ? ` is-${tone}` : ''}` }, note) : '',
      hint ? h('small', { class: 'f__hint' }, hint) : '');
  };
  draw();
  return el;
}

// ---------------------------------------------------------------- dates --
const month = (m) => (/^\d{4}-\d{2}$/.test(m || '') ? `${MON[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}` : '');
const range = (a, b, open) => (month(a) ? `${month(a)} – ${b ? month(b) : (open ? 'present' : '')}`.replace(/ – $/, '') : '');

function job(o, { current = false } = {}) {
  const label = field(o, 'label', 'Shown as', { hint: 'Filled in from the dates; edit if you like.' });
  const relabel = () => { o.label = range(o.start, current ? '' : o.end, current); label.input.value = o.label; };
  return grid(
    field(o, 'org', 'Organisation', { need: true }),
    field(o, 'role', 'Role', { need: true }),
    field(o, 'type', 'Type', { placeholder: 'Full-time, Internship…' }),
    field(o, 'where', 'Where', { placeholder: 'City, State, on-site' }),
    field(o, 'start', 'Start', { type: 'month', onInput: relabel }),
    current ? '' : field(o, 'end', 'End', { type: 'month', onInput: relabel }),
    label,
    tags(o, 'skills', 'Skills', { wide: true }));
}

// A place. Each box shows only where the site uses it: the country name goes
// into sentences, the two-letter code into search data.
function place(obj, key, title, { name = true, code = true } = {}) {
  const p = obj[key] && typeof obj[key] === 'object' ? obj[key] : (obj[key] = {});
  return sec(title, grid(
    field(p, 'city', 'City'),
    field(p, 'region', 'State / region'),
    name ? field(p, 'countryName', 'Country') : '',
    code ? field(p, 'country', 'Country code', { placeholder: 'IN', max: 2 }) : ''));
}

// ------------------------------------------------------------- projects --
function projectsPanel() {
  const P = state.files.projects.projects;
  if (!P.some((p) => p.id === state.sel)) state.sel = P[0]?.id || null;
  const list = h('ol', { class: 'plist', 'aria-label': 'Projects' });
  const editor = h('div', { class: 'peditor' });

  const thumb = (p) => p.cover || (SLOTS.has(p.id) ? `public/projects/${p.id}.webp` : (p.shots || [])[0]);
  const drawList = () => list.replaceChildren(...P.map((p, i) => {
    const t = thumb(p);
    return h('li', { class: 'pitem' },
      h('button', {
        type: 'button', class: 'pitem__main', 'aria-current': p.id === state.sel ? 'true' : 'false',
        onclick: () => { state.sel = p.id; drawList(); drawEditor(); editor.scrollIntoView({ block: 'start', behavior: 'smooth' }); },
      },
      t ? h('img', { class: 'pitem__thumb', src: src(t), alt: '' }) : h('span', { class: 'pitem__thumb' }),
      h('span', { class: 'pitem__text' },
        h('span', { class: 'pitem__name' }, h('span', { class: 'pitem__num' }, String(i + 1).padStart(2, '0')), p.name || 'Untitled'),
        h('span', { class: 'pitem__badges' },
          h('span', { class: `badge${SLOTS.has(p.id) ? ' badge--room' : ''}` }, SLOTS.has(p.id) ? 'Room card' : 'More work'),
          p.hidden ? h('span', { class: 'badge badge--hidden' }, 'Hidden') : ''))),
      h('span', { class: 'pitem__tools' },
        icon(`Move ${p.name} up`, '↑', () => { [P[i - 1], P[i]] = [P[i], P[i - 1]]; changed(); drawList(); }, i === 0),
        icon(`Move ${p.name} down`, '↓', () => { [P[i + 1], P[i]] = [P[i], P[i + 1]]; changed(); drawList(); }, i === P.length - 1)));
  }));

  const drawEditor = () => {
    const p = P.find((x) => x.id === state.sel);
    if (!p) { editor.replaceChildren(h('p', { class: 'empty' }, 'No projects yet. Add one.')); return; }
    const slotted = SLOTS.has(p.id);
    p.study = p.study && typeof p.study === 'object' ? p.study : {};
    p.proof = p.proof && typeof p.proof === 'object' ? p.proof : {};
    const st = p.study;
    let armed = 0;
    const del = h('button', {
      type: 'button', class: 'btn btn--small btn--danger',
      onclick: (e) => {
        if (!armed) {
          armed = setTimeout(() => { armed = 0; e.target.textContent = 'Delete'; }, 4000);
          e.target.textContent = 'Click again to delete';
          return;
        }
        clearTimeout(armed);
        P.splice(P.indexOf(p), 1);
        state.sel = P[0]?.id || null;
        changed(); drawList(); drawEditor();
      },
    }, 'Delete');

    editor.replaceChildren(
      h('div', { class: 'phead' },
        h('div', {},
          h('p', { class: 'panel__over' }, slotted ? 'Room card' : 'More work'),
          h('h2', { class: 'phead__title' }, p.name || 'Untitled')),
        h('div', { class: 'phead__tools' },
          h('button', { type: 'button', class: 'btn btn--small', 'aria-pressed': p.hidden ? 'true' : 'false', onclick: () => { p.hidden = !p.hidden; changed(); drawList(); drawEditor(); } }, p.hidden ? 'Show on site' : 'Hide from site'),
          del)),
      h('p', { class: 'note' }, slotted
        ? 'This project has a card in the 3D room. The card art (with its title painted in) stays as it is; everything below updates the popup, the case study, its page and search data.'
        : 'Shown in the More work row under the room, in the popup, on /projects/ and in search data.',
      p.name && !p.hidden ? [' ', h('a', { href: `/projects/${slug(p.name)}/`, target: '_blank', rel: 'noopener' }, 'Open its page ↗')] : ''),

      sec('Basics', grid(
        field(p, 'name', 'Project name', { need: true, max: 120, onInput: (v) => { editor.querySelector('.phead__title').textContent = v || 'Untitled'; drawList(); } }),
        field(p, 'title', 'Card title', slotted
          ? { disabled: true, hint: 'Painted into the room card art, so it stays as it is.' }
          : { max: 80, placeholder: 'Short and punchy, e.g. "News That Posts Itself"', hint: 'The big words on the card. Leave empty to use the project name.' }),
        field(p, 'line', 'One-liner', { wide: true, max: 240, hint: 'One sentence under the title.' }),
        field(p, 'desc', 'Description', { wide: true, area: true, rows: 4, max: 1500 }))),

      sec('Links', grid(
        field(p, 'live', 'Live site', { type: 'url', placeholder: 'https://…' }),
        field(p, 'repo', 'Source code', { type: 'url', placeholder: 'https://github.com/…' }),
        field(p.proof, 'url', 'Proof link', { type: 'url', placeholder: 'https://… (a live post, a demo)' }),
        field(p.proof, 'label', 'Proof button text', { placeholder: 'View live post' }),
        field(p.proof, 'date', 'Proof date', { type: 'date' }),
        field(p, 'note', 'Note when there is no link', { placeholder: 'Private repository', max: 120 }))),

      sec('Facts', repeater(p, 'facts', {
        add: 'Add a fact', make: () => ({ label: '', value: '' }),
        hint: 'Short label and value pairs, e.g. Role → Full-stack developer.',
        item: (f) => grid(field(f, 'label', 'Label', { max: 40 }), field(f, 'value', 'Value', { max: 200 })),
      }), tags(p, 'stack', 'Stack', { wide: true, placeholder: 'React, Node.js, Supabase' })),

      sec('Images',
        h('div', { class: 'imgs' },
          imageField({
            label: 'Cover', folder: p.id, get: () => p.cover, set: (v) => { p.cover = v; drawList(); },
            empty: slotted ? 'Using the room card art' : 'No cover yet',
            hint: slotted ? 'Optional: replaces the card art in the popup.' : 'The picture on its More work card and in the popup. Landscape, 16:10 works best.',
          })),
        repeater(p, 'shots', {
          label: 'Screenshots', add: 'Add a screenshot', make: () => '',
          hint: 'Shown as thumbnails in the popup and on the project page.',
          item: (_, i, arr) => imageField({ folder: p.id, get: () => arr[i], set: (v) => { arr[i] = v; } }),
        })),

      sec('Case study',
        h('p', { class: 'f__hint' }, 'Optional. When filled in, the popup shows the full story and the project page gets a case study.'),
        grid(
          field(st, 'problem', 'The problem', { wide: true, area: true, rows: 4 }),
          field(st, 'solution', 'The solution', { wide: true, area: true, rows: 4 })),
        repeater(st, 'flow', {
          label: 'How it works', add: 'Add a step', make: () => ({ step: '', detail: '', lane: '' }),
          item: (f) => grid(field(f, 'step', 'Step', { max: 80 }), field(f, 'detail', 'Detail', { max: 200 }), field(f, 'lane', 'Where it runs', { max: 40, placeholder: 'GitHub, OpenAI…' })),
        }),
        grid(
          lines(st, 'safeguards', 'Safeguards'),
          lines(st, 'verified', 'Verified'),
          lines(st, 'lessons', 'Lessons', 'One per line. Start with a short phrase and a colon to make it bold, e.g. "Fail closed: …"'))));
  };

  const add = () => {
    const n = Math.max(0, ...P.map((p) => Number((p.id.match(/^p(\d+)/) || [])[1] || 0))) + 1;
    const p = {
      id: `p${String(n).padStart(2, '0')}_${Math.random().toString(36).slice(2, 6)}`,
      name: 'New project', title: '', line: '', desc: '', facts: [], stack: [],
      live: '', repo: '', note: '', cover: '', shots: [], hidden: false,
    };
    P.push(p);
    state.sel = p.id;
    changed(); drawList(); drawEditor();
    editor.querySelector('input')?.select();
  };

  drawList();
  drawEditor();
  return h('div', {},
    head('Projects', 'Your work', 'Add, edit, reorder or hide projects. Order sets the popup sequence, the More work row and /projects/. New projects appear in the More work row under the room.'),
    h('div', { class: 'pp' },
      h('div', { class: 'pside' }, h('button', { type: 'button', class: 'btn btn--ink btn--block', onclick: add }, '+ Add project'), list),
      editor));
}

// --------------------------------------------------------------- profile --
function profilePanel() {
  const d = state.files.profile;
  d.links = d.links && typeof d.links === 'object' ? d.links : {};
  return h('div', {},
    head('Profile', 'You', 'Your name and summary feed the About page, search results, AI answers and llms.txt.'),
    sec('About you', grid(
      field(d, 'name', 'Name', { need: true }),
      field(d, 'jobTitle', 'Job title', { placeholder: 'AI Engineer' }),
      field(d, 'email', 'Email', { need: true, type: 'email', hint: 'Shown as the contact link at the end of the film.' }),
      tags(d, 'alternateName', 'Other names people search', { placeholder: 'Barath Chander, Barath' }),
      field(d, 'summary', 'Summary', { wide: true, area: true, rows: 3, need: true, max: 600, hint: 'One or two sentences. Used as the bio across the site and in search.' }))),
    place(d, 'based', 'Based in'),
    place(d, 'hometown', 'Hometown', { code: false }),
    sec('Links', grid(
      field(d.links, 'github', 'GitHub', { type: 'url' }),
      field(d.links, 'linkedin', 'LinkedIn', { type: 'url' }),
      field(d.links, 'instagram', 'Instagram', { type: 'url' })),
    repeater(d.links, 'other', {
      label: 'Other profiles', add: 'Add a link', make: () => ({ label: '', url: '' }),
      hint: 'Peerlist, dev.to, X… They join your search profile (sameAs) and the contact links.',
      item: (o) => grid(field(o, 'label', 'Name', { placeholder: 'Peerlist' }), field(o, 'url', 'Link', { type: 'url' })),
    })));
}

function careerPanel() {
  const d = state.files.profile;
  d.current = d.current && typeof d.current === 'object' ? d.current : {};
  d.education = d.education && typeof d.education === 'object' ? d.education : {};
  const ed = d.education;
  const edLabel = field(ed, 'label', 'Shown as');
  const relabel = () => { ed.label = range(ed.start, ed.end); ed.year = (ed.end || '').slice(0, 4); edLabel.input.value = ed.label; };
  return h('div', {},
    head('Career', 'Experience & education', 'Feeds the About page, your search profile and AI answers. The film\'s timeline is edited under Timeline.'),
    sec('Current job', h('p', { class: 'f__hint' }, 'Leave Organisation and Role empty if you are between jobs.'), job(d.current, { current: true })),
    sec('Earlier experience', repeater(d, 'experience', {
      add: 'Add a role', make: () => ({ org: '', role: '', type: '', where: '', start: '', end: '', label: '', skills: [] }),
      item: (e) => job(e),
    })),
    sec('Education', grid(
      field(ed, 'school', 'School'),
      field(ed, 'degree', 'Degree', { placeholder: 'Bachelor of Engineering (BE), …' }),
      field(ed, 'short', 'Short form', { placeholder: 'BE in Computer Science and Design' }),
      field(ed, 'grade', 'Grade'),
      field(ed, 'start', 'Start', { type: 'month', onInput: relabel }),
      field(ed, 'end', 'End', { type: 'month', onInput: relabel }),
      edLabel)),
    place(ed, 'place', 'Where you studied', { name: false }));
}

function timelinePanel() {
  const Y = state.files.timeline.years;
  return h('div', {},
    head('Timeline', 'Your years', 'The six stops on the film\'s timeline arc. Each has a year, a keyword, three short lines and a photo.'),
    h('div', { class: 'years' }, ...Y.map((y, i) => {
      y.lines = Array.isArray(y.lines) ? y.lines : [];
      const ln = (k) => field({ get v() { return y.lines[k] || ''; }, set v(x) { y.lines[k] = x; } }, 'v', `Line ${k + 1}`, { max: 40 });
      return sec(`Stop ${i + 1}`,
        grid(field(y, 'year', 'Year', { type: 'number', num: true }), field(y, 'key', 'Keyword', { max: 24 })),
        grid(ln(0), ln(1), ln(2)),
        imageField({ label: 'Photo', folder: 'timeline', get: () => y.image, set: (v) => { y.image = v; }, empty: 'No photo' }));
    })));
}

function certsPanel() {
  const d = state.files.profile;
  d.certifications = d.certifications && typeof d.certifications === 'object' ? d.certifications : {};
  const c = d.certifications;
  const label = field(c, 'label', 'Shown as');
  return h('div', {},
    head('Skills', 'Certificates & tools', 'Listed on the About page, in search data and in llms.txt. The tool logos inside the film are part of its artwork and stay as they are.'),
    sec('Certificates', grid(
      field(c, 'issuer', 'Issued by', { placeholder: 'Anthropic' }),
      field(c, 'date', 'Date', { type: 'month', onInput: () => { c.label = month(c.date); label.input.value = c.label; } }),
      label,
      field(c, 'about', 'What they cover', { wide: true, placeholder: 'the Claude API, Model Context Protocol, …', hint: 'Finishes the sentence "certificates covering …".' })),
    repeater(c, 'items', {
      label: 'Certificates', add: 'Add a certificate', make: () => ({ name: '', url: '' }),
      item: (it) => grid(field(it, 'name', 'Name'), field(it, 'url', 'Verify link', { type: 'url' })),
    })),
    sec('Tools', tags(d, 'tools', 'Tools you use', { wide: true, area: true })));
}

// ---------------------------------------------------------------- shell --
function head(over, title, sub) {
  return h('header', { class: 'panel__head' },
    h('p', { class: 'panel__over' }, over), h('h1', { class: 'panel__title' }, title), h('p', { class: 'panel__sub' }, sub));
}

const PANELS = { projects: projectsPanel, profile: profilePanel, career: careerPanel, timeline: timelinePanel, certs: certsPanel };

function renderTab() {
  const panel = $('panel');
  panel.replaceChildren(PANELS[state.tab]());
  document.querySelectorAll('.nav__tab').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === state.tab ? 'page' : 'false'));
  paint();
}

function renderShell() {
  app.className = 'app';
  app.replaceChildren(
    h('nav', { class: 'nav', 'aria-label': 'Sections' }, ...TABS.map(([id, label]) => h('button', {
      type: 'button', class: 'nav__tab', 'data-tab': id,
      onclick: () => { state.tab = id; renderTab(); window.scrollTo(0, 0); },
    }, label))),
    h('div', { class: 'panel', id: 'panel' }));
  $('bar').hidden = false;
  renderTab();
}

// --------------------------------------------------------------- publish --
function message(keys) {
  const bits = [];
  if (keys.includes('projects')) {
    const before = JSON.parse(state.saved.projects).projects;
    const after = state.files.projects.projects;
    const b = new Map(before.map((p) => [p.id, p]));
    const a = new Set(after.map((p) => p.id));
    const added = after.filter((p) => !b.has(p.id)).map((p) => p.name);
    const removed = before.filter((p) => !a.has(p.id)).map((p) => p.name);
    const edited = after.filter((p) => b.has(p.id) && !same(p, b.get(p.id))).map((p) => p.name);
    if (added.length) bits.push(`add ${added.join(', ')}`);
    if (removed.length) bits.push(`remove ${removed.join(', ')}`);
    if (edited.length) bits.push(`edit ${edited.join(', ')}`);
    if (!bits.length) bits.push('reorder projects');
  }
  if (keys.includes('profile')) bits.push('update profile');
  if (keys.includes('timeline')) bits.push('update timeline');
  const m = `Admin: ${bits.join('; ')}`;
  return m.length > 110 ? `${m.slice(0, 107)}…` : m;
}

async function publish() {
  const keys = dirty();
  if (!keys.length || state.busy) return;
  const P = state.files.projects.projects;
  const unnamed = P.findIndex((p) => !String(p.name || '').trim());
  if (unnamed >= 0) { bar(`Project ${unnamed + 1} needs a name.`, 'err'); paint(); return; }

  state.busy = true;
  $('publish').disabled = true;
  $('discard').disabled = true;
  bar('Publishing…', 'busy');
  const files = {};
  const base = {};
  for (const k of keys) {
    files[FILES[k]] = clean(state.files[k]);
    base[FILES[k]] = state.base[FILES[k]];
  }
  const used = new Set(JSON.stringify(state.files).match(/public\/uploads\/[a-z0-9_/-]+\.jpg/g) || []);
  const uploads = state.uploads.filter((u) => used.has(u.path));
  let res;
  try {
    res = await api('save', { files, base, uploads, message: message(keys) });
  } catch (e) {
    state.busy = false;
    paint();
    if (e.status === 401) {
      bar(['Your sign-in expired. ', h('a', { href: '/api/auth/login', target: '_blank', rel: 'noopener' }, 'Sign in again in a new tab'), ', then press Publish again. Your edits are still here.'], 'err');
    } else bar(e.message, 'err');
    return;
  }
  for (const k of keys) {
    state.saved[k] = JSON.stringify(files[FILES[k]]);
    state.base[FILES[k]] = res.files[FILES[k]];
  }
  state.uploads = state.uploads.filter((u) => !used.has(u.path));
  state.busy = false;
  bar('Saved to GitHub. Building the site, usually about a minute…', 'busy');
  paint();
  watchBuild(res.commit);
}

async function watchBuild(commit) {
  const t0 = Date.now();
  const tick = () => `${Math.round((Date.now() - t0) / 1000)}s`;
  const watching = () => !dirty().length && !state.busy;
  bar('Saved to GitHub. Building the site, usually about a minute…', 'busy');
  while (Date.now() - t0 < 8 * 60e3) {
    await sleep(5000);
    if (!watching()) return;
    try {
      const b = await fetch(`/build.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json());
      if (b.commit === commit) {
        bar(['Live on the site. ', h('a', { href: '/', target: '_blank', rel: 'noopener' }, 'Have a look ↗')], 'ok');
        return;
      }
    } catch { /* keep waiting */ }
    if (!watching()) return;
    bar(`Saved to GitHub. Building the site… ${tick()}`, 'busy');
  }
  if (watching()) bar('Saved to GitHub, but the site has not rebuilt yet. Check that the Vercel project is connected to the GitHub repo (Settings → Git).', 'err');
}

function discard() {
  for (const k of dirty()) state.files[k] = JSON.parse(state.saved[k]);
  bar('Changes discarded.');
  renderTab();
}

// ----------------------------------------------------------------- boot --
const ERRORS = {
  'not-configured': 'The admin is not set up yet.',
  expired: 'That sign-in took too long or was started in another tab. Try again.',
  denied: 'GitHub sign-in was cancelled.',
  github: 'GitHub did not confirm who you are. Try again.',
  'not-allowed': 'That GitHub account is not allowed to edit this site.',
};

function gate(over, title, ...body) {
  app.className = 'app app--gate';
  app.replaceChildren(h('section', { class: 'gate' }, h('p', { class: 'panel__over' }, over), h('h1', { class: 'gate__title' }, title), ...body));
}

function signIn(error) {
  gate('Portfolio', 'Admin',
    h('p', { class: 'gate__text' }, 'Edit your projects, profile, timeline and skills. Changes go live across the whole site after you publish.'),
    error ? h('p', { class: 'gate__err', role: 'alert' }, ERRORS[error] || 'Sign-in failed. Try again.') : '',
    h('a', { class: 'btn btn--ink', href: '/api/auth/login' }, 'Sign in with GitHub'));
}

function setup(missing) {
  gate('Portfolio admin', 'Almost there',
    h('p', { class: 'gate__text' }, 'The admin needs a few settings in Vercel (Project → Settings → Environment Variables) before it can sign you in:'),
    h('ul', { class: 'gate__list' }, ...missing.map((m) => h('li', {}, h('code', {}, m)))),
    h('p', { class: 'gate__text' }, 'Add them, redeploy, and reload this page.'));
}

async function load() {
  app.replaceChildren(h('p', { class: 'loading' }, 'Loading your content…'));
  const d = await api('content');
  for (const [k, path] of Object.entries(FILES)) {
    const f = d.files[path];
    if (!f) throw new Error(`${path} is missing from the repository.`);
    state.files[k] = f.data;
    state.saved[k] = JSON.stringify(f.data);
    state.base[path] = f.sha;
  }
  renderShell();
}

async function boot() {
  const error = new URLSearchParams(location.search).get('error');
  let s;
  try {
    const r = await fetch('/api/session', { credentials: 'same-origin' });
    if (r.status === 404) throw new Error('no api');
    s = await r.json();
  } catch {
    gate('Portfolio admin', 'Offline', h('p', { class: 'gate__text' }, 'The admin API is not reachable here. It runs on the deployed site (or with tools/admin_dev.mjs locally).'));
    return;
  }
  if (!s.configured) { setup(s.missing || []); return; }
  if (!s.login) { signIn(error); return; }
  if (location.search) history.replaceState(null, '', '/admin/');
  $('whoName').textContent = `@${s.login}`;
  $('who').hidden = false;
  try {
    await load();
  } catch (e) {
    if (e.status === 401) { signIn('expired'); return; }
    gate('Portfolio admin', 'Could not load', h('p', { class: 'gate__err', role: 'alert' }, e.message), h('button', { type: 'button', class: 'btn', onclick: () => location.reload() }, 'Try again'));
  }
}

$('publish').addEventListener('click', publish);
$('discard').addEventListener('click', discard);
$('signOut').addEventListener('click', async () => {
  if (dirty().length && !window.confirm('You have unsaved changes. Sign out anyway?')) return;
  await fetch('/api/auth/logout', { method: 'POST', headers: { 'x-requested-with': 'admin' } }).catch(() => {});
  state.saved = {};
  location.replace('/admin/');
});
window.addEventListener('beforeunload', (e) => {
  if (Object.keys(state.saved).length && dirty().length) { e.preventDefault(); e.returnValue = ''; }
});
window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); publish(); }
});

boot();

// an image that is not on the site yet (published, still building) stays blank
document.addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) e.target.classList.add('is-broken'); }, true);
