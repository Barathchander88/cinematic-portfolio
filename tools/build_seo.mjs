// Search & answer-engine layer for the portfolio.
//
// The site is a WebGL film: most of what a visitor reads (project details,
// the timeline) is drawn on canvas or built by JavaScript, which many crawlers
// - and almost every AI answer engine - never run. This script writes, from
// the SAME data the site uses, everything a crawler needs as plain HTML:
//
//   index.html   JSON-LD (ProfilePage + Person + WebSite + project list)
//                between <!-- seo:jsonld --> markers, and a screen-reader /
//                crawler summary (about, skills, projects, timeline, contact)
//                between <!-- seo:content --> markers
//   sitemap.xml  the one canonical page (+ its share image)
//   robots.txt   allow everything except build tooling; points at the sitemap
//   llms.txt     a plain-markdown profile for LLM-based search
//
// Facts come only from the site itself: src/scene4/projects4.js (projects),
// src/scene4/layout4.js (card titles), src/scene3/layout3.js (timeline) and
// the tools list in index.html. Change those, then re-run:
//
//   node tools/build_seo.mjs
//
// SITE is the canonical address. When barathchander.is-a.dev goes live,
// change it here and re-run.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PROJECTS } from '../src/scene4/projects4.js';
import { CARDS } from '../src/scene4/layout4.js';
import { YEARS } from '../src/scene3/layout3.js';

const SITE = 'https://barathchander.is-a.dev/';

const PERSON = {
  name: 'Barath Chander E',
  alternateName: ['Barath Chander', 'Barath'],
  jobTitle: 'AI Engineer',
  // bio follows the LinkedIn headline: "AI-Engineer | Automation Engineer |
  // Startup Tech Enthusiast | Rapid Prototyping & Scalable Solutions"
  summary: 'AI engineer and automation engineer who builds AI-powered products, '
    + 'workflow automation and full-stack web apps, with a focus on rapid '
    + 'prototyping and scalable solutions.',
  email: 'barathchander88@gmail.com',
  hometown: { city: 'Tiruppur', region: 'Tamil Nadu', country: 'IN', countryName: 'India' },
  based: { city: 'Bengaluru', region: 'Karnataka', country: 'IN', countryName: 'India' },
  // Work, education and certifications below are copied from LinkedIn
  // (linkedin.com/in/barathchander882003), checked 2026-12-13.
  education: {
    school: 'Erode Sengunthar Engineering College',
    place: { city: 'Perundurai', region: 'Tamil Nadu', country: 'IN' },
    degree: 'Bachelor of Engineering (BE), Computer Science and Design',
    start: '2021-01', end: '2025-05', label: 'Jan 2021 – May 2025', grade: 'A',
    year: '2025',
  },
  current: { org: 'Hodos360', role: 'Artificial Intelligence and Machine Learning Developer',
    type: 'Full-time', start: '2025-10', label: 'Oct 2025 – present',
    where: 'Bengaluru, Karnataka, on-site',
    skills: ['MERN Stack', 'Python', 'Artificial Intelligence (AI)', 'Machine Learning', 'Vibe coding', 'GHL'] },
  experience: [
    { org: 'Zenanvibe', role: 'Project Associate', type: 'Internship',
      start: '2025-01', end: '2025-09', label: 'Jan 2025 – Sep 2025',
      where: 'Tirunelveli, Tamil Nadu, remote',
      skills: ['MERN Stack', 'Python', 'Frontend development'] },
  ],
  // LinkedIn "Licenses & certifications": all issued by Anthropic, Jul 2026
  certifications: {
    issuer: 'Anthropic', date: '2026-07', label: 'Jul 2026',
    items: [
      ['Claude Platform 101', 'fg3rab5zdwdh'],
      ['Teaching the AI Fluency Framework', 'tb9c976y48jy'],
      ['Model Context Protocol: Advanced Topics', 'mvdsvrbzmztx'],
      ['Introduction to Subagents', 'rakvr7g6d2jh'],
      ['Introduction to Model Context Protocol', 'wycg6wfg9yar'],
      ['Introduction to Agent Skills', 'd6nc9gveuwgb'],
      ["Claude with Google Cloud's Vertex AI", '5uzjdkjqfgah'],
      ['Claude in Amazon Bedrock', 'yt38fffmwatu'],
      ['Building with the Claude API', 'iofafg5f4soy'],
      ['AI Fluency for Students', 'rrz5co3h2kfk'],
    ].map(([name, id]) => ({ name, url: `https://verify.skilljar.com/c/${id}` })),
  },
  sameAs: [
    'https://github.com/Barathchander88',
    'https://www.linkedin.com/in/barathchander882003',
    'https://www.instagram.com/offx._bc_/',
  ],
};

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const INDEX = path.join(ROOT, 'index.html');
const now = new Date().toISOString().replace(/\.\d{3}Z$/, "+00:00");
const today = now.slice(0, 10);

let html = fs.readFileSync(INDEX, 'utf8');

// the tools film's list in index.html is the source of truth for skills
const toolsBlock = html.match(/<ul class="sr-only">([\s\S]*?)<\/ul>/);
const TOOLS = toolsBlock
  ? [...toolsBlock[1].matchAll(/<li>([^<]+)<\/li>/g)].map((m) => m[1].trim())
  : [];

const projects = CARDS.map((c) => ({ id: c.id, title: c.title, ...(PROJECTS[c.id] || {}) }))
  .filter((p) => p.name);

const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const place = (l) => ({
  '@type': 'Place',
  address: { '@type': 'PostalAddress', addressLocality: l.city, addressRegion: l.region, addressCountry: l.country },
});
const where = (l) => `${l.city}, ${l.region}${l.countryName ? `, ${l.countryName}` : ''}`;
const ed = PERSON.education;
const cur = PERSON.current;
const certs = PERSON.certifications;
const job = (x) => `${x.role} (${x.type.toLowerCase()}), ${x.org} — ${x.label}, ${x.where}. Skills: ${x.skills.join(', ')}.`;
const bio = `${PERSON.name} is an ${PERSON.summary} ${PERSON.name.split(' ')[0]} works as an `
  + `${cur.role} at ${cur.org}. Originally from ${where(PERSON.hometown)}, `
  + `he is based in ${where(PERSON.based)}, and holds a BE in Computer Science and Design `
  + `(${ed.year}) from ${ed.school}, ${ed.place.city}. He has completed ${certs.items.length} `
  + `${certs.issuer} certifications covering the Claude API, Model Context Protocol, agent skills, `
  + `subagents and AI fluency.`;

