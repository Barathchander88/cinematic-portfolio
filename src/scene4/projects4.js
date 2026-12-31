// The projects, as the film reads them. The data itself lives in
// content/projects.json (edited in /admin); tools/build_seo.mjs turns it into
// src/data/content.js, in the order the admin set, hidden ones left out.
//
// Each project: id, name, title (the screen's headline), line, desc,
// facts [[label, value]], stack, shots (screenshot paths), optional live /
// repo links, proof { url, label, date } (public evidence such as a post it
// published), note (shown when there is no public link), cover (image for a
// "More work" card) and study (an optional case study: problem, solution,
// flow [[step, detail, lane]], safeguards, verified, lessons).
//
// A project whose id has a slot in layout4.js CARDS appears as that hand-made
// screen in the room; every other project gets an automatic card in the
// "More work" row under it.

import { PROJECTS as LIST } from '../data/content.js';

export const PROJECT_LIST = LIST;
export const PROJECTS = Object.fromEntries(LIST.map((p) => [p.id, p]));
