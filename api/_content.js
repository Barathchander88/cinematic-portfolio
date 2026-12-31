// The three content files the admin may write, and the checks a file must
// pass before it is committed. These mirror what tools/build_seo.mjs needs,
// so a save can never produce a build that fails.

import { fail } from './_lib.js';

export const FILES = {
  'content/projects.json': checkProjects,
  'content/profile.json': checkProfile,
  'content/timeline.json': checkTimeline,
};

export const UPLOAD_PATH = /^public\/uploads\/[a-z0-9_-]{1,40}\/[a-z0-9_-]{1,60}\.(jpg|webp|png)$/;
const IMAGE = /^public\/[\w./-]+\.(jpe?g|webp|png)$/i;
const ID = /^[a-z0-9_-]{1,40}$/i;
const MONTH = /^(\d{4}-\d{2})?$/;
const DATE = /^(\d{4}-\d{2}-\d{2})?$/;

const bad = (where, what) => fail(422, `${where}: ${what}`);
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// strings stay strings, short enough for any page; urls are http(s) or empty
function text(v, where, { max = 2000, required = false } = {}) {
  if (v == null) v = '';
  if (typeof v !== 'string') throw bad(where, 'must be text');
  if (v.length > max) throw bad(where, `is longer than ${max} characters`);
  if (required && !v.trim()) throw bad(where, 'is required');
}
function link(v, where) {
  text(v, where, { max: 600 });
  if (v && !/^https?:\/\/[^\s"'<>]+$/i.test(v.trim())) throw bad(where, 'must be a full http(s):// link');
}
function image(v, where) {
  text(v, where, { max: 200 });
  if (v && (!IMAGE.test(v) || v.includes('..'))) throw bad(where, 'must be an image path under public/');
}
function list(v, where, max, each) {
  if (v == null) return;
  if (!Array.isArray(v)) throw bad(where, 'must be a list');
  if (v.length > max) throw bad(where, `has more than ${max} entries`);
  v.forEach((x, i) => each(x, `${where} #${i + 1}`));
}
const texts = (v, where, max, len = 400) => list(v, where, max, (x, w) => text(x, w, { max: len }));
function pattern(v, where, re, hint) {
  text(v, where, { max: 20 });
  if (v && !re.test(v)) throw bad(where, hint);
}

function checkProjects(d) {
  if (!isObj(d) || !Array.isArray(d.projects)) throw bad('projects.json', 'needs a "projects" list');
  if (d.projects.length > 80) throw bad('projects.json', 'more than 80 projects');
  const ids = new Set();
  d.projects.forEach((p, i) => {
    const w = `Project ${i + 1}${p && typeof p.name === 'string' && p.name ? ` (${p.name})` : ''}`;
    if (!isObj(p)) throw bad(w, 'is not a project');
    if (typeof p.id !== 'string' || !ID.test(p.id)) throw bad(w, 'has a bad id');
    if (ids.has(p.id)) throw bad(w, `repeats the id ${p.id}`);
    ids.add(p.id);
    text(p.name, `${w} name`, { max: 120, required: true });
    text(p.title, `${w} card title`, { max: 80 });
    text(p.line, `${w} one-liner`, { max: 240 });
    text(p.desc, `${w} description`, { max: 1500 });
    text(p.note, `${w} note`, { max: 120 });
    link(p.live, `${w} live link`);
    link(p.repo, `${w} repo link`);
    image(p.cover, `${w} cover`);
    list(p.shots, `${w} screenshots`, 12, (s, ww) => image(s, ww));
    texts(p.stack, `${w} stack`, 24, 60);
    list(p.facts, `${w} facts`, 10, (f, ww) => {
      if (!isObj(f)) throw bad(ww, 'is not a fact');
      text(f.label, `${ww} label`, { max: 40 });
      text(f.value, `${ww} value`, { max: 200 });
    });
    if (p.proof != null) {
      if (!isObj(p.proof)) throw bad(`${w} proof`, 'is not a link');
      link(p.proof.url, `${w} proof link`);
      text(p.proof.label, `${w} proof label`, { max: 60 });
      pattern(p.proof.date, `${w} proof date`, DATE, 'must be YYYY-MM-DD');
    }
    if (p.study != null) {
      const s = p.study;
      if (!isObj(s)) throw bad(`${w} case study`, 'is not a case study');
      text(s.problem, `${w} problem`, { max: 3000 });
      text(s.solution, `${w} solution`, { max: 3000 });
      list(s.flow, `${w} steps`, 20, (f, ww) => {
        if (!isObj(f)) throw bad(ww, 'is not a step');
        text(f.step, `${ww} step`, { max: 80 });
        text(f.detail, `${ww} detail`, { max: 200 });
        text(f.lane, `${ww} lane`, { max: 40 });
      });
      texts(s.safeguards, `${w} safeguards`, 20);
      texts(s.verified, `${w} verified`, 20);
      texts(s.lessons, `${w} lessons`, 20);
    }
    if (p.hidden != null && typeof p.hidden !== 'boolean') throw bad(`${w} hidden`, 'must be true or false');
  });
  if (!d.projects.some((p) => !p.hidden)) throw bad('Projects', 'at least one project must be visible');
}

function place(v, where) {
  if (v == null) return;
  if (!isObj(v)) throw bad(where, 'is not a place');
  for (const k of ['city', 'region', 'country', 'countryName']) text(v[k], `${where} ${k}`, { max: 80 });
}
function job(v, where, { needsOrg = true } = {}) {
  if (!isObj(v)) throw bad(where, 'is not a job');
  text(v.org, `${where} organisation`, { max: 120, required: needsOrg });
  text(v.role, `${where} role`, { max: 160, required: needsOrg });
  for (const k of ['type', 'label', 'where']) text(v[k], `${where} ${k}`, { max: 160 });
  pattern(v.start, `${where} start`, MONTH, 'must be YYYY-MM');
  pattern(v.end, `${where} end`, MONTH, 'must be YYYY-MM');
  texts(v.skills, `${where} skills`, 20, 60);
}

function checkProfile(d) {
  if (!isObj(d)) throw bad('profile.json', 'is not a profile');
  text(d.name, 'Name', { max: 80, required: true });
  text(d.summary, 'Summary', { max: 600, required: true });
  text(d.email, 'Email', { max: 120, required: true });
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(d.email.trim())) throw bad('Email', 'is not an email address');
  text(d.jobTitle, 'Job title', { max: 80 });
  texts(d.alternateName, 'Other names', 8, 80);
  place(d.based, 'Based in');
  place(d.hometown, 'Hometown');
  if (d.links != null) {
    if (!isObj(d.links)) throw bad('Links', 'is not a list of links');
    for (const k of ['github', 'linkedin', 'instagram']) link(d.links[k], `${k} link`);
    list(d.links.other, 'Other links', 10, (o, w) => {
      if (!isObj(o)) throw bad(w, 'is not a link');
      text(o.label, `${w} label`, { max: 40 });
      link(o.url, `${w} link`);
    });
  }
  if (d.current != null && !(isObj(d.current) && !d.current.org && !d.current.role)) job(d.current, 'Current job');
  list(d.experience, 'Experience', 20, (e, w) => job(e, w));
  if (d.education != null) {
    const e = d.education;
    if (!isObj(e)) throw bad('Education', 'is not education');
    for (const k of ['school', 'degree', 'short', 'label', 'grade', 'year']) text(e[k], `Education ${k}`, { max: 160 });
    pattern(e.start, 'Education start', MONTH, 'must be YYYY-MM');
    pattern(e.end, 'Education end', MONTH, 'must be YYYY-MM');
    place(e.place, 'Education place');
  }
  if (d.certifications != null) {
    const c = d.certifications;
    if (!isObj(c)) throw bad('Certifications', 'are not certifications');
    text(c.issuer, 'Certification issuer', { max: 80 });
    text(c.label, 'Certification date label', { max: 40 });
    text(c.about, 'Certifications summary', { max: 300 });
    pattern(c.date, 'Certification date', MONTH, 'must be YYYY-MM');
    list(c.items, 'Certificates', 40, (it, w) => {
      if (!isObj(it)) throw bad(w, 'is not a certificate');
      text(it.name, `${w} name`, { max: 120, required: true });
      link(it.url, `${w} link`);
    });
  }
  texts(d.tools, 'Tools', 60, 40);
}

function checkTimeline(d) {
  if (!isObj(d) || !Array.isArray(d.years)) throw bad('timeline.json', 'needs a "years" list');
  if (d.years.length !== 6) throw bad('Timeline', 'needs exactly 6 years (the arc has six stops)');
  d.years.forEach((y, i) => {
    const w = `Timeline stop ${i + 1}`;
    if (!isObj(y)) throw bad(w, 'is not a year');
    if (!Number.isInteger(y.year) || y.year < 1950 || y.year > 2100) throw bad(w, 'needs a year like 2026');
    text(y.key, `${w} keyword`, { max: 24 });
    if (!Array.isArray(y.lines) || y.lines.length > 3) throw bad(w, 'has up to 3 lines');
    texts(y.lines, `${w} lines`, 3, 40);
    image(y.image, `${w} photo`);
  });
}

// how a file is written to the repo: stable, readable, diff-friendly
export const serialise = (data) => `${JSON.stringify(data, null, 2)}\n`;
