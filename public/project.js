/* Project detail page. Data comes from the API (managed in /admin).
   Everything is inserted with textContent / DOM nodes, never innerHTML.

   Admin tip: in a project's description, lines starting with "- " become the
   "Key Features" list; the other lines stay as the description. */

const root = document.getElementById('project');
const SAFE_URL = /^(https?:\/\/|\/api\/|\/assets\/|\.\/assets\/)/i;
const STATUS = { completed: 'Completed', in_progress: 'In progress', prototype: 'Prototype' };

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
}

function link(label, href, cls) {
    const a = el('a', cls, label);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
}

function state(message) {
    const box = el('div', 'pj-state');
    box.append(el('p', '', message));
    const back = el('a', 'pj-back', '← Back to projects');
    back.href = './#Portfolio showcase';
    box.append(back);
    root.replaceChildren(box);
}

function stat(value, label) {
    const s = el('div', 'pj-stat');
    s.append(el('strong', '', value), el('span', '', label));
    return s;
}

function render(p) {
    document.title = `${p.title} | Le3S Portfolio`;

    const lines = String(p.description || '').split('\n').map((l) => l.trim()).filter(Boolean);
    const features = lines.filter((l) => /^[-•*]\s+/.test(l)).map((l) => l.replace(/^[-•*]\s+/, ''));
    const text = lines.filter((l) => !/^[-•*]\s+/.test(l));

    const bar = el('div', 'pj-bar');
    const back = el('a', 'pj-back', '← Back');
    back.href = './#Portfolio showcase';
    const crumbs = el('p', 'pj-crumbs');
    crumbs.append('Projects  ›  ');
    crumbs.append(el('span', '', p.title));
    bar.append(back, crumbs);

    const grid = el('div', 'pj-grid');

    /* left column */
    const left = el('div', 'pj-left');
    left.append(el('h1', 'pj-title', p.title), el('div', 'pj-rule'));
    text.forEach((t) => left.append(el('p', 'pj-desc', t)));

    const stats = el('div', 'pj-stats');
    stats.append(stat(String((p.tags || []).length), 'Total Technologies'));
    stats.append(stat(p.year || STATUS[p.status] || '—', p.year ? STATUS[p.status] || 'Year' : 'Status'));
    left.append(stats);

    const actions = el('div', 'pj-actions');
    if (p.link_url && SAFE_URL.test(p.link_url)) {
        const isGit = /^https?:\/\/(www\.)?github\.com\//i.test(p.link_url);
        actions.append(link(isGit ? 'Github ↗' : (p.link_label || 'Live Demo') + ' ↗', p.link_url, 'pj-btn'));
    }
    if (actions.children.length) left.append(actions);

    if (p.tags && p.tags.length) {
        left.append(el('h2', 'pj-sub', 'Technologies Used'));
        const chips = el('div', 'pj-chips');
        p.tags.forEach((t) => chips.append(el('span', 'pj-chip', t)));
        left.append(chips);
    }

    /* right column */
    const right = el('div', 'pj-right');
    if (p.image_url && SAFE_URL.test(p.image_url)) {
        const frame = el('div', 'pj-shot');
        const img = el('img');
        img.src = p.image_url;
        img.alt = p.title;
        frame.append(img);
        right.append(frame);
    }
    if (features.length) {
        const card = el('div', 'pj-features');
        card.append(el('h2', '', '★  Key Features'));
        const ul = el('ul');
        features.forEach((f) => ul.append(el('li', '', f)));
        card.append(ul);
        right.append(card);
    }

    grid.append(left, right);
    root.replaceChildren(bar, grid);
}

async function load() {
    const id = new URLSearchParams(location.search).get('id');
    if (!/^\d+$/.test(id || '')) return state('Project not found.');
    try {
        const res = await fetch('/api/projects');
        if (!res.ok) throw new Error(String(res.status));
        const rows = await res.json();
        const p = rows.find((r) => String(r.id) === id);
        if (!p) return state('Project not found.');
        render(p);
    } catch (err) {
        console.error(err);
        state('Could not load this project. Please try again later.');
    }
}

load();
