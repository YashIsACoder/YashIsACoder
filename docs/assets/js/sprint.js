// Sixty seconds of arithmetic: the next question appears the moment the
// answer is right, and the slowest ones are listed at the end.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function mountSprint(root, bestEl) {
  const st = { get() { try { return +localStorage.getItem('yash-sprint-best') || 0; } catch { return 0; } }, set(v) { try { localStorage.setItem('yash-sprint-best', String(v)); } catch { /* ok */ } } };
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  let timer = 0, endAt = 0, dur = 60, score = 0, q = null, qStart = 0, log = [];
  const best = () => { const b = st.get(); bestEl.textContent = b ? `Best: ${b} in 60 seconds` : 'No score yet'; };
  function next() {
    const op = rnd(0, 3);
    if (op === 0) { const a = rnd(2, 100), b = rnd(2, 100); q = { text: `${a} + ${b}`, ans: a + b }; }
    else if (op === 1) { const a = rnd(2, 100), b = rnd(2, 100); q = { text: `${a + b} − ${a}`, ans: b }; }
    else if (op === 2) { const a = rnd(2, 12), b = rnd(2, 100); q = { text: `${a} × ${b}`, ans: a * b }; }
    else { const a = rnd(2, 12), b = rnd(2, 100); q = { text: `${a * b} ÷ ${a}`, ans: b }; }
    qStart = performance.now(); root.querySelector('[data-q]').textContent = q.text;
  }
  function idle() {
    root.innerHTML = `<div class="sprint__q" aria-hidden="true">47 × 23</div>
      <p style="margin:0;max-width:440px">Zetamac rules: the next question appears the moment your answer is right. No enter key.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><button type="button" class="btn btn--primary" data-go="60">Start, 60 seconds</button><button type="button" class="btn" data-go="30">30 seconds</button><button type="button" class="btn" data-go="120">2 minutes</button></div>`;
    best();
  }
  function finish() {
    clearInterval(timer); timer = 0;
    const slow = [...log].sort((a, b) => b.ms - a.ms).slice(0, 5);
    const avg = log.length ? log.reduce((s, x) => s + x.ms, 0) / log.length / 1000 : 0;
    if (dur === 60 && score > st.get()) st.set(score);
    root.innerHTML = `<div class="sprint__q">${score}</div>
      <div class="sprint__stats"><span>Solved <b>${score}</b></span><span>Average <b>${avg.toFixed(2)} s</b></span><span>${dur} s</span></div>
      ${slow.length ? `<div class="sprint__slow"><div style="padding-bottom:4px;color:var(--ink-2)">Your slowest answers</div><ul>${slow.map((x) => `<li><span>${esc(x.text)} = ${x.ans}</span><span>${(x.ms / 1000).toFixed(2)} s</span></li>`).join('')}</ul></div>` : ''}
      <button type="button" class="btn btn--primary" data-go="${dur}">Play again</button>`;
    best(); root.querySelector('[data-go]').focus();
  }
  function start(s) {
    dur = s; score = 0; log = [];
    root.innerHTML = `<div class="sprint__clock" aria-hidden="true"><i data-clock-bar></i></div><div class="sprint__q" data-q aria-live="polite"></div>
      <label class="sr-only" for="sprint-in">Your answer</label><input id="sprint-in" type="text" inputmode="numeric" autocomplete="off" data-in>
      <div class="sprint__stats"><span>Score <b data-score>0</b></span><span><b data-left>${dur}</b> s left</span></div>`;
    const input = root.querySelector('[data-in]');
    input.addEventListener('input', () => {
      const v = input.value.trim();
      if (v !== '' && Number(v) === q.ans) { log.push({ text: q.text, ans: q.ans, ms: performance.now() - qStart }); score++; root.querySelector('[data-score]').textContent = score; input.value = ''; next(); }
    });
    input.focus(); endAt = performance.now() + dur * 1000; next();
    timer = setInterval(() => {
      const left = Math.max(0, endAt - performance.now());
      root.querySelector('[data-left]').textContent = Math.ceil(left / 1000);
      root.querySelector('[data-clock-bar]').style.width = (left / (dur * 1000) * 100) + '%';
      if (left <= 0) finish();
    }, 200);
  }
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) start(+b.dataset.go); });
  idle();
  return () => clearInterval(timer);
}
