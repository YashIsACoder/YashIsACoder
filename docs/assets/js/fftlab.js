// The live figures in "Fast Fourier Transform for Algorithms".
// Each one starts on the example the text works through.

import { h, s, num, sup, range, still, lab, button, choice, slider, bars } from './labkit.js?v=2ede6c64';

const cycle = (v, list) => list[(list.indexOf(v) + 1) % list.length];
const x = (k) => (k === 0 ? '' : k === 1 ? 'x' : `x${sup(k)}`);
const term = (c, k) => (k === 0 ? num(c) : `${c === 1 ? '' : num(c)}${x(k)}`);
const poly = (a) => a.map((c, k) => [c, k]).filter(([c]) => c).map(([c, k], i) => `${i ? (c < 0 ? ' − ' : ' + ') : c < 0 ? '−' : ''}${term(Math.abs(c), k)}`).join('') || '0';
const convolve = (a, b) => { const c = Array(a.length + b.length - 1).fill(0); a.forEach((p, i) => b.forEach((q, j) => { c[i + j] += p * q; })); return c; };
const P = [1, 2, 3], Q = [4, 5, 6];
const small = (el) => el.clientWidth < 480;      // on a phone, draw narrower so the labels stay readable

// ------------------------------------------------------------ every term by every term
export function polyGrid(el) {
  const symbols = el.dataset.mode === 'symbols';
  let k = 2;
  const R = convolve(P, Q), box = lab(el, {});
  // numbers: P across, Q down. symbols: a down, b across, as in the text
  const cell = (i, j) => (symbols ? `a<sub>${i}</sub>b<sub>${j}</sub>` : term(P[j] * Q[i], i + j));
  const across = (j) => (symbols ? `b<sub>${j}</sub>` : term(P[j], j)), down = (i) => (symbols ? `a<sub>${i}</sub>` : term(Q[i], i));
  function draw() {
    const pick = (n) => { if (n !== k) { k = n; draw(); } };
    box.stage.replaceChildren(
      h('div', { class: 'pgrid' }, h('span', { class: 'pgrid__h' }), range(3).map((j) => h('span', { class: 'pgrid__h', html: across(j) })),
        range(3).map((i) => [h('span', { class: 'pgrid__h', html: down(i) }), range(3).map((j) => h('span', { class: `lab__cell${i + j === k ? ' is-hot' : ''}`, html: cell(i, j), onpointerenter: (e) => { if (e.pointerType === 'mouse') pick(i + j); }, onclick: () => pick(i + j) }))])),
      h('div', { class: 'lab__tabs', role: 'group', 'aria-label': 'Pick a degree' }, range(5).map((n) => h('button', { type: 'button', 'aria-pressed': String(n === k), onclick: () => { pick(n); box.stage.querySelectorAll('.lab__tabs button')[n].focus(); }, html: symbols ? `c<sub>${n}</sub>` : n ? x(n) : '1' }))));
    const on = range(3).flatMap((i) => range(3).filter((j) => i + j === k).map((j) => [i, j]));
    box.say(symbols ? `c<sub>${k}</sub> = ${on.map(([i, j]) => cell(i, j)).join(' + ')}: every pair with i + j = ${k}.`
      : `Nine multiplications in all. The ${k ? `${x(k)}` : 'constant'} term is ${on.length > 1 ? `${on.map(([i, j]) => num(P[j] * Q[i])).reverse().join(' + ')} = ` : ''}<b>${num(R[k])}</b>.`);
  }
  draw();
}

