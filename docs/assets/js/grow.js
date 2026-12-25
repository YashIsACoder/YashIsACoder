// A hash table growing a few steps at a time, the way KAIROS does it. Each new
// key goes into the new table and pays for three steps through the old one. A
// step moves one entry, or passes one empty bucket. The rules are the library's;
// the hashes here are random numbers.

const STEPS = 3, H = 344, TOP = 132, BOTTOM = 306, R = 8.5, GAP = 20;
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, parent, text) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e;
};
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// the table on its own, so the picture and a test can both drive it
export function table(OLD = 16, random = Math.random) {
  const NEW = OLD * 2, FULL = (OLD * 3) / 4;
  const hash = () => Math.floor(random() * 2 ** 31);
  const old = Array.from({ length: OLD }, () => []), fresh = Array.from({ length: NEW }, () => []);
  let id = 0, at = 0;
  const node = (h) => ({ id: id++, h });
  for (let i = 0; i < FULL; i++) { const n = node(hash()); old[n.h % OLD].push(n); }
  return {
    old, fresh,
    get at() { return at; },
    get left() { return OLD - at + old.reduce((s, b) => s + b.length, 0); },
    insert() {
      const n = node(hash()), did = { added: n, moved: [], passed: 0 };
      fresh[n.h % NEW].push(n);
      for (let s = 0; s < STEPS && at < OLD; s++) {
        if (old[at].length) { const m = old[at].pop(); fresh[m.h % NEW].push(m); did.moved.push(m); } else { at++; did.passed++; }
      }
      return did;
    }
  };
}

export function mountGrow(root) {
  const box = root.querySelector('[data-grow]'), read = root.querySelector('[data-grow-read]');
  // fewer buckets on a phone, so the entries stay big enough to follow
  const OLD = box.clientWidth < 520 ? 8 : 16, NEW = OLD * 2, W = OLD === 8 ? 470 : 940;
  let t, dots, svg, cells, cursor, inserts = 0, timer = 0, shown = false, hands = false;
  const x = (i, n) => ((i + 0.5) * W) / n;

  function place(b, i, n, y, wait = 0) {
    b.forEach((d, k) => {
      const c = dots.get(d.id);
      c.style.transitionDelay = `${wait}ms`;
      c.style.transform = `translate(${x(i, n).toFixed(1)}px, ${y - 16 - k * GAP}px)`;
    });
  }
  function dot(d, cls) { const c = el('circle', { r: R, class: `grow__dot ${cls}` }, svg); dots.set(d.id, c); return c; }

  function reset() {
    t = table(OLD); dots = new Map(); inserts = 0;
    svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'grow', role: 'img', 'aria-label': 'Two rows of buckets. With each new key, up to three entries move from the old table to the new one.' });
    const row = (n, y, cls) => Array.from({ length: n }, (_, i) => el('rect', { class: `grow__cell ${cls}`, x: (i * W) / n + 2.5, y, width: W / n - 5, height: 7, rx: 2 }, svg));
    cells = row(OLD, TOP, 'is-old'); row(NEW, BOTTOM, '');
    el('text', { class: 'grow__t', x: W - 3, y: TOP + 32, 'text-anchor': 'end' }, svg, 'old table');
    el('text', { class: 'grow__t', x: W - 3, y: BOTTOM + 32, 'text-anchor': 'end' }, svg, 'new table, twice the size');
    cursor = el('path', { class: 'grow__at', d: 'M-7 24 L7 24 L0 13Z' }, svg);
    t.old.forEach((b, i) => { b.forEach((d) => dot(d, '')); place(b, i, OLD, TOP); });
    point();
    box.replaceChildren(svg);
    read.textContent = 'The old table is three quarters full, so the next key starts a bigger one.';
  }
  function point() {
    cells.forEach((c, i) => c.classList.toggle('is-done', i < t.at));
    cursor.style.transform = `translate(${x(Math.min(t.at, OLD - 1), OLD)}px, ${TOP}px)`;
    svg.classList.toggle('is-finished', t.at === OLD);
  }

  function insert() {
    if (t.at === OLD) { reset(); return; }
    svg.querySelectorAll('.is-new, .is-moved').forEach((c) => c.classList.remove('is-new', 'is-moved'));
    const did = t.insert(); inserts++;
    const add = dot(did.added, 'is-new');
    add.style.transform = `translate(${x(did.added.h % NEW, NEW).toFixed(1)}px, ${BOTTOM - 110}px)`;
    add.getBoundingClientRect();                                          // so it falls from there
    did.moved.forEach((m) => dots.get(m.id).classList.add('is-moved'));
    t.fresh.forEach((b, i) => place(b, i, NEW, BOTTOM));
    did.moved.forEach((m, k) => { dots.get(m.id).style.transitionDelay = `${140 + k * 130}ms`; });
    t.old.forEach((b, i) => place(b, i, OLD, TOP));
    point();
    const work = [did.moved.length && `moved ${plural(did.moved.length, 'entry', 'entries')}`, did.passed && `passed ${plural(did.passed, 'empty bucket', 'empty buckets')}`].filter(Boolean).join(' and ');
    read.textContent = `New key ${inserts}: ${work}. ${t.at === OLD ? 'The old table is empty and can go.' : `${plural(t.left, 'step', 'steps')} left.`}`;
  }

  // plays by itself until someone takes over
  const loop = () => { clearTimeout(timer); if (shown && !hands) timer = setTimeout(() => { insert(); loop(); }, t.at === OLD ? 3200 : 1700); };
  root.querySelector('[data-grow-insert]').addEventListener('click', () => { hands = true; clearTimeout(timer); insert(); });
  root.querySelector('[data-grow-reset]').addEventListener('click', () => { hands = false; reset(); loop(); });
  reset();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return { show() { shown = !still; loop(); }, hide() { shown = false; clearTimeout(timer); } };
}
