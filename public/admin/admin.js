import { upload } from './vendor/blob-client.js';

/* ======================================================================
   Small helpers
   Everything shown on screen is built with DOM nodes and textContent,
   never innerHTML, so content coming from the database cannot inject code.
   ====================================================================== */

const $ = (sel, root = document) => root.querySelector(sel);

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key in el && key !== 'list') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function api(path, { method = 'GET', body, quiet401 = false } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  if (res.status === 401 && !quiet401) showLogin();
  let data = null;
  if (res.status !== 204) {
    try {
      data = await res.json();
    } catch {
      /* empty or non-JSON body */
    }
  }
  if (!res.ok) throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data?.details);
  return data;
}

function toast(message, type = 'ok') {
  const el = h('div', { class: `toast ${type === 'error' ? 'error' : ''}`, role: 'status' }, message);
  $('#toasts').append(el);
  setTimeout(() => el.remove(), type === 'error' ? 6000 : 3000);
}

function confirmDelete(title, text) {
  const dialog = $('#confirm-dialog');
  $('#confirm-title').textContent = title;
  $('#confirm-text').textContent = text;
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
    dialog.returnValue = 'cancel';
    dialog.showModal();
  });
}

/* ======================================================================
   Field definitions
   Limits mirror the API validation (src/routes/resources.js).
   ====================================================================== */

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_UPLOAD = 15 * 1024 * 1024;

const RESOURCES = {
  projects: {
    label: 'Projects',
    singular: 'project',
    endpoint: 'projects',
    titleKey: 'title',
    imageKey: 'image_url',
    meta: (r) => [r.year, r.status?.replace('_', ' '), ...(r.tags || [])],
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true, max: 120 },
      { key: 'description', label: 'Description', type: 'textarea', required: true, max: 600 },
      { key: 'image_url', label: 'Cover image', type: 'image', folder: 'images' },
      { key: 'tags', label: 'Tags', type: 'tags', hint: 'Separated by commas: React, Node.js' },
      { key: 'link_url', label: 'Link', type: 'url', hint: 'Live demo or GitHub repository' },
      { key: 'link_label', label: 'Link text', type: 'text', max: 40, hint: 'Example: View project, View code' },
      { key: 'year', label: 'Year', type: 'text', max: 20 },
      {
        key: 'status',
        label: 'Status',
        type: 'select',
        options: [
          ['completed', 'Completed'],
          ['in_progress', 'In progress'],
          ['prototype', 'Prototype'],
        ],
      },
    ],
    defaults: { status: 'completed', link_label: 'View project' },
  },
  certifications: {
    label: 'Certifications',
    singular: 'certification',
    endpoint: 'certifications',
    titleKey: 'title',
    imageKey: 'image_url',
    meta: (r) => [r.issuer, r.issued_on],
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true, max: 160 },
      { key: 'issuer', label: 'Issued by', type: 'text', max: 120 },
      { key: 'issued_on', label: 'Date', type: 'date' },
      { key: 'image_url', label: 'Image', type: 'image', folder: 'certificates' },
      {
        key: 'credential_url',
        label: 'Certificate file or verification link',
        type: 'image',
        folder: 'certificates',
        accept: [...IMAGE_TYPES, 'application/pdf'],
        hint: 'Upload the PDF, or paste the verification link. A PDF also generates the preview image automatically.',
        previewTo: 'image_url',
      },
    ],
    defaults: {},
  },
  skills: {
    label: 'Skills',
    singular: 'skill',
    endpoint: 'skills',
    titleKey: 'name',
    imageKey: 'logo_url',
    meta: (r) => [r.category],
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true, max: 60 },
      { key: 'category', label: 'Category', type: 'text', max: 60, hint: 'Example: Framework, Database, Language' },
      {
        key: 'logo_url',
        label: 'Logo',
        type: 'image',
        folder: 'images',
        hint: 'Paste a logo URL (SVG works) or upload a PNG',
      },
    ],
    defaults: {},
  },
  services: {
    label: 'Services',
    singular: 'service',
    endpoint: 'services',
    titleKey: 'title',
    imageKey: 'icon_url',
    meta: (r) => [r.description?.slice(0, 90) + (r.description?.length > 90 ? '…' : '')],
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true, max: 80 },
      { key: 'description', label: 'Description', type: 'textarea', required: true, max: 800 },
      { key: 'icon_url', label: 'Icon', type: 'image', folder: 'images' },
    ],
    defaults: {},
  },
};

