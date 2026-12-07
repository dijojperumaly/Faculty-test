/* Faculty Curriculum Management System — application logic.
   Everything faculty-specific lives in js/config.js; everything academic lives in /materials.
   All dynamic text is inserted with textContent / DOM nodes (never innerHTML), and
   uploaded files are only displayed as text, never executed. */
(() => {
'use strict';

const CFG = window.FACULTY_CONFIG;
const F = CFG.faculty, C = CFG.college;
const UNASSIGNED = 'unassigned';
const INDEX_URL = 'materials/academic-index.json';
const SAFE_ID = /^[a-z0-9][a-z0-9-]*$/i;
const $ = (s, r = document) => r.querySelector(s);

/* ------------------------------------------------------------------ helpers */
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) {
    if (k == null || k === false) continue;
    e.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
  return e;
}
const uniq = a => [...new Set(a)];
const nat = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true });
const label = v => (v === UNASSIGNED ? 'Not yet confirmed' : v);
const yearStart = y => parseInt(y, 10) || 0;
const yearSort = (a, b) => (a === UNASSIGNED) - (b === UNASSIGNED) || yearStart(b) - yearStart(a);
const titleCase = s => s.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const extOf = f => (String(f).split('.').pop() || '').toLowerCase();
const isHttp = u => /^https?:\/\//i.test(u || '');
const nonEmpty = a => Array.isArray(a) && a.length > 0;

/* Relative-path validation: no absolute paths, schemes, backslashes or "..". */
function safeRel(p) {
  if (typeof p !== 'string' || !p) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(p) || p.startsWith('/') || p.includes('\\') || p.includes('\0')) return null;
  const out = [];
  for (const s of p.split('/')) {
    if (s === '' || s === '.') continue;
    if (s === '..') return null;
    out.push(s);
  }
  return out.length ? out : null;
}
const encPath = segs => segs.map(encodeURIComponent).join('/'); // handles spaces & special characters
const subjectDir = p => { const s = safeRel(p); return s && s[0] === 'materials' && s.length > 1 ? s : null; };

/* Image with graceful fallback when the file is missing. */
function picture(src, alt, cls, fallbackText) {
  const img = el('img', { src, alt, class: cls });
  img.addEventListener('error', () => img.replaceWith(el('span', { class: (cls || '') + ' logo-fallback photo-fallback', role: 'img', 'aria-label': alt }, fallbackText)), { once: true });
  return img;
}
const initials = n => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();

