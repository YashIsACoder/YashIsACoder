// How often an insert takes at least this long, for KAIROS and three other
// hash maps. The counts come from KAIROS's own histogram runs
// (docs/comparison/data/histograms.csv): 1.6 million string inserts per map
// on an Apple M1 Pro. COUNTS[mode][map][i] is how many took at least
// 100 ns × 10^(i/12). Both axes are logarithmic.

const COUNTS = {"grow":{"kairos":[594023,594023,277342,132816,69570,39928,25215,13454,9664,8510,7857,7483,6927,6101,4480,2440,1474,1147,926,740,451,366,313,278,242,215,182,157,144,126,110,93,79,64,59,57,51,42,38,24,10,5,2,2,2,2,2,2,1,1],"std":[514886,514886,257768,162757,115451,88081,68256,41712,25000,15093,7980,5380,3816,2518,1940,1662,1477,1326,1182,1034,838,783,728,667,619,567,506,451,414,381,340,310,280,262,235,215,199,183,161,102,76,54,47,36,29,28,16,11,10,7,6,5,5,4,3,2,1],"boost":[66155,66155,29591,13512,7545,5474,4496,3524,3141,2994,2846,2582,1943,1289,1006,834,720,630,558,464,369,333,312,287,271,259,246,226,214,205,200,187,176,169,149,141,130,124,105,88,64,60,46,40,38,29,22,21,21,10,6,5,5,4,4,4,4],"absl":[50250,50250,20503,8879,5280,4237,3757,3434,3310,3245,3050,2706,2044,1336,1007,801,634,555,455,362,300,280,243,229,220,204,173,153,144,125,116,111,99,91,90,87,78,73,70,61,39,33,32,27,20,16,16,11,3]},"reserve":{"std":[414427,414427,207916,119134,75386,52177,37727,21492,12936,8335,5186,3865,2874,2101,1774,1601,1476,1283,1077,771,341,315,296,280,267,248,222,197,180,169,158,146,137,127,121,114,110,106,93,43,7,3,1,1,1,1,1,1],"kairos":[129406,129406,54208,24123,15110,11741,10065,8365,7854,7703,7603,7362,6780,6050,3656,1985,1378,999,783,514,228,156,132,109,94,76,61,58,53,47,45,42,36,32,28,25,24,23,18,7,3,3,3,3,3,2,2,1,1,1],"absl":[83984,83984,47036,27663,19925,15282,12348,9372,7984,7462,7087,6667,4512,2063,1286,978,753,600,476,333,251,231,227,209,167,140,121,110,99,87,80,75,71,63,53,51,48,41,39,26,14,10,10,9,8,8,8,7,6,6,6,6,4,3,3],"boost":[46902,46902,18671,9508,7170,6588,6434,6326,6302,6282,6138,5799,4072,1382,643,436,337,273,234,169,100,80,70,66,58,48,43,37,32,29,24,23,22,22,22,22,22,22,20,7,3]}};
const MAPS = [['std', 'libc++'], ['boost', 'Boost'], ['absl', 'Abseil'], ['kairos', 'KAIROS']];
const CALLS = 1.6e6, STEPS = 12;
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent, text) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  parent?.appendChild(e);
  return e;
};
const time = (ns) => (ns < 1000 ? `${Math.round(ns)} ns` : ns < 1e6 ? `${+(ns / 1000).toPrecision(2)} µs` : `${+(ns / 1e6).toPrecision(2)} ms`);
const NOTES = {
  grow: 'When the table grows on demand, KAIROS has the fewest inserts over 100 µs. Around 1 µs it has the most, because it does a little moving on many inserts.',
  reserve: 'With space reserved up front there is no resize to spread out, and the four maps end up much closer together.'
};

