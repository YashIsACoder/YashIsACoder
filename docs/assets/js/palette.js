// Quick jump (⌘K, Ctrl+K or /): find any post, review, course, project or
// section by typing a few letters, or run an action (open the CV, copy the
// email address, change the theme). Loaded the first time it's opened; the
// list comes from assets/data/search.json, written by the build.

import { mailto, toast } from './site.js?v=180a9824';

const ROOT = new URL('../../', import.meta.url);           // the site root, from assets/js/
const EMAIL = decodeURIComponent(mailto().replace('mailto:', ''));
const ACTIONS = [
  { k: 'Action', t: 'Open my CV', s: 'PDF, one page', u: 'cv.pdf' },
  { k: 'Action', t: 'Copy my email address', s: EMAIL, run: async () => { try { await navigator.clipboard.writeText(EMAIL); toast('Email address copied'); } catch { location.href = mailto(); } } },
  { k: 'Action', t: 'Email me', s: EMAIL, run: () => { location.href = mailto(); } },
  { k: 'Action', t: 'GitHub', s: 'github.com/YashIsACoder', u: 'https://github.com/YashIsACoder' },
  { k: 'Action', t: 'LinkedIn', s: 'Yashwanth Madan', u: 'https://www.linkedin.com/in/yashwanth-madan-7ab57b282' },
  { k: 'Action', t: 'Subscribe to the writing', s: 'RSS feed', u: 'feed.xml' },
  ...['light', 'dark', 'auto'].map((m) => ({ k: 'Theme', t: m === 'auto' ? 'Match my system’s theme' : `Switch to the ${m} theme`, s: '', run: () => { const b = document.querySelector(`[data-theme-choice="${m}"]`); if (b) b.click(); else setTheme(m); } }))
];
function setTheme(m) {
  try { if (m === 'auto') localStorage.removeItem('yash-theme'); else localStorage.setItem('yash-theme', m); } catch { /* private mode */ }
  document.documentElement.dataset.theme = m === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : m;
  document.dispatchEvent(new CustomEvent('themechange'));
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, '');

// every word typed has to appear somewhere; titles count most, then the start of a word
function score(item, terms) {
  const t = norm(item.t), rest = norm(`${item.s} ${item.tags || ''} ${item.k}`);
  let total = 0;
  for (const w of terms) {
    if (t.startsWith(w)) total += 100;
    else if (new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t)) total += 60;
    else if (t.includes(w)) total += 35;
    else if (rest.includes(w)) total += 12;
    else return 0;
  }
  return total + (item.k === 'Section' ? 4 : item.k === 'Post' ? 3 : 0);
}
function mark(text, terms) {
  let out = esc(text);
  for (const w of terms.filter((x) => x.length > 1)) out = out.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'), '<mark>$1</mark>');
  return out;
}

let dlg, input, list, data = null, shown = [], sel = 0, opener = null;
async function load() {
  if (data) return data;
  const r = await fetch(new URL('assets/data/search.json', ROOT)).catch(() => null);
  data = [...(r && r.ok ? await r.json() : []), ...ACTIONS];
  return data;
}

function build() {
  dlg = document.createElement('dialog');
  dlg.className = 'cmdk';
  dlg.setAttribute('aria-label', 'Jump to anything on the site');
  dlg.innerHTML = `<div class="cmdk__box">
      <div class="cmdk__field">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>
        <input class="cmdk__input" type="text" role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Jump to a post, course, project or section">
        <kbd class="cmdk__esc">esc</kbd>
      </div>
      <ul class="cmdk__list" id="cmdk-list" role="listbox" aria-label="Results"></ul>
      <p class="cmdk__foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span></p>
    </div>`;
  document.body.appendChild(dlg);
  input = dlg.querySelector('input'); list = dlg.querySelector('ul');
  input.addEventListener('input', () => { sel = 0; draw(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1); }
    else if (e.key === 'Enter') { e.preventDefault(); go(shown[sel], e.metaKey || e.ctrlKey); }
  });
  list.addEventListener('click', (e) => { const li = e.target.closest('[data-i]'); if (li) go(shown[Number(li.dataset.i)], e.metaKey || e.ctrlKey); });
  list.addEventListener('mousemove', (e) => { const li = e.target.closest('[data-i]'); if (li && Number(li.dataset.i) !== sel) { sel = Number(li.dataset.i); paintSel(); } });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });       // the backdrop
  dlg.addEventListener('close', () => { document.documentElement.classList.remove('cmdk-open'); opener?.focus?.(); });
}

function draw() {
  const terms = norm(input.value).split(/\s+/).filter(Boolean);
  if (!terms.length) {
    // nothing typed yet: the sections, the newest writing, and the actions
    const latest = data.filter((x) => x.k === 'Post' || x.k === 'Course review').sort((a, b) => (b.d || '').localeCompare(a.d || '')).slice(0, 4);
    shown = [...data.filter((x) => x.k === 'Section'), ...latest, ...ACTIONS.slice(0, 3)];
  } else {
    shown = data.map((x) => [x, score(x, terms)]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([x]) => x);
  }
  sel = Math.min(sel, Math.max(0, shown.length - 1));
  list.innerHTML = shown.length
    ? shown.map((x, i) => `<li role="option" id="cmdk-${i}" data-i="${i}" aria-selected="${i === sel}"><span class="cmdk__kind">${esc(x.k)}</span><span class="cmdk__t">${mark(x.t, terms)}</span>${x.s ? `<span class="cmdk__s">${mark(x.s, terms)}</span>` : ''}</li>`).join('')
    : `<li class="cmdk__none">Nothing matches “${esc(input.value)}”. Try a course code, a topic or a project.</li>`;
  paintSel();
}
function paintSel() {
  list.querySelectorAll('[data-i]').forEach((li) => li.setAttribute('aria-selected', String(Number(li.dataset.i) === sel)));
  const cur = list.querySelector(`[data-i="${sel}"]`);
  input.setAttribute('aria-activedescendant', cur ? cur.id : '');
  cur?.scrollIntoView({ block: 'nearest' });
}
function move(d) { if (!shown.length) return; sel = (sel + d + shown.length) % shown.length; paintSel(); }

function go(item, newTab) {
  if (!item) return;
  if (item.run) { close(); item.run(); return; }
  const url = new URL(item.u, ROOT);
  close();
  if (newTab || url.origin !== location.origin) { window.open(url.href, '_blank', 'noopener'); return; }
  // a link to a part of the page we're already on: scroll there without reloading
  if (url.pathname === location.pathname && url.hash) { location.hash = url.hash; return; }
  location.href = url.href;
}

function close() { if (dlg?.open) dlg.close(); }
export async function open() {
  if (!dlg) build();
  if (dlg.open) { input.select(); return; }
  opener = document.activeElement;
  await load();
  input.value = ''; sel = 0; draw();
  document.documentElement.classList.add('cmdk-open');
  dlg.showModal();
  input.focus();
}
