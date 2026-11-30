// Fills the database with what the site currently shows, so nothing is lost
// when it switches to the API. Safe to re-run: it only fills EMPTY tables and
// never overwrites a site_content key that already exists.
import { query } from '../src/lib/db.js';

const CONTENT = {
  profile_photo_url: '/assets/WhatsApp_Image_2025-03-08_at_09.24.03-removebg-preview.png',
  hero_name: 'Sibli Salomon SIBLI',
  hero_intro:
    'Hello, I am Sibli, an engineering student at the Félix Houphouët-Boigny National Polytechnic Institute (INPHB). I am currently pursuing my studies in information and communication science and technology (STIC). Passionate about new technologies, data science, artificial intelligence (AI), and web development, I put my skills into practice through various innovative projects. In my portfolio, you will discover my achievements and the extent of my skills in these fascinating fields. Welcome!',
  about_text:
    "Welcome to my world! I'm Sibli, an aspiring engineer with a passion for new technologies, artificial intelligence, data science, and web development. Curious by nature and eager for challenges, I transform lines of code into interactive experiences, algorithms into intelligent solutions, and ideas into digital realities.\n\nMy mission? To design futuristic and intuitive interfaces, develop robust systems, and push innovation ever further. My background in information science and technology (IST) at INPHB allows me to explore the depths of digital technology, from powerful back-end systems to cutting-edge interfaces.\n\nWhy me? Because I don't just follow technology... I shape it. I am a creator, a thinker, and a builder of interactive experiences. My ambition? To become a Data Scientist & Full Stack Developer, and push the boundaries of what is possible through code.\n\nIf you're looking for someone who sees beyond pixels and command lines, you've come to the right place. Welcome to my digital world.",
  contact_phone: '+225 0714253365',
  social_x: 'https://x.com/SalomonSibli',
  social_whatsapp: 'https://wa.me/2250714253365',
  social_tiktok: 'https://www.tiktok.com/@thekingsalomon02',
  social_instagram: 'https://www.instagram.com/theking_salomon',
  social_linkedin: 'https://www.linkedin.com/in/sibli-salomon-sibli-680b99268/',
  social_github: 'https://github.com/KingSSSdev',
  footer_text: 'All rights reserved - ScaleThink - © 2025',
};

const PROJECTS = [
  {
    title: 'Interactive Dashboard',
    description: 'A dynamic dashboard that allows you to view data in real time with elegant graphics.',
    image_url: '/assets/Data%20center%20dashboard.jpeg',
    tags: ['React', 'Node.js'],
    link_url: 'https://vercel.com/kingsssdevs-projects/dashbord-workflow',
    link_label: 'View project',
    year: '2025',
    status: 'completed',
  },
  {
    title: '3D Portfolio',
    description: 'An immersive portfolio with 3D effects and smooth interactions to showcase my creations.',
    image_url:
      '/assets/Graphic%20Design%20Portfolio%20Projects%20__%20Photos,%20videos,%20logos,%20illustrations%20and%20branding.jpeg',
    tags: ['HTML', 'CSS', 'JavaScript'],
    link_url: 'https://github.com/KingSSSdev/Pojet_Porfolio',
    link_label: 'View code',
    year: '2024',
    status: 'completed',
  },
  {
    title: 'AI Chatbot',
    description: 'An intelligent conversational assistant that can help developers solve their coding problems.',
    image_url: '/assets/How%20to%20Delete%20ChatGPT%20History%20(Full%20Guide).jpg',
    tags: ['Python', 'NLP'],
    link_url: null,
    link_label: 'Details',
    year: null,
    status: 'prototype',
  },
];

const dev = (path) => `https://cdn.jsdelivr.net/gh/devicons/devicon/icons/${path}`;
const SKILLS = [
  ['HTML5', 'Markup', dev('html5/html5-plain.svg')],
  ['CSS3', 'Styles', dev('css3/css3-plain.svg')],
  ['JavaScript', 'Language', dev('javascript/javascript-original.svg')],
  ['React', 'UI', dev('react/react-original.svg')],
  ['Node.js', 'Runtime', dev('nodejs/nodejs-original.svg')],
  ['Python', 'Data / Scripts', dev('python/python-original.svg')],
  ['Java', 'Backend', dev('java/java-original.svg')],
  ['PHP', 'Server', dev('php/php-original.svg')],
  ['PostgreSQL', 'Database', dev('postgresql/postgresql-original.svg')],
  ['Flutter', 'Framework', dev('flutter/flutter-original.svg')],
];

const SERVICES = [
  {
    title: 'Web Development',
    description:
      'Whether you are an individual looking for an elegant portfolio or a company seeking to make a lasting impression, I design modern and impactful websites. Each project is designed to highlight your identity, attract your audience, and offer a smooth and immersive experience.',
    icon_url: '/assets/web-design.png',
  },
  {
    title: 'Application Development',
    description:
      "I design mobile and desktop applications that turn ideas into useful, elegant experiences. Whether it's an app to simplify users' daily tasks or a robust business solution, I build performant, scalable, and user-centered products.",
    icon_url: '/assets/ux-interface.png',
  },
  {
    title: 'AI & Digital Strategy',
    description:
      'I develop practical digital strategies that combine user research, analytics and AI to increase engagement and business value. I also build AI tools (chatbots, predictive models and automation pipelines) that put those strategies into action and scale with your needs.',
    icon_url: '/assets/IA.png',
  },
];

async function isEmpty(table) {
  const [{ count }] = await query(`SELECT count(*)::int AS count FROM ${table}`);
  return count === 0;
}

for (const [key, value] of Object.entries(CONTENT)) {
  await query(`INSERT INTO site_content (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING`, [key, value]);
}
console.log('site_content: ok');

if (await isEmpty('projects')) {
  for (const [i, p] of PROJECTS.entries()) {
    await query(
      `INSERT INTO projects (title, description, image_url, tags, link_url, link_label, year, status, position)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [p.title, p.description, p.image_url, p.tags, p.link_url, p.link_label, p.year, p.status, i],
    );
  }
  console.log(`projects: ${PROJECTS.length} added`);
}

if (await isEmpty('skills')) {
  for (const [i, [name, category, logo]] of SKILLS.entries()) {
    await query(`INSERT INTO skills (name, category, logo_url, position) VALUES ($1, $2, $3, $4)`, [name, category, logo, i]);
  }
  console.log(`skills: ${SKILLS.length} added`);
}

if (await isEmpty('services')) {
  for (const [i, s] of SERVICES.entries()) {
    await query(`INSERT INTO services (title, description, icon_url, position) VALUES ($1, $2, $3, $4)`, [s.title, s.description, s.icon_url, i]);
  }
  console.log(`services: ${SERVICES.length} added`);
}

console.log('Done. Certifications start empty: add yours from the dashboard.');