export function mountTail(root) {
  const box = root.querySelector('[data-tail]'), read = root.querySelector('[data-tail-read]');
  let mode = 'grow', at = null;

  function draw() {
    const w = Math.max(280, box.clientWidth), h = w < 480 ? 280 : 340;
    const L = w < 480 ? 58 : 74, R = 14, T = 14, B = 48;
    const X = (i) => L + (i / 54) * (w - L - R);                          // 100 ns to 3.2 ms
    const Y = (n) => T + ((Math.log10(CALLS) - Math.log10(n)) / Math.log10(CALLS)) * (h - T - B);
    const svg = el('svg', { viewBox: `0 0 ${w} ${h}`, width: w, height: h, role: 'img', 'aria-label': `${NOTES[mode]} Chart of how many of 1.6 million inserts took at least a given time.` });
    [[1e6, '1 million'], [1e4, '10,000'], [100, '100'], [1, '1']].forEach(([n, label]) => {
      el('line', { class: 'tail__grid', x1: L, x2: w - R, y1: Y(n), y2: Y(n) }, svg);
      el('text', { class: 'tail__t', x: L - 8, y: Y(n) + 4, 'text-anchor': 'end' }, svg, w < 480 && n === 1e6 ? '1m' : label);
    });
    [[0, '100 ns'], [12, '1 µs'], [24, '10 µs'], [36, '100 µs'], [48, '1 ms']].forEach(([i, label]) => el('text', { class: 'tail__t', x: X(i), y: h - B + 22, 'text-anchor': i ? 'middle' : 'start' }, svg, label));
    el('text', { class: 'tail__t', x: (L + w - R) / 2, y: h - 4, 'text-anchor': 'middle' }, svg, 'inserts taking at least this long');
    for (const [id] of MAPS) {
      const pts = COUNTS[mode][id].slice(0, 55).map((n, i) => `${X(i).toFixed(1)},${Y(n).toFixed(1)}`);
      el('polyline', { class: `tail__line tail--${id}`, points: pts.join(' ') }, svg);
    }
    const i = at ?? 36, narrow = w < 480;
    el('line', { class: 'tail__at', x1: X(i), x2: X(i), y1: T, y2: h - B }, svg);
    // the readout sits in the empty corner above the curves
    const rx = w - R - (narrow ? 132 : 168);
    el('rect', { class: 'tail__key', x: rx - 10, y: T - 4, width: w - rx + 10, height: 108 }, svg);
    el('text', { class: 'tail__h', x: rx, y: T + 14 }, svg, `${time(100 * 10 ** (i / STEPS))} or longer`);
    [...MAPS].map(([id, name]) => [id, name, COUNTS[mode][id][i] ?? 0]).sort((a, b) => b[2] - a[2]).forEach(([id, name, n], k) => {
      const y = T + 36 + k * 21;
      el('line', { class: `tail__line tail--${id}`, x1: rx, x2: rx + 20, y1: y - 4, y2: y - 4 }, svg);
      el('text', { class: `tail__k${id === 'kairos' ? ' is-us' : ''}`, x: rx + 28, y }, svg, name);
      el('text', { class: `tail__k${id === 'kairos' ? ' is-us' : ''}`, x: w - R, y, 'text-anchor': 'end' }, svg, n.toLocaleString('en-AU'));
    });
    box.replaceChildren(svg);
    box.onpointermove = (e) => {
      const j = Math.round(((e.clientX - box.getBoundingClientRect().left - L) / (w - L - R)) * 54);
      const next = Math.max(0, Math.min(54, j));
      if (next !== at) { at = next; draw(); }
    };
  }
  box.addEventListener('pointerleave', () => { at = null; draw(); });
  root.querySelectorAll('[data-tail-mode]').forEach((b) => b.addEventListener('click', () => {
    mode = b.dataset.tailMode;
    root.querySelectorAll('[data-tail-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    read.textContent = NOTES[mode]; draw();
  }));
  read.textContent = NOTES.grow;
  draw();
  let last = box.clientWidth;
  new ResizeObserver(() => { if (box.clientWidth !== last) { last = box.clientWidth; draw(); } }).observe(box);
  return null;
}
