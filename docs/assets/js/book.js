// The order book panel. It follows the same rules as MatchingEngine/Orderbook.hpp
// in the lowlat repository: best price first, then whoever arrived first; an
// incoming order trades at the resting order's price, and what's left rests.
// Orders arrive by themselves until someone sends one of their own.

export class OrderBook {
  constructor() { this.bids = new Map(); this.asks = new Map(); this.index = new Map(); }
  prices(side) { return [...this[side].keys()].sort((a, b) => (side === 'bids' ? b - a : a - b)); }
  best(side) { return this.prices(side)[0] ?? null; }
  add(o) {
    if (!(o.qty > 0) || this.index.has(o.id)) return null;
    const other = o.side === 'buy' ? 'asks' : 'bids', own = o.side === 'buy' ? 'bids' : 'asks';
    const trades = [];
    let left = o.qty;
    while (left > 0) {
      const px = this.best(other);
      if (px === null || (o.side === 'buy' ? o.price < px : o.price > px)) break;
      const level = this[other].get(px), front = level[0], qty = Math.min(left, front.qty);
      trades.push({ price: px, qty, side: o.side });
      left -= qty; front.qty -= qty;
      if (!front.qty) { this.index.delete(front.id); level.shift(); if (!level.length) this[other].delete(px); }
    }
    if (left > 0) {
      const rest = { ...o, qty: left };
      if (!this[own].has(o.price)) this[own].set(o.price, []);
      this[own].get(o.price).push(rest); this.index.set(o.id, rest);
    }
    return { trades, resting: left };
  }
  cancel(id) {
    const o = this.index.get(id);
    if (!o) return false;
    const side = o.side === 'buy' ? 'bids' : 'asks', level = this[side].get(o.price);
    level.splice(level.indexOf(o), 1); this.index.delete(id);
    if (!level.length) this[side].delete(o.price);
    return true;
  }
}

const LEVELS = 5;
export function mountBook(root) {
  const ladder = root.querySelector('[data-book-ladder]'), tape = root.querySelector('[data-book-tape]'), read = root.querySelector('[data-book-read]');
  const form = root.querySelector('[data-book-form]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  let book, id, trades, side = 'buy', fair = 100, timer = 0, mine = false, visible = false, fresh = null;

  const lots = (n) => `${n} lot${n === 1 ? '' : 's'}`;
  function describe(o, r, who) {
    const verb = o.side === 'buy' ? 'buy' : 'sell';
    if (!r.trades.length) return `${who} to ${verb} ${o.qty} at ${o.price} joins the back of the queue.`;
    const done = o.qty - r.resting;
    return `${who} to ${verb} ${o.qty} at ${o.price} trades ${lots(done)}${r.resting ? ` and leaves ${r.resting} resting` : ''}.`;
  }
  function send(o, who) {
    const r = book.add(o);
    if (!r) return;
    fresh = o.id;
    trades = [...r.trades.reverse(), ...trades].slice(0, 6);
    read.textContent = describe(o, r, who);
    draw();
  }
  function draw() {
    const row = (s, px) => {
      const q = px === undefined ? [] : book[s].get(px), total = q.reduce((n, o) => n + o.qty, 0);
      return `<div class="book__row book__row--${s}"><span class="book__px">${px ?? ''}</span><span class="book__q">${q.map((o) => `<button type="button" class="book__o${o.id === fresh ? ' is-new' : ''}${o.mine ? ' is-mine' : ''}" style="flex-grow:${o.qty}" data-id="${o.id}" aria-label="Cancel ${o.side} order for ${o.qty} at ${o.price}">${o.qty}</button>`).join('')}<i style="flex-grow:${Math.max(0, 60 - total)}"></i></span><span class="book__n">${total || ''}</span></div>`;
    };
    const asks = book.prices('asks').slice(0, LEVELS), bids = book.prices('bids').slice(0, LEVELS);
    const pad = (a) => [...a, ...Array(LEVELS - a.length).fill(undefined)];
    const a = book.best('asks'), b = book.best('bids');
    ladder.innerHTML = `<div class="book__row book__row--head"><span>Price</span><span>Orders, first in line on the left</span><span>Total</span></div>${pad(asks).reverse().map((p) => row('asks', p)).join('')}
      <div class="book__mid">${a !== null && b !== null ? `Best bid ${b}, best ask ${a}` : 'One side is empty'}</div>${pad(bids).map((p) => row('bids', p)).join('')}`;
    tape.innerHTML = trades.length ? trades.map((t) => `<li><span>${t.side === 'buy' ? 'Bought' : 'Sold'}</span><b>${t.qty}</b><span>at ${t.price}</span></li>`).join('') : '<li>None yet</li>';
  }
  function reset() {
    book = new OrderBook(); id = 1; trades = []; fresh = null; fair = 100;
    for (let d = 1; d <= LEVELS; d++) for (let k = rnd(1, 3); k > 0; k--) {
      book.add({ id: id++, side: 'buy', price: fair - d, qty: rnd(3, 18) });
      book.add({ id: id++, side: 'sell', price: fair + d, qty: rnd(3, 18) });
    }
    draw();
  }
  // background flow: mostly orders that rest near the price, some that cross, some cancels
  function tick() {
    const ids = [...book.index.values()].filter((o) => !o.mine);
    if (ids.length > 26 || (ids.length > 14 && Math.random() < 0.3)) { const o = ids[rnd(0, ids.length - 1)]; book.cancel(o.id); fresh = null; read.textContent = `The order to ${o.side} ${o.qty} at ${o.price} is cancelled.`; draw(); return; }
    const s = Math.random() < 0.5 ? 'buy' : 'sell', cross = Math.random() < 0.35;
    const mid = Math.max(95, Math.min(105, Math.round(((book.best('bids') ?? fair - 1) + (book.best('asks') ?? fair + 1)) / 2)));
    const away = cross ? -rnd(1, 2) : rnd(1, LEVELS);
    send({ id: id++, side: s, price: s === 'buy' ? mid - away : mid + away, qty: rnd(3, 20) }, 'An order');
  }
  const run = () => { clearInterval(timer); if (visible && !mine && !reduce) timer = setInterval(tick, 1700); };

  root.querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', () => {
    side = b.dataset.side;
    root.querySelectorAll('[data-side]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    form.price.value = (side === 'buy' ? book.best('asks') : book.best('bids')) ?? fair;
  }));
  form.addEventListener('focusin', () => { mine = true; run(); });
  form.addEventListener('submit', (e) => {
    e.preventDefault(); mine = true; run();
    const price = Math.round(Number(form.price.value)), qty = Math.round(Number(form.qty.value));
    if (!(price > 0) || !(qty > 0)) { read.textContent = 'An order needs a price and a quantity above zero.'; return; }
    send({ id: id++, side, price, qty, mine: true }, 'Your order');
  });
  ladder.addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    mine = true; run();
    const o = book.index.get(Number(b.dataset.id));
    if (o && book.cancel(o.id)) { fresh = null; read.textContent = `Cancelled the order to ${o.side} ${o.qty} at ${o.price}.`; draw(); }
  });

  reset();
  form.price.value = book.best('asks');
  read.textContent = 'Send an order at or past the best price and it trades. Click a resting order to cancel it.';
  return { show() { visible = true; run(); }, hide() { visible = false; run(); } };
}
