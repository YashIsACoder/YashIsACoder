// What makes the covers move. CSS does most of it: a cover gets .is-in while
// it's on screen, and its animations run then. This file adds the two that
// need arithmetic. Without it, or with reduced motion, the covers are still
// complete drawings.

const still = matchMedia('(prefers-reduced-motion: reduce)');
const running = new Set();

// the FFT cover: the join from each root to its square opens up from nothing,
// then one point goes round once while its square goes round twice
function squares(svg) {
  const lines = [...svg.querySelectorAll('.chords line')], n = lines.length + 1;
  const [arm, dot, sq] = ['arm', 'dot', 'sq'].map((c) => svg.querySelector(`.go-${c}`));
  const at = (k) => { const a = (2 * Math.PI * k) / n + Math.PI; return [320 + 300 * Math.cos(a), 320 - 300 * Math.sin(a)]; };
  const set = (el, o) => { for (const key in o) el.setAttribute(key, o[key].toFixed(1)); };
  let last = -1;
  return (t) => {
    const p = Math.min(1, t / 2600), m = 1 + (1 - (1 - p) ** 3);
    if (p !== last) lines.forEach((l, i) => { const [x, y] = at((i + 1) * m); set(l, { x2: x, y2: y }); });
    last = p;
    const k = ((t / 16000) * n + n * 0.12) % n, [x1, y1] = at(k), [x2, y2] = at(k * m);
    set(arm, { x1, y1, x2, y2 }); set(dot, { cx: x1, cy: y1 }); set(sq, { cx: x2, cy: y2 });
  };
}

// the order book cover: orders come and go at each price
function depth(svg) {
  const sides = [0, 1].map((s) => [...svg.querySelectorAll(`[data-side="${s}"]`)]);
  const sizes = sides.map((bars) => bars.map((b) => Number(b.dataset.size)));
  let next = 700;
  return (t) => {
    if (t < next) return;
    next = t + 420;
    sides.forEach((bars, s) => {
      const i = Math.floor(Math.random() * bars.length), z = sizes[s];
      z[i] = Math.min(52, Math.max(10, z[i] + (Math.random() - 0.5) * 34));
      const total = z.reduce((a, b) => a + b, 0), fit = total > 352 ? 352 / total : 1;
      let sum = 0;
      bars.forEach((b, j) => { sum += z[j] * fit; b.style.transform = `translateY(${(-sum).toFixed(1)}px)`; });
    });
  };
}

const MOVES = { squares, depth };
let raf = 0;
const tick = (now) => { raf = 0; for (const r of running) { r.start ??= now; r.step(now - r.start); } if (running.size) raf = requestAnimationFrame(tick); };

const watch = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    target.classList.toggle('is-in', isIntersecting);
    const r = target.moves;
    if (!r) continue;
    if (isIntersecting) { running.add(r); raf ||= requestAnimationFrame(tick); } else running.delete(r);
  }
}, { threshold: 0.3 });

if (!still.matches) {
  document.querySelectorAll('[data-art]').forEach((el) => {
    const make = MOVES[el.dataset.art];
    if (make) el.moves = { step: make(el) };
    watch.observe(el);
  });
}