// ------------------------------------------------------------ three points fix a quadratic
export function polyPoints(el) {
  const y = [1, 6, 17], W = small(el) ? 330 : 640, H = small(el) ? 260 : 300, X = (v) => 40 + ((v + 0.6) / 3.2) * (W - 60), Y = (v) => H - 34 - ((v + 4) / 28) * (H - 50);
  const curve = s('path', { class: 'lab__line' }), svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lab__svg', role: 'group', 'aria-label': 'A quadratic through three points you can move up and down' });
  [0, 10, 20].forEach((v) => svg.append(s('line', { class: 'lab__grid', x1: 40, x2: W - 20, y1: Y(v), y2: Y(v) }), s('text', { class: 'lab__t', x: 32, y: Y(v) + 5, 'text-anchor': 'end' }, String(v))));
  [0, 1, 2].forEach((v) => svg.append(s('text', { class: 'lab__t', x: X(v), y: H - 6, 'text-anchor': 'middle' }, `x = ${v}`)));
  svg.append(curve);
  const dots = y.map((_, i) => {
    const g = s('g', { class: 'lab__grab', tabindex: 0, role: 'slider', 'aria-label': `Value at x = ${i}`, 'aria-valuemin': 0, 'aria-valuemax': 20 }, s('circle', { r: 22, class: 'lab__hit' }), s('circle', { r: 9, class: 'lab__dot is-hot' }), s('text', { class: 'lab__t is-strong', x: 16, y: -8 }));
    const set = (v) => { y[i] = Math.max(0, Math.min(20, Math.round(v))); draw(); };
    g.addEventListener('pointerdown', (e) => { g.setPointerCapture(e.pointerId); g.dataset.on = ''; e.preventDefault(); g.focus({ preventScroll: true }); });
    g.addEventListener('pointermove', (e) => { if (!('on' in g.dataset)) return; const r = svg.getBoundingClientRect(); const py = ((e.clientY - r.top) / r.height) * H; set(((H - 34 - py) / (H - 50)) * 28 - 4); });
    ['pointerup', 'pointercancel'].forEach((t) => g.addEventListener(t, () => { delete g.dataset.on; }));
    g.addEventListener('keydown', (e) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); set(y[i] + d); } });
    svg.append(g); return g;
  });
  const coef = h('div', { class: 'lab__row' });
  const box = lab(el, { stage: [svg, h('div', { class: 'lab__pair' }, h('span', { class: 'lab__k' }, 'Coefficients'), coef)] });
  function draw() {
    const a2 = (y[0] - 2 * y[1] + y[2]) / 2, a1 = y[1] - y[0] - a2, a = [y[0], a1, a2], f = (v) => a[0] + a1 * v + a2 * v * v;
    curve.setAttribute('d', `M${range(65).map((i) => -0.6 + i * 0.05).map((v) => `${X(v).toFixed(1)} ${Y(Math.max(-40, Math.min(60, f(v)))).toFixed(1)}`).join('L')}`);
    dots.forEach((g, i) => { g.setAttribute('transform', `translate(${X(i)} ${Y(y[i])})`); g.setAttribute('aria-valuenow', y[i]); g.lastChild.textContent = y[i]; });
    coef.replaceChildren(...a.map((c) => h('span', { class: 'lab__cell' }, num(c))));
    box.say(`Drag a point. The three values ${y.join(', ')} and the three coefficients describe the same polynomial: <b>${poly(a)}</b>.`);
  }
  draw();
}

// ------------------------------------------------------------ two answers from one pair of evaluations
export function evenOdd(el) {
  const W = small(el) ? 330 : 640, H = small(el) ? 280 : 320, X = (v) => W / 2 + (v / 2.3) * (W / 2 - 24), Y = (v) => 14 + ((56 - v) / 88) * (H - 28);
  const f = (v) => 1 + 2 * v + 3 * v * v + 4 * v ** 3, E = (v) => 1 + 3 * v, O = (v) => 2 + 4 * v;
  const live = s('g');
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lab__svg', role: 'img', 'aria-label': 'The curve P, with the points x and minus x the same distance above and below E of x squared' },
    s('line', { class: 'lab__grid', x1: 10, x2: W - 10, y1: Y(0), y2: Y(0) }), s('line', { class: 'lab__grid', x1: X(0), x2: X(0), y1: 8, y2: H - 8 }),
    s('path', { class: 'lab__line', d: `M${range(93).map((i) => -2.3 + i * 0.05).filter((v) => f(v) < 58 && f(v) > -34).map((v) => `${X(v).toFixed(1)} ${Y(f(v)).toFixed(1)}`).join('L')}` }), live);
  let v = 2;
  const box = lab(el, { stage: [svg], foot: [slider('x', { min: 0.2, max: 2, step: 0.1, value: 2, show: (n) => num(n, 1) }, (n) => { v = n; draw(); }).el] });
  function draw() {
    const q = v * v, e = E(q), o = v * O(q), up = Y(e + o), dn = Y(e - o), mid = Y(e);
    live.replaceChildren(
      s('line', { class: 'lab__dash', x1: X(-v), x2: X(v), y1: mid, y2: mid }), s('text', { class: 'lab__t', x: X(0) + 8, y: mid - 8 }, 'E(x²)'),
      s('line', { class: 'lab__arm', x1: X(v), x2: X(v), y1: mid, y2: up }), s('line', { class: 'lab__arm', x1: X(-v), x2: X(-v), y1: mid, y2: dn }),
      s('circle', { class: 'lab__dot is-hot', r: 8, cx: X(v), cy: up }), s('circle', { class: 'lab__dot is-hot', r: 8, cx: X(-v), cy: dn }),
      s('text', { class: 'lab__t is-strong', x: X(v) - 14, y: up + 5, 'text-anchor': 'end' }, 'P(x)'), s('text', { class: 'lab__t is-strong', x: X(-v) + 14, y: dn + 5 }, 'P(−x)'));
    box.say(`One look at E and one at O, both at x² = ${num(q)}: E = ${num(e)} and x·O = ${num(o)}. Add for <b>P(${num(v)}) = ${num(e + o)}</b>, subtract for <b>P(−${num(v)}) = ${num(e - o)}</b>.`);
  }
  draw();
}

