/* ======================================================================
   Helpers
   Content comes from the API (edited in /admin). Everything is inserted
   with textContent / DOM nodes, never innerHTML.
   ====================================================================== */

const $ = (sel, root = document) => root.querySelector(sel);
const ANIM = ['scroll-left', 'scroll-up', 'scroll-right'];
const SAFE_URL = /^(https?:\/\/|\/api\/|\/assets\/|\.\/assets\/)/i;

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
}

async function getJSON(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
}

function showState(container, message, retry) {
    const p = el('p', 'api-state', message);
    if (retry) {
        const btn = el('button', 'api-retry', 'Retry');
        btn.type = 'button';
        btn.addEventListener('click', retry);
        p.append(' ', btn);
    }
    container.replaceChildren(p);
}

/** Fill a section from an API endpoint, with loading / empty / error states. */
async function loadSection(container, path, build, emptyMessage, onData) {
    showState(container, 'Loading…');
    try {
        const rows = await getJSON(path);
        if (onData) onData(rows);
        if (!rows.length) showState(container, emptyMessage);
        else container.replaceChildren(...rows.map(build));
    } catch (err) {
        console.error(path, err);
        showState(container, 'Could not load this section.', () => loadSection(container, path, build, emptyMessage, onData));
    }
    revealOnScroll();
}

/* ======================================================================
   Content: texts, photo, links, resume
   ====================================================================== */

let typingTimer;
function typeText(text) {
    const out = $('#typedText');
    clearTimeout(typingTimer);
    out.textContent = '';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        out.textContent = text;
        return;
    }
    let i = 0;
    (function step() {
        if (i < text.length) {
            out.textContent += text[i++];
            typingTimer = setTimeout(step, 30);
        }
    })();
}

async function loadContent() {
    let c;
    try {
        c = await getJSON('/api/content');
    } catch (err) {
        console.error('content', err);
        $('#about-text').textContent = 'Could not load this section. Please refresh the page.';
        return;
    }

    if (c.hero_name) $('#heroName strong').textContent = c.hero_name;
    if (c.hero_intro) typeText(c.hero_intro);
    $('#about-text').textContent = c.about_text || '';
    // The experience card only appears once a value is set in the dashboard.
    const years = (c.years_experience || '').trim();
    $('#statYears').textContent = years;
    $('#experienceCard').hidden = !years;
    if (c.contact_phone) $('#contactPhone').textContent = c.contact_phone;
    if (c.footer_text) $('#footerText').textContent = c.footer_text;

    const photo = $('#moi img');
    if (c.profile_photo_url && SAFE_URL.test(c.profile_photo_url)) photo.src = c.profile_photo_url;

    // Social links: use the saved URL, hide the icon when the field is empty.
    document.querySelectorAll('[data-social]').forEach((a) => {
        const url = c[a.dataset.social];
        if (url && SAFE_URL.test(url)) a.href = url;
        else (a.closest('.link') || a).hidden = true;
    });

    // The resume button only appears once a CV has been uploaded.
    $('#resumeBtn').hidden = !c.cv_url;
    revealOnScroll();
}

/* ======================================================================
   Portfolio sections
   ====================================================================== */

function projectCard(p, i) {
    const card = el('article', `card ${ANIM[i % 3]}`);
    if (p.image_url && SAFE_URL.test(p.image_url)) {
        const img = el('img');
        img.src = p.image_url;
        img.alt = p.title;
        img.loading = 'lazy';
        card.append(img);
    }

    const content = el('div', 'card-content');
    content.append(el('h3', '', p.title), el('p', '', p.description));

    if (p.tags && p.tags.length) {
        const tags = el('div', 'tags');
        p.tags.forEach((t) => tags.append(el('span', 'tag', t)));
        content.append(tags);
    }

    const footer = el('div', 'card-footer');
    if (p.link_url && SAFE_URL.test(p.link_url)) {
        const a = el('a', 'link', (p.link_label || 'View project') + ' ↗');
        a.href = p.link_url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        footer.append(a);
    } else {
        footer.append(el('span'));
    }
    const more = el('a', 'details-btn', 'Details →');
    more.href = `project.html?id=${encodeURIComponent(p.id)}`;
    footer.append(more);

    content.append(footer);
    card.append(content);
    return card;
}

function serviceCard(s, i) {
    const card = el('div', `web ${ANIM[i % 3]}`);
    if (s.icon_url && SAFE_URL.test(s.icon_url)) {
        const wrap = el('div', 'Img');
        const img = el('img');
        img.src = s.icon_url;
        img.alt = '';
        wrap.append(img);
        card.append(wrap);
    }
    const text = el('div', 'textes');
    text.append(el('p', 'textedited', s.description));
    card.append(el('p', 'edit', s.title), text);
    return card;
}

function skillTile(s) {
    const tile = el('div', 'tech');
    const logo = el('div', 'logo');
    if (s.logo_url && SAFE_URL.test(s.logo_url)) {
        const img = el('img');
        img.src = s.logo_url;
        img.alt = s.name;
        img.loading = 'lazy';
        logo.append(img);
    } else {
        logo.textContent = s.name.charAt(0).toUpperCase();
    }
    tile.append(logo, el('div', 'name', s.name));
    if (s.category) tile.append(el('div', 'meta', s.category));
    return tile;
}

