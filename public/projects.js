/* Projects page: cards come from the API (managed in /admin).
   Everything is inserted with textContent / DOM nodes, never innerHTML. */

const list = document.getElementById('projects-list');
const SAFE_URL = /^(https?:\/\/|\/api\/|\/assets\/|\.\/assets\/)/i;
const STATUS = {
    completed: ['Completed', 'status-completed'],
    in_progress: ['In progress', 'status-progress'],
    prototype: ['Prototype', 'status-prototype'],
};

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
}

function showState(message, retry) {
    const p = el('p', 'api-state', message);
    if (retry) {
        const btn = el('button', 'api-retry', 'Retry');
        btn.type = 'button';
        btn.addEventListener('click', retry);
        p.append(' ', btn);
    }
    list.replaceChildren(p);
}

function projectCard(p) {
    const card = el('article', 'card');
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
        const a = el('a', 'link', p.link_label || 'View project');
        a.href = p.link_url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        footer.append(a);
    } else {
        footer.append(el('span'));
    }
    const [label, cls] = STATUS[p.status] || STATUS.completed;
    const right = el('span');
    if (p.year) right.append(el('span', 'note', p.year + ' '));
    right.append(el('span', `status-badge ${cls}`, label));
    footer.append(right);

    content.append(footer);
    card.append(content);
    return card;
}

async function load() {
    showState('Loading projects…');
    try {
        const res = await fetch('/api/projects');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rows = await res.json();
        if (!rows.length) showState('Projects coming soon.');
        else list.replaceChildren(...rows.map(projectCard));
    } catch (err) {
        console.error(err);
        showState('Could not load the projects.', load);
    }
}

load();