const CONTENT_SECTIONS = [
  {
    title: 'Profile photo',
    fields: [
      {
        key: 'profile_photo_url',
        label: 'Photo',
        type: 'image',
        folder: 'images',
        hint: 'Shown here, next to the title, and in the About section of your site. A square or portrait picture works best.',
      },
    ],
  },
  {
    title: 'Home',
    fields: [
      { key: 'hero_name', label: 'Your name', type: 'text', max: 80 },
      { key: 'hero_intro', label: 'Typed introduction', type: 'textarea', max: 1500, hint: 'Typed letter by letter in the hero. Shorter is better.' },
    ],
  },
  {
    title: 'About me',
    fields: [
      { key: 'about_text', label: 'About text', type: 'textarea', max: 5000, tall: true, hint: 'A blank line starts a new paragraph.' },
      { key: 'years_experience', label: 'Years of experience', type: 'text', max: 20, hint: 'Shown in the stats card, e.g. 2 or 2+. Leave empty to hide the card.' },
    ],
  },
  { title: 'Contact', fields: [{ key: 'contact_phone', label: 'Phone number', type: 'text', max: 30 }] },
  {
    title: 'Social links',
    fields: [
      { key: 'social_linkedin', label: 'LinkedIn', type: 'url' },
      { key: 'social_github', label: 'GitHub', type: 'url' },
      { key: 'social_x', label: 'X (Twitter)', type: 'url' },
      { key: 'social_whatsapp', label: 'WhatsApp', type: 'url', hint: 'Format: https://wa.me/225XXXXXXXXXX' },
      { key: 'social_instagram', label: 'Instagram', type: 'url' },
      { key: 'social_tiktok', label: 'TikTok', type: 'url' },
    ],
  },
  { title: 'Footer', fields: [{ key: 'footer_text', label: 'Footer text', type: 'text', max: 200 }] },
];

/* ======================================================================
   Form fields
   buildField returns { el, get(), setError(msg) }
   ====================================================================== */

function isImageUrl(url) {
  if (typeof url !== 'string' || !url) return false;
  return /\.(png|jpe?g|webp|gif|svg|avif)(\?|$)/i.test(url);
}

function safeFileName(name) {
  const cleaned = name.toLowerCase().replace(/[^a-z0-9.\-_]+/g, '-').replace(/^[-.]+/, '');
  return cleaned.slice(-80) || 'file';
}

/** Render page 1 of a PDF to a JPEG blob (pdf.js is self-hosted, loaded on demand). */
async function pdfFirstPage(file) {
  const pdfjs = await import('/admin/vendor/pdf.min.js');
  pdfjs.GlobalWorkerOptions.workerSrc = '/admin/vendor/pdf.worker.min.js';
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  try {
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(3, 1600 / base.width) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!blob) throw new Error('could not render the PDF');
    return new File([blob], `preview-${safeFileName(file.name.replace(/.pdf$/i, ''))}.jpg`, { type: 'image/jpeg' });
  } finally {
    pdf.destroy();
  }
}

async function uploadFile(file, folder, allowedTypes) {
  if (!allowedTypes.includes(file.type)) {
    const names = allowedTypes.map((t) => t.split('/')[1].toUpperCase()).join(', ');
    throw new Error(`File type not allowed. Use: ${names}.`);
  }
  if (file.size > MAX_UPLOAD) throw new Error('File is too large (15 MB maximum).');
  try {
    const blob = await upload(`${folder}/${safeFileName(file.name)}`, file, {
      access: 'public',
      handleUploadUrl: '/api/upload',
      contentType: file.type,
    });
    return blob.url;
  } catch (err) {
    console.error(err);
    const reason = err && err.message ? err.message : 'unknown error';
    throw new Error(`Upload failed: ${reason}. You can also paste a URL instead.`);
  }
}