const ABOUT = `${SITE}about/`;
const first = PERSON.name.split(' ')[0];
const projId = (p) => `project-${p.id}`;
const live = projects.filter((p) => p.live);

// ------------------------------------------------- project page helpers --
const host = (u) => u.replace(/^https?:\/\//, '').replace(/\/$/, '');
const clip = (s, n) => (s.length <= n ? s : `${s.slice(0, s.lastIndexOf(' ', n - 1))}…`);
const PROJECTS_URL = `${SITE}projects/`;

// image sizes, so every <img> carries width/height and nothing shifts on load
function imageSize(rel) {
  const b = fs.readFileSync(path.join(ROOT, rel));
  if (b[0] === 0xff && b[1] === 0xd8) {                         // JPEG: find SOFn
    for (let i = 2; i < b.length;) {
      const m = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      }
      i += 2 + len;
    }
  }
  if (b.toString('ascii', 8, 12) === 'WEBP') {
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
    if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') {
      const v = b.readUInt32LE(21);
      return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 };
    }
  }
  throw new Error(`unknown image size: ${rel}`);
}

const slug = (p) => p.name.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const pageUrl = (p) => `${PROJECTS_URL}${slug(p)}/`;
// sentence-case a label for mid-sentence use, leaving acronyms (AI, UX) alone
const lower = (s) => s.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
const fact = (p, k) => ((p.facts || []).find(([key]) => key === k) || [])[1];
const images = (p) => {
  const list = (p.shots && p.shots.length) ? p.shots : [`public/projects/${p.id}.webp`];
  return list.map((src) => ({ src: `/${src}`, abs: `${SITE}${src}`, ...imageSize(src) }));
};
{
  const seen = new Set();
  for (const p of projects) {
    if (seen.has(slug(p))) throw new Error(`duplicate project slug ${slug(p)}`);
    seen.add(slug(p));
  }
}