// ------------------------------------------------------------ squaring folds the circle in half
export function roots(el) {
  const C = 170, R = 118, at = (a, r = R) => [C + r * Math.cos(a), C - r * Math.sin(a)];
  let N = +(el.dataset.n || 8), turn = 1, frame = 0;
  const pts = s('g'), pairs = s('g');
  const svg = s('svg', { viewBox: '0 0 340 340', class: 'lab__svg lab__svg--round', role: 'img', 'aria-label': 'Roots of unity on the unit circle' },
    s('line', { class: 'lab__grid', x1: 20, x2: 320, y1: C, y2: C }), s('line', { class: 'lab__grid', x1: C, x2: C, y1: 20, y2: 320 }), s('circle', { class: 'lab__ring', cx: C, cy: C, r: R }), pairs, pts,
    [['1', 0], ['i', 0.5], ['−1', 1], ['−i', 1.5]].map(([t, a]) => { const [px, py] = at(a * Math.PI, R + 28); return s('text', { class: 'lab__t', x: px, y: py + 5, 'text-anchor': 'middle' }, t); }));
  const go = button('Square every point', () => { if (N / turn === 1) { turn = 1; draw(1); return; } step(); }, true);
  const box = lab(el, { controls: [choice('How many roots', [[4, 'N = 4'], [8, '8'], [16, '16']], N, (n) => { cancelAnimationFrame(frame); frame = 0; N = n; turn = 1; draw(1); }), go], stage: [svg] });
  function place(mult) { pts.replaceChildren(...range(N).map((k) => { const [cx, cy] = at((2 * Math.PI * k * mult) / N); return s('circle', { class: 'lab__dot', r: 8, cx, cy }); })); }
  function draw(mult) {
    const left = N / turn;
    place(mult);
    pairs.replaceChildren(...(left > 1 ? range(left / 2).map((k) => { const a = (2 * Math.PI * k) / left, [x1, y1] = at(a), [x2, y2] = at(a + Math.PI); return s('line', { class: 'lab__chord', x1, y1, x2, y2 }); }) : []));
    go.textContent = left === 1 ? 'Start again' : 'Square every point';
    box.say(left === 1 ? 'One point left, and a polynomial with one coefficient is already evaluated. That took <b>log<sub>2</sub> ' + N + ' = ' + Math.log2(N) + '</b> squarings.'
      : `<b>${left} different points</b>, in ${left / 2} opposite ${left === 2 ? 'pair' : 'pairs'}. Each pair squares to the same place, so half as many are left.`);
  }
  function step() {
    if (frame) return;
    const from = turn, to = turn * 2, t0 = performance.now();
    pairs.replaceChildren();
    if (still()) { turn = to; draw(to); return; }
    const tick = (t) => { const p = Math.min(1, (t - t0) / 1100), e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; place(from + (to - from) * e); if (p < 1) frame = requestAnimationFrame(tick); else { frame = 0; turn = to; draw(to); } };
    frame = requestAnimationFrame(tick);
  }
  draw(1);
}