function buildField(field, value, onPdf) {
  const error = h('p', { class: 'field-error', hidden: true });
  const setError = (msg) => {
    error.textContent = msg || '';
    error.hidden = !msg;
  };
  const label = (control, extra) =>
    h('label', {}, field.label + (field.required ? ' *' : ''), control, extra, field.hint ? h('span', { class: 'hint' }, field.hint) : null, error);

  const blank = (v) => (v === null || v === undefined ? '' : String(v));

  switch (field.type) {
    case 'textarea': {
      const input = h('textarea', { value: blank(value), maxLength: field.max, style: field.tall ? 'min-height:320px' : null });
      return { el: label(input), get: () => input.value.trim() || null, setError };
    }
    case 'select': {
      const input = h('select', {}, field.options.map(([v, text]) => h('option', { value: v, selected: v === value }, text)));
      return { el: label(input), get: () => input.value, setError };
    }
    case 'tags': {
      const input = h('input', { type: 'text', value: Array.isArray(value) ? value.join(', ') : '' });
      return {
        el: label(input),
        get: () => input.value.split(',').map((t) => t.trim()).filter(Boolean),
        setError,
      };
    }
    case 'date': {
      const input = h('input', { type: 'date', value: blank(value).slice(0, 10) });
      return { el: label(input), get: () => input.value || null, setError };
    }
    case 'image': {
      const accept = field.accept || IMAGE_TYPES;
      const input = h('input', { type: 'url', value: blank(value), placeholder: 'https://… or upload a file', maxLength: 500 });
      const fileInput = h('input', { type: 'file', accept: accept.join(','), hidden: true });
      const preview = h('img', { class: 'preview', alt: '', hidden: true, referrerPolicy: 'no-referrer' });
      const status = h('span', { class: 'muted' });
      const button = h('button', { class: 'btn small', type: 'button' }, 'Upload');

      const refreshPreview = () => {
        const url = input.value.trim();
        const show = url && isImageUrl(url);
        preview.hidden = !show;
        if (show) preview.src = url;
      };
      preview.addEventListener('error', () => (preview.hidden = true));
      input.addEventListener('input', refreshPreview);
      button.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        fileInput.value = '';
        if (!file) return;
        button.disabled = true;
        status.textContent = 'Uploading…';
        setError('');
        try {
          input.value = await uploadFile(file, field.folder || 'images', accept);
          refreshPreview();
          if (onPdf && file.type === 'application/pdf') {
            status.textContent = 'Generating preview image…';
            try {
              await onPdf(file);
            } catch (err) {
              console.error(err);
              setError(`PDF uploaded, but the preview image could not be generated (${err.message}). Upload an image manually.`);
            }
          }
        } catch (err) {
          setError(err.message);
        } finally {
          button.disabled = false;
          status.textContent = '';
        }
      });
      refreshPreview();
      const row = h('div', { class: 'upload-row' }, input, button, fileInput);
      return {
        el: label(row, [status, preview]),
        get: () => input.value.trim() || null,
        set: (url) => {
          input.value = url;
          refreshPreview();
        },
        setError,
      };
    }
    default: {
      const input = h('input', { type: field.type === 'url' ? 'url' : 'text', value: blank(value), maxLength: field.max || (field.type === 'url' ? 500 : 200) });
      return { el: label(input), get: () => input.value.trim() || null, setError };
    }
  }
}

/** Show API validation errors under the matching fields. Returns true if handled. */
function showFieldErrors(fieldMap, err) {
  if (!(err instanceof ApiError) || !err.details) return false;
  let any = false;
  for (const [key, msg] of Object.entries(err.details)) {
    if (fieldMap[key]) {
      fieldMap[key].setError(msg);
      any = true;
    }
  }
  return any;
}

/* ======================================================================
   Item form dialog (create / edit)
   ====================================================================== */

function openItemForm(cfg, item) {
  const dialog = $('#form-dialog');
  const form = $('#item-form');
  const errorBox = $('#form-error');
  const saveBtn = $('#form-save');
  const isEdit = Boolean(item);

  $('#form-title').textContent = `${isEdit ? 'Edit' : 'New'} ${cfg.singular}`;
  errorBox.hidden = true;

  const values = item || cfg.defaults;
  const fieldMap = {};
  for (const f of cfg.fields) {
    const onPdf = f.previewTo
      ? async (file) => {
          const target = fieldMap[f.previewTo];
          const current = target.get();
          // Keep a manually chosen image; replace an empty or auto-generated one.
          if (current && !current.includes('/preview-')) return;
          const img = await pdfFirstPage(file);
          target.set(await uploadFile(img, 'certificates', ['image/jpeg']));
        }
      : null;
    fieldMap[f.key] = buildField(f, values[f.key], onPdf);
  }

  const published = h('input', { type: 'checkbox', checked: item ? item.published : true });
  const publishedRow = h('label', { class: 'check' }, published, 'Visible on the site');

  $('#form-fields').replaceChildren(...cfg.fields.map((f) => fieldMap[f.key].el), publishedRow);

  form.onsubmit = async (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    Object.values(fieldMap).forEach((f) => f.setError(''));

    const payload = { published: published.checked };
    for (const f of cfg.fields) payload[f.key] = fieldMap[f.key].get();

    saveBtn.disabled = true;
    try {
      if (isEdit) await api(`/${cfg.endpoint}/${item.id}`, { method: 'PUT', body: payload });
      else await api(`/${cfg.endpoint}`, { method: 'POST', body: payload });
      dialog.close();
      toast(isEdit ? 'Saved' : 'Created');
      renderView();
    } catch (err) {
      if (!showFieldErrors(fieldMap, err)) {
        errorBox.textContent = err.message;
        errorBox.hidden = false;
      }
    } finally {
      saveBtn.disabled = false;
    }
  };

  dialog.showModal();
  dialog.querySelector('input, textarea, select')?.focus();
}

