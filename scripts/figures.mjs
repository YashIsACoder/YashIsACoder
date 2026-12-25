// The drawing that goes with each post on the homepage and the Writing page.
// Each one is worked out from the idea in the post, not decoration: the FFT
// figure really is an 8-point butterfly, and the Dilworth figure really runs
// the greedy partition. Colours come from the stylesheet, so they follow the
// theme.
//
// A new post doesn't need one. To add one, write a function here and list it
// in FIGURES under the post's slug.

const f = (n) => Number(n.toFixed(1));
const svg = (w, h, label, body) => `<svg class="fig" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${body}</svg>`;
const line = (x1, y1, x2, y2, c) => `<line class="${c}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`;
const text = (x, y, t, c = 'fig-t', anchor = 'start') => `<text class="${c}" x="${f(x)}" y="${f(y)}" text-anchor="${anchor}">${t}</text>`;

// Every output of an 8-point FFT depends on every input. The highlighted
// edges are the ones that feed X[k].
function butterfly(k = 5) {
  const n = 8, stages = 3, W = 640, H = 420, L = 62, R = 62, T = 26, B = 26;
  const X = (s) => L + (s * (W - L - R)) / stages, Y = (i) => T + (i * (H - T - B)) / (n - 1);
  const need = Array.from({ length: stages + 1 }, () => new Set());
  need[stages].add(k);
  const edges = [];
  for (let s = stages; s > 0; s--) {
    const half = 1 << (s - 1);
    for (let i = 0; i < n; i++) {
      const on = need[s].has(i);
      for (const j of [i, i ^ half]) { edges.push([s, i, j, on]); if (on) need[s - 1].add(j); }
    }
  }
  const seg = ([s, i, j, on]) => line(X(s - 1), Y(j), X(s), Y(i), on ? 'fig-on' : 'fig-l');
  let out = edges.filter((e) => !e[3]).map(seg).join('') + edges.filter((e) => e[3]).map(seg).join('');
  const rev = (i) => ((i & 1) << 2) | (i & 2) | (i >> 2);
  for (let s = 0; s <= stages; s++) for (let i = 0; i < n; i++) out += `<circle class="${need[s].has(i) ? 'fig-dot-on' : 'fig-dot'}" cx="${f(X(s))}" cy="${f(Y(i))}" r="${need[s].has(i) ? 5 : 3.5}"/>`;
  for (let i = 0; i < n; i++) {
    out += text(L - 16, Y(i) + 5, `a${rev(i)}`, 'fig-t', 'end');
    out += text(W - R + 16, Y(i) + 5, `X${i}`, i === k ? 'fig-t fig-t-on' : 'fig-t');
  }
  return svg(W, H, `An 8-point FFT drawn as a butterfly network, with every path that feeds output ${k} highlighted`, out);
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
function dilworth() {
  const a = [6, 3, 8, 5, 10, 2, 7, 4, 11, 1, 9, 12];
  const { chains, anti } = partition(a);
  if (chains.length !== anti.length) throw new Error('dilworth figure: the counts should match');
  const W = 640, H = 420, L = 34, R = 34, T = 30, B = 52, hi = Math.max(...a);
  const X = (i) => L + (i * (W - L - R)) / (a.length - 1), Y = (v) => T + ((hi - v) * (H - T - B)) / (hi - 1);
  const poly = (c, cls) => `<polyline class="${cls}" points="${c.map((i) => `${f(X(i))},${f(Y(a[i]))}`).join(' ')}"/>`;
  let out = line(L, H - 34, W - R, H - 34, 'fig-l');
  out += chains.map((c) => poly(c, 'fig-chain')).join('') + poly(anti, 'fig-on fig-dash');
  a.forEach((v, i) => {
    const on = anti.includes(i);
    out += `<circle class="${on ? 'fig-dot-on' : 'fig-dot'}" cx="${f(X(i))}" cy="${f(Y(v))}" r="${on ? 7 : 5}"/>` + text(X(i), H - 12, v, on ? 'fig-t fig-t-on' : 'fig-t', 'middle');
  });
  return svg(W, H, `An array of ${a.length} numbers covered by ${chains.length} increasing subsequences, with a decreasing subsequence of length ${anti.length} highlighted`, out);
}

// push_back(T(42)) builds a temporary and moves it in; emplace_back(42)
// builds the object in the vector's own storage.
function emplace() {
  const W = 640, H = 420, cell = 74, x0 = 92;
  const row = (y, name, temp) => {
    const slot = x0 + 3 * cell + cell / 2;
    let s = text(0, y - 92, name, 'fig-code');
    for (let i = 0; i < 6; i++) s += `<rect class="${i < 3 ? 'fig-cell' : i === 3 ? 'fig-cell-on' : 'fig-cell-free'}" x="${x0 + i * cell}" y="${y}" width="${cell}" height="${cell}"/>`;
    s += text(x0 - 16, y + 43, 'vector', 'fig-t', 'end');
    if (temp) {
      s += `<rect class="fig-temp" x="${slot - cell / 2}" y="${y - 82}" width="${cell}" height="${cell - 18}"/>` + text(slot + cell / 2 + 14, y - 55, 'temporary, then moved', 'fig-t');
      s += line(slot, y - 38, slot, y - 9, 'fig-on') + `<path class="fig-head" d="M${slot - 6},${y - 12} h12 l-6,9 z"/>`;
    } else {
      s += text(slot + 14, y - 22, 'built in place', 'fig-t fig-t-on') + line(slot, y - 38, slot, y - 9, 'fig-on') + `<path class="fig-head" d="M${slot - 6},${y - 12} h12 l-6,9 z"/>`;
    }
    return s;
  };
  return svg(W, H, 'push_back building a temporary and moving it into the vector, and emplace_back building the object in place', row(112, 'v.push_back(T(42));', true) + row(330, 'v.emplace_back(42);', false));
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

const FIGURES = {
  'fast-fourier-transform-for-algorithms': butterfly,
  'to-push-or-to-emplace': emplace,
  'dilworths-theorem': dilworth
};
export const figureFor = (slug) => (FIGURES[slug] ? FIGURES[slug]() : '');