// ------------------------------------------------------------ the whole transform, one level at a time
export function fftLevels(input) {
  const N = input.length, bits = Math.log2(N), rev = (i) => { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); return r; };
  const levels = [range(N).map((i) => [input[rev(i)], 0])], links = [];
  for (let size = 2; size <= N; size *= 2) {
    const a = levels.at(-1), out = a.map((v) => [...v]), link = [];
    for (let at = 0; at < N; at += size) for (let j = 0; j < size / 2; j++) {
      const p = at + j, q = p + size / 2, w = (2 * Math.PI * j) / size, [c, d] = [Math.cos(w), Math.sin(w)];
      const t = [a[q][0] * c - a[q][1] * d, a[q][0] * d + a[q][1] * c];
      out[p] = [a[p][0] + t[0], a[p][1] + t[1]]; out[q] = [a[p][0] - t[0], a[p][1] - t[1]]; link.push([p, q]);
    }
    levels.push(out); links.push(link);
  }
  return { levels, links, order: range(N).map(rev) };
}
const complex = ([re, im]) => { const a = num(re, 1), b = num(Math.abs(im), 1); return b === '0' ? a : a === '0' ? `${im < 0 ? '−' : ''}${b}i` : `${a} ${im < 0 ? '−' : '+'} ${b}i`; };
export function butterfly(el) {
  const N = 8, tiny = small(el), W = tiny ? 330 : 640, H = 372, half = tiny ? 34 : 50, X = (c) => (tiny ? 36 + c * 86 : 62 + c * 172), Y = (r) => 36 + r * 42;
  let input = [1, 2, 3, 4, 0, 0, 0, 0], level = 0, hover = null, run;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: `lab__svg lab__fly${tiny ? ' is-tiny' : ''}`, role: 'img', 'aria-label': 'Eight coefficients combined in pairs over three levels' });
  const go = button('Next level', () => { level = level === 3 ? 0 : level + 1; hover = null; draw(); }, true);
  const box = lab(el, { controls: [go, button('New coefficients', () => { input = range(N).map(() => Math.floor(Math.random() * 10)); level = 0; hover = null; draw(); })], stage: [svg] });
  function draw() {
    run = fftLevels(input);
    // everything the hovered output was built from
    const lit = range(4).map(() => new Set());
    if (hover) { lit[hover[0]].add(hover[1]); for (let c = hover[0]; c > 0; c--) for (const [p, q] of run.links[c - 1]) if (lit[c].has(p) || lit[c].has(q)) { lit[c - 1].add(p); lit[c - 1].add(q); } }
    const kids = [];
    run.links.forEach((link, c) => link.forEach(([p, q]) => [[p, p], [p, q], [q, p], [q, q]].forEach(([a, b]) => {
      const on = hover ? lit[c + 1].has(b) && lit[c].has(a) : c === level - 1;
      kids.push(s('line', { class: `lab__wire${on ? ' is-on' : ''}${c >= level ? ' is-off' : ''}`, x1: X(c) + half + 2, y1: Y(a), x2: X(c + 1) - half - 2, y2: Y(b) }));
    })));
    run.levels.forEach((col, c) => col.forEach((v, r) => {
      if (c > level) { kids.push(s('rect', { class: 'lab__node is-off', x: X(c) - half, y: Y(r) - 15, width: half * 2, height: 30, rx: 5 })); return; }
      const g = s('g', { class: `lab__nodeg${hover && lit[c].has(r) ? ' is-on' : ''}` }, s('rect', { class: 'lab__node', x: X(c) - half, y: Y(r) - 15, width: half * 2, height: 30, rx: 5 }), s('text', { class: 'lab__t is-strong', x: X(c), y: Y(r) + 5, 'text-anchor': 'middle' }, tiny ? complex(v).replaceAll(' ', '') : complex(v)));
      const over = (on) => { const next = on && c ? [c, r] : null; if (String(next) !== String(hover)) { hover = next; draw(); } };
      g.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') over(true); }); g.addEventListener('click', () => over(true));
      kids.push(g);
    }));
    range(4).forEach((c) => kids.push(s('text', { class: 'lab__t', x: X(c), y: 14, 'text-anchor': 'middle' }, c === 0 ? (tiny ? 'input' : 'coefficients') : c === 3 ? 'values' : `size ${2 ** c}`)));
    svg.replaceChildren(...kids);
    svg.onpointerleave = () => { if (hover) { hover = null; draw(); } };
    go.textContent = level === 3 ? 'Start again' : 'Next level';
    box.say(level === 0 ? `The eight coefficients ${input.join(', ')}, reordered so that each split into even and odd positions ends up side by side: a<sub>${run.order.join('</sub>, a<sub>')}</sub>.`
      : level < 3 ? `Level ${level} of 3. Four pairs meet, and each pair gives one sum and one difference.`
        : 'All eight values, from <b>4 pairs × 3 levels = 12</b> multiplications by a root of unity. Doing each point separately takes 8 × 8 = 64. Point at a value to see what it was built from.');
  }
  draw();
}