$('#form-cancel').addEventListener('click', () => $('#form-dialog').close());

/* ======================================================================
   Views
   ====================================================================== */

const VIEWS = {
  ...Object.fromEntries(Object.entries(RESOURCES).map(([key, cfg]) => [key, { label: cfg.label, render: () => renderList(cfg) }])),
  content: { label: 'Site content', render: renderContent },
  resume: { label: 'Resume (CV)', render: renderResume },
};

let renderToken = 0; // ignore results of a view the user already left

function currentKey() {
  const key = location.hash.slice(1);
  return VIEWS[key] ? key : 'projects';
}

async function renderView() {
  const key = currentKey();
  const view = VIEWS[key];
  const token = ++renderToken;

  $('#view-title').textContent = view.label;
  for (const btn of $('#nav').children) {
    if (btn.dataset.key === key) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  }

  const addBtn = $('#add-btn');
  const cfg = RESOURCES[key];
  addBtn.hidden = !cfg;
  addBtn.onclick = cfg ? () => openItemForm(cfg) : null;
  addBtn.textContent = cfg ? `+ Add ${cfg.singular}` : '';

  $('#view').replaceChildren(h('p', { class: 'muted' }, 'Loading…'));
  try {
    const content = await view.render();
    if (token === renderToken) $('#view').replaceChildren(content);
  } catch (err) {
    if (token !== renderToken || err.status === 401) return;
    $('#view').replaceChildren(
      h('div', { class: 'empty' }, h('p', {}, `Could not load: ${err.message}`), h('button', { class: 'btn', style: 'margin-top:1rem', onclick: renderView }, 'Retry')),
    );
  }
}

/* ---------- Lists (projects, certifications, skills, services) ---------- */

