// What each project card opens into (see sheet4.js). Keyed by card id from
// layout4.js. shots: screenshots under public/projects/shots/ (captured by
// tools/capture_shots.mjs); when empty the card's own art is shown instead.
//   name   the project's real name     line   one-line summary
//   desc   a short paragraph           facts  [label, value] pairs
//   stack  technologies                live / repo  public links (optional)
//   note   shown when there is no public link
//   proof  { url, label, date }: public evidence that is not the project itself
//          (e.g. a post it published); shown as its own link
//   study  optional case study for the project page (tools/build_seo.mjs):
//          problem, solution, flow [[step, detail, lane]], safeguards, verified,
//          lessons; the film's sheet links to that page when present

const shots = (id, n) => Array.from({ length: n }, (_, k) =>
  `public/projects/shots/${id}-${k + 1}.jpg`);

export const PROJECTS = {
  p01_timeless: {
    name: 'BGV Report Studio',
    line: 'Employee background-verification reports, generated as branded PDFs.',
    desc: 'A web app that turns a verification case into a finished, print-ready A4 report: '
      + 'candidate details, every check with its proof images, and an executive summary. '
      + 'Reports are saved to the cloud, and an admin area lets the team search, edit and reprint them.',
    facts: [['Role', 'Design & full-stack build'], ['Type', 'Internal tool for a verification firm']],
    stack: ['React', 'TypeScript', 'Vite', 'React-PDF', 'Supabase', 'Vercel'],
    shots: shots('p01_timeless', 1),
    note: 'Client tool · demo on request',
  },
  p02_game: {
    name: 'Refix Systems',
    line: 'Certified refurbished laptops, sold and serviced online.',
    desc: 'A full e-commerce store for a Hyderabad refurbished-laptop business: catalogue, cart, '
      + 'online payments, accounts and order history, plus repair, AMC and upgrade service pages '
      + 'and an admin panel to run it all.',
    facts: [['Role', 'Design & full-stack build'], ['Status', 'Live']],
    stack: ['Next.js', 'TypeScript', 'Tailwind', 'Supabase', 'Razorpay', 'Resend'],
    shots: shots('p02_game', 3),
    live: 'https://refixsystem.com',
  },
  p03_build: {
    name: 'RK Advertising Agency',
    line: 'An 18-page website for a digital marketing & advertising agency.',
    desc: 'A fast, fully pre-rendered marketing site: home, about, a page for each of the 13 '
      + 'services, contact and privacy, with lead forms wired straight to the agency’s inbox.',
    facts: [['Role', 'Design & build'], ['Pages', '18']],
    stack: ['React', 'TypeScript', 'Vite', 'Tailwind', 'React Router'],
    shots: shots('p03_build', 3),
    note: 'Client site',
  },
  p04_driven: {
    name: 'Performance-Marketing Portfolio',
    line: 'A portfolio for a senior performance-marketing specialist.',
    desc: 'Case studies across YouTube, Display and Google Ads with results charts, a built-in '
      + 'admin editor for updating campaigns, and a contact form with email delivery.',
    facts: [['Role', 'Design & full-stack build'], ['Type', 'Client portfolio']],
    stack: ['Next.js', 'TypeScript', 'Tailwind', 'Framer Motion', 'Recharts', 'Resend'],
    shots: shots('p04_driven', 1),
    note: 'Client site',
  },
  p05_ideas: {
    name: 'AI Media Generation',
    line: 'Images, ad creatives and short videos, generated with AI.',
    desc: 'A production pipeline that turns a brief into on-brand images, ad variations and '
      + 'short-form video using generative models, with review and export built in.',
    facts: [['Role', 'AI engineering']],
    stack: ['Generative AI', 'Python', 'Automation'],
    note: 'Built in a professional role · details on request',
  },
  p06_sound: {
    name: 'VidSearch',
    line: 'Search YouTube & Instagram, pull comments, download media.',
    desc: 'A lightweight tool that searches YouTube and Instagram, gathers the comments on any '
      + 'video, and downloads media through a small Node service wrapped around yt-dlp.',
    facts: [['Role', 'Solo build']],
    stack: ['JavaScript', 'Node.js', 'yt-dlp'],
    shots: shots('p06_sound', 1),
    repo: 'https://github.com/Barathchander88/VidSearch',
  },
  p07_food: {
    name: 'Jewel Bill Vault',
    line: 'Billing and inventory for a jewellery shop.',
    desc: 'Generates and prints bills, tracks stock with out-of-stock alerts, and produces '
      + 'weekly, monthly and yearly collection statements with a payment-method breakdown.',
    facts: [['Role', 'Full-stack build'], ['Status', 'Live']],
    stack: ['React', 'TypeScript', 'Vite', 'shadcn/ui', 'Supabase', 'Recharts'],
    shots: shots('p07_food', 1),
    live: 'https://jewel-dusky.vercel.app',
  },
  p08_travel: {
    name: 'Social Media Generation',
    line: 'Posts written, designed and scheduled by AI.',
    desc: 'An AI pipeline that drafts captions, generates matching visuals and queues posts '
      + 'across social platforms, so a content calendar runs on autopilot.',
    facts: [['Role', 'AI engineering']],
    stack: ['Generative AI', 'Automation', 'APIs'],
    note: 'Built in a professional role · details on request',
  },
  p09_space: {
    name: 'Laaraa Sourcing India',
    line: 'Website for an apparel sourcing company.',
    desc: 'A hand-built site presenting the company’s products, sourcing services and quality '
      + 'inspection process, with a contact path for international buyers.',
    facts: [['Role', 'Design & build'], ['Status', 'Live']],
    stack: ['HTML', 'CSS', 'JavaScript'],
    shots: shots('p09_space', 1),
    live: 'https://laaraasourcingindia.vercel.app',
    repo: 'https://github.com/Barathchander88/laaraasourcingindia',
  },
  p10_play: {
    name: 'LinkedIn AI Image Generator',
    line: 'On-brand LinkedIn visuals from a single prompt.',
    desc: 'Turns a post idea into ready-to-publish LinkedIn imagery in a consistent visual style, '
      + 'so personal and company pages can post more without a designer.',
    facts: [['Role', 'AI engineering']],
    stack: ['Generative AI', 'Python'],
    note: 'Details on request',
  },
  p11_cleaner: {
    name: 'LifeOps',
    line: 'An AI assistant that tells you what you can safely spend.',
    desc: 'Turns income, expenses, subscriptions and goals into one clear answer: what is safe to '
      + 'spend right now, and can I afford this? Built in 12 phases with 160 unit tests.',
    facts: [['Role', 'Product, design & build'], ['Status', 'In private beta']],
    stack: ['Next.js', 'TypeScript', 'Supabase', 'Claude API', 'Vitest'],
    shots: shots('p11_cleaner', 3),
    note: 'Private beta',
  },
  p12_steps: {
    name: 'FlowMedic',
    line: 'AI debugging and safe recovery for API & automation workflows.',
    desc: 'A self-hosted incident workspace for engineering teams: intake with secret redaction, '
      + 'automatic classification and severity scoring, and a tamper-evident audit trail, '
      + 'building toward AI-suggested, safely-applied fixes.',
    facts: [['Role', 'Architecture & build'], ['Status', 'In development']],
    stack: ['TypeScript', 'Node.js', 'SQLite', 'pnpm monorepo'],
    note: 'In development',
  },
  p13_learning: {
    name: 'Personal Learning OS',
    line: 'Create, visualise and track your learning roadmaps.',
    desc: 'Roadmaps as living graphs: plan a skill path, see how topics connect, and track progress '
      + 'node by node. Think roadmap.sh meets Notion and Linear.',
    facts: [['Role', 'Product, design & build'], ['Status', 'In development']],
    stack: ['Next.js', 'TypeScript', 'React Flow', 'Supabase', 'Zustand'],
    live: 'https://learning-os-opal.vercel.app',
  },
  p14_aqua: {
    name: 'Nila Aqua Systems',
    line: 'Website for a water purifier & filtration company.',
    desc: 'A clean three-page site for homes, businesses and industry: the treatment process '
      + 'explained stage by stage, every solution laid out, and one-tap WhatsApp enquiries.',
    facts: [['Role', 'Design & build']],
    stack: ['React', 'Vite', 'Tailwind'],
    shots: shots('p14_aqua', 3),
    note: 'Client site',
  },
  p15_news: {
    name: 'Autonomous AI News & LinkedIn Publishing Engine',
    line: 'Daily AI news, researched, designed and published to LinkedIn from the cloud.',
    desc: 'A scheduled ChatGPT task researches recent AI and tech news, checks the sources, and '
      + 'writes a caption and a branded infographic. GitHub Actions validates the package and '
      + 'posts it to a personal LinkedIn profile through the official LinkedIn API, with no '
      + 'always-on laptop.',
    facts: [
      ['Role', 'Design, AI engineering & integration'],
      ['Type', 'Personal production automation, AI-assisted build'],
      ['Status', 'First live post published 31 Dec 2026'],
    ],
    stack: ['ChatGPT', 'GitHub Actions', 'Python', 'LinkedIn API', 'OAuth 2.0 / OIDC', 'SHA-256'],
    proof: {
      url: 'https://www.linkedin.com/feed/update/urn:li:share:7544271918028238849/',
      label: 'View live post',
      date: '2026-12-31',
    },
    note: 'Private repository',
    study: {
      problem: 'Researching the day’s global AI news, checking the sources, designing an '
        + 'infographic and publishing it on LinkedIn took time every single day. The goal was a '
        + 'cloud workflow that does it end to end, without an additional paid publishing service '
        + 'and without a laptop that has to stay on.',
      solution: 'ChatGPT researches recent AI and technology developments, verifies reliable '
        + 'sources, writes an editorial caption and generates an infographic, then prepares a dated '
        + 'publication package in a private GitHub repository. A GitHub Actions workflow validates '
        + 'that package and publishes it to a personal LinkedIn profile through the official '
        + 'LinkedIn API, authorised with OAuth 2.0.',
      flow: [
        ['Scheduled ChatGPT task', 'Runs daily at 10:00 PM IST', 'ChatGPT'],
        ['Research & editorial checks', 'Recent global AI news, reliable sources verified', 'ChatGPT'],
        ['Caption & infographic', 'LinkedIn-ready caption and a branded image', 'ChatGPT'],
        ['Private GitHub queue', 'A dated publication package', 'GitHub'],
        ['GitHub Actions', 'Ubuntu runner, Python standard library', 'GitHub'],
        ['LinkedIn identity check', 'OAuth 2.0 / OpenID Connect member check', 'LinkedIn API'],
        ['Register & upload image', 'Strict upload-host validation', 'LinkedIn API'],
        ['Create public post', 'Text and image on the personal profile', 'LinkedIn API'],
        ['Receipt & notification', 'Publication state and post URL recorded', 'GitHub'],
      ],
      safeguards: [
        'Private repository and an encrypted GitHub Actions secret; no access token is hard-coded.',
        'Commit-pinned input, so what was prepared is exactly what gets published.',
        'SHA-256 checksum on the image, caption length checks and strict account validation.',
        'Upload URLs are accepted only from LinkedIn’s own upload hosts.',
        'A date-based, one-time publication lock and workflow concurrency control, designed so '
          + 'each date publishes only once.',
        'Fail-closed error handling: an uncertain result stops the run for manual '
          + 'reconciliation instead of retrying.',
        'A durable publication receipt with the post URL, and an enable/disable switch.',
        'Explicit approval was required before the first post went out.',
      ],
      verified: [
        'One live text-and-image public post was published on 31 December 2026. The LinkedIn API '
          + 'answered HTTP 201 and the post appeared on the profile.',
        'The daily schedule is set for 10:00 PM IST. The first unattended daily run has not been '
          + 'verified yet.',
        'No additional paid publishing subscription was needed for the verified test, subject to '
          + 'plan allowances.',
      ],
      lessons: [
        'Fail closed. When a publish result is uncertain, stopping for a human check is cheaper '
          + 'than a duplicate public post.',
        'Make publishing idempotent. A one-time lock per date and a durable receipt turn “did it '
          + 'post?” into a lookup instead of a guess.',
        'Pin and verify the input. A commit-pinned package and an image checksum mean the reviewed '
          + 'content is the published content.',
        'AI-assisted, human-verified. AI tools helped build the integration; the safeguards and a '
          + 'live end-to-end test are what make it trustworthy.',
      ],
    },
  },
};