// ------------------------------------------------------------ counting pairs by sum or difference
export function sumset(el) {
  const diff = el.dataset.mode === 'difference', U = 3, f = [[0, 2, 0, 1], [1, 0, 1, 1]];
  let pick = diff ? U + 1 : 3;
  const box = lab(el, {});
  function draw(focus) {
    const pairs = range(2 * U + 1).map(() => []);
    f[0].forEach((a, v) => f[1].forEach((b, w) => { if (a && b) pairs[diff ? U + v - w : v + w].push([v, w, a * b]); }));
    const count = pairs.map((p) => p.reduce((t, q) => t + q[2], 0));
    const row = (name, i) => [h('span', { class: 'freq__h', html: name }), f[i].map((n, v) => h('button', { type: 'button', class: `lab__cell${n ? ' is-on' : ''}`, 'aria-label': `${i ? 'B' : 'A'} has ${n} of the value ${v}. Press to change it.`, onclick: () => { f[i][v] = (n + 1) % 4; draw([i, v]); } }, String(n)))];
    box.stage.replaceChildren(
      h('div', { class: 'freq' }, h('span', { class: 'freq__h' }, 'value'), range(U + 1).map((v) => h('span', { class: 'freq__v' }, String(v))), row('f<sub>A</sub>', 0), row('f<sub>B</sub>', 1)),
      bars(count.map((c, i) => ({ label: num(diff ? i - U : i), value: c })), { picked: pick, onpick: (i) => { pick = i; draw(['bar', i]); }, say: (d) => `${diff ? 'Difference' : 'Sum'} ${d.label}: ${d.value} pairs` }),
      h('p', { class: 'lab__axis' }, diff ? 'difference k = v − w' : 'target sum k = v + w'));
    if (focus) (focus[0] === 'bar' ? box.stage.querySelectorAll('.lab__col')[focus[1]] : box.stage.querySelectorAll('.freq button')[focus[0] * (U + 1) + focus[1]]).focus();
    const k = diff ? pick - U : pick, ways = pairs[pick];
    box.say(`${ways.length ? `<b>${count[pick]} ${count[pick] === 1 ? 'pair' : 'pairs'}</b> with ${diff ? 'difference' : 'sum'} ${num(k)}: ${ways.map(([v, w, n]) => `${v} ${diff ? '−' : '+'} ${w}${n > 1 ? ` (${n} ways)` : ''}`).join(', ')}.` : `No pairs with ${diff ? 'difference' : 'sum'} ${num(k)}.`}${diff ? ` That’s the coefficient of x${sup(pick)}.` : ''} Tap a frequency to change it, or a bar to see its pairs.`);
  }
  draw();
}

