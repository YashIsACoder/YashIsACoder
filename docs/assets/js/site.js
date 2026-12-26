// Shared by every page: the theme switch, the email link and a small notice.
// The theme itself is set before paint by an inline script in each page's <head>.

const KEY = 'yash-theme';
const root = document.documentElement;
const systemDark = matchMedia('(prefers-color-scheme: dark)');

function stored() { try { return localStorage.getItem(KEY) || 'auto'; } catch { return 'auto'; } }
function apply(choice) {
  root.dataset.theme = choice === 'auto' ? (systemDark.matches ? 'dark' : 'light') : choice;
  document.querySelectorAll('[data-theme-choice]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeChoice === choice)));
  document.dispatchEvent(new CustomEvent('themechange'));
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-theme-choice]');
  if (!b) return;
  const choice = b.dataset.themeChoice;
  try { if (choice === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, choice); } catch { /* private mode */ }
  apply(choice);
});
systemDark.addEventListener('change', () => { if (stored() === 'auto') apply('auto'); });
apply(stored());

// The owner's own devices: set by /write/ once a token there can push, and
// only while that token is still saved.
try { if (localStorage.getItem('yash-owner') === '1' && localStorage.getItem('yash-write-token')) root.classList.add('is-owner'); } catch { /* private mode */ }

// Posts the owner deleted in the last 20 minutes: hidden on this device
// straight away, while the site rebuilds (see markGone in github.js).
try {
  const gone = JSON.parse(localStorage.getItem('yash-gone') || '[]').filter((g) => Date.now() - g.at < 20 * 60e3);
  for (const g of gone) document.querySelectorAll(`[data-post="${CSS.escape(g.source)}"]`).forEach((el) => { el.hidden = true; el.style.display = 'none'; });
} catch { /* private mode */ }

// Following a link from a picture: only that picture gets a name, so it glides
// to its place on the next page and nothing else tries to.
const name = (el) => { if (el) el.style.viewTransitionName = 'picture'; };
const wanted = 'yash-morph';
document.addEventListener('click', (e) => {
  const pic = e.target.closest('a')?.querySelector('[data-morph]');
  document.querySelectorAll('[data-morph]').forEach((el) => { el.style.viewTransitionName = ''; });
  try { sessionStorage.removeItem(wanted); if (pic) sessionStorage.setItem(wanted, pic.dataset.morph); } catch { return; }
  name(pic);
});

// Email: assembled here so the address never sits in the page source.
const MAIL = ['yashwanth.madan7070', 'gmail.com'];
export const mailto = (subject) => `mailto:${MAIL.join('@')}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
document.querySelectorAll('[data-mail]').forEach((a) => {
  a.href = mailto(a.dataset.subject);
  if ('show' in a.dataset) a.textContent = MAIL.join('@');
});

// A short notice at the bottom of the screen.
let timer = 0;
export function toast(text) {
  let el = document.querySelector('.msg');
  if (!el) { el = document.createElement('div'); el.className = 'msg'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = text;
  el.classList.add('is-on');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('is-on'), 3200);
}

// Quick jump: ⌘K or Ctrl+K anywhere (except the editor, where ⌘K makes a
// link), / when not typing, or the Search button in the header.
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
document.querySelectorAll('[data-cmdk] kbd').forEach((k) => { k.textContent = isMac ? '⌘K' : 'Ctrl K'; });
const openJump = () => import('./palette.js?v=1220cb0e').then((m) => m.open());
document.addEventListener('click', (e) => { if (e.target.closest('[data-cmdk]')) { e.preventDefault(); openJump(); } });
document.addEventListener('keydown', (e) => {
  const typing = e.target.closest?.('input, textarea, select, [contenteditable], .cm-editor');
  if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k' && !e.target.closest?.('.cm-editor')) { e.preventDefault(); openJump(); }
  else if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); openJump(); }
});
