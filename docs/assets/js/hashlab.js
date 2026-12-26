// The live figures in the hash map post. Keys are whole numbers and the home
// slot is the remainder, so a reader can check every step by hand.

import { h, s, num, range, still, lab, button, choice, slider } from './labkit.js?v=2ede6c64';

const mix = (k, seed = 0) => { let v = Math.imul(k ^ (seed * 0x9e3779b1), 0x85ebca6b) >>> 0; v ^= v >>> 13; v = Math.imul(v, 0xc2b2ae35) >>> 0; v ^= v >>> 16; return v >>> 0; };
const random = (seed) => { let v = seed >>> 0; return () => ((v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296); };
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;

// slots in a grid: { text, cls, note }
const slots = (list, { cols = 16, tip = (i) => i } = {}) => h('div', { class: `slots slots--${cols}` }, list.map((c, i) => h('div', { class: 'slots__one' }, h('span', { class: `lab__cell ${c.cls || ''}` }, c.text ?? ''), h('span', { class: 'slots__i' }, c.note ?? String(tip(i))))));

// plays a list of frames, or jumps to the last one with reduced motion
function player(draw, gap = 330) {
  let timer = 0;
  return (frames) => { clearTimeout(timer); if (still()) { draw(frames.at(-1)); return; } let i = 0; const next = () => { draw(frames[i++]); if (i < frames.length) timer = setTimeout(next, gap); }; next(); };
}

// ------------------------------------------------------------ which bucket, for which keys
export function spread(el) {
  const M = 16, N = 12, KEYS = { run: ['1, 2, 3, …', (i) => i + 1], eights: ['Multiples of 8', (i) => (i + 1) * 8], random: ['Random', null] };
  let kind = 'eights', mixed = false, seed = 5;
  const box = lab(el, { controls: [choice('Keys', Object.entries(KEYS).map(([k, v]) => [k, v[0]]), kind, (v) => { kind = v; seed++; draw(); }), choice('Hash', [[false, 'Key as it is'], [true, 'Mixed first']], mixed, (v) => { mixed = v; draw(); })] });
  function draw() {
    const r = random(seed * 7919), keys = range(N).map((i) => (KEYS[kind][1] ? KEYS[kind][1](i) : 10 + Math.floor(r() * 890))), b = range(M).map(() => []);
    keys.forEach((k) => b[(mixed ? mix(k) : k) % M].push(k));
    const worst = Math.max(...b.map((c) => c.length)), used = b.filter((c) => c.length).length;
    box.stage.replaceChildren(h('div', { class: 'stack' }, b.map((c, i) => h('div', { class: 'stack__col' }, c.slice().reverse().map((k) => h('span', { class: `stack__key${c.length === worst && worst > 2 ? ' is-hot' : ''}`, title: String(k) }, String(k))), h('span', { class: 'slots__i' }, String(i))))));
    box.say(`12 keys in 16 buckets. They use <b>${plural(used, 'bucket')}</b>, and the longest chain has <b>${plural(worst, 'key')}</b>.`);
  }
  draw();
}

// ------------------------------------------------------------ separate chaining
export function chain(el) {
  const M = 8, KEYS = [18, 34, 5, 42, 12, 61, 26, 7, 50, 3];
  let b, at, path;
  const box = lab(el, { controls: [button('Insert the next key', () => insert(), true), button('Find 42', () => find(42)), button('Find 58', () => find(58)), button('Start again', () => reset())] });
  function draw(msg) {
    box.stage.replaceChildren(h('div', { class: 'stack stack--8' }, b.map((c, i) => h('div', { class: 'stack__col' }, c.slice().reverse().map((k) => h('span', { class: `stack__key${path?.has(k) ? ' is-hot' : ''}` }, String(k))), h('span', { class: `slots__i${path?.home === i ? ' is-here' : ''}` }, String(i))))));
    box.say(msg);
  }
  function insert() { if (at === KEYS.length) { path = null; draw('That’s all ten keys. Eight buckets now hold more than one key each on average, and it still works. It just gets slower.'); return; } const k = KEYS[at++], i = k % M; const n = b[i].length; b[i].push(k); path = new Set([k]); path.home = i; draw(`${k} mod 8 = <b>${i}</b>. ${n ? `There ${n === 1 ? 'is' : 'are'} already ${plural(n, 'key')} there, so it joins the chain.` : 'That bucket was empty.'}`); }
  function find(k) { const i = k % M, c = b[i], n = c.indexOf(k); path = new Set(n < 0 ? c : c.slice(0, n + 1)); path.home = i; draw(n < 0 ? `${k} mod 8 = ${i}. Compared with <b>${plural(c.length, 'key')}</b>, reached the end of the chain, so ${k} isn’t here.` : `${k} mod 8 = ${i}. Found after comparing with <b>${plural(n + 1, 'key')}</b>.`); }
  function reset() { b = range(M).map(() => []); at = 0; path = null; for (let i = 0; i < 6; i++) b[KEYS[at] % M].push(KEYS[at++]); draw('Six keys in eight buckets. The bucket is the key mod 8, and keys that share one hang off it in a chain.'); }
  reset();
}

// ------------------------------------------------------------ open addressing, three ways to step
export const STEP = { linear: (i) => i, quadratic: (i) => (i * (i + 1)) / 2, double: (i, k) => i * ((Math.floor(k / 16) * 2 + 1) % 16) };
export function probeTable(kind, keys, M = 16) {
  const t = Array(M).fill(null), log = [];
  for (const k of keys) { const seen = []; let i = 0; for (; i < M; i++) { const p = (k + STEP[kind](i, k)) % M; seen.push(p); if (t[p] === null) { t[p] = k; break; } } log.push(seen); }
  return { t, log };
}
export function probe(el) {
  const KEYS = [18, 34, 3, 50, 4, 21, 66, 9, 82, 27, 5, 19];
  let kind = 'linear', n = 4;
  const box = lab(el, { controls: [choice('How to step', [['linear', 'Linear'], ['quadratic', 'Quadratic'], ['double', 'Double hashing']], kind, (v) => { kind = v; show(); }), button('Insert the next key', () => { n = n === KEYS.length ? 4 : n + 1; show(); }, true)] });
  const play = player((f) => {
    const seen = new Set(f.seen);
    box.stage.replaceChildren(slots(f.t.map((k, i) => ({ text: k ?? '', cls: i === f.now ? (f.done ? 'is-hot' : 'is-look') : seen.has(i) ? 'is-look' : k !== null ? 'is-on' : '' }))));
    box.say(f.msg);
  });
  function show() {
    const k = KEYS[n - 1], before = probeTable(kind, KEYS.slice(0, n - 1)).t, { log } = probeTable(kind, KEYS.slice(0, n)), seen = log.at(-1), total = log.reduce((a, l) => a + l.length, 0);
    play(seen.map((p, i) => { const last = i === seen.length - 1, t = [...before]; if (last) t[p] = k; return { t, now: p, seen: seen.slice(0, i), done: last, msg: last ? `${k} starts at slot ${k % 16} and settles in slot ${p} after looking at <b>${plural(seen.length, 'slot')}</b>. All ${n} keys together took ${total}.` : `${k} wants slot ${p}. Taken.` }; }));
  }
  show();
}

// ------------------------------------------------------------ taking a key out again
export function tombstone(el) {
  const START = { 2: 18, 3: 34, 4: 50, 5: 3 }, M = 8, home = (k) => k % 16;
  let how = 'empty', t, step;
  const go = button('', () => next(), true);
  const box = lab(el, { controls: [choice('When a key leaves', [['empty', 'Leave a hole'], ['tomb', 'Leave a marker'], ['shift', 'Shift back']], how, (v) => { how = v; reset(); }), go] });
  function draw(msg, look = [], hot = -1) { box.stage.replaceChildren(slots(range(M).map((i) => ({ text: t[i] === 'x' ? '†' : t[i] ?? '', cls: i === hot ? 'is-hot' : look.includes(i) ? 'is-look' : t[i] === 'x' ? 'is-tomb' : t[i] ? 'is-on' : '' })), { cols: 8 })); go.textContent = ['Remove 34', 'Find 50', 'Start again'][step]; box.say(msg); }
  function reset() { t = { ...START }; step = 0; draw('Keys 18, 34 and 50 all start at slot 2, so linear probing put them in a row. Key 3 wanted slot 3 and got slot 5.'); }
  function next() {
    if (step === 0) {
      step = 1; delete t[3];
      if (how === 'tomb') t[3] = 'x';
      if (how === 'shift') { let hole = 3; for (let i = 4; t[i]; i++) if (home(t[i]) <= hole) { t[hole] = t[i]; delete t[i]; hole = i; } }
      draw({ empty: '34 is gone, and slot 3 is empty again.', tomb: '34 is gone, but slot 3 keeps a marker that says something used to be here. It’s called a tombstone.', shift: '34 is gone. 50 moves back to slot 3 and 3 moves back to slot 4, so there’s no gap to fall into.' }[how], [], 3);
    } else if (step === 1) {
      step = 2; const look = []; let i = 2; while (t[i] !== undefined && t[i] !== 50) look.push(i++);
      if (t[i] === 50) draw(`Found 50 in slot ${i} after <b>${plural(look.length + 1, 'slot')}</b>.${how === 'tomb' ? ' The marker still costs a look, every time.' : ''}`, look, i);
      else draw(`Slot ${i} is empty, so the search stops and says <b>50 isn’t here</b>. It’s sitting in slot 4.`, [...look, i]);
    } else reset();
  }
  reset();
}

// ------------------------------------------------------------ what a full table costs
export const COST = {
  hit: { chain: (a) => 1 + a / 2, linear: (a) => 0.5 * (1 + 1 / (1 - a)), double: (a) => (a ? Math.log(1 / (1 - a)) / a : 1) },
  miss: { chain: (a) => a, linear: (a) => 0.5 * (1 + 1 / (1 - a) ** 2), double: (a) => 1 / (1 - a) }
};
export function load(el) {
  let mode = 'miss', a = 0.75;
  const sl = slider('How full', { min: 0.1, max: 0.95, step: 0.01, value: a, show: (v) => `${Math.round(v * 100)}%` }, (v) => { a = v; draw(); });
  const box = lab(el, { controls: [choice('Looking for', [['miss', 'A key that isn’t there'], ['hit', 'A key that is']], mode, (v) => { mode = v; draw(); })], foot: [sl.el] });
  const NAMES = [['linear', 'Linear probing'], ['double', 'Double hashing'], ['chain', 'Chaining']];
  function draw() {
    const W = el.clientWidth < 480 ? 330 : 640, H = 270, L = 30, B = 26, TOP = mode === 'miss' ? 20 : 8, X = (v) => L + v * (W - L - 8), Y = (v) => 10 + (1 - v / TOP) * (H - B - 10);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lab__svg', role: 'img', 'aria-label': 'Keys or slots looked at, against how full the table is' });
    [0, TOP / 2, TOP].forEach((v) => svg.append(s('line', { class: 'lab__grid', x1: L, x2: W - 8, y1: Y(v), y2: Y(v) }), s('text', { class: 'lab__t', x: L - 8, y: Y(v) + 5, 'text-anchor': 'end' }, String(v))));
    [0, 0.25, 0.5, 0.75, 1].forEach((v) => svg.append(s('text', { class: 'lab__t', x: X(v), y: H - 4, 'text-anchor': v === 1 ? 'end' : 'middle' }, `${v * 100}%`)));
    for (const [id] of NAMES) { const pts = range(99).map((i) => i / 100).map((v) => [v, COST[mode][id](v)]).filter(([, y]) => y <= TOP); svg.append(s('polyline', { class: `lab__line line--${id}`, points: pts.map(([v, y]) => `${X(v).toFixed(1)},${Y(y).toFixed(1)}`).join(' ') })); }
    svg.append(s('line', { class: 'lab__dash', x1: X(a), x2: X(a), y1: 10, y2: H - B }));
    NAMES.forEach(([id]) => { const v = COST[mode][id](a); if (v <= TOP) svg.append(s('circle', { class: `lab__dot dot--${id}`, r: 6, cx: X(a), cy: Y(v) })); });
    box.stage.replaceChildren(svg, h('div', { class: 'legend' }, NAMES.map(([id, name]) => h('span', { class: `legend__i key--${id}` }, name, h('b', {}, num(COST[mode][id](a), 1))))));
    box.say(mode === 'miss' ? 'Average looks before you can say a key is missing. Chaining counts keys compared, the other two count slots, including the empty one that ends the search.' : 'Average looks to find a key that’s in the table.');
  }
  draw();
}

// ------------------------------------------------------------ Robin Hood
export function fill(keys, M, robin) {
  const t = Array(M).fill(null);
  for (let k of keys) { let p = k.home, d = 0; while (t[p]) { if (robin && t[p].d < d) { const out = t[p]; t[p] = { ...k, d }; k = out; d = out.d; } p = (p + 1) % M; d++; } t[p] = { ...k, d }; }
  return t;
}
export function robin(el) {
  const M = 32, N = 27; let on = false, seed = 11;
  const box = lab(el, { controls: [choice('Who gets the slot', [[false, 'First come'], [true, 'Robin Hood']], on, (v) => { on = v; draw(); }), button('New keys', () => { seed++; draw(); })] });
  function draw() {
    const r = random(seed * 104729), keys = range(N).map((i) => ({ id: i, home: Math.floor(r() * M) })), t = fill(keys, M, on), d = t.filter(Boolean).map((c) => c.d), worst = Math.max(...d), mean = d.reduce((a, b) => a + b, 0) / N;
    box.stage.replaceChildren(slots(t.map((c) => (c ? { text: String(c.d), cls: 'is-heat', note: '' } : { text: '', note: '' }))));
    box.stage.querySelectorAll('.lab__cell').forEach((c, i) => { if (t[i]) c.style.setProperty('--heat', `${Math.min(100, (t[i].d / 12) * 100)}%`); });
    box.say(`Each number is how far a key ended up from its home slot. The furthest is <b>${worst}</b> and the average is <b>${num(mean)}</b>.`);
  }
  draw();
}

// ------------------------------------------------------------ cuckoo hashing
export const NEST = [(k) => k % 8, (k) => Math.floor(k / 8) % 8];
export function cuckooInsert(t, key, limit = 16) {
  const frames = []; let k = key, side = 0;
  for (let i = 0; i < limit; i++) { const p = NEST[side](k), out = t[side][p]; t[side][p] = k; frames.push({ t: t.map((r) => [...r]), side, p, k, out }); if (out === null) return { ok: true, frames }; k = out; side = 1 - side; }
  return { ok: false, frames, left: k };
}
// the last of these has to move three others
export const CUCKOO = [18, 34, 36, 91, 58, 32, 64];
export function cuckoo(el) {
  const KEYS = CUCKOO;
  let t, at;
  const go = button('Insert 18', () => insert(), true);
  const box = lab(el, { controls: [go, button('Start again', () => reset())] });
  const play = player((f) => {
    box.stage.replaceChildren(...f.t.map((row, i) => h('div', { class: 'nest' }, h('span', { class: 'slide__h' }, i ? 'Table B: ⌊key ÷ 8⌋ mod 8' : 'Table A: key mod 8'), slots(row.map((k, p) => ({ text: k ?? '', cls: f.side === i && f.p === p ? 'is-hot' : k !== null ? 'is-on' : '' })), { cols: 8 }))));
    box.say(f.msg);
  }, 750);
  function insert() {
    if (at === KEYS.length) { reset(); return; }
    const key = KEYS[at++], r = cuckooInsert(t, key), kicks = r.frames.length - 1;
    play(r.frames.map((f, i) => ({ ...f, msg: i === r.frames.length - 1 ? (kicks ? `${key} is in, after <b>${plural(kicks, 'key')}</b> had to move. Finding any key still takes at most two looks.` : `${key} goes straight into slot ${f.p}.`) : `${f.k} takes slot ${f.p} in table ${'AB'[f.side]} and throws out ${f.out}, which has to try its other slot.` })));
    go.textContent = at === KEYS.length ? 'Start again' : `Insert ${KEYS[at]}`;
  }
  function reset() { t = [Array(8).fill(null), Array(8).fill(null)]; at = 0; go.textContent = `Insert ${KEYS[0]}`; play([{ t, side: -1, msg: 'Every key has exactly two places it can be: one slot in A and one in B.' }]); }
  reset();
}

// ------------------------------------------------------------ sixteen slots at once
export const tag = (k) => mix(k, 3) & 127;
export function swiss(el) {
  const KEYS = SWISS.keys, hex = (v) => v.toString(16).padStart(2, '0');
  let want = null;
  const box = lab(el, { controls: [h('span', { class: 'lab__k' }, 'Look for'), h('div', { class: 'switch', role: 'group', 'aria-label': 'Key to look for' }, SWISS.ask.map((k) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: (e) => { want = k; [...e.currentTarget.parentElement.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); draw(); } }, String(k))))] });
  function draw() {
    const T = want === null ? -1 : tag(want), hits = KEYS.map((k, i) => (typeof k === 'number' && tag(k) === T ? i : -1)).filter((i) => i >= 0);
    box.stage.replaceChildren(h('span', { class: 'slide__h' }, 'Control bytes: seven bits of each key’s hash'), slots(KEYS.map((k, i) => ({ text: k === null ? '–' : k === 'x' ? '†' : hex(tag(k)), cls: `is-byte ${hits.includes(i) ? 'is-hot' : typeof k === 'number' ? 'is-on' : ''}`, note: '' }))),
      h('span', { class: 'slide__h' }, 'Keys'), slots(KEYS.map((k, i) => ({ text: typeof k === 'number' ? String(k) : '', cls: hits.includes(i) ? (k === want ? 'is-hot' : 'is-look') : want !== null ? 'is-dim' : '' }))));
    if (want === null) { box.say('One group of sixteen slots. A dash is empty and † is a tombstone. Pick a key to look for.'); return; }
    const found = KEYS.indexOf(want);
    box.say(`${want} has the tag <b>${hex(T)}</b>. One instruction compares it with all sixteen bytes, and ${hits.length === 0 ? 'none match. There’s an empty slot in the group, so the key isn’t in the table. <b>No keys compared.</b>' : `${hits.length === 1 ? 'one matches' : `${hits.length} match`}. <b>${plural(hits.length, 'key')} compared</b>, ${found >= 0 ? 'and it’s there.' : 'and it’s a false alarm: a different key with the same seven bits.'}`}`);
  }
  draw();
}
// 518 is there, 137 isn't but shares a tag with one that is, and 777 matches nothing
export const SWISS = { keys: [412, 95, null, 871, 230, 'x', 518, 64, 907, 333, 150, null, 726, 489, 602, 38], ask: [518, 137, 777] };