// ------------------------------------------------------------ sliding a pattern along a text
const CODE = { '?': 0, A: 1, C: 2, G: 3, T: 4 };
const SLIDE = {
  dot: { t: [2, 1, 3, 4, 2], p: [1, 2, 1], tv: [0, 1, 2, 3, 4, 5], pv: [0, 1, 2, 3], at: (a, b) => a * b, mark: (v) => num(v) },
  hamming: { t: [1, 0, 1, 1, 0], p: [1, 1, 0], tv: [0, 1], pv: [0, 1], at: (a, b) => +(a !== b), mark: (v) => (v ? '×' : '✓') },
  wildcard: { t: [...'ACGTA'], p: [...'A?G'], tv: [...'ACGT'], pv: [...'ACGT?'], at: (a, b) => { const [u, v] = [CODE[a], CODE[b]]; return u * v * (u - v) ** 2; }, mark: (v) => num(v) },
  circular: { t: [...'ABCDABCD'], p: [...'CDAB'], at: (a, b) => +(a === b), mark: (v) => (v ? '✓' : '×'), shifts: 4 }
};
export function slide(el) {
  const mode = SLIDE[el.dataset.mode] ? el.dataset.mode : 'dot', M = SLIDE[mode], all = el.dataset.overlap === 'all';
  const t = [...M.t], p = [...M.p], n = t.length, m = p.length, lo = all ? 1 - m : 0, hi = all ? n - 1 : (M.shifts ? M.shifts - 1 : n - m), pad = all ? m - 1 : 0, cols = n + 2 * pad;
  let k = lo;
  const at = (kk) => range(m).map((j) => (t[kk + j] === undefined ? null : M.at(t[kk + j], p[j]))), score = (kk) => at(kk).reduce((a, v) => a + (v ?? 0), 0);
  const text = h('div', { class: 'slide__row', style: `margin-left:calc(var(--c) * ${pad})` }), pat = h('div', { class: 'slide__row slide__pat' }), marks = h('div', { class: 'slide__row slide__pat slide__marks' }), strip = h('div');
  const s1 = slider(all ? 'Slide the pattern' : 'Shift k', { min: lo, max: hi, value: lo, show: (v) => (all ? `degree ${v + m - 1}` : num(v)) }, (v) => { k = v; draw(); });
  const box = lab(el, { stage: [h('div', { class: 'slide', style: `--cols:${cols}` }, h('div', { class: 'slide__in' }, h('span', { class: 'slide__h' }, mode === 'circular' ? 'Text, written twice' : 'Text'), text, h('span', { class: 'slide__h' }, 'Pattern'), pat, marks)), s1.el, strip] });
  const cells = (list, vals, name, focusRow) => list.map((v, i) => (vals ? h('button', { type: 'button', class: 'lab__cell', 'aria-label': `${name} position ${i}: ${v}. Press to change it.`, onclick: () => { list[i] = cycle(v, vals); draw([focusRow, i]); } }, String(v)) : h('span', { class: 'lab__cell' }, String(v))));
  function draw(focus) {
    const now = at(k), best = range(hi - lo + 1).map((i) => score(lo + i));
    text.replaceChildren(...cells(t, M.tv, 'Text', 0)); pat.replaceChildren(...cells(p, M.pv, 'Pattern', 1));
    [...text.children].forEach((c, i) => { c.classList.toggle('is-on', i >= k && i < k + m); if (mode === 'circular' && i >= n / 2) c.classList.add('is-copy'); });
    const good = { dot: () => false, hamming: (v) => !v, wildcard: (v) => !v, circular: (v) => !!v }[mode];
    [...pat.children].forEach((c, j) => { c.classList.add('is-pat'); c.classList.toggle('is-dim', now[j] === null); });
    marks.replaceChildren(...now.map((v) => h('span', { class: `slide__m${v === null ? '' : mode === 'dot' ? '' : good(v) ? ' is-good' : ' is-bad'}` }, v === null ? '' : M.mark(v))));
    el.style.setProperty('--k', k + pad);
    strip.replaceChildren(bars(best.map((v, i) => { const kk = lo + i, inside = kk >= 0 && kk <= n - m; return { label: String(all ? kk + m - 1 : kk), value: v, cls: inside ? '' : 'is-part' }; }), { picked: k - lo, onpick: (i) => { k = lo + i; s1.set(k); draw(['bar', i]); }, say: (d) => `${all ? 'Degree' : 'Shift'} ${d.label}: ${num(d.value)}` }),
      h('p', { class: 'lab__axis' }, all ? 'degree in the product' : `${{ dot: 'score', hamming: 'mismatches', wildcard: 'mismatch score', circular: 'matching letters' }[mode]} at each shift`));
    if (focus) (focus[0] === 'bar' ? strip.querySelectorAll('.lab__col')[focus[1]] : [text, pat][focus[0]].children[focus[1]])?.focus();
    const v = score(k), sum = now.map((q, j) => (q === null ? null : `${t[k + j]}·${p[j]}`)).filter(Boolean).join(' + ');
    if (mode === 'dot') box.say(all ? `Degree ${k + m - 1}: ${sum} = <b>${num(v)}</b>. ${k >= 0 && k <= n - m ? `The whole pattern is inside the text, so this is S(${k}).` : 'The pattern hangs over the edge, so we ignore this one.'}` : `S(${k}) = ${sum} = <b>${num(v)}</b>. Tap a number to change it.`);
    if (mode === 'hamming') box.say(`Shift ${k}: <b>${v} ${v === 1 ? 'mismatch' : 'mismatches'}</b>. ${v === Math.min(...best) ? 'Nothing does better.' : `The best shift has ${Math.min(...best)}.`} Tap a bit to flip it.`);
    if (mode === 'wildcard') box.say(`Shift ${k}: the scores add to <b>${num(v)}</b>, so it ${v ? 'doesn’t match' : 'matches'}. With A, C, G, T as 1 to 4 and ? as 0, each number is ab(a − b)². Tap a letter to change it.`);
    if (mode === 'circular') box.say(`Rotation ${k} is ${t.slice(k, k + m).join('')}. ${v === m ? '<b>Every letter lines up</b> with the pattern.' : `<b>${v} of ${m}</b> letters line up.`}`);
  }
  draw();
}

