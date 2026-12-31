// The covers: one big drawing for each post and project, all in the same blue,
// with coral kept for the thing the drawing is about. Each is worked out from
// the idea behind it. The FFT cover joins every root of unity to its square,
// the step the algorithm turns on; the Dilworth cover is a real partition into
// increasing runs; the hash map's bars are its measured times.
//
// covers.js makes them move while they're on screen. A new post doesn't need a
// drawing: it gets a colour and its title. To add one, write a function here
// and list it in COVERS under the post's slug.

const f = (n) => Number(n.toFixed(1));
const C = { blue: '#1C45BF', night: '#101C46', pale: '#DDE6FA', mid: '#8FA8EE', coral: '#FF7D5C', white: '#FFFFFF' };
const svg = (w, h, label, body, cls = 'fig', fit = '', art = '') => `<svg class="${cls}"${art ? ` data-art="${art}"` : ''} viewBox="0 0 ${w} ${h}"${fit ? ` preserveAspectRatio="${fit}"` : ''} ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${body}</svg>`;
const line = (x1, y1, x2, y2, c) => `<line class="${c}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`;
const text = (x, y, t, c = 'fig-t', anchor = 'start') => `<text class="${c}" x="${f(x)}" y="${f(y)}" text-anchor="${anchor}">${t}</text>`;
function lcg(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

// Squaring sends the k-th of n roots of unity to the 2k-th. Join each one to
// its square and the lines wrap a cardioid.
function squares() {
  const n = 144, R = 300, at = (k) => { const a = (2 * Math.PI * k) / n + Math.PI; return [320 + R * Math.cos(a), 320 - R * Math.sin(a)]; };
  const join = (k) => { const [x1, y1] = at(k), [x2, y2] = at(2 * k); return `x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"`; };
  const lines = Array.from({ length: n - 1 }, (_, i) => `<line ${join(i + 1)}/>`).join('');
  const dots = Array.from({ length: n }, (_, k) => { const [x, y] = at(k); return `<circle cx="${f(x)}" cy="${f(y)}" r="2.2"/>`; }).join('');
  const [a, b] = [at(17), at(34)];
  return svg(640, 640, '', `<g class="chords" stroke="${C.mid}" stroke-width="1.1">${lines}</g><g fill="${C.white}">${dots}</g>
    <line class="go-arm" ${join(17)} stroke="${C.coral}" stroke-width="3.5"/><circle class="go-dot" cx="${f(a[0])}" cy="${f(a[1])}" r="11" fill="${C.coral}"/><circle class="go-sq" cx="${f(b[0])}" cy="${f(b[1])}" r="11" fill="${C.night}" stroke="${C.coral}" stroke-width="4"/>`, 'art art--round', '', 'squares');
}

// blocks in a row, and the next one going straight into its place
function blocks() {
  const a = 74, dx = a * 0.866, dy = a * 0.5;
  const top = (x, y) => `M${f(x)},${f(y)} l${f(dx)},${f(-dy)} l${f(dx)},${f(dy)} l${f(-dx)},${f(dy)} z`;
  const cube = (x, y, t, l, r) => `<path fill="${t}" d="${top(x, y - a)}"/><path fill="${l}" d="M${f(x)},${f(y - a)} l${f(dx)},${f(dy)} v${a} l${f(-dx)},${f(-dy)} z"/><path fill="${r}" d="M${f(x + dx)},${f(y - a + dy)} l${f(dx)},${f(-dy)} v${a} l${f(-dx)},${f(dy)} z"/>`;
  const X = (i) => 40 + i * (dx + 5), Y = (i) => 420 - i * (dy + 3);
  let out = '';
  for (let i = 6; i >= 0; i--) {
    if (i >= 4) out += `<path fill="#BBCBF3" d="${top(X(i), Y(i))}"/>`;
    if (i === 4) out += `<g class="drop"><g transform="translate(0 -150)">${cube(X(i), Y(i), '#FFA28A', C.coral, '#DE5836')}</g></g>`;
    else if (i < 4) out += cube(X(i), Y(i), '#4A70E0', C.blue, '#143594');
  }
  return svg(600, 500, '', out, 'art art--low', 'xMidYMax meet', 'blocks');
}

// The fewest increasing subsequences that cover an array, against its longest
// non-increasing subsequence. Dilworth says the two counts match.
export function partition(a) {
  const chains = [];
  a.forEach((v, i) => {
    let best = -1;
    chains.forEach((c, j) => { const last = a[c.at(-1)]; if (last < v && (best < 0 || last > a[chains[best].at(-1)])) best = j; });
    if (best < 0) chains.push([i]); else chains[best].push(i);
  });
  const len = a.map(() => 1), prev = a.map(() => -1);
  for (let i = 0; i < a.length; i++) for (let j = 0; j < i; j++) if (a[j] >= a[i] && len[j] + 1 > len[i]) { len[i] = len[j] + 1; prev[i] = j; }
  let at = len.indexOf(Math.max(...len));
  const anti = [];
  for (; at >= 0; at = prev[at]) anti.unshift(at);
  return { chains, anti };
}
// Thirty-four numbers covered by as few rising lines as possible, and a
// falling set of the same size, which is why it can't be done with fewer.
function runs() {
  const r = lcg(29), n = 34;
  const a = Array.from({ length: n }, (_, i) => i * 0.62 + r() * 15).map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]).reduce((o, [, i], rank) => { o[i] = rank; return o; }, []);
  const { chains, anti } = partition(a);
  if (chains.length !== anti.length) throw new Error('dilworth cover: the counts should match');
  const X = (i) => 26 + (i * 588) / (n - 1), Y = (v) => 414 - (v * 388) / (n - 1), pts = (c) => c.map((i) => `${f(X(i))},${f(Y(a[i]))}`).join(' ');
  const poly = (c, k, extra) => `<polyline class="run" pathLength="1" style="--i:${k}" fill="none" stroke-linejoin="round" stroke-linecap="round" points="${pts(c)}" ${extra}/>`;
  const dot = (i, on) => `<circle cx="${f(X(i))}" cy="${f(Y(a[i]))}" r="${on ? 12 : 7.5}" fill="${on ? C.coral : C.white}"/>`;
  return svg(640, 440, '', chains.map((c, k) => poly(c, k, `stroke="${C.white}" stroke-width="5"`)).join('')
    + a.map((_, i) => (anti.includes(i) ? '' : dot(i))).join('')
    + poly([...anti].sort((p, q) => p - q), chains.length + 1, `stroke="${C.coral}" stroke-width="6"`) + anti.map((i) => dot(i, true)).join(''), 'art art--low', '', 'runs');
}