// Answer-first Q&A: the questions people (and AI answer engines) ask about a
// person, each answered in one or two self-contained sentences built from the
// facts above, so an answer can be quoted on its own without the page around it.
const FAQ = [
  [`Who is ${PERSON.name}?`,
    `${PERSON.name} (also written ${PERSON.alternateName[0]}) is an AI engineer and automation engineer `
    + `based in ${where(PERSON.based)}. He works as an ${cur.role} at ${cur.org}, and builds AI-powered `
    + `products, workflow automation and full-stack web apps.`],
  [`What does ${PERSON.name} do?`,
    `${first} builds AI products end to end — LLM-powered tools, AI agents, workflow automation and `
    + `full-stack web apps — with a focus on rapid prototyping and scalable solutions. His portfolio `
    + `shows ${projects.length} projects, ${live.length} of them live on the web.`],
  [`Where does ${PERSON.name} work?`,
    `Since ${cur.label.replace(' – present', '')} he has been an ${cur.role} at ${cur.org} `
    + `(${cur.where}). Before that he was a ${PERSON.experience[0].role} intern at `
    + `${PERSON.experience[0].org} (${PERSON.experience[0].label}).`],
  [`Where is ${PERSON.name} from?`,
    `${first} is from ${where(PERSON.hometown)}, and is based in ${where(PERSON.based)}.`],
  [`Where did ${PERSON.name} study?`,
    `He earned a Bachelor of Engineering in Computer Science and Design from ${ed.school}, `
    + `${ed.place.city}, ${ed.place.region} (${ed.label}).`],
  [`What has ${PERSON.name} built?`,
    `${projects.length} projects, including ${projects.slice(0, 6).map((p) => p.name).join(', ')} and `
    + `${projects.length - 6} more. Live examples: ${live.map((p) => `${p.name} (${p.live.replace(/^https?:\/\//, '').replace(/\/$/, '')})`).join(', ')}.`],
  [`What technologies does ${PERSON.name} use?`,
    `${TOOLS.join(', ')}.`],
  [`What certifications does ${PERSON.name} have?`,
    `${certs.items.length} ${certs.issuer} certifications (${certs.label}): `
    + `${certs.items.map((c) => c.name).join('; ')}.`],
  [`How can I contact ${PERSON.name}?`,
    `Email ${PERSON.email}, or reach him on LinkedIn (${PERSON.sameAs[1]}) or GitHub (${PERSON.sameAs[0]}).`],
];

// ---------------------------------------------------------------- JSON-LD --
const personId = `${SITE}#person`;
const graph = [
  {
    '@type': 'ProfilePage',
    '@id': `${SITE}#page`,
    url: SITE,
    name: `${PERSON.name} — ${PERSON.jobTitle} & Full-Stack Developer`,
    description: `Portfolio of ${PERSON.name}, ${PERSON.summary}`,
    inLanguage: 'en',
    isPartOf: { '@id': `${SITE}#website` },
    mainEntity: { '@id': personId },
    about: { '@id': personId },
    primaryImageOfPage: { '@type': 'ImageObject', url: `${SITE}public/og.jpg`, width: 1200, height: 630 },
    dateModified: now,
  },
  {
    '@type': 'WebSite',
    '@id': `${SITE}#website`,
    url: SITE,
    name: `${PERSON.name} — Portfolio`,
    inLanguage: 'en',
    author: { '@id': personId },
    publisher: { '@id': personId },
  },
  {
    '@type': 'Person',
    '@id': personId,
    name: PERSON.name,
    alternateName: PERSON.alternateName,
    jobTitle: PERSON.jobTitle,
    description: bio,
    url: SITE,
    mainEntityOfPage: { '@id': `${SITE}#page` },
    subjectOf: { '@id': `${ABOUT}#page` },
    image: `${SITE}public/og.jpg`,
    email: `mailto:${PERSON.email}`,
    sameAs: PERSON.sameAs,
    homeLocation: place(PERSON.based),
    worksFor: {
      '@type': 'OrganizationRole',
      roleName: cur.role,
      startDate: cur.start,
      worksFor: { '@type': 'Organization', name: cur.org },
    },
    hasOccupation: {
      '@type': 'Occupation',
      name: cur.role,
      occupationLocation: { '@type': 'City', name: PERSON.based.city },
    },
    alumniOf: [
      {
        '@type': 'EducationalOrganization',
        name: ed.school,
        address: { '@type': 'PostalAddress', addressLocality: ed.place.city, addressRegion: ed.place.region, addressCountry: ed.place.country },
      },
      // past roles, written with schema.org's Role pattern
      ...PERSON.experience.map((x) => ({
        '@type': 'OrganizationRole',
        roleName: `${x.role} (${x.type})`,
        startDate: x.start,
        endDate: x.end,
        alumniOf: { '@type': 'Organization', name: x.org },
      })),
    ],
    hasCredential: [
      {
        '@type': 'EducationalOccupationalCredential',
        name: ed.degree,
        credentialCategory: 'degree',
        educationalLevel: 'Bachelor of Engineering',
        dateCreated: ed.end,
        recognizedBy: { '@type': 'EducationalOrganization', name: ed.school },
      },
      ...certs.items.map((c) => ({
        '@type': 'EducationalOccupationalCredential',
        name: c.name,
        credentialCategory: 'certificate',
        url: c.url,
        dateCreated: certs.date,
        recognizedBy: { '@type': 'Organization', name: certs.issuer },
      })),
    ],
    knowsAbout: [
      'Artificial intelligence', 'Large language models', 'AI agents',
      'Workflow automation', 'Full-stack web development', ...TOOLS,
    ],
  },
  {
    '@type': 'ItemList',
    '@id': `${SITE}#projects`,
    name: `Projects by ${PERSON.name}`,
    numberOfItems: projects.length,
    itemListElement: projects.map((p, i) => {
      const work = {
        '@type': 'CreativeWork',
        '@id': `${SITE}#${projId(p)}`,
        name: p.name,
        headline: p.title,
        description: `${p.line} ${p.desc}`.trim(),
        creator: { '@id': personId },
        keywords: (p.stack || []).join(', '),
      };
      work.url = pageUrl(p);
      const same = [p.live, p.repo].filter(Boolean);
      if (same.length) work.sameAs = same;
      if (p.shots && p.shots.length) work.image = `${SITE}${p.shots[0]}`;
      return { '@type': 'ListItem', position: i + 1, item: work };
    }),
  },
];
const jsonld = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)
  .replace(/</g, '\\u003c');

// --------------------------------------------------- crawler-visible text --
const projectHtml = projects.map((p) => {
  const links = [`<a tabindex="-1" href="${esc(pageUrl(p))}">Project page: ${esc(p.name)}</a>`];
  if (p.live) links.push(`<a tabindex="-1" href="${esc(p.live)}">Live site: ${esc(p.live.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>`);
  if (p.repo) links.push(`<a tabindex="-1" href="${esc(p.repo)}">Source code on GitHub</a>`);
  if (p.proof) links.push(`<a tabindex="-1" href="${esc(p.proof.url)}">${esc(p.proof.label)}</a>`);
  return `      <article id="${projId(p)}">
        <h4>${esc(p.name)} — ${esc(p.title)}</h4>
        <p>${esc(p.line)} ${esc(p.desc)}</p>
        <p>Built with: ${esc((p.stack || []).join(', '))}.${(p.facts || []).map(([k, v]) => ` ${esc(k)}: ${esc(v)}.`).join('')}</p>${links.length ? `\n        <p>${links.join(' · ')}</p>` : ''}
      </article>`;
}).join('\n');

const yearsHtml = YEARS.map((y) =>
  `        <li><strong>${y.year} — ${esc(y.key)}:</strong> ${esc(y.lines.join(', '))}.</li>`).join('\n');

const content = `<section class="sr-only" aria-labelledby="aboutTitle">
    <h2 id="aboutTitle">About ${esc(PERSON.name)}</h2>
    <p>${esc(bio)} This portfolio presents
      ${projects.length} projects — AI tools, client websites, web apps and automation — with
      live links and source code where they are public.</p>

    <h3>What does ${esc(PERSON.name)} work with?</h3>
    <p>${esc(TOOLS.join(', '))}.</p>

    <h3>Projects by ${esc(PERSON.name)}</h3>
${projectHtml}

    <h3>Experience and education</h3>
      <ul>
${[cur, ...PERSON.experience].map((x) => `        <li>${esc(job(x))}</li>`).join('\n')}
        <li>${esc(ed.degree)}, ${esc(ed.school)}, ${esc(ed.place.city)}, ${esc(ed.place.region)} — ${esc(ed.label)}, grade ${esc(ed.grade)}.</li>
      </ul>

    <h3>Certifications</h3>
      <ul>
${certs.items.map((c) => `        <li><a tabindex="-1" href="${esc(c.url)}">${esc(c.name)}</a> — ${esc(certs.issuer)}, ${esc(certs.label)}.</li>`).join('\n')}
      </ul>

    <h3>Questions about ${esc(PERSON.name)}</h3>
      <dl>
${FAQ.map(([q, a]) => `        <dt>${esc(q)}</dt>\n        <dd>${esc(a)}</dd>`).join('\n')}
      </dl>

    <h3>Journey</h3>
      <ol>
${yearsHtml}
      </ol>

    <h3>How to contact ${esc(PERSON.name)}</h3>
    <p>Email <a tabindex="-1" href="mailto:${esc(PERSON.email)}">${esc(PERSON.email)}</a>,
      or find ${esc(PERSON.name.split(' ')[0])} on
      <a tabindex="-1" href="${esc(PERSON.sameAs[0])}">GitHub</a>,
      <a tabindex="-1" href="${esc(PERSON.sameAs[1])}">LinkedIn</a> and
      <a tabindex="-1" href="${esc(PERSON.sameAs[2])}">Instagram</a>.
      Full profile: <a tabindex="-1" href="${esc(ABOUT)}">About ${esc(PERSON.name)}</a>.</p>
  </section>`;

function inject(src, name, body) {
  const re = new RegExp(`(<!-- seo:${name}:start -->)[\\s\\S]*?(<!-- seo:${name}:end -->)`);
  if (!re.test(src)) throw new Error(`markers seo:${name} missing in index.html`);
  return src.replace(re, `$1\n${body}\n$2`);
}
// the hand-written head descriptions quote the project count; keep it true
html = html.replace(/\b\d+ projects with live links/g, `${projects.length} projects with live links`);
html = inject(html, 'jsonld', `<script type="application/ld+json">\n${jsonld}\n</script>`);
html = inject(html, 'content', `  ${content}\n  `);

// ------------------------------------------------------ module preloading --
// main.js imports every scene statically, so nothing runs until the whole
// graph has arrived; without hints the browser finds it one level at a time
// (three round trips deep). Listing every module up front fetches it in one.
const modules = [];
(function walk(rel) {
  if (modules.includes(rel)) return;
  modules.push(rel);
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  for (const m of src.matchAll(/(?:from|import)\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
    walk(path.posix.join(path.posix.dirname(rel), m[1]));
  }
})('src/main.js');
html = inject(html, 'modulepreload', modules.slice(1)
  .map((m) => `<link rel="modulepreload" href="${m}">`).join('\n'));
fs.writeFileSync(INDEX, html);

// ------------------------------------------------- sitemap, robots, llms --
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${SITE}</loc>
    <lastmod>${today}</lastmod>
    <image:image>
      <image:loc>${SITE}public/og.jpg</image:loc>
    </image:image>
  </url>
  <url>
    <loc>${ABOUT}</loc>
    <lastmod>${today}</lastmod>
  </url>
  <url>
    <loc>${PROJECTS_URL}</loc>
    <lastmod>${today}</lastmod>
  </url>
${projects.map((p) => `  <url>
    <loc>${pageUrl(p)}</loc>
    <lastmod>${today}</lastmod>
${images(p).map((m) => `    <image:image>
      <image:loc>${m.abs}</image:loc>
    </image:image>`).join('\n')}
  </url>`).join('\n')}
</urlset>
`);

fs.writeFileSync(path.join(ROOT, 'robots.txt'), `# ${PERSON.name} — portfolio
# Search engines and AI assistants are welcome to read and cite this site.
# A plain-text profile for language models: ${SITE}llms.txt

User-agent: *
Allow: /
Disallow: /tools/

User-agent: Googlebot
User-agent: Google-Extended
User-agent: Bingbot
User-agent: GPTBot
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: ClaudeBot
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
User-agent: Perplexity-User
User-agent: Applebot
User-agent: Applebot-Extended
User-agent: DuckAssistBot
User-agent: Meta-ExternalAgent
Allow: /
Disallow: /tools/

Sitemap: ${SITE}sitemap.xml
`);

const llms = `# ${PERSON.name}

> ${bio}

Portfolio: ${SITE}
Full profile (plain HTML): ${ABOUT}
All projects (plain HTML): ${PROJECTS_URL}
Everything in one file: ${SITE}llms-full.txt
Contact: ${PERSON.email}
GitHub: ${PERSON.sameAs[0]}
LinkedIn: ${PERSON.sameAs[1]}
Instagram: ${PERSON.sameAs[2]}
Location: ${where(PERSON.based)} (from ${where(PERSON.hometown)})

## Quick answers

${FAQ.map(([q, a]) => `- **${q}** ${a}`).join('\n')}

## Experience and education

${[cur, ...PERSON.experience].map((x) => `- ${job(x)}`).join('\n')}
- ${ed.degree}, ${ed.school}, ${ed.place.city}, ${ed.place.region}: ${ed.label}, grade ${ed.grade}

## Certifications (${certs.issuer}, ${certs.label})

${certs.items.map((c) => `- [${c.name}](${c.url})`).join('\n')}

## Tools and skills

${TOOLS.join(', ')}

## Projects

${projects.map((p) => {
  const links = [p.live && `[live](${p.live})`, p.repo && `[source](${p.repo})`,
    p.proof && `[${p.proof.label.toLowerCase()}](${p.proof.url})`].filter(Boolean).join(' · ');
  return `- **[${p.name}](${pageUrl(p)})**: ${p.line}${links ? ` ${links}` : ''} — ${(p.stack || []).join(', ')}`;
}).join('\n')}

## Journey

${YEARS.map((y) => `- ${y.year}, ${y.key}: ${y.lines.join(', ')}`).join('\n')}

Last updated: ${today}
`;
fs.writeFileSync(path.join(ROOT, 'llms.txt'), llms);

// llms-full.txt: the same profile with every project written out in full
const llmsFull = llms.replace(/## Projects[\s\S]*?(?=\n## Journey)/, `## Projects

${projects.map((p) => [
  `### ${p.name} — ${p.title}`,
  '',
  `${p.line} ${p.desc}`.trim(),
  '',
  `- Built with: ${(p.stack || []).join(', ')}`,
  ...(p.facts || []).map(([k, v]) => `- ${k}: ${v}`),
  p.live && `- Live: ${p.live}`,
  p.repo && `- Source: ${p.repo}`,
  p.proof && `- ${p.proof.label}: ${p.proof.url}`,
  `- Project page: ${pageUrl(p)}`,
  ...(p.study ? [
    '',
    `Problem: ${p.study.problem}`,
    '',
    `Solution: ${p.study.solution}`,
    '',
    `How it works: ${p.study.flow.map(([step, , lane]) => `${step}${lane ? ` (${lane})` : ''}`).join(' -> ')}.`,
    '',
    'Engineering safeguards:',
    ...p.study.safeguards.map((x) => `- ${x}`),
    '',
    'Verification:',
    ...p.study.verified.map((x) => `- ${x}`),
  ] : []),
].filter((x) => x !== undefined && x !== false && x !== null).join('\n')).join('\n\n')}
`);
fs.writeFileSync(path.join(ROOT, 'llms-full.txt'), llmsFull);

// ------------------------------------------------- shared static-page kit --
// /about/, /projects/ and every project page are plain, fast, fully visible
// HTML built from the same facts as the film. The film at / is for people;
// these pages are what search engines and AI answer engines read and quote.
// Same fonts and colours as the site.

const CSS = `@font-face{font-family:Anton;src:url(/public/fonts/anton-400.woff2) format("woff2");font-display:swap}
@font-face{font-family:Oswald;font-weight:400;src:url(/public/fonts/oswald-400.woff2) format("woff2");font-display:swap}
@font-face{font-family:Oswald;font-weight:500;src:url(/public/fonts/oswald-500.woff2) format("woff2");font-display:swap}
:root{--ink:#de1b1c;--paper:#ededed;--dim:#8a8a8a;--line:#1f1f1f}
*{box-sizing:border-box}
html{background:#000;color-scheme:dark}
body{margin:0;background:radial-gradient(1200px 600px at 85% -10%,rgba(222,27,28,.16),transparent 60%),#000;
  color:var(--paper);font:17px/1.7 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",sans-serif;
  -webkit-font-smoothing:antialiased}
a{color:#fff;text-decoration:underline;text-decoration-color:var(--ink);text-underline-offset:3px;text-decoration-thickness:1px}
a:hover{color:var(--ink)}
a:focus-visible{outline:2px solid var(--ink);outline-offset:3px}
.wrap{max-width:800px;margin:0 auto;padding:0 22px}
header{display:flex;justify-content:space-between;align-items:center;padding:26px 0}
.brand{font-family:Anton,Impact,sans-serif;font-size:26px;letter-spacing:.04em;color:var(--ink);text-decoration:none}
.label,nav a,.crumbs{font-family:Oswald,"Arial Narrow",sans-serif;font-weight:500;text-transform:uppercase;letter-spacing:.18em;font-size:12.5px}
header nav a{text-decoration:none;color:var(--dim);margin-left:22px}
header nav a:hover,header nav a[aria-current]{color:#fff}
.crumbs{color:var(--dim);margin:8px 0 0;font-size:11.5px}
.crumbs a{color:var(--dim);text-decoration:none}
.crumbs a:hover{color:#fff}
.hero{padding:clamp(40px,9vw,96px) 0 28px}
.crumbs+.hero{padding-top:clamp(28px,6vw,64px)}
.hero .label{color:var(--ink)}
h1{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;font-size:clamp(46px,10.4vw,96px);
  line-height:.92;letter-spacing:.005em;margin:.18em 0 .28em}
h1.sm{font-size:clamp(38px,7.6vw,72px)}
.lead{font-size:clamp(18px,2.2vw,21px);color:#cfcfcf;max-width:42em;margin:0}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1px;background:var(--line);
  border:1px solid var(--line);margin:40px 0 8px}
.facts div{background:#050505;padding:16px 18px}
.facts dt{font-family:Oswald,sans-serif;text-transform:uppercase;letter-spacing:.16em;font-size:11.5px;color:var(--dim)}
.facts dd{margin:.25em 0 0;font-size:15.5px;line-height:1.45}
section{border-top:1px solid var(--line);margin-top:56px;padding-top:12px}
h2{font-family:Oswald,sans-serif;font-weight:500;text-transform:uppercase;letter-spacing:.18em;font-size:13px;color:var(--ink);margin:0 0 22px}
h3{font-size:19px;line-height:1.35;margin:28px 0 4px;color:#fff;font-weight:600}
.meta{color:var(--dim);font-size:14.5px;margin:0 0 6px}
p{margin:.4em 0 .9em}
ul{padding-left:1.1em}
li{margin:.3em 0}
.proj{padding:18px 0;border-bottom:1px solid var(--line)}
.proj h3{margin-top:0}
.proj .links a{margin-right:16px;font-size:15px}
.tags{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0}
.tags li{border:1px solid #2a2a2a;padding:4px 11px;font-size:14px;margin:0}
details{border-bottom:1px solid var(--line);padding:14px 0}
summary{cursor:pointer;font-weight:600;color:#fff;font-size:17.5px;list-style:none}
summary::-webkit-details-marker{display:none}
summary::before{content:"+";color:var(--ink);font-family:Oswald,sans-serif;display:inline-block;width:1.2em}
details[open] summary::before{content:"–"}
details p{margin:.6em 0 0 1.2em;color:#cfcfcf}
.cta{display:inline-block;margin:22px 12px 0 0;font-family:Oswald,sans-serif;font-weight:500;text-transform:uppercase;
  letter-spacing:.18em;font-size:13px;text-decoration:none;background:var(--ink);color:#fff;padding:13px 22px}
.cta:hover{background:#ff2a2b;color:#fff}
.cta.ghost{background:transparent;border:1px solid #3a3a3a}
.cta.ghost:hover{border-color:var(--ink);color:#fff}
figure{margin:32px 0 0}
figure img{display:block;width:100%;height:auto;border:1px solid var(--line);background:#0a0a0a}
figcaption{color:var(--dim);font-size:13.5px;margin-top:8px}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:18px;list-style:none;padding:0;margin:8px 0 0}
.cards li{margin:0;border:1px solid var(--line);background:#050505}
.cards a{display:block;height:100%;text-decoration:none;color:inherit;padding-bottom:14px}
.cards a:hover h3{color:var(--ink)}
.cards img{display:block;width:100%;height:auto;aspect-ratio:16/10;object-fit:cover;background:#0a0a0a}
.cards h3{font-size:17px;margin:12px 14px 2px}
.cards p{margin:0 14px;color:var(--dim);font-size:14.5px;line-height:1.5}
.pager{display:flex;justify-content:space-between;gap:18px;border-top:1px solid var(--line);margin-top:56px;padding-top:18px}
.pager a{text-decoration:none;max-width:48%}
.pager small{display:block;font-family:Oswald,sans-serif;text-transform:uppercase;letter-spacing:.16em;font-size:11px;color:var(--dim)}
.pager .next{text-align:right;margin-left:auto}
footer{border-top:1px solid var(--line);margin-top:72px;padding:26px 0 48px;color:var(--dim);font-size:14px}
.flow{list-style:none;counter-reset:step;padding:0;margin:6px 0 0}
.flow li{counter-increment:step;position:relative;margin:0;padding:0 0 26px 58px;min-height:40px}
.flow li::before{content:counter(step,decimal-leading-zero);position:absolute;left:0;top:0;width:40px;height:40px;
  display:flex;align-items:center;justify-content:center;border:1px solid var(--ink);border-radius:50%;background:#000;
  font:500 13px/1 Oswald,sans-serif;letter-spacing:.06em;color:#fff;box-shadow:0 0 18px rgba(222,27,28,.32)}
.flow li::after{content:"";position:absolute;left:20px;top:41px;bottom:1px;width:1px;
  background:linear-gradient(var(--ink),rgba(222,27,28,.22))}
.flow li:last-child{padding-bottom:0}
.flow li:last-child::after{display:none}
.flow li:last-child::before{background:var(--ink)}
.flow strong{display:block;color:#fff;font-size:17px;line-height:1.35;padding-top:8px}
.flow .lane{display:inline-block;margin-left:10px;padding:1px 8px;border:1px solid #2a2a2a;vertical-align:2px;
  font:500 10.5px/1.6 Oswald,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--dim)}
.flow .d{display:block;color:#cfcfcf;font-size:15px;line-height:1.5;margin-top:2px}
.checks{list-style:none;padding:0;margin:0}
.checks li{position:relative;padding-left:26px;margin:.55em 0;color:#d6d6d6}
.checks li::before{content:"";position:absolute;left:2px;top:.62em;width:9px;height:9px;border:1px solid var(--ink);
  background:rgba(222,27,28,.25);transform:rotate(45deg)}
.checks strong{color:#fff}
@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}`;

function pageHead({ title, desc, url, image = `${SITE}public/og.jpg`, type = 'website', ld, robots = 'index, follow, max-image-preview:large', preload = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${url ? `<link rel="canonical" href="${url}">\n` : ''}<meta name="robots" content="${robots}">
<meta name="author" content="${esc(PERSON.name)}">
<meta name="theme-color" content="#000000">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/public/icons/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/public/icons/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="alternate" type="text/markdown" href="/llms.txt" title="Profile for LLMs">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${esc(PERSON.name)} — Portfolio">
${url ? `<meta property="og:url" content="${url}">\n` : ''}<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/public/fonts/anton-400.woff2" as="font" type="font/woff2" crossorigin>
${preload}${ld ? `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': ld }, null, 2).replace(/</g, '\\u003c')}\n</script>\n` : ''}<style>
${CSS}
</style>
</head>
<body>
<div class="wrap">`;
}

function pageTop(current) {
  const link = (href, label, key) => `<a href="${href}"${current === key ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<header>
  <a class="brand" href="/" aria-label="${esc(PERSON.name)} — portfolio home">BARATH</a>
  <nav aria-label="Main">
    ${link('/', 'Portfolio', 'home')}${link('/projects/', 'Projects', 'projects')}${link('/about/', 'About', 'about')}
  </nav>
</header>`;
}

const pageFoot = `<footer>
  <p>&copy; ${new Date().getFullYear()} ${esc(PERSON.name)} · <a href="/">Cinematic portfolio</a> · <a href="/projects/">Projects</a> · <a href="/about/">About</a> · <a href="/llms.txt">llms.txt</a> · Updated ${today}</p>
</footer>
</div>
<script type="module" src="/src/tabfx.js"></script>
</body>
</html>
`;

const crumbs = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
});
const crumbNav = (items) => `<nav class="crumbs" aria-label="Breadcrumb">${items.map(([name, href], i) => (i < items.length - 1
  ? `<a href="${href}">${esc(name)}</a> / ` : `<span aria-current="page">${esc(name)}</span>`)).join('')}</nav>`;

// the person as seen from a project page: identity only. (Employer details
// stay on the profile; project pages never name the current employer.)
const personRef = {
  '@type': 'Person', '@id': personId, name: PERSON.name, url: SITE, jobTitle: PERSON.jobTitle, sameAs: PERSON.sameAs,
};
const website = { ...graph.find((n) => n['@type'] === 'WebSite') };

// ------------------------------------------------------------ /about/ page --
const aboutGraph = [
  {
    '@type': 'AboutPage',
    '@id': `${ABOUT}#page`,
    url: ABOUT,
    name: `About ${PERSON.name} — ${PERSON.jobTitle}`,
    description: bio,
    inLanguage: 'en',
    isPartOf: { '@id': `${SITE}#website` },
    mainEntity: { '@id': personId },
    about: { '@id': personId },
    dateModified: now,
    breadcrumb: crumbs([['Portfolio', SITE], ['About', ABOUT]]),
  },
  website,
  { ...graph.find((n) => n['@type'] === 'Person'), mainEntityOfPage: { '@id': `${ABOUT}#page` } },
  {
    '@type': 'FAQPage',
    '@id': `${ABOUT}#faq`,
    isPartOf: { '@id': `${ABOUT}#page` },
    mainEntity: FAQ.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  },
];
delete aboutGraph[2].subjectOf;

const aboutTitle = `About ${PERSON.name} — AI Engineer in ${PERSON.based.city}`;
const aboutDesc = `${PERSON.name}: ${cur.role} at ${cur.org}, ${PERSON.based.city}. `
  + `Experience, education, ${certs.items.length} ${certs.issuer} certifications and ${projects.length} projects.`;

const aboutHtml = `${pageHead({
  title: aboutTitle, desc: aboutDesc, url: ABOUT, type: 'profile', ld: aboutGraph,
}).replace('<meta name="twitter:card"', '<meta property="profile:first_name" content="Barath Chander">\n<meta property="profile:last_name" content="E">\n<meta name="twitter:card"')}
${pageTop('about')}

<main>
<div class="hero">
  <p class="label">${esc(PERSON.jobTitle)} · ${esc(PERSON.based.city)}, ${esc(PERSON.based.countryName)}</p>
  <h1>${esc(PERSON.name).replace(/ (\S+)$/, '&nbsp;$1')}</h1>
  <p class="lead">${esc(bio)}</p>
  <a class="cta" href="/">Watch the cinematic portfolio</a><a class="cta ghost" href="/projects/">See all projects</a>
</div>

<dl class="facts">
  <div><dt>Role</dt><dd>${esc(cur.role)}, ${esc(cur.org)}</dd></div>
  <div><dt>Based in</dt><dd>${esc(where(PERSON.based))}</dd></div>
  <div><dt>From</dt><dd>${esc(where(PERSON.hometown))}</dd></div>
  <div><dt>Education</dt><dd>BE Computer Science and Design, ${esc(ed.year)}</dd></div>
  <div><dt>Projects</dt><dd>${projects.length} (${live.length} live)</dd></div>
  <div><dt>Certifications</dt><dd>${certs.items.length} × ${esc(certs.issuer)}</dd></div>
</dl>

<section aria-labelledby="exp">
  <h2 id="exp">Experience</h2>
${[cur, ...PERSON.experience].map((x) => `  <h3>${esc(x.role)} · ${esc(x.org)}</h3>
  <p class="meta">${esc(x.type)} · ${esc(x.label)} · ${esc(x.where)}</p>
  <p>Skills: ${esc(x.skills.join(', '))}</p>`).join('\n')}
</section>

<section aria-labelledby="edu">
  <h2 id="edu">Education</h2>
  <h3>${esc(ed.degree)}</h3>
  <p class="meta">${esc(ed.school)}, ${esc(ed.place.city)}, ${esc(ed.place.region)} · ${esc(ed.label)} · Grade ${esc(ed.grade)}</p>
</section>

<section aria-labelledby="certs">
  <h2 id="certs">Certifications</h2>
  <p class="meta">Issued by ${esc(certs.issuer)}, ${esc(certs.label)} — each links to its verification page.</p>
  <ul>
${certs.items.map((c) => `    <li><a href="${esc(c.url)}" rel="noopener">${esc(c.name)}</a></li>`).join('\n')}
  </ul>
</section>

<section aria-labelledby="projects" id="projects">
  <h2>Projects</h2>
${projects.map((p) => {
  const links = [
    `<a href="/projects/${slug(p)}/">Project page</a>`,
    p.live && `<a href="${esc(p.live)}" rel="noopener">Live: ${esc(host(p.live))}</a>`,
    p.repo && `<a href="${esc(p.repo)}" rel="noopener">Source on GitHub</a>`,
    p.proof && `<a href="${esc(p.proof.url)}" rel="noopener">${esc(p.proof.label)}</a>`,
  ].filter(Boolean).join('');
  return `  <article class="proj" id="${projId(p)}">
    <h3><a href="/projects/${slug(p)}/">${esc(p.name)}</a></h3>
    <p class="meta">${esc(p.title)} · ${esc((p.stack || []).join(', '))}</p>
    <p>${esc(`${p.line} ${p.desc}`.trim())}</p>
    <p class="links">${links}</p>
  </article>`;
}).join('\n')}
</section>

<section aria-labelledby="tools">
  <h2 id="tools">Tools and skills</h2>
  <ul class="tags">
${TOOLS.map((t) => `    <li>${esc(t)}</li>`).join('\n')}
  </ul>
</section>

<section aria-labelledby="faq">
  <h2 id="faq">Questions</h2>
${FAQ.map(([q, a], i) => `  <details${i < 2 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
</section>

<section aria-labelledby="contact" id="contact">
  <h2>Contact</h2>
  <p>Email <a href="mailto:${esc(PERSON.email)}">${esc(PERSON.email)}</a></p>
  <p><a href="${esc(PERSON.sameAs[1])}" rel="me noopener">LinkedIn</a> ·
     <a href="${esc(PERSON.sameAs[0])}" rel="me noopener">GitHub</a> ·
     <a href="${esc(PERSON.sameAs[2])}" rel="me noopener">Instagram</a></p>
</section>
</main>

${pageFoot}`;
fs.mkdirSync(path.join(ROOT, 'about'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'about', 'index.html'), aboutHtml);

// ------------------------------------------------------ /projects/ index --
const projectsTitle = `Projects by ${PERSON.name} — AI Tools, Web Apps & Automation`;
const projectsDesc = `${projects.length} projects by ${PERSON.name}, AI engineer in ${PERSON.based.city}: `
  + `AI tools, client websites, web apps and automation, ${live.length} of them live.`;
const card = (p, eager) => {
  const im = images(p)[0];
  return `  <li><a href="/projects/${slug(p)}/">
    <img src="${im.src}" width="${im.w}" height="${im.h}" alt="${esc(p.name)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
    <h3>${esc(p.name)}</h3>
    <p>${esc(p.line)}</p>
  </a></li>`;
};
const projectsHtml = `${pageHead({
  title: projectsTitle,
  desc: projectsDesc,
  url: PROJECTS_URL,
  ld: [
    {
      '@type': 'CollectionPage',
      '@id': `${PROJECTS_URL}#page`,
      url: PROJECTS_URL,
      name: projectsTitle,
      description: projectsDesc,
      inLanguage: 'en',
      isPartOf: { '@id': `${SITE}#website` },
      about: { '@id': personId },
      dateModified: now,
      breadcrumb: crumbs([['Portfolio', SITE], ['Projects', PROJECTS_URL]]),
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: projects.length,
        itemListElement: projects.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: pageUrl(p), name: p.name })),
      },
    },
    website,
    personRef,
  ],
})}
${pageTop('projects')}
${crumbNav([['Portfolio', '/'], ['Projects']])}

<main>
<div class="hero">
  <p class="label">${projects.length} projects · ${live.length} live</p>
  <h1>Projects</h1>
  <p class="lead">AI tools, client websites, web apps and automation, designed and built by
    <a href="/about/">${esc(PERSON.name)}</a>, an AI engineer in ${esc(where(PERSON.based))}.</p>
</div>

<ul class="cards">
${projects.map((p, i) => card(p, i < 2)).join('\n')}
</ul>
</main>

${pageFoot}`;
fs.mkdirSync(path.join(ROOT, 'projects'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'projects', 'index.html'), projectsHtml);

// ---------------------------------------------------------- project pages --
projects.forEach((p, i) => {
  const url = pageUrl(p);
  const ims = images(p);
  const role = fact(p, 'Role');
  const status = fact(p, 'Status');
  const title = `${p.name} — Project by ${PERSON.name}`;
  const desc = clip(`${p.line} ${p.desc}`.trim(), 158);
  const prev = projects[(i - 1 + projects.length) % projects.length];
  const next = projects[(i + 1) % projects.length];
  const work = {
    '@type': 'CreativeWork',
    '@id': `${SITE}#${projId(p)}`,
    name: p.name,
    headline: p.title,
    description: `${p.line} ${p.desc}`.trim(),
    url,
    mainEntityOfPage: { '@id': `${url}#page` },
    creator: { '@id': personId },
    keywords: (p.stack || []).join(', '),
    image: ims.map((m) => m.abs),
    inLanguage: 'en',
  };
  const same = [p.live, p.repo].filter(Boolean);
  if (same.length) work.sameAs = same;
  if (status) work.creativeWorkStatus = status;
  if (p.proof) {
    work.subjectOf = {
      '@type': 'SocialMediaPosting',
      url: p.proof.url,
      ...(p.proof.date ? { datePublished: p.proof.date } : {}),
      author: { '@id': personId },
    };
  }
  const st = p.study;
  // "Title. Rest of the sentence" -> bold lead, for the lessons list
  const lead = (x) => {
    const k = x.indexOf('. ');
    return k > 0 && k < 60 ? `<strong>${esc(x.slice(0, k + 1))}</strong> ${esc(x.slice(k + 2))}` : esc(x);
  };
  const list = (xs, f = esc) => `  <ul class="checks">\n${xs.map((x) => `    <li>${f(x)}</li>`).join('\n')}\n  </ul>`;
  const studyHtml = st ? `
<section aria-labelledby="problem">
  <h2 id="problem">The problem</h2>
  <p>${esc(st.problem)}</p>
</section>

<section aria-labelledby="solution">
  <h2 id="solution">The solution</h2>
  <p>${esc(st.solution)}</p>
</section>

<section aria-labelledby="flow">
  <h2 id="flow">How it works</h2>
  <ol class="flow" aria-label="${esc(p.name)} pipeline, in order">
${st.flow.map(([step, d, lane]) => `    <li><strong>${esc(step)}${lane ? ` <span class="lane">${esc(lane)}</span>` : ''}</strong><span class="d">${esc(d)}</span></li>`).join('\n')}
  </ol>
</section>

<section aria-labelledby="safe">
  <h2 id="safe">Engineering safeguards</h2>
${list(st.safeguards)}
</section>

<section aria-labelledby="verified">
  <h2 id="verified">Verification</h2>
${list(st.verified)}${p.proof ? `\n  <p><a href="${esc(p.proof.url)}" rel="noopener">${esc(p.proof.label)}</a></p>` : ''}
</section>

<section aria-labelledby="lessons">
  <h2 id="lessons">Lessons learned</h2>
${list(st.lessons, lead)}
</section>
` : '';

  const html = `${pageHead({
    title,
    desc,
    url,
    image: ims[0].abs.endsWith('.jpg') ? ims[0].abs : `${SITE}public/og.jpg`,
    type: 'article',
    preload: `<link rel="preload" href="${ims[0].src}" as="image" fetchpriority="high">\n`,
    ld: [
      {
        '@type': 'WebPage',
        '@id': `${url}#page`,
        url,
        name: title,
        description: desc,
        inLanguage: 'en',
        isPartOf: { '@id': `${SITE}#website` },
        about: { '@id': work['@id'] },
        mainEntity: { '@id': work['@id'] },
        primaryImageOfPage: ims[0].abs,
        dateModified: now,
        breadcrumb: crumbs([['Portfolio', SITE], ['Projects', PROJECTS_URL], [p.name, url]]),
      },
      work,
      website,
      personRef,
    ],
  })}
${pageTop('projects')}
${crumbNav([['Portfolio', '/'], ['Projects', '/projects/'], [p.name]])}

<main>
<article>
<div class="hero">
  <p class="label">${esc(p.title)}</p>
  <h1 class="sm">${esc(p.name)}</h1>
  <p class="lead">${esc(p.line)} Designed and built by <a href="/about/">${esc(PERSON.name)}</a>${role ? ` (${esc(lower(role))})` : ''}.</p>
  ${[
    p.live && `<a class="cta" href="${esc(p.live)}" rel="noopener">Visit ${esc(host(p.live))}</a>`,
    p.repo && `<a class="cta${p.live ? ' ghost' : ''}" href="${esc(p.repo)}" rel="noopener">Source on GitHub</a>`,
    p.proof && `<a class="cta${p.live || p.repo ? ' ghost' : ''}" href="${esc(p.proof.url)}" rel="noopener">${esc(p.proof.label)}</a>`,
  ].filter(Boolean).join('') || (p.note ? `<p class="meta">${esc(p.note)}</p>` : '')}
</div>

<figure>
  <img src="${ims[0].src}" width="${ims[0].w}" height="${ims[0].h}" alt="${esc(p.name)} — ${ims.length > 1 || p.shots?.length ? 'screenshot' : 'project artwork'}" fetchpriority="high" decoding="async">
</figure>

<dl class="facts">
${(p.facts || []).map(([k, v]) => `  <div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n')}
  <div><dt>Built with</dt><dd>${esc((p.stack || []).join(', '))}</dd></div>
</dl>

<section aria-labelledby="what">
  <h2 id="what">About the project</h2>
  <p>${esc(p.desc)}</p>
${ims.slice(1).map((m, k) => `  <figure><img src="${m.src}" width="${m.w}" height="${m.h}" alt="${esc(p.name)} — screenshot ${k + 2}" loading="lazy" decoding="async"></figure>`).join('\n')}
</section>
${studyHtml}
<section aria-labelledby="stack">
  <h2 id="stack">Built with</h2>
  <ul class="tags">
${(p.stack || []).map((t) => `    <li>${esc(t)}</li>`).join('\n')}
  </ul>
</section>

<section aria-labelledby="who">
  <h2 id="who">Who built ${esc(p.name)}?</h2>
  <p>${esc(p.name)} was designed and built by ${esc(PERSON.name)}, an AI engineer based in
    ${esc(where(PERSON.based))}${role ? `. Role: ${esc(lower(role))}` : ''}.
    It is one of ${projects.length} projects in his portfolio.</p>
  <p><a href="/about/">About ${esc(PERSON.name)}</a> · <a href="/projects/">All projects</a> · <a href="/">The cinematic portfolio</a></p>
</section>
</article>

<nav class="pager" aria-label="More projects">
  <a class="prev" href="/projects/${slug(prev)}/" rel="prev"><small>Previous</small>${esc(prev.name)}</a>
  <a class="next" href="/projects/${slug(next)}/" rel="next"><small>Next</small>${esc(next.name)}</a>
</nav>
</main>

${pageFoot}`;
  fs.mkdirSync(path.join(ROOT, 'projects', slug(p)), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'projects', slug(p), 'index.html'), html);
});

// ------------------------------------------------------------------- 404 --
fs.writeFileSync(path.join(ROOT, '404.html'), `${pageHead({
  title: `Not found — ${PERSON.name}`,
  desc: `This page is not part of the portfolio of ${PERSON.name}.`,
  robots: 'noindex, follow',
})}
${pageTop('')}

<main>
<div class="hero">
  <p class="label">404 · cut from the film</p>
  <h1 class="sm">This scene doesn’t exist</h1>
  <p class="lead">The page you were looking for isn’t here. Try one of these instead.</p>
  <a class="cta" href="/">Watch the portfolio</a><a class="cta ghost" href="/projects/">See all projects</a>
</div>

<section aria-labelledby="more">
  <h2 id="more">Projects</h2>
  <ul class="cards">
${projects.slice(0, 6).map((p) => card(p, false)).join('\n')}
  </ul>
</section>
</main>

${pageFoot}`);

console.log(`seo: ${projects.length} projects, ${TOOLS.length} tools -> index.html, about/, projects/ (+${projects.length} pages), 404.html, sitemap.xml, robots.txt, llms.txt, llms-full.txt (${SITE})`);
