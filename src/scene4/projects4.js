// What each project card opens into (see sheet4.js). Keyed by card id from
// layout4.js. shots: screenshots under public/projects/shots/ (captured by
// tools/capture_shots.mjs); when empty the card's own art is shown instead.
//   name   the project's real name     line   one-line summary
//   desc   a short paragraph           facts  [label, value] pairs
//   stack  technologies                live / repo  public links (optional)
//   note   shown when there is no public link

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
};