// the slowest single insert in 100,000, median of 16 runs, in µs; the bars
// grow at the speed of the real thing, slowed down 2,500 times
function pauses() {
  const rows = [['KAIROS', 215], ['libc++', 742], ['Abseil', 972], ['Boost', 1400]];
  const L = 132, h = 58, gap = 22, top = 51, full = 390;
  return svg(640, 400, 'Slowest insert: KAIROS 215 µs, libc++ 742 µs, Abseil 972 µs, Boost 1,400 µs', rows.map(([name, v], i) => {
    const y = top + i * (h + gap), w = (v / 1400) * full, us = i === 0, d = `--t:${(v / 400).toFixed(2)}s`, m = f(y + h / 2 + 8);
    return `<text x="${L - 16}" y="${m}" text-anchor="end" font-size="23" font-weight="${us ? 680 : 500}" fill="${C.night}">${name}</text><rect class="bar" style="${d}" x="${L}" y="${y}" width="${f(w)}" height="${h}" fill="${us ? C.coral : C.blue}"/><text class="bar-n" style="${d}" x="${f(L + w + 14)}" y="${m}" font-size="23" font-weight="${us ? 680 : 500}" fill="${C.night}">${v.toLocaleString('en-AU')} µs</text>`;
  }).join(''), 'art', '', 'pauses');
}

// how much is waiting to trade at each price, either side of the gap
function depth() {
  const w = 29, mid = 320;
  const side = (s, sizes, fill, edge) => {
    let sum = 0;
    return sizes.map((z, i) => {
      sum += z;
      const x = s ? mid + 13 + i * w : mid - 13 - (i + 1) * w;
      return `<g class="lvl" data-side="${s}" data-size="${z}" style="transform:translateY(${-sum}px)"><rect x="${x}" y="400" width="${w + 0.5}" height="400" fill="${fill}"/><rect x="${x}" y="400" width="${w + 0.5}" height="6" fill="${edge}"/></g>`;
    }).join('');
  };
  return svg(640, 400, '', side(0, [26, 34, 18, 44, 28, 50, 24, 46, 30, 38], '#3C66E4', '#A9BDF6') + side(1, [22, 38, 16, 30, 48, 26, 50, 20, 36, 40], C.coral, '#FFC9BA'), 'art art--fill', 'xMidYMax slice', 'depth');
}

