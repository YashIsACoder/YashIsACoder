// The live figures beside the projects. A page asks for one with
// <div data-demo="book"></div>; it's loaded when it comes near the screen,
// runs only while it's visible, and stops when it isn't.

const DEMOS = {
  tail: {
    html: `<div class="demo__bar"><div class="switch" role="group" aria-label="How the table grows">
        <button type="button" data-tail-mode="grow" aria-pressed="true">Growing as it fills</button>
        <button type="button" data-tail-mode="reserve" aria-pressed="false">Space reserved up front</button></div></div>
      <div class="tail" data-tail></div>
      <p class="demo__note" data-tail-read aria-live="polite"></p>`,
    load: async (el) => (await import('./tail.js?v=eb1ce3ac')).mountTail(el)
  },
  book: {
    html: `<div class="book"><div class="book__ladder" data-book-ladder></div>
        <div class="book__side">
          <form class="book__form" data-book-form>
            <div class="switch" role="group" aria-label="Side"><button type="button" data-side="buy" aria-pressed="true">Buy</button><button type="button" data-side="sell" aria-pressed="false">Sell</button></div>
            <label>Price <input name="price" type="number" step="1" min="1" max="999" inputmode="numeric"></label>
            <label>Quantity <input name="qty" type="number" step="1" min="1" max="99" value="10" inputmode="numeric"></label>
            <button class="btn btn--primary" type="submit">Send order</button>
          </form>
          <p class="book__h">Last trades</p>
          <ol class="book__tape" data-book-tape></ol>
        </div></div>
      <p class="demo__note" data-book-read aria-live="polite"></p>`,
    load: async (el) => (await import('./book.js?v=eb1ce3ac')).mountBook(el)
  },
  growth: {
    html: `<ul class="rlegend" aria-hidden="true">
        <li class="rlegend--howard"><svg width="30" height="10"><line x1="2" y1="5" x2="28" y2="5"/></svg>Howard’s method</li>
        <li class="rlegend--hybrid"><svg width="30" height="10"><line x1="2" y1="5" x2="28" y2="5"/></svg>Hybrid</li>
        <li class="rlegend--cascade"><svg width="30" height="10"><line x1="2" y1="5" x2="28" y2="5"/></svg>Ours</li></ul>
      <div class="rchart-box" data-rchart role="img" aria-label="Running time against graph size on a log scale. At 1024 states Howard’s method takes 350 seconds, the hybrid 3.5 seconds and ours 0.85 seconds."></div>
      <p class="demo__note">Running time on graphs built to be hard for Howard’s method, on a log scale. Best of three runs on an Apple M2.</p>`,
    load: async (el) => { (await import('./research.js?v=eb1ce3ac')).mountCharts(el); return null; }
  },
  cycle: {
    html: `<div class="cyc" data-cycle></div>
      <div class="demo__foot"><p class="demo__note">Find the loop whose arrows have the highest average weight. Click a node, then follow the arrows back to where you started. <span class="sr-only" data-cycle-status aria-live="polite"></span></p>
      <span class="btn-row"><button class="btn" type="button" data-cycle-best>Show the best loop</button><button class="btn" type="button" data-cycle-new>New graph</button></span></div>`,
    load: async (el) => {
      const m = (await import('./cycle.js?v=eb1ce3ac')).mountCycle(el.querySelector('[data-cycle]'), { status: el.querySelector('[data-cycle-status]') });
      el.querySelector('[data-cycle-best]').addEventListener('click', () => m.reveal());
      el.querySelector('[data-cycle-new]').addEventListener('click', () => m.newGraph());
      return m;
    }
  },
  ecm: {
    html: `<div class="ecmlab"><div class="ecmlab__plot" data-ecm></div><div class="eled" data-ecm-ledger aria-live="off"></div></div>
      <div class="demo__foot"><p class="demo__note"><span data-ecm-read aria-live="polite"></span></p>
      <span class="demo__controls"><label class="rng">Speed <output data-ecm-speed-out>85 km/h</output><input type="range" min="50" max="120" step="5" value="85" data-ecm-speed></label>
      <label class="rng">Sky <output data-ecm-sky-out>clear</output><input type="range" min="0" max="100" step="10" value="100" data-ecm-sky></label></span></div>`,
    load: async (el) => (await import('./ecmlab.js?v=eb1ce3ac')).mountEcmLab(el)
  },
  bond: {
    html: `<div class="bond"><div><p class="demo__h">One tender</p><div class="bond__plot" data-book></div><p class="bond__note" data-book-note></p></div>
        <div><p class="demo__h">What the model has learnt</p><div class="bond__plot bond__plot--gp" data-bondgp></div></div></div>
      <div class="demo__foot"><p class="demo__note"><b data-bond-read aria-live="polite"></b> Click the chart to add a tender of your own.</p>
      <span class="btn-row"><button class="btn" type="button" data-bond-next>Run a tender</button><button class="btn" type="button" data-bond-reset>Start again</button></span></div>`,
    load: async (el) => {
      const m = (await import('./bondlab.js?v=eb1ce3ac')).mountBondLab(el);
      el.querySelector('[data-bond-next]').addEventListener('click', () => m.next());
      el.querySelector('[data-bond-reset]').addEventListener('click', () => m.reset());
      return m;
    }
  },
  sprint: {
    html: '<div class="sprint" data-sprint></div><p class="demo__note sprint__best" data-best></p>',
    load: async (el) => { (await import('./sprint.js?v=eb1ce3ac')).mountSprint(el.querySelector('[data-sprint]'), el.querySelector('[data-best]')); return null; }
  }
};

function mount(el) {
  const demo = DEMOS[el.dataset.demo];
  if (!demo) return;
  let part = null, seen = false;
  const sync = () => { if (seen && !document.hidden) part?.show?.(); else part?.hide?.(); };
  const start = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    start.disconnect();
    el.innerHTML = demo.html;
    part = await demo.load(el);
    new IntersectionObserver(([v]) => { seen = v.isIntersecting; sync(); }, { threshold: 0.2 }).observe(el);
    document.addEventListener('visibilitychange', sync);
  }, { rootMargin: '500px 0px' });
  start.observe(el);
}
document.querySelectorAll('[data-demo]').forEach(mount);

// Old links: the homepage used to hold every project (#p/ecm, #stage-bond).
const old = location.hash.match(/^#(?:p\/|)([\w-]+)$/);
if (old && document.body.dataset.old) {
  const to = JSON.parse(document.body.dataset.old)[old[1]];
  if (to) location.replace(`projects/#${to}`);
}