// ------------------------------------------------------------ a hash made for these keys
export function perfect(el) {
  const KEYS = [12, 47, 81, 133, 208, 256, 319, 402], N = KEYS.length;
  let M = 16, seed = 0, timer = 0;
  const once = button('Try another seed', () => { stop(); seed++; draw(); }, true), run = button('Keep trying', () => { if (timer) { stop(); draw(); return; } if (works()) seed++; loop(); });
  const box = lab(el, { controls: [choice('Slots', [[8, '8 slots'], [16, '16'], [64, '64']], M, (v) => { stop(); M = v; seed = 0; draw(); }), once, run] });
  const counts = () => { const c = range(M).map(() => []); KEYS.forEach((k) => c[mix(k, seed + 1) % M].push(k)); return c; };
  const works = () => counts().every((c) => c.length < 2);
  function stop() { clearInterval(timer); timer = 0; run.textContent = 'Keep trying'; }
  function loop() { run.textContent = 'Stop'; timer = setInterval(() => { for (let i = 0; i < (M === 8 ? 9 : 1); i++) { if (works()) { stop(); break; } seed++; } draw(); if (works()) stop(); }, still() ? 0 : 70); }
  function draw() {
    const c = counts(), bad = c.filter((x) => x.length > 1).length;
    box.stage.replaceChildren(slots(c.map((x) => ({ text: x.length > 1 ? `×${x.length}` : x[0] ?? '', cls: x.length > 1 ? 'is-hot' : x.length ? 'is-on' : '', note: M === 64 ? '' : undefined })), { cols: M === 8 ? 8 : 16 }));
    box.say(bad ? `Seed ${seed}: <b>${plural(bad, 'slot')}</b> with a collision.` : `Seed ${seed}: <b>no collisions</b>. Eight keys, one look each, for good. That took ${plural(seed + 1, 'try', 'tries')}.`);
  }
  draw();
}