async function renderList(cfg) {
  const rows = await api(`/${cfg.endpoint}/_all`);

  if (!rows.length) {
    return h('div', { class: 'empty' }, `No ${cfg.label.toLowerCase()} yet. Use “Add ${cfg.singular}” to create the first one.`);
  }

  const move = async (index, delta) => {
    const ids = rows.map((r) => r.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(index + delta, 0, moved);
    try {
      await api(`/${cfg.endpoint}/reorder`, { method: 'PUT', body: { ids } });
      renderView();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const toggle = async (row) => {
    try {
      await api(`/${cfg.endpoint}/${row.id}`, { method: 'PUT', body: { published: !row.published } });
      toast(row.published ? 'Hidden from the site' : 'Visible on the site');
      renderView();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const remove = async (row) => {
    const ok = await confirmDelete(`Delete “${row[cfg.titleKey]}”?`, 'This cannot be undone. To keep it but hide it from the site, use Hide instead.');
    if (!ok) return;
    try {
      await api(`/${cfg.endpoint}/${row.id}`, { method: 'DELETE' });
      toast('Deleted');
      renderView();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return h(
    'div',
    { class: 'list' },
    rows.map((row, i) => {
      const imageUrl = row[cfg.imageKey];
      const thumb = h('div', { class: 'thumb' }, imageUrl && isImageUrl(imageUrl) ? h('img', { src: imageUrl, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer' }) : '–');
      const meta = cfg.meta(row).filter(Boolean).join(' · ');
      return h(
        'div',
        { class: `row ${row.published ? '' : 'draft'}` },
        thumb,
        h('div', {}, h('div', { class: 'row-title' }, row.published ? null : h('span', { class: 'badge' }, 'Hidden'), row[cfg.titleKey]), h('div', { class: 'row-meta' }, meta)),
        h(
          'div',
          { class: 'row-actions' },
          h('button', { class: 'btn small', title: 'Move up', 'aria-label': 'Move up', disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
          h('button', { class: 'btn small', title: 'Move down', 'aria-label': 'Move down', disabled: i === rows.length - 1, onclick: () => move(i, 1) }, '↓'),
          h('button', { class: 'btn small', onclick: () => toggle(row) }, row.published ? 'Hide' : 'Show'),
          h('button', { class: 'btn small', onclick: () => openItemForm(cfg, row) }, 'Edit'),
          h('button', { class: 'btn small danger', onclick: () => remove(row) }, 'Delete'),
        ),
      );
    }),
  );
}

/* ---------- Site content ---------- */

async function renderContent() {
  const data = await api('/content');
  const fieldMap = {};
  const panels = CONTENT_SECTIONS.map((section) =>
    h(
      'section',
      { class: 'panel' },
      h('h2', {}, section.title),
      section.fields.map((f) => {
        fieldMap[f.key] = buildField(f, data[f.key]);
        return fieldMap[f.key].el;
      }),
    ),
  );

  const errorBox = h('p', { class: 'form-error', hidden: true });
  const saveBtn = h('button', { class: 'btn primary', type: 'submit' }, 'Save changes');
  const form = h('form', { novalidate: true }, panels, errorBox, h('div', { class: 'form-actions' }, saveBtn));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    Object.values(fieldMap).forEach((f) => f.setError(''));
    const payload = Object.fromEntries(Object.entries(fieldMap).map(([k, f]) => [k, f.get()]));
    saveBtn.disabled = true;
    try {
      await api('/content', { method: 'PUT', body: payload });
      setBrandPhoto(payload.profile_photo_url);
      toast('Content saved');
    } catch (err) {
      if (!showFieldErrors(fieldMap, err)) {
        errorBox.textContent = err.message;
        errorBox.hidden = false;
      }
    } finally {
      saveBtn.disabled = false;
    }
  });
  return form;
}

/* ---------- Resume ---------- */

async function renderResume() {
  const data = await api('/content');
  const current = data.cv_url;

  const status = h('p', { class: 'muted' });
  const errorBox = h('p', { class: 'form-error', hidden: true });
  const fileInput = h('input', { type: 'file', accept: 'application/pdf', hidden: true });
  const button = h('button', { class: 'btn primary', type: 'button', onclick: () => fileInput.click() }, current ? 'Replace resume' : 'Upload resume');

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    errorBox.hidden = true;
    button.disabled = true;
    status.textContent = 'Uploading…';
    try {
      const url = await uploadFile(file, 'cv', ['application/pdf']);
      await api('/cv', { method: 'PUT', body: { url } });
      toast('Resume updated');
      renderView();
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.hidden = false;
      status.textContent = '';
      button.disabled = false;
    }
  });

  return h(
    'section',
    { class: 'panel' },
    h('h2', {}, 'Current resume'),
    current
      ? h('p', {}, h('a', { href: '/api/cv', target: '_blank', rel: 'noopener' }, 'Open current resume ↗'))
      : h('p', { class: 'muted' }, 'No resume uploaded yet.'),
    h('p', { class: 'muted', style: 'margin:0.75rem 0 1rem' }, 'The “Download my resume” button on your site always serves the latest file. Uploading a new PDF replaces the old one.'),
    button,
    fileInput,
    status,
    errorBox,
  );
}

/* ======================================================================
   Auth & startup
   ====================================================================== */

function showLogin() {
  $('#app-view').hidden = true;
  $('#login-view').hidden = false;
  $('#login-form input[name="password"]').value = '';
}

function setBrandPhoto(url) {
  const img = $('#brand-photo');
  if (url) {
    img.src = url;
    img.hidden = false;
  } else {
    img.hidden = true;
  }
}
$('#brand-photo').addEventListener('error', () => ($('#brand-photo').hidden = true));

function showApp() {
  $('#login-view').hidden = true;
  $('#app-view').hidden = false;
  api('/content').then((c) => setBrandPhoto(c.profile_photo_url)).catch(() => {});
  renderView();
}

$('#nav').replaceChildren(
  ...Object.entries(VIEWS).map(([key, view]) => h('button', { type: 'button', 'data-key': key, onclick: () => (location.hash = key) }, view.label)),
);
window.addEventListener('hashchange', () => {
  if (!$('#app-view').hidden) renderView();
});

$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const errorBox = $('#login-error');
  const submit = form.querySelector('button[type="submit"]');
  errorBox.hidden = true;
  submit.disabled = true;
  try {
    await api('/auth/login', {
      method: 'POST',
      quiet401: true,
      body: { email: form.email.value, password: form.password.value },
    });
    showApp();
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.hidden = false;
  } finally {
    submit.disabled = false;
  }
});

$('#logout').addEventListener('click', async () => {
  try {
    await api('/auth/logout', { method: 'POST', quiet401: true });
  } finally {
    showLogin();
  }
});

(async () => {
  try {
    await api('/auth/me', { quiet401: true });
    showApp();
  } catch {
    showLogin();
  }
})();
