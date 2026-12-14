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

const SITE = 'https://barathchander.vercel.app/';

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
        name: p.name,
        headline: p.title,
        description: `${p.line} ${p.desc}`.trim(),
        creator: { '@id': personId },
        keywords: (p.stack || []).join(', '),
      };
      if (p.live || p.repo) work.url = p.live || p.repo;
      if (p.live && p.repo) work.sameAs = p.repo;
      if (p.shots && p.shots.length) work.image = `${SITE}${p.shots[0]}`;
      return { '@type': 'ListItem', position: i + 1, item: work };
    }),
  },
];
const jsonld = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)
  .replace(/</g, '\\u003c');

// --------------------------------------------------- crawler-visible text --
const projectHtml = projects.map((p) => {
  const links = [];
  if (p.live) links.push(`<a tabindex="-1" href="${esc(p.live)}">Live site: ${esc(p.live.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>`);
  if (p.repo) links.push(`<a tabindex="-1" href="${esc(p.repo)}">Source code on GitHub</a>`);
  return `      <article>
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

    <h3>Journey</h3>
      <ol>
${yearsHtml}
      </ol>

    <h3>How to contact ${esc(PERSON.name)}</h3>
    <p>Email <a tabindex="-1" href="mailto:${esc(PERSON.email)}">${esc(PERSON.email)}</a>,
      or find ${esc(PERSON.name.split(' ')[0])} on
      <a tabindex="-1" href="${esc(PERSON.sameAs[0])}">GitHub</a>,
      <a tabindex="-1" href="${esc(PERSON.sameAs[1])}">LinkedIn</a> and
      <a tabindex="-1" href="${esc(PERSON.sameAs[2])}">Instagram</a>.</p>
  </section>`;

function inject(src, name, body) {
  const re = new RegExp(`(<!-- seo:${name}:start -->)[\\s\\S]*?(<!-- seo:${name}:end -->)`);
  if (!re.test(src)) throw new Error(`markers seo:${name} missing in index.html`);
  return src.replace(re, `$1\n${body}\n$2`);
}
html = inject(html, 'jsonld', `<script type="application/ld+json">\n${jsonld}\n</script>`);
html = inject(html, 'content', `  ${content}\n  `);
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
</urlset>
`);

fs.writeFileSync(path.join(ROOT, 'robots.txt'), `# ${PERSON.name} — portfolio
User-agent: *
Allow: /
Disallow: /tools/

Sitemap: ${SITE}sitemap.xml
`);

const llms = `# ${PERSON.name}

> ${bio}

Portfolio: ${SITE}
Contact: ${PERSON.email}
GitHub: ${PERSON.sameAs[0]}
LinkedIn: ${PERSON.sameAs[1]}
Instagram: ${PERSON.sameAs[2]}
Location: ${where(PERSON.based)} (from ${where(PERSON.hometown)})

## Experience and education

${[cur, ...PERSON.experience].map((x) => `- ${job(x)}`).join('\n')}
- ${ed.degree}, ${ed.school}, ${ed.place.city}, ${ed.place.region}: ${ed.label}, grade ${ed.grade}

## Certifications (${certs.issuer}, ${certs.label})

${certs.items.map((c) => `- [${c.name}](${c.url})`).join('\n')}

## Tools and skills

${TOOLS.join(', ')}

## Projects

${projects.map((p) => {
  const links = [p.live && `[live](${p.live})`, p.repo && `[source](${p.repo})`].filter(Boolean).join(' · ');
  return `- **${p.name}**: ${p.line}${links ? ` ${links}` : ''} — ${(p.stack || []).join(', ')}`;
}).join('\n')}

## Journey

${YEARS.map((y) => `- ${y.year}, ${y.key}: ${y.lines.join(', ')}`).join('\n')}
`;
fs.writeFileSync(path.join(ROOT, 'llms.txt'), llms);

console.log(`seo: ${projects.length} projects, ${TOOLS.length} tools, ${YEARS.length} years -> index.html, sitemap.xml, robots.txt, llms.txt (${SITE})`);