// ------------------------------------------------------------ who pays for growing
export function growth(n, spreadOut, first = 8, budget = 3) {
  let m = first, owed = 0; const work = [];
  for (let size = 1; size <= n; size++) {
    let w = 0;
    if (size > m - m / 4) { owed = m + (size - 1); m *= 2; }
    if (owed) { w = spreadOut ? Math.min(budget, owed) : owed; owed -= w; }
    work.push(w);
  }
  return { work, owed };
}
export function pays(el) {
  let spreadOut = false; const N = 190;
  const box = lab(el, { controls: [choice('How to grow', [[false, 'All at once'], [true, 'Three steps per insert']], spreadOut, (v) => { spreadOut = v; draw(); })] });
  function draw() {
    const { work } = growth(N, spreadOut), W = el.clientWidth < 480 ? 330 : 640, H = 230, L = 34, B = 24, top = 240, X = (i) => L + (i / N) * (W - L - 6), Y = (v) => 10 + (1 - v / top) * (H - B - 10), worst = Math.max(...work), total = work.reduce((a, b) => a + b, 0);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lab__svg', role: 'img', 'aria-label': `Extra work done by each of ${N} inserts. The most any insert does is ${worst} steps.` });
    [0, 100, 200].forEach((v) => svg.append(s('line', { class: 'lab__grid', x1: L, x2: W - 6, y1: Y(v), y2: Y(v) }), s('text', { class: 'lab__t', x: L - 8, y: Y(v) + 5, 'text-anchor': 'end' }, String(v))));
    work.forEach((w, i) => { if (w) svg.append(s('line', { class: 'pay', x1: X(i + 0.5), x2: X(i + 0.5), y1: Y(0), y2: Y(w), style: `stroke-width:${Math.max(1.4, (W - L) / N - 0.6)}` })); });
    (W < 400 ? [1, 50, 100, 190] : [1, 50, 100, 150, 190]).forEach((v) => svg.append(s('text', { class: 'lab__t', x: X(v - 0.5), y: H - 4, 'text-anchor': v === N ? 'end' : 'middle' }, nth(v))));
    box.stage.replaceChildren(svg);
    box.say(`Extra steps for each of the first ${N} inserts, where a step moves one entry or passes one empty bucket. The worst insert does <b>${num(worst)}</b>. The total is ${num(total)} either way.`);
  }
  draw();
}

