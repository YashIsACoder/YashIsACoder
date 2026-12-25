// The moving picture at the top of the homepage: curves drawn from a Gaussian
// process, given a few points it has to pass through. Clicking adds a point
// and every curve bends to meet it. x runs 0 to 1 across the picture, y is in
// units of its height with up positive.

const GRID = 64, CURVES = 44, LENGTH = 0.17, SPREAD = 0.27, NOISE = 0.006;
const START = [[0.03, 0.17], [0.2, 0.27], [0.44, 0.2], [0.67, 0.33]];
const MAX_POINTS = 14;

const xs = Array.from({ length: GRID }, (_, i) => -0.02 + (1.04 * i) / (GRID - 1));
const prior = (x) => 0.16 + 0.34 * x;                       // the trend before any data
const k = (a, b) => SPREAD * SPREAD * Math.exp(-((a - b) ** 2) / (2 * LENGTH * LENGTH));

function cholesky(A) {
  const n = A.length, L = A.map((r) => new Float64Array(r.length));
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = A[i][j];
    for (let m = 0; m < j; m++) s -= L[i][m] * L[j][m];
    L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j][j];
  }
  return L;
}
const forward = (L, b) => { const y = []; for (let i = 0; i < b.length; i++) { let s = b[i]; for (let j = 0; j < i; j++) s -= L[i][j] * y[j]; y.push(s / L[i][i]); } return y; };

// the mean on the grid, and a matrix that turns independent normals into curves
export function posterior(pts) {
  const K = pts.map((p, i) => pts.map((q, j) => k(p[0], q[0]) + (i === j ? NOISE ** 2 : 0)));
  const L = cholesky(K), a = forward(L, pts.map((p) => p[1] - prior(p[0])));
  const V = xs.map((x) => forward(L, pts.map((p) => k(p[0], x))));
  const mean = xs.map((x, i) => prior(x) + V[i].reduce((s, v, j) => s + v * a[j], 0));
  const cov = xs.map((x, i) => xs.map((z, j) => k(x, z) - V[i].reduce((s, v, m) => s + v * V[j][m], 0) + (i === j ? 1e-7 : 0)));
  return { mean, root: cholesky(cov) };
}

const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

export function mountHero(box) {
  const canvas = box.querySelector('canvas'), ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const seeds = Array.from({ length: CURVES }, () => ({ a: xs.map(normal), b: xs.map(normal), speed: 0.16 + Math.random() * 0.2, phase: Math.random() * 6.28 }));
  let pts = START.map((p) => [...p]), W = 0, H = 0, from = null, to = null, since = 0, raf = 0, seen = true, hover = null, born = null;

  const shape = () => {
    const { mean, root } = posterior(pts);
    const bend = (z) => xs.map((_, i) => { let s = 0; for (let j = 0; j <= i; j++) s += root[i][j] * z[j]; return s; });
    return { mean, a: seeds.map((s) => bend(s.a)), b: seeds.map((s) => bend(s.b)) };
  };
  const X = (x) => x * W, Y = (y) => H - y * H;
  const mix = (p, q, t) => p + (q - p) * t;

  function draw(now) {
    const age = still.matches ? 1 : Math.min(1, (now - since) / 900), e = 1 - (1 - age) ** 4;
    if (from && age === 1) from = null;
    const at = (key, c, i) => { const v = c === null ? to[key][i] : to[key][c][i]; return from ? mix(c === null ? from[key][i] : from[key][c][i], v, e) : v; };
    const path = (f) => {
      ctx.beginPath();
      let px = X(xs[0]), py = Y(f(0));
      ctx.moveTo(px, py);
      for (let i = 1; i < GRID; i++) { const x = X(xs[i]), y = Y(f(i)); ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2); px = x; py = y; }
      ctx.stroke();
    };
    const css = getComputedStyle(box), line = css.color, point = css.getPropertyValue('--spot').trim();
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = line;
    const t = still.matches ? 0 : now / 1000;
    // on arrival the curves open out from their average
    born ??= now;
    const open = still.matches ? 1 : 1 - (1 - Math.min(1, (now - born) / 1900)) ** 4;
    seeds.forEach((s, c) => {
      const p = s.phase + t * s.speed, u = open * Math.cos(p), v = open * Math.sin(p);
      ctx.globalAlpha = c % 4 ? 0.3 : 0.62; ctx.lineWidth = c % 4 ? 1 : 1.35;
      path((i) => at('mean', null, i) + u * at('a', c, i) + v * at('b', c, i));
    });
    ctx.globalAlpha = 1;
    if (hover) { ctx.strokeStyle = point; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hover[0], hover[1], 11, 0, 7); ctx.stroke(); }
    ctx.fillStyle = point;
    pts.forEach(([x, y], i) => {
      const grow = i === pts.length - 1 && from ? 1 + 1.3 * (1 - e) : 1;
      ctx.beginPath(); ctx.arc(X(x), Y(y), 9 * grow, 0, 7); ctx.fill();
    });
  }
  const frame = (now) => { raf = 0; draw(now); if (seen && !still.matches) raf = requestAnimationFrame(frame); };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

  function add(x, y) {
    // two points on top of each other would ask a curve to be in two places
    const near = pts.findIndex((p) => Math.abs(p[0] - x) < 0.03);
    from = to; if (near >= 0) pts.splice(near, 1);
    if (pts.length >= MAX_POINTS) pts.shift();
    pts.push([x, y]);
    to = shape(); since = performance.now(); kick();
  }
  const place = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { hover = place(e); kick(); } });
  canvas.addEventListener('pointerleave', () => { hover = null; kick(); });
  canvas.addEventListener('click', (e) => { const [x, y] = place(e); add(x / W, 1 - y / H); });
  box.querySelector('[data-hero-add]').addEventListener('click', () => {
    // somewhere in the widest gap, at a height the model finds plausible
    const s = [0, ...pts.map((p) => p[0]).sort((a, b) => a - b), 1];
    let g = 0; for (let i = 1; i < s.length - 1; i++) if (s[i + 1] - s[i] > s[g + 1] - s[g]) g = i;
    const x = (s[g] + s[g + 1]) / 2, i = Math.round(((x + 0.02) / 1.04) * (GRID - 1)), c = Math.floor(Math.random() * CURVES);
    add(x, Math.min(0.9, Math.max(0.06, to.mean[i] + to.a[c][i])));
  });
  box.querySelector('[data-hero-reset]').addEventListener('click', () => { from = to; pts = START.map((p) => [...p]); to = shape(); since = performance.now(); kick(); });

  const size = () => {
    const d = Math.min(2, devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); kick();
  };
  to = shape();
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([en]) => { seen = en.isIntersecting; if (seen) kick(); }).observe(canvas);
  document.addEventListener('themechange', kick);
  still.addEventListener('change', kick);
}

const box = document.querySelector('[data-hero]');
if (box) mountHero(box);
