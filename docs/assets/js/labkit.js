// Small helpers shared by the live figures inside posts (fftlab.js).

const NS = 'http://www.w3.org/2000/svg';
const add = (e, attrs, kids) => {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = `<span>${v}</span>`;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false));
  return e;
};
export const h = (tag, attrs, ...kids) => add(document.createElement(tag), attrs, kids);
export const s = (tag, attrs, ...kids) => add(document.createElementNS(NS, tag), attrs, kids);

export const num = (v, places = 2) => String(+v.toFixed(places)).replace(/^-0$/, '0').replace('-', '−');
export const sup = (n) => `<sup>${num(n)}</sup>`;
export const range = (n) => Array.from({ length: n }, (_, i) => i);
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// The frame every figure uses: controls, the figure, then a line that says
// what it's showing.
export function lab(el, { controls = [], stage = [], foot = [] }) {
  const say = h('p', { class: 'lab__say', 'aria-live': 'polite' });
  const stageEl = h('div', { class: 'lab__stage' }, stage);
  el.classList.add('lab');
  el.replaceChildren(...[controls.length && h('div', { class: 'lab__bar' }, controls), stageEl, say, foot.length && h('div', { class: 'lab__bar lab__bar--foot' }, foot)].filter(Boolean));
  return { stage: stageEl, say: (html) => { say.innerHTML = html; } };
}

export const button = (label, onclick, primary) => h('button', { type: 'button', class: `btn${primary ? ' btn--primary' : ''}`, onclick }, label);

// one of a few choices
export function choice(label, options, value, onpick) {
  const buttons = options.map(([v, text]) => h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => pick(v) }, text));
  function pick(v) { buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === v))); onpick(v); }
  return h('div', { class: 'switch', role: 'group', 'aria-label': label }, buttons);
}

export function slider(label, { min, max, step = 1, value, show = num }, oninput) {
  const out = h('output', {}, show(value));
  const input = h('input', { type: 'range', min, max, step, value, oninput: () => { out.textContent = show(+input.value); oninput(+input.value); } });
  const el = h('label', { class: 'rng lab__rng' }, h('span', {}, label), input, out);
  return { el, set(v) { input.value = v; out.textContent = show(v); }, limits(lo, hi) { input.min = lo; input.max = hi; } };
}

// a row of bars you can pick from; items: { label, value, cls }
export function bars(items, { picked, onpick, say = (d) => `${d.label}: ${num(d.value)}`, max }) {
  const top = max ?? Math.max(1, ...items.map((d) => Math.abs(d.value)));
  return h('div', { class: 'lab__bars', style: `--n:${items.length}` }, items.map((d, i) => h('button', {
    type: 'button', class: `lab__col ${d.cls || ''}`, 'aria-pressed': String(i === picked), 'aria-label': say(d), onclick: () => onpick(i)
  }, h('span', { class: 'lab__val' }, num(d.value)), h('span', { class: 'lab__bar1', style: `--h:${(Math.abs(d.value) / top) * 100}%` }), h('span', { class: 'lab__x', html: d.html ?? d.label }))));
}