// ------------------------------------------------------------ where the entries live
export function storage(el) {
  let kind = 'nested', event = null;
  const box = lab(el, { controls: [choice('Design', [['nested', 'First version'], ['pool', 'One array'], ['blocks', 'Blocks']], kind, (v) => { kind = v; event = null; draw(); }), button('Double the buckets', () => { event = 'buckets'; draw(); }), button('Run out of room', () => { event = 'room'; draw(); })] });
  const HOLD = [[0], [], [1, 4], [2], [], [3], [5], []], N = 6;
  const row = (label, cells) => h('div', { class: 'store' }, h('span', { class: 'slide__h' }, label), h('div', { class: 'store__row' }, cells));
  const box1 = (text, cls) => h('span', { class: `lab__cell ${cls || ''}` }, text);
  const SAY = {
    nested: { null: 'Each bucket owns its own small array of entries. Simple, but the entries live inside the thing that has to be rebuilt.', buckets: '<b>Every entry is copied</b> into a new set of buckets, and then every old bucket is freed. Freeing took longer than moving the entries in most runs.', room: 'Only one bucket’s array has to grow, so this one is cheap: <b>one short chain moves</b>.' },
    pool: { null: 'A bucket holds a number: where its first entry sits in one big array. Each entry holds the number of the next one.', buckets: 'New buckets, new numbers. <b>No entry moves</b>, so there’s nothing to copy or free one by one.', room: 'The big array is full, so <b>every entry moves</b> to one twice the size. The pause didn’t go away. It went here.' },
    blocks: { null: 'The same numbers, but the entries sit in fixed blocks. KAIROS uses 256 to a block, and this picture uses 3.', buckets: 'The same as before: only the numbers change. <b>No entry moves.</b>', room: 'One new block is added at the end. <b>No entry moves</b>, so a pointer to an entry stays good.' }
  };
  function draw() {
    const big = event === 'buckets', B = big ? 16 : 8, parts = [];
    const name = (i) => 'ABCDEF'[i];
    const at = range(B).map(() => []); HOLD.forEach((c, i) => c.forEach((e, k) => at[big && (e + k) % 2 ? i + 8 : i].push(e)));
    if (kind === 'nested') parts.push(row(`${B} buckets, with the entries inside`, at.map((c, i) => box1(c.map(name).join(' '), `is-wide ${c.length ? (big || (event === 'room' && i === 2) ? 'is-hot' : 'is-on') : ''}`))));
    else {
      parts.push(row(`${B} buckets, holding numbers`, at.map((c) => box1(c.length ? String(c[0]) : '–', `is-wide ${big && c.length ? 'is-hot' : ''}`))));
      const cap = kind === 'pool' ? (event === 'room' ? 12 : 6) : event === 'room' ? 9 : 6;
      const cells = range(cap).map((i) => box1(i < N ? name(i) : '', i < N ? (kind === 'pool' && event === 'room' ? 'is-hot' : 'is-on') : event === 'room' && kind === 'blocks' && i >= 6 ? 'is-new' : ''));
      parts.push(kind === 'pool' ? row('Entries, in one array', cells) : h('div', { class: 'store' }, h('span', { class: 'slide__h' }, 'Entries, in blocks'), h('div', { class: 'store__blocks' }, range(cap / 3).map((b) => h('div', { class: 'store__block' }, cells.slice(b * 3, b * 3 + 3))))));
    }
    box.stage.replaceChildren(...parts);
    box.say(SAY[kind][event]);
  }
  draw();
}

// the figures from the projects and research pages, reused as they are
export async function demo(el) {
  const { mount } = await import('./demos.js?v=2ede6c64');
  el.classList.add('lab', 'demo', `demo--${el.dataset.name}`); el.dataset.demo = el.dataset.name; el.replaceChildren(); mount(el);
}

export const HASH = { spread, chain, probe, tombstone, load, robin, cuckoo, swiss, perfect, pays, storage, demo };