// ------------------------------------------------------------ choosing horses
export function choices(el) {
  const herd = [['red', 'R', 2], ['blue', 'B', 3], ['green', 'G', 1]];
  let k = 3;
  const box = lab(el, {});
  function draw(focus) {
    const max = herd.map((d) => d[2]), total = max.reduce((a, b) => a + b, 0); k = Math.min(k, total);
    const ways = []; for (let r = 0; r <= max[0]; r++) for (let b = 0; b <= max[1]; b++) for (let g = 0; g <= max[2]; g++) ways.push([r, b, g]);
    const count = range(total + 1).map((t) => ways.filter((w) => w[0] + w[1] + w[2] === t).length), mine = ways.filter((w) => w[0] + w[1] + w[2] === k);
    box.stage.replaceChildren(
      h('div', { class: 'herd' }, herd.map(([name, , n], i) => h('div', { class: 'herd__row' }, h('span', { class: `herd__n is-${name}` }, `${n} ${name}`), h('button', { type: 'button', class: 'btn', 'aria-label': `One fewer ${name}`, disabled: n === 0, onclick: () => { herd[i][2]--; draw([i, 0]); } }, '−'), h('button', { type: 'button', class: 'btn', 'aria-label': `One more ${name}`, disabled: n === 4, onclick: () => { herd[i][2]++; draw([i, 1]); } }, '+'), h('span', { class: 'herd__p', html: poly(Array(n + 1).fill(1)) })))),
      bars(count.map((c, i) => ({ label: String(i), value: c })), { picked: k, onpick: (i) => { k = i; draw(['bar', i]); }, say: (d) => `${d.label} horses: ${d.value} ways` }),
      h('p', { class: 'lab__axis' }, 'horses chosen, and how many ways'),
      h('div', { class: 'ways' }, mine.map((w) => h('span', { class: 'ways__one', role: 'img', 'aria-label': w.map((c, i) => `${c} ${herd[i][0]}`).join(', ') }, k === 0 ? 'none' : w.flatMap((c, i) => range(c).map(() => h('i', { class: `is-${herd[i][0]}` }, herd[i][1])))))));
    if (focus) { const b = focus[0] === 'bar' ? box.stage.querySelectorAll('.lab__col')[focus[1]] : box.stage.querySelectorAll('.herd__row')[focus[0]].querySelectorAll('button')[focus[1]]; (b.disabled ? b.parentElement.querySelector('button:not([disabled])') : b)?.focus(); }
    box.say(`Choosing ${k}: <b>${mine.length} ${mine.length === 1 ? 'way' : 'ways'}</b>. The product is ${poly(count)}.`);
  }
  draw();
}

// ------------------------------------------------------------ too short a transform
export function wrap(el) {
  const R = convolve(P, Q); let N = 4;
  const box = lab(el, { controls: [choice('Transform length', [[4, 'N = 4'], [8, 'N = 8']], N, (n) => { N = n; draw(); })] });
  function draw() {
    const out = range(N).map((k) => R.map((c, i) => [c, i]).filter(([, i]) => i % N === k)), top = Math.max(...R) * 1.1;
    box.stage.replaceChildren(h('div', { class: 'lab__bars lab__bars--stack', style: `--n:${N}` }, out.map((parts, k) => h('div', { class: 'lab__col' }, h('span', { class: 'lab__val' }, num(parts.reduce((a, [c]) => a + c, 0))),
      parts.slice().reverse().map(([c, i]) => h('span', { class: `lab__bar1${i !== k ? ' is-wrapped' : ''}`, style: `--h:${(c / top) * 100}%` })), h('span', { class: 'lab__x', html: k ? x(k) : '1' })))));
    box.say(N === 4 ? `(${poly(P)})(${poly(Q)}) needs five slots and only has four. The 18x${sup(4)} lands on the constant, which comes out as <b>22 instead of 4</b>.` : `With eight slots every coefficient has its own place: <b>${poly(R)}</b>.`);
  }
  draw();
}

export const FFT = { 'poly-grid': polyGrid, 'poly-points': polyPoints, 'even-odd': evenOdd, roots, butterfly, sumset, slide, choices, wrap };