// a graph where only the loop that can win is still in play
function loop() {
  const P = [[118, 118], [250, 62], [226, 214], [92, 262], [352, 150], [486, 84], [572, 206], [502, 330], [360, 306], [214, 344]];
  const E = [[0, 1], [1, 2], [2, 0], [2, 3], [3, 0], [3, 9], [9, 2], [1, 4], [2, 4], [9, 8]], L = [4, 5, 6, 7, 8];
  const ring = `M${L.map((i) => P[i].join(' ')).join('L')}Z`;
  return svg(640, 400, '', `<path d="${E.map(([a, b]) => `M${P[a].join(' ')}L${P[b].join(' ')}`).join('')}" stroke="#5478E2" stroke-width="4" fill="none"/>`
    + `<path d="${ring}" stroke="${C.white}" stroke-width="12" stroke-linejoin="round" fill="none"/><path class="flow" d="${ring}" pathLength="100" stroke="${C.coral}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="14 86" fill="none"/>`
    + P.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${L.includes(i) ? 25 : 15}" fill="${L.includes(i) ? C.white : '#5478E2'}"/>`).join(''), 'art', '', 'loop');
}

// a few entries crossing from a full table to one twice its size
function growth() {
  const cells = (n, y, fill) => Array.from({ length: n }, (_, i) => `<rect x="${f(40 + (i * 560) / n + 3)}" y="${y}" width="${f(560 / n - 6)}" height="9" rx="2" fill="${fill}"/>`).join('');
  const X = (i, n) => f(40 + ((i + 0.5) * 560) / n), dot = (x, y, fill) => `<circle cx="${x}" cy="${y}" r="13" fill="${fill}"/>`;
  const old = [2, 0, 1, 3, 1, 0, 2, 1], fresh = [1, 0, 1, 1, 0, 2, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1];
  const go = [[0, 1, 1], [0, 0, 9], [2, 0, 11]];
  const moves = go.map(([i, k], j) => { const [, , to] = go[j]; return `<circle class="hop" style="--i:${j};--x:${f(X(to, 16) - X(i, 8))}px;--y:200px" cx="${X(i, 8)}" cy="${152 - k * 30}" r="13" fill="${C.coral}"/>`; }).join('');
  return svg(640, 420, '', cells(8, 172, '#5478E2') + cells(16, 372, C.white)
    + old.map((n, i) => Array.from({ length: n }, (_, k) => (go.some((g) => g[0] === i && g[1] === k) ? '' : dot(X(i, 8), 152 - k * 30, C.mid))).join('')).join('')
    + fresh.map((n, i) => Array.from({ length: n }, (_, k) => (go.some((g) => g[2] === i) ? '' : dot(X(i, 16), 352 - k * 30, C.white))).join('')).join('') + moves, 'art art--low', '', 'growth');
}

// the car going south, early
function road() {
  const hill = (y, h, fill, cls) => {
    const one = (o) => `C${o + 90} ${y - h} ${o + 210} ${y - h * 0.8} ${o + 320} ${y} S${o + 550} ${y + h * 0.7} ${o + 640} ${y}`;
    return `<path class="${cls}" fill="${fill}" d="M0 ${y} ${one(0)} ${one(640)} V400 H0Z"/>`;
  };
  const wheel = (x) => `<g class="wheel" style="transform-origin:${x}px 53px"><circle cx="${x}" cy="53" r="12" fill="#0A122E" stroke="${C.white}" stroke-width="4"/><path d="M${x} 46V60" stroke="${C.white}" stroke-width="2.5"/></g>`;
  return svg(640, 400, '', `<defs><linearGradient id="dawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.blue}"/><stop offset=".62" stop-color="#F3B7B4"/></linearGradient></defs>
    <rect width="640" height="400" fill="url(#dawn)"/><circle cx="452" cy="196" r="78" fill="${C.coral}"/>
    ${hill(236, 46, '#5A78D6', 'roll roll--far')}${hill(284, 40, '#2A4AA8', 'roll')}
    <path fill="${C.night}" d="M0 326H640V400H0Z"/><path class="dash" d="M-40 362H700" stroke="${C.pale}" stroke-width="4" stroke-dasharray="36 28"/>
    <g transform="translate(176 262)"><g class="car"><path fill="${C.white}" d="M0 46 C6 34 30 28 62 26 C78 6 118 4 142 24 C172 26 196 32 204 42 L200 52 H6Z"/><path fill="${C.blue}" d="M72 25 C84 11 114 10 130 24Z"/><path fill="${C.mid}" d="M4 45 H202 L200 52 H6Z"/></g>${wheel(44)}${wheel(162)}</g>`, 'art art--fill', 'xMidYMid slice', 'road');
}

// A call butterfly (strikes 90, 100, 110) under Black–Scholes as expiry
// approaches, ending at its payoff.
const cdf = (x) => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989422804 * Math.exp(-x * x / 2), p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x > 0 ? 1 - p : p; };
export function call(S, K, T, vol) {
  if (T <= 0) return Math.max(0, S - K);
  const sd = vol * Math.sqrt(T), d1 = (Math.log(S / K) + (sd * sd) / 2) / sd;
  return S * cdf(d1) - K * cdf(d1 - sd);
}
export function butterflySpread() {
  const W = 760, H = 360, L = 44, R = 18, T = 18, B = 46, lo = 75, hi = 125;
  const X = (s) => L + ((s - lo) / (hi - lo)) * (W - L - R), Y = (v) => T + ((10 - v) / 10) * (H - T - B);
  const fly = (S, t) => call(S, 90, t, 0.2) - 2 * call(S, 100, t, 0.2) + call(S, 110, t, 0.2);
  const curve = (t, c) => { const p = []; for (let S = lo; S <= hi + 1e-9; S += 0.5) p.push(`${f(X(S))},${f(Y(fly(S, t)))}`); return `<polyline class="${c}" points="${p.join(' ')}"/>`; };
  let out = '';
  for (const v of [0, 5, 10]) out += line(L, Y(v), W - R, Y(v), 'fig-l') + text(L - 10, Y(v) + 5, v, 'fig-t', 'end');
  for (const s of [80, 90, 100, 110, 120]) out += text(X(s), H - 24, s, 'fig-t', 'middle');
  out += text(X(100), H - 3, 'price of the underlying', 'fig-t', 'middle');
  out += [0.5, 0.25, 0.12, 0.06, 0.03, 0.01].map((t) => curve(t, 'fig-chain')).join('') + curve(0, 'fig-on');
  return svg(W, H, 'Value of a 90, 100, 110 call butterfly at six times before expiry, sharpening into its payoff', out);
}