function certMeta(c) {
    const meta = [c.issuer];
    if (c.issued_on) {
        const d = new Date(`${c.issued_on}T00:00:00`);
        if (!Number.isNaN(d.getTime())) meta.push(d.toLocaleDateString('en-US', { year: 'numeric', month: 'short' }));
    }
    return meta.filter(Boolean).join(' · ');
}

/* Certificate preview: the whole certificate is the card (gallery style).
   Hover shows the title, click opens it large in a lightbox. */
function certCard(c) {
    const hasImg = c.image_url && SAFE_URL.test(c.image_url);
    const card = el('button', 'cert-card');
    card.type = 'button';
    card.setAttribute('aria-label', `View certificate: ${c.title}`);

    const frame = el('div', 'cert-frame');
    if (hasImg) {
        const img = el('img');
        img.src = c.image_url;
        img.alt = c.title;
        img.loading = 'lazy';
        frame.append(img);
    } else {
        frame.classList.add('cert-noimg');
        frame.append(el('span', '', c.title));
    }
    const shade = el('div', 'cert-shade');
    shade.append(el('strong', '', c.title));
    const line = certMeta(c);
    if (line) shade.append(el('span', '', line));
    shade.append(el('em', '', 'Click to enlarge'));
    frame.append(shade);
    card.append(frame);

    card.addEventListener('click', () => openCert(c, hasImg));
    return card;
}

let certBox;
/* One shared modal for certificates and project details. */
function openPanel() {
    if (!certBox) {
        certBox = el('div', 'cert-lightbox');
        certBox.setAttribute('role', 'dialog');
        certBox.setAttribute('aria-modal', 'true');
        certBox.addEventListener('click', (e) => { if (e.target === certBox) closeCert(); });
        document.body.append(certBox);
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCert(); });
    }
    certBox.replaceChildren();
    const panel = el('div', 'cert-panel');
    const close = el('button', 'cert-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', closeCert);
    panel.append(close);
    return { panel, close };
}

function showPanel(panel, close) {
    certBox.append(panel);
    certBox.classList.add('open');
    document.body.style.overflow = 'hidden';
    close.focus();
}

function openCert(c, hasImg) {
    const { panel, close } = openPanel();
    if (hasImg) {
        const img = el('img');
        img.src = c.image_url;
        img.alt = c.title;
        panel.append(img);
    }
    const info = el('div', 'cert-info');
    info.append(el('h3', '', c.title));
    const line = certMeta(c);
    if (line) info.append(el('p', '', line));
    if (c.credential_url && SAFE_URL.test(c.credential_url)) {
        const a = el('a', 'cert-verify', 'Verify / open original ↗');
        a.href = c.credential_url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        info.append(a);
    }
    panel.append(info);
    showPanel(panel, close);
}
function closeCert() {
    if (!certBox) return;
    certBox.classList.remove('open');
    document.body.style.overflow = '';
}

loadContent();
loadSection($('#projects-list'), '/api/projects', projectCard, 'Projects coming soon.', (rows) => {
    $('#statProjects').textContent = rows.length;
});
loadSection($('#services-list'), '/api/services', serviceCard, 'Services coming soon.');
loadSection($('#techstack'), '/api/skills', skillTile, 'Skills coming soon.');
loadSection($('#certificates'), '/api/certifications', certCard, 'Certifications coming soon.', (rows) => {
    $('#statCerts').textContent = rows.length;
});

/* ======================================================================
   Burger menu
   ====================================================================== */

const burger = $('#burger');
const menu = $('#menu');
burger.addEventListener('click', () => {
    burger.classList.toggle('active');
    menu.classList.toggle('active');
});

/* ======================================================================
   Scroll animation (also run after content is rendered, so cards that are
   already on screen appear without waiting for a scroll)
   ====================================================================== */

function revealOnScroll() {
    const windowHeight = window.innerHeight;
    document.querySelectorAll('.scroll-left, .scroll-right, .scroll-up').forEach((node) => {
        if (node.getBoundingClientRect().top < windowHeight - 100) node.classList.add('active');
        else node.classList.remove('active');
    });
}
window.addEventListener('scroll', revealOnScroll);
window.addEventListener('load', revealOnScroll);

/* ======================================================================
   Portfolio tabs (projects / certificates / tech stack)
   ====================================================================== */

function changerContenu(section, element) {
    const grids = {
        pro: [$('#projects-list'), 'grid'],
        certi: [$('#certificates'), 'grid'],
        tech: [$('#techstack'), 'grid'],
    };
    Object.values(grids).forEach(([grid]) => (grid.style.display = 'none'));
    const [grid, display] = grids[section];
    grid.style.display = display;

    document.querySelectorAll('.mini-Cadre').forEach((cadre) => cadre.classList.remove('is-active'));
    element.classList.add('is-active');
    revealOnScroll();
}

/* ======================================================================
   Contact form (EmailJS)
   ====================================================================== */

if (window.emailjs) emailjs.init('8WauUhvS-r5p8qTnh');

function sendEmail(e) {
    e.preventDefault();
    if (!window.emailjs) {
        alert('The message service could not be loaded. Please try again later.');
        return;
    }
    emailjs.sendForm('service_365fkfi', 'template_06r544h', '#contact-form')
        .then(() => {
            alert('Message sent!');
            $('#contact-form').reset();
        })
        .catch((err) => alert('Error: ' + (err && err.text ? err.text : err)));
}
