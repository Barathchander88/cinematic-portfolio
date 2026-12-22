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
  <url>
    <loc>${ABOUT}</loc>
    <lastmod>${today}</lastmod>
  </url>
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
  const links = [p.live && `[live](${p.live})`, p.repo && `[source](${p.repo})`].filter(Boolean).join(' · ');
  return `- **${p.name}**: ${p.line}${links ? ` ${links}` : ''} — ${(p.stack || []).join(', ')}`;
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
  `- On the portfolio: ${SITE}#${projId(p)}`,
].filter(Boolean).join('\n')).join('\n\n')}
`);
fs.writeFileSync(path.join(ROOT, 'llms-full.txt'), llmsFull);

// ------------------------------------------------------------ /about/ page --
// A plain, fast, fully visible profile page built from the same facts. The
// film at / is for people; this page is what search engines and AI answer
// engines can read and quote. Same fonts and colours as the site.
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
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Portfolio', item: SITE },
        { '@type': 'ListItem', position: 2, name: 'About', item: ABOUT },
      ],
    },
  },
  { ...graph.find((n) => n['@type'] === 'WebSite') },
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
const aboutLd = JSON.stringify({ '@context': 'https://schema.org', '@graph': aboutGraph }, null, 2)
  .replace(/</g, '\\u003c');

const host = (u) => u.replace(/^https?:\/\//, '').replace(/\/$/, '');
const aboutTitle = `About ${PERSON.name} — AI Engineer in ${PERSON.based.city}`;
const aboutDesc = `${PERSON.name}: ${cur.role} at ${cur.org}, ${PERSON.based.city}. `
  + `Experience, education, ${certs.items.length} ${certs.issuer} certifications and ${projects.length} projects.`;

const aboutHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(aboutTitle)}</title>
<meta name="description" content="${esc(aboutDesc)}">
<link rel="canonical" href="${ABOUT}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="author" content="${esc(PERSON.name)}">
<meta name="theme-color" content="#000000">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/public/icons/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/public/icons/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="alternate" type="text/markdown" href="/llms.txt" title="Profile for LLMs">
<meta property="og:type" content="profile">
<meta property="og:site_name" content="${esc(PERSON.name)} — Portfolio">
<meta property="og:url" content="${ABOUT}">
<meta property="og:title" content="${esc(aboutTitle)}">
<meta property="og:description" content="${esc(aboutDesc)}">
<meta property="og:image" content="${SITE}public/og.jpg">
<meta property="profile:first_name" content="Barath Chander">
<meta property="profile:last_name" content="E">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/public/fonts/anton-400.woff2" as="font" type="font/woff2" crossorigin>
<script type="application/ld+json">
${aboutLd}
</script>
<style>
@font-face{font-family:Anton;src:url(/public/fonts/anton-400.woff2) format("woff2");font-display:swap}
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
.label,nav a{font-family:Oswald,"Arial Narrow",sans-serif;font-weight:500;text-transform:uppercase;letter-spacing:.18em;font-size:12.5px}
nav a{text-decoration:none;color:var(--dim);margin-left:22px}
nav a:hover{color:#fff}
.hero{padding:clamp(40px,9vw,96px) 0 28px}
.hero .label{color:var(--ink)}
h1{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;font-size:clamp(46px,10.4vw,96px);
  line-height:.92;letter-spacing:.005em;margin:.18em 0 .28em}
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
.cta{display:inline-block;margin-top:22px;font-family:Oswald,sans-serif;font-weight:500;text-transform:uppercase;
  letter-spacing:.18em;font-size:13px;text-decoration:none;background:var(--ink);color:#fff;padding:13px 22px}
.cta:hover{background:#ff2a2b;color:#fff}
footer{border-top:1px solid var(--line);margin-top:72px;padding:26px 0 48px;color:var(--dim);font-size:14px}
@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}
</style>
</head>
<body>
<div class="wrap">
<header>
  <a class="brand" href="/" aria-label="${esc(PERSON.name)} — portfolio home">BARATH</a>
  <nav aria-label="Main">
    <a href="/">Portfolio</a><a href="#projects">Projects</a><a href="#contact">Contact</a>
  </nav>
</header>

<main>
<div class="hero">
  <p class="label">${esc(PERSON.jobTitle)} · ${esc(PERSON.based.city)}, ${esc(PERSON.based.countryName)}</p>
  <h1>${esc(PERSON.name).replace(/ (\S+)$/, '&nbsp;$1')}</h1>
  <p class="lead">${esc(bio)}</p>
  <a class="cta" href="/">Watch the cinematic portfolio</a>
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
    p.live && `<a href="${esc(p.live)}" rel="noopener">Live: ${esc(host(p.live))}</a>`,
    p.repo && `<a href="${esc(p.repo)}" rel="noopener">Source on GitHub</a>`,
  ].filter(Boolean).join('');
  return `  <article class="proj" id="${projId(p)}">
    <h3>${esc(p.name)}</h3>
    <p class="meta">${esc(p.title)} · ${esc((p.stack || []).join(', '))}</p>
    <p>${esc(`${p.line} ${p.desc}`.trim())}</p>${links ? `\n    <p class="links">${links}</p>` : ''}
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

<footer>
  <p>&copy; ${new Date().getFullYear()} ${esc(PERSON.name)} · <a href="/">Cinematic portfolio</a> · <a href="/llms.txt">llms.txt</a> · Updated ${today}</p>
</footer>
</div>
<script type="module" src="/src/tabfx.js"></script>
</body>
</html>
`;
fs.mkdirSync(path.join(ROOT, 'about'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'about', 'index.html'), aboutHtml);

console.log(`seo: ${projects.length} projects, ${TOOLS.length} tools, ${YEARS.length} years -> index.html, about/, sitemap.xml, robots.txt, llms.txt, llms-full.txt (${SITE})`);