const night = [C.night, C.white], blue = [C.blue, C.white], pale = [C.pale, C.night];
// a key that finds its slot taken, and the next, and the next
function probes() {
  const n = 9, w = 60, x = (i) => 34 + i * 64, y = 250, full = [1, 1, 0, 1, 1, 1, 0, 1, 0];
  const cells = full.map((on, i) => `<rect x="${x(i)}" y="${y}" width="${w}" height="${w}" rx="8" fill="${on ? '#5478E2' : 'none'}" stroke="${on ? '#5478E2' : C.mid}" stroke-width="3"/>`).join('');
  const hop = (i) => `M${x(i) + 30} ${y - 12} C${x(i) + 34} ${y - 62} ${x(i + 1) + 26} ${y - 62} ${x(i + 1) + 30} ${y - 12}`;
  return svg(640, 420, '', cells + `<path d="M${x(3) + 30} 78V${y - 34}" stroke="${C.coral}" stroke-width="6" stroke-linecap="round" fill="none"/><rect x="${x(3)}" y="36" width="${w}" height="${w}" rx="8" fill="${C.coral}"/>`
    + [3, 4, 5].map((i) => `<path d="${hop(i)}" stroke="${C.coral}" stroke-width="6" stroke-linecap="round" fill="none"/>`).join('') + `<rect x="${x(6)}" y="${y}" width="${w}" height="${w}" rx="8" fill="${C.coral}"/>`, 'art art--low', '', 'probes');
}

// packets on their way from one socket to another, with one missing: the gap
// LACUNA is named after
function gap() {
  // on a slope, so the lead cover's title has room under the first socket
  const w = 58, x = (i) => 122 + i * 84, y = (cx) => 84 + ((cx - 56) / 528) * 250;
  const end = (cx) => `<circle cx="${cx}" cy="${y(cx)}" r="42" fill="none" stroke="${C.white}" stroke-width="5"/><circle cx="${cx}" cy="${y(cx)}" r="13" fill="${C.white}"/>`;
  const packets = [0, 1, 2, 3, 4].map((i) => `<rect x="${x(i)}" y="${f(y(x(i) + w / 2) - w / 2)}" width="${w}" height="${w}" rx="8" ${i === 2 ? `fill="none" stroke="${C.coral}" stroke-width="5" stroke-dasharray="11 9"` : `fill="${C.mid}"`}/>`).join('');
  return svg(640, 420, '', end(56) + packets + end(584), 'art art--low', '', 'gap');
}

const COVERS = {
  'lacuna-part-1-sockets-in-cpp': [blue, gap],
  'whats-inside-a-hash-map': [night, probes],
  'fast-fourier-transform-for-algorithms': [night, squares],
  'to-push-or-to-emplace': [pale, blocks],
  'dilworths-theorem': [blue, runs],
  'hash-map': [pale, pauses],
  kairos: [night, growth],
  'order-book': [night, depth],
  karp: [blue, loop],
  solar: [night, road]
};
const PLAIN = [blue, pale, night];
export function coverFor(slug) {
  const [[field, ink], art] = COVERS[slug] || [PLAIN[[...slug].reduce((h, ch) => h + ch.codePointAt(0), 0) % PLAIN.length]];
  return { style: `--field:${field};--on:${ink}`, art: art ? art() : '' };
}