/* --------------------------------------------------------------- data layer */
async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`);
  return r.json();
}
let indexCache;
async function loadIndex() {
  if (!indexCache) {
    const d = await getJSON(INDEX_URL);
    const seen = new Set();
    indexCache = (d.subjects || []).filter(s => {
      const ok = s && SAFE_ID.test(s.id || '') && !seen.has(s.id) && s.subjectName && subjectDir(s.path);
      if (ok) seen.add(s.id); else console.warn('Skipped invalid academic-index entry:', s);
      return ok;
    });
  }
  return indexCache;
}
const detailCache = new Map();
function loadDetail(s) {
  if (!detailCache.has(s.id)) {
    const dir = subjectDir(s.path), base = encPath(dir) + '/';
    detailCache.set(s.id, Promise.all([
      getJSON(base + 'subject.json'),
      getJSON(base + 'materials.json').catch(() => ({ materials: [] }))
    ]).then(([meta, mat]) => ({ meta, dir, materials: Array.isArray(mat.materials) ? mat.materials : [] })));
  }
  return detailCache.get(s.id);
}

/* ---------------------------------------------------------------- file kinds */
const KIND = {};
const reg = (kind, preview, ...exts) => exts.forEach(e => (KIND[e] = { kind, preview }));
reg('pdf', 'pdf', 'pdf');
reg('doc', null, 'doc', 'docx');
reg('ppt', null, 'ppt', 'pptx');
reg('sheet', null, 'xls', 'xlsx');
reg('sheet', 'text', 'csv');
reg('image', 'image', 'jpg', 'jpeg', 'png', 'webp');
reg('text', 'text', 'txt');
reg('text', 'md', 'md', 'markdown');
reg('code', 'text', 'py', 'c', 'cpp', 'java', 'js', 'sql');
reg('zip', null, 'zip');

function fileIcon(ext, kind) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 42 50'); svg.setAttribute('class', 'file-icon k-' + kind); svg.setAttribute('aria-hidden', 'true');
  const add = (n, a, t) => { const x = document.createElementNS(NS, n); for (const k in a) x.setAttribute(k, a[k]); if (t) x.textContent = t; svg.append(x); };
  add('path', { class: 'page', d: 'M4 2h24l10 10v36H4z' });
  add('path', { class: 'page', d: 'M28 2v10h10' });
  add('rect', { class: 'band', x: 4, y: 28, width: 34, height: 14 });
  add('text', { x: 21, y: 38.5, fill: '#fff', style: 'fill:#fff' }, ext.slice(0, 4).toUpperCase());
  return svg;
}

/* --------------------------------------------------------- markdown (safe) */
function renderMarkdown(src) {
  const root = el('div', { class: 'md' });
  const inline = t => {
    const f = document.createDocumentFragment(), re = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
    let last = 0, m;
    while ((m = re.exec(t))) {
      if (m.index > last) f.append(t.slice(last, m.index));
      const k = m[0];
      f.append(k[0] === '`' ? el('code', {}, k.slice(1, -1)) : k.startsWith('**') ? el('strong', {}, k.slice(2, -2)) : el('em', {}, k.slice(1, -1)));
      last = re.lastIndex;
    }
    if (last < t.length) f.append(t.slice(last));
    return f;
  };
  const lines = src.replace(/\r/g, '').split('\n');
  let para = [], list = null, i = 0, m;
  const flush = () => { if (para.length) root.append(el('p', {}, inline(para.join(' ')))); para = []; };
  while (i < lines.length) {
    const ln = lines[i];
    if (/^```/.test(ln)) {
      flush(); list = null; const code = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      root.append(el('pre', {}, el('code', {}, code.join('\n')))); i++; continue;
    }
    if ((m = ln.match(/^(#{1,4})\s+(.*)/))) { flush(); list = null; root.append(el('h' + (m[1].length + 1), {}, inline(m[2]))); }
    else if ((m = ln.match(/^\s*([-*]|\d+\.)\s+(.*)/))) {
      flush(); const ord = /\d/.test(m[1]);
      if (!list || list.tagName !== (ord ? 'OL' : 'UL')) { list = el(ord ? 'ol' : 'ul'); root.append(list); }
      list.append(el('li', {}, inline(m[2])));
    }
    else if ((m = ln.match(/^>\s?(.*)/))) { flush(); list = null; root.append(el('blockquote', {}, inline(m[1]))); }
    else if (/^---+$/.test(ln.trim())) { flush(); list = null; root.append(el('hr')); }
    else if (!ln.trim()) { flush(); list = null; }
    else para.push(ln.trim());
    i++;
  }
  flush();
  return root;
}

/* ------------------------------------------------------------ preview dialog */
function openPreview(title, url, info) {
  const dlg = $('#preview');
  const body = el('div', { class: 'preview-body' }, el('div', { class: 'spinner', role: 'status', 'aria-label': 'Loading preview' }));
  dlg.replaceChildren(
    el('div', { class: 'preview-head' },
      el('h3', {}, title),
      el('a', { class: 'btn small outline', href: url, download: '' }, 'Download'),
      el('button', { class: 'btn small', type: 'button', onclick: () => dlg.close() }, 'Close')),
    body);
  dlg.showModal();
  const fail = msg => body.replaceChildren(el('div', { class: 'state error', role: 'alert' }, el('h3', {}, 'Preview unavailable'), el('p', {}, msg)));
  if (info.preview === 'pdf') body.replaceChildren(el('iframe', { src: url, title }));
  else if (info.preview === 'image') {
    const img = el('img', { src: url, alt: title });
    img.addEventListener('error', () => fail('The image could not be loaded. Check the file path in materials.json.'));
    body.replaceChildren(img);
  } else {
    fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(t => {
      const MAX = 300000, cut = t.length > MAX;
      const txt = cut ? t.slice(0, MAX) : t;
      body.replaceChildren(info.preview === 'md' ? renderMarkdown(txt) : el('pre', {}, txt),
        cut ? el('p', { class: 'notice' }, 'Preview shortened. Download the file to read everything.') : null);
    }).catch(() => fail('The file could not be loaded. Check that it exists and that the path in materials.json is correct.'));
  }
}
document.addEventListener('click', e => { const d = $('#preview'); if (d && e.target === d) d.close(); });

/* ----------------------------------------------------------- shared UI parts */
const NAV = [['Home', 'index.html', 'home'], ['Subjects', 'subjects.html', 'subjects'], ['Academic Archive', 'archive.html', 'archive'],
             ['Faculty Profile', 'profile.html', 'profile'], ['Contact', 'profile.html#contact', 'contact']];
const page = document.body.dataset.page;

function applyTheme() {
  const r = document.documentElement.style;
  r.setProperty('--brand', CFG.theme.primary); r.setProperty('--accent', CFG.theme.accent);
  let t = null; try { t = localStorage.getItem('theme'); } catch (e) { /* storage may be blocked */ }
  if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
}
function renderChrome() {
  const header = $('#site-header');
  const menuBtn = el('button', { class: 'icon-btn menu-btn', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'nav' }, 'Menu');
  const themeBtn = el('button', { class: 'icon-btn', type: 'button' });
  const setLabel = () => { themeBtn.textContent = document.documentElement.dataset.theme === 'dark' ? 'Light mode' : 'Dark mode'; };
  themeBtn.addEventListener('click', () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; try { localStorage.setItem('theme', t); } catch (e) {} setLabel();
  });
  setLabel();
  const nav = el('nav', { class: 'nav', id: 'nav', 'aria-label': 'Main' },
    NAV.map(([t, h, k]) => el('a', { href: h, 'aria-current': k === page ? 'page' : null }, t)), themeBtn);
  menuBtn.addEventListener('click', () => menuBtn.setAttribute('aria-expanded', String(nav.classList.toggle('open'))));
  header.append(el('div', { class: 'wrap nav-bar' },
    el('a', { class: 'brand', href: 'index.html' }, picture(C.logo, C.shortName + ' logo', '', C.shortName[0]), el('span', {}, F.name)),
    menuBtn, nav));
  $('#site-footer').append(el('div', { class: 'wrap footer-grid' },
    el('div', {}, el('strong', {}, F.name), el('br'), F.designation + ', ' + F.department),
    el('div', {}, 'An individual faculty resource portal. Not the official website of ', el('a', { href: C.website, target: '_blank', rel: 'noopener' }, C.name), '.')));
}
function setTitle(part) { document.title = (part ? part + ' | ' : '') + CFG.siteTitle; }
const loading = () => el('div', { class: 'spinner', role: 'status', 'aria-label': 'Loading' });
function stateBox(title, msg, isError) {
  return el('div', { class: 'state' + (isError ? ' error' : ''), role: isError ? 'alert' : null }, el('h3', {}, title), el('p', {}, msg));
}
function showError(main, err, title = 'Something went wrong') {
  console.error(err);
  const offline = err instanceof TypeError;
  main.replaceChildren(el('div', { class: 'wrap section' }, stateBox(title,
    offline ? 'The data files could not be fetched. Serve this folder over HTTP (for example VS Code Live Server) instead of opening the HTML file directly.' : (err && err.message) || String(err), true)));
}
const fill = (sel, values, allLabel) => sel.replaceChildren(el('option', { value: '' }, allLabel), values.map(v => el('option', { value: v }, label(v))));
function field(id, text, control) { control.id = id; return el('div', { class: 'field' }, el('label', { for: id }, text), control); }

/* Cascading Year -> Branch -> Semester selects built from the index. */
function cascade(pool, state, sels, onChange) {
  const [selY, selB, selS] = sels;
  const refresh = () => {
    const yrs = uniq(pool.map(s => s.academicYear)).sort(yearSort);
    fill(selY, yrs, 'All academic years'); if (!yrs.includes(state.year)) state.year = ''; selY.value = state.year;
    const bp = pool.filter(s => !state.year || s.academicYear === state.year);
    const brs = uniq(bp.map(s => s.branch)).sort(nat);
    fill(selB, brs, 'All branches'); if (!brs.includes(state.branch)) state.branch = ''; selB.value = state.branch;
    const sp = bp.filter(s => !state.branch || s.branch === state.branch);
    const sms = uniq(sp.map(s => s.semester)).sort(nat);
    fill(selS, sms, 'All semesters'); if (!sms.includes(state.sem)) state.sem = ''; selS.value = state.sem;
  };
  selY.addEventListener('change', () => { state.year = selY.value; refresh(); onChange(); });
  selB.addEventListener('change', () => { state.branch = selB.value; refresh(); onChange(); });
  selS.addEventListener('change', () => { state.sem = selS.value; onChange(); });
  refresh();
}

/* ------------------------------------------------------------- subject card */
function subjectCard(s, d) {
  const modules = d ? d.meta.modules.length + (d.meta.modulesConfirmed === false ? ' (placeholder)' : '') : '—';
  const row = (k, v) => [el('dt', {}, k), el('dd', {}, v)];
  return el('article', { class: 'card subject-card' },
    el('h3', {}, s.subjectName),
    el('p', { class: 'code' }, s.subjectCode ? 'Code: ' + s.subjectCode : 'Subject code not yet confirmed'),
    el('dl', { class: 'facts' },
      row('Academic year', label(s.academicYear)), row('Branch', label(s.branch)), row('Semester', label(s.semester)),
      row('Modules', modules), row('Resources', d ? d.materials.length : '—')),
    el('a', { class: 'btn', href: 'subject.html?id=' + encodeURIComponent(s.id), 'aria-label': 'View subject ' + s.subjectName }, 'View Subject'));
}
async function detailsFor(list) {
  const out = new Map();
  await Promise.all(list.map(s => loadDetail(s).then(d => out.set(s.id, d)).catch(() => {})));
  return out;
}

/* ------------------------------------------------- catalog (subjects/archive) */
async function catalogPage(main, opts) {
  const all = await loadIndex(), pool = opts.pool(all);
  const p = new URLSearchParams(location.search);
  const state = { year: p.get('year') || '', branch: p.get('branch') || '', sem: p.get('sem') || '', q: p.get('q') || '' };
  const det = await detailsFor(pool);
  const selY = el('select'), selB = el('select'), selS = el('select');
  const search = el('input', { type: 'search', placeholder: 'Search by name or code', value: state.q, autocomplete: 'off' });
  const results = el('div', { class: 'grid' }), count = el('p', { class: 'result-count', 'aria-live': 'polite' });
  const render = () => {
    const q = state.q.trim().toLowerCase();
    const list = pool.filter(s => (!state.year || s.academicYear === state.year) && (!state.branch || s.branch === state.branch) &&
      (!state.sem || s.semester === state.sem) && (!q || s.subjectName.toLowerCase().includes(q) || (s.subjectCode || '').toLowerCase().includes(q)));
    const u = new URLSearchParams(); for (const [k, v] of Object.entries(state)) if (v) u.set(k, v);
    history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : ''));
    count.textContent = `${list.length} subject${list.length === 1 ? '' : 's'} found`;
    results.replaceChildren(...list.map(s => subjectCard(s, det.get(s.id))));
    if (!list.length) results.replaceChildren(stateBox(opts.emptyTitle, opts.emptyText));
  };
  cascade(pool, state, [selY, selB, selS], render);
  search.addEventListener('input', () => { state.q = search.value; render(); });
  main.replaceChildren(el('div', { class: 'wrap' },
    el('div', { class: 'page-head' }, el('h1', {}, opts.title), el('p', { class: 'muted' }, opts.intro), opts.note),
    el('div', { class: 'card' }, el('div', { class: 'filters' },
      field('f-year', 'Academic year', selY), field('f-branch', 'Branch', selB), field('f-sem', 'Semester', selS), field('f-q', 'Search subjects', search))),
    count, results));
  render();
}

/* ---------------------------------------------------------------- home page */
async function homePage(main) {
  setTitle('');
  const idx = await loadIndex();
  const cur = idx.filter(s => s.academicYear === CFG.currentAcademicYear);
  const pending = idx.filter(s => s.academicYear === UNASSIGNED);
  const det = await detailsFor([...cur, ...pending]);
  const state = { year: '', branch: '', sem: '' };
  const selY = el('select'), selB = el('select'), selS = el('select');
  cascade(idx, state, [selY, selB, selS], () => {});
  const go = e => { e.preventDefault(); const u = new URLSearchParams(); for (const [k, v] of Object.entries(state)) if (v) u.set(k, v); location.href = 'subjects.html' + (u.toString() ? '?' + u : ''); };
  const cards = list => el('div', { class: 'grid' }, list.map(s => subjectCard(s, det.get(s.id))));

  main.replaceChildren(
    el('section', { class: 'hero' }, el('div', { class: 'wrap hero-grid' },
      el('div', {},
        el('a', { class: 'college-line', href: C.website, target: '_blank', rel: 'noopener' }, picture(C.logo, C.shortName + ' logo', '', C.shortName[0]), el('span', {}, C.name + ' (' + C.shortName + ')')),
        el('h1', {}, F.name),
        el('p', { class: 'role' }, F.designation + ', Department of ' + F.department),
        el('p', { class: 'welcome' }, CFG.welcomeMessage),
        F.bio ? el('p', { class: 'bio' }, F.bio) : null,
        el('div', { class: 'hero-actions' },
          el('a', { class: 'btn', href: 'subjects.html' }, 'Browse subjects'),
          el('a', { class: 'btn ghost', href: 'archive.html' }, 'Academic archive'),
          el('a', { class: 'btn ghost', href: 'profile.html' }, 'Faculty profile'))),
      el('div', { class: 'photo-frame' }, picture(F.photo, F.name, '', initials(F.name))))),
    el('div', { class: 'wrap' },
      el('form', { class: 'finder', onsubmit: go, 'aria-label': 'Find learning materials' },
        el('div', { class: 'filters' }, field('q-year', 'Academic year', selY), field('q-branch', 'Branch', selB), field('q-sem', 'Semester', selS),
          el('button', { class: 'btn', type: 'submit' }, 'Find materials'))),
      el('section', { class: 'section' },
        el('div', { class: 'section-head' }, el('h2', {}, 'Current academic year'), el('span', { class: 'chip year' }, CFG.currentAcademicYear)),
        cur.length ? cards(cur) : stateBox('No subjects registered for ' + CFG.currentAcademicYear + ' yet', 'Add subjects to materials/academic-index.json and they will appear here.')),
      pending.length ? el('section', { class: 'section' },
        el('h2', {}, 'Previously handled subjects'),
        el('p', { class: 'muted' }, 'Academic year, branch, semester and subject codes for these subjects are still to be confirmed.'),
        cards(pending)) : null,
      nonEmpty(F.expertise) ? el('section', { class: 'section' }, el('h2', {}, 'Areas of expertise'), el('ul', { class: 'chips' }, F.expertise.map(x => el('li', { class: 'chip' }, x)))) : null,
      el('section', { class: 'section' }, el('div', { class: 'card' },
        el('h2', {}, C.name), el('p', { class: 'muted' }, 'For admissions, notices and official information, visit the college website.'),
        el('a', { class: 'btn outline', href: C.website, target: '_blank', rel: 'noopener' }, 'Visit ' + C.shortName + ' website')))));
}

/* ------------------------------------------------------------ subjects page */
const subjectsPage = main => { setTitle('Subjects'); return catalogPage(main, {
  title: 'Subjects', intro: 'Choose an academic year, branch and semester, or search by subject name or code.',
  pool: all => all, emptyTitle: 'No subjects match', emptyText: 'Try clearing a filter or changing the search text.' }); };

/* ------------------------------------------------------------- archive page */
const archivePage = async main => {
  setTitle('Academic Archive');
  const all = await loadIndex();
  const pending = all.filter(s => s.academicYear === UNASSIGNED).length;
  const note = pending ? el('p', { class: 'notice' }, `${pending} subject${pending > 1 ? 's have' : ' has'} no confirmed academic year yet, so ${pending > 1 ? 'they are' : 'it is'} not listed here. `, el('a', { href: 'subjects.html?year=' + UNASSIGNED }, 'View them in Subjects')) : null;
  return catalogPage(main, {
    title: 'Academic Archive', intro: `Previously taught subjects from academic years before ${CFG.currentAcademicYear}.`, note,
    pool: a => a.filter(s => s.academicYear !== UNASSIGNED && yearStart(s.academicYear) < yearStart(CFG.currentAcademicYear)),
    emptyTitle: 'Nothing archived yet', emptyText: 'Subjects from earlier academic years will appear here once they are added to academic-index.json.' });
};

/* ------------------------------------------------------------ subject page */
const CAT_ORDER = ['syllabus', 'presentations', 'assignments', 'lab-materials', 'sample-programs', 'question-papers', 'references', 'additional-resources'];
const CAT_LABEL = { syllabus: 'Syllabus', modules: 'Module materials', presentations: 'Presentations', assignments: 'Assignments', 'lab-materials': 'Lab manuals and materials',
  'sample-programs': 'Sample programs', 'question-papers': 'Question papers', references: 'Reference materials', 'additional-resources': 'Additional resources' };
const catLabel = c => CAT_LABEL[c] || titleCase(c || 'other');

function materialItem(m, d) {
  const segs = safeRel(m.file);
  if (!segs || !m.title) return el('li', { class: 'material' }, el('span'), el('div', {}, el('h4', {}, 'Skipped entry'), el('p', {}, 'This entry has a missing title or an invalid file path in materials.json.')));
  const ext = extOf(m.file), info = KIND[ext] || { kind: 'text', preview: null };
  const url = encPath([...d.dir, ...segs]);
  return el('li', { class: 'material', 'data-search': [m.title, m.description, m.type, m.category, ext].join(' ').toLowerCase() },
    fileIcon(ext || 'file', info.kind),
    el('div', {}, el('h4', {}, m.title),
      m.description ? el('p', {}, m.description) : null,
      el('div', { class: 'meta' }, el('span', { class: 'tag' }, '.' + ext), el('span', { class: 'tag' }, m.type || catLabel(m.category)), el('span', { class: 'tag' }, catLabel(m.category)))),
    el('div', { class: 'actions' },
      info.preview ? el('button', { class: 'btn small outline', type: 'button', onclick: () => openPreview(m.title, url, info) }, 'Preview') : null,
      el('a', { class: 'btn small', href: url, download: '', 'aria-label': 'Download ' + m.title }, 'Download'),
      info.preview ? null : el('a', { class: 'btn small outline', href: url, target: '_blank', rel: 'noopener' }, 'Open')));
}

async function subjectPage(main) {
  const id = new URLSearchParams(location.search).get('id');
  if (!id || !SAFE_ID.test(id)) return main.replaceChildren(el('div', { class: 'wrap section' }, stateBox('No subject selected', 'Open a subject from the Subjects page.'), el('p', {}, el('a', { class: 'btn', href: 'subjects.html' }, 'Go to Subjects'))));
  const idx = await loadIndex(), s = idx.find(x => x.id === id);
  if (!s) return main.replaceChildren(el('div', { class: 'wrap section' }, stateBox('Subject not found', 'This subject is not listed in academic-index.json.', true), el('p', {}, el('a', { class: 'btn', href: 'subjects.html' }, 'Go to Subjects'))));
  const d = await loadDetail(s), meta = d.meta;
  setTitle(meta.subjectName);

  // Breadcrumb: Academic Year > Branch > Semester > Subject
  const q = o => 'subjects.html?' + new URLSearchParams(o);
  const crumbs = s.academicYear === UNASSIGNED
    ? [['Academic placement not yet confirmed', q({ year: UNASSIGNED })]]
    : [[s.academicYear, q({ year: s.academicYear })], [s.branch, q({ year: s.academicYear, branch: s.branch })], [s.semester, q({ year: s.academicYear, branch: s.branch, sem: s.semester })]];
  const bc = el('ol', { class: 'crumbs' }, crumbs.map(([t, h]) => el('li', {}, el('a', { href: h }, t))), el('li', {}, el('span', { 'aria-current': 'page' }, meta.subjectName)));

  // Group materials
  const mods = (meta.modules || []).map(m => ({ id: m.id, name: m.name || titleCase(m.id) }));
  const known = new Set(mods.map(m => m.id));
  d.materials.forEach(m => { if (m.module && !known.has(m.module)) { known.add(m.module); mods.push({ id: m.module, name: titleCase(m.module) }); } });
  const byMod = id => d.materials.filter(m => m.module === id);
  const loose = d.materials.filter(m => !m.module);
  const cats = uniq(loose.map(m => m.category || 'other')).sort((a, b) => (CAT_ORDER.indexOf(a) + 99) % 99 - (CAT_ORDER.indexOf(b) + 99) % 99 || nat(a, b));

  const mkList = list => el('ul', { class: 'materials' }, list.map(m => materialItem(m, d)));
  const sections = [];
  const syl = loose.filter(m => m.category === 'syllabus');
  sections.push(el('section', { class: 'subject-group' }, el('h2', { class: 'group-title' }, 'Syllabus'), syl.length ? mkList(syl) : stateBox('Syllabus not uploaded yet', 'The official syllabus has not been added for this subject.')));
  const modWrap = el('section', { class: 'subject-group' }, el('h2', { class: 'group-title' }, 'Modules'),
    mods.length ? mods.map((m, i) => { const l = byMod(m.id);
      return el('details', { class: 'module', open: i === 0 }, el('summary', {}, m.name, el('span', { class: 'count' }, l.length + (l.length === 1 ? ' resource' : ' resources'))),
        el('div', { class: 'module-body' }, l.length ? mkList(l) : el('p', { class: 'muted' }, 'No materials added to this module yet.'))); })
      : stateBox('No modules defined', 'Add modules to subject.json.'));
  sections.push(modWrap);
  cats.filter(c => c !== 'syllabus').forEach(c => sections.push(el('section', { class: 'subject-group' }, el('h2', { class: 'group-title' }, catLabel(c)), mkList(loose.filter(m => (m.category || 'other') === c)))));

  const search = el('input', { type: 'search', placeholder: 'Search materials in this subject', autocomplete: 'off' });
  const none = stateBox('No materials match', 'Try a different search term.'); none.hidden = true;
  search.addEventListener('input', () => {
    const t = search.value.trim().toLowerCase(); let shown = 0;
    main.querySelectorAll('.subject-group').forEach(g => {
      let n = 0; g.querySelectorAll('.material').forEach(li => { const hit = !t || (li.dataset.search || '').includes(t); li.hidden = !hit; if (hit) n++; });
      g.querySelectorAll('details.module').forEach(m => { const c = [...m.querySelectorAll('.material')].some(li => !li.hidden); m.hidden = !!t && !c; if (t && c) m.open = true; });
      g.hidden = !!t && n === 0 && g.querySelector('.material') !== null; shown += n;
    });
    none.hidden = !(t && shown === 0);
  });
  const row = (k, v) => v ? [el('dt', {}, k), el('dd', {}, v)] : null;
  main.replaceChildren(el('div', { class: 'wrap' },
    el('div', { class: 'page-head' }, bc, el('h1', {}, meta.subjectName),
      el('p', { class: 'code' }, meta.subjectCode ? 'Subject code: ' + meta.subjectCode : 'Subject code not yet confirmed'),
      meta.description ? el('p', {}, meta.description) : null,
      el('dl', { class: 'facts' }, row('Academic year', label(s.academicYear)), row('Branch', label(s.branch)), row('Semester', label(s.semester)),
        row('Curriculum scheme', meta.scheme), row('Modules', mods.length + (meta.modulesConfirmed === false ? ' (placeholder names)' : ''))),
      meta.modulesConfirmed === false ? el('p', { class: 'notice' }, 'Module names and count are placeholders until the official syllabus is confirmed.') : null),
    el('div', { class: 'card' }, field('m-search', 'Search learning materials', search)),
    ...sections, none));
}

/* ------------------------------------------------------------- profile page */
function profilePage(main) {
  setTitle('Faculty Profile');
  const block = (title, content, id) => content ? el('section', { class: 'profile-block card', id }, el('h2', {}, title), content) : null;
  const list = a => nonEmpty(a) ? el('ul', {}, a.map(x => el('li', {}, x))) : null;
  const pubs = nonEmpty(F.publications) ? el('ul', {}, F.publications.map(p => typeof p === 'string' ? el('li', {}, p)
    : el('li', {}, isHttp(p.url) ? el('a', { href: p.url, target: '_blank', rel: 'noopener' }, p.title) : p.title, [p.venue, p.year].filter(Boolean).length ? ' — ' + [p.venue, p.year].filter(Boolean).join(', ') : ''))) : null;
  const L = F.links || {};
  const links = [['LinkedIn', L.linkedin], ['Google Scholar', L.googleScholar]].filter(([, u]) => isHttp(u));
  const ct = F.contact || {};
  const contact = (ct.email || ct.phone || C.website) ? el('ul', { class: 'link-list' },
    ct.email ? el('li', {}, 'Email: ', el('a', { href: 'mailto:' + ct.email }, ct.email)) : null,
    ct.phone ? el('li', {}, 'Phone: ', el('a', { href: 'tel:' + ct.phone.replace(/[^\d+]/g, '') }, ct.phone)) : null,
    el('li', {}, 'College: ', el('a', { href: C.website, target: '_blank', rel: 'noopener' }, C.name))) : null;
  main.replaceChildren(el('div', { class: 'wrap section' }, el('div', { class: 'profile-grid' },
    el('aside', { class: 'profile-side' }, el('div', { class: 'photo-frame' }, picture(F.photo, F.name, '', initials(F.name))),
      el('h1', { style: 'font-size:1.6rem;margin-top:1.2rem' }, F.name), el('p', {}, F.designation), el('p', { class: 'muted' }, F.department)),
    el('div', {},
      block('About', F.bio ? el('p', {}, F.bio) : null),
      block('Educational qualifications', list(F.qualifications)),
      block('Teaching experience', F.teachingExperience ? el('p', {}, F.teachingExperience) : null),
      block('Areas of expertise', nonEmpty(F.expertise) ? el('ul', { class: 'chips' }, F.expertise.map(x => el('li', { class: 'chip' }, x))) : null),
      block('Research interests', list(F.researchInterests)),
      block('Research publications', pubs),
      block('Professional achievements', list(F.achievements)),
      block('Professional profiles', links.length ? el('ul', { class: 'link-list' }, links.map(([t, u]) => el('li', {}, el('a', { href: u, target: '_blank', rel: 'noopener' }, t)))) : null),
      block('Contact', contact, 'contact')))));
  if (location.hash === '#contact') $('#contact')?.scrollIntoView();
}

/* --------------------------------------------------------------------- boot */
applyTheme();
renderChrome();
const main = $('#main');
const routes = { home: homePage, subjects: subjectsPage, subject: subjectPage, archive: archivePage, profile: profilePage };
main.append(loading());
Promise.resolve().then(() => routes[page](main)).then(() => { $('.spinner[aria-label="Loading"]')?.remove(); }).catch(err => showError(main, err));
})();
