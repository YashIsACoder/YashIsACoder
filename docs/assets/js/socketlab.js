// The live figures in the first LACUNA post: where a packet goes, byte order,
// what recvfrom leaves in the buffer, and move assignment line by line.

import { h, s, range, still, lab, button, choice } from './labkit.js?v=805587a2';

const hex = (v) => v.toString(16).padStart(2, '0');
const cell = (text, cls) => h('span', { class: `lab__cell ${cls || ''}` }, text);
const row = (label, cells) => h('div', { class: 'store' }, h('span', { class: 'slide__h' }, label), h('div', { class: 'store__row' }, cells));

// ------------------------------------------------------------ one packet, from sendto to recvfrom
export function journey(el) {
  const WORDS = ['hello', 'hey', 'hi'], ROOM = 4;
  let on = false, asleep = false, sent = 0, queue = [], got = [], lost = 0, mark = '';
  const start = button('', () => toggle()), take = button('Call recvfrom', () => receive());
  const box = lab(el, { controls: [button('Send a packet', () => send(), true), start, take, button('Start again', () => reset())] });
  const lane = (title, note, cells, cls) => h('div', { class: `lane ${cls || ''}` }, h('b', { class: 'lane__h' }, title), h('span', { class: 'lane__n' }, note), h('div', { class: 'lane__c' }, cells));
  function draw(msg) {
    start.textContent = on ? 'Stop the receiver' : 'Start the receiver'; take.disabled = !on || asleep;
    box.stage.replaceChildren(h('div', { class: 'lanes' },
      lane('Sender', `sendto has worked ${sent} ${sent === 1 ? 'time' : 'times'}`, sent ? [cell(WORDS[(sent - 1) % 3], 'is-on')] : []),
      lane('Kernel', on ? 'Waiting on port 9000' : 'Nobody has port 9000', on ? range(ROOM).map((i) => cell(queue[i] ?? '', queue[i] ? 'is-on' : '')) : [], mark === 'lost' ? 'is-lost' : on ? '' : 'is-off'),
      lane('Receiver', on ? (asleep ? 'Asleep in recvfrom' : 'Running') : 'Not running', got.map((w, i) => cell(w, mark === 'got' && i === got.length - 1 ? 'is-hot' : 'is-on')), on ? '' : 'is-off')),
    h('p', { class: 'lane__sum' }, `Received ${got.length}, waiting ${queue.length}, lost ${lost}`));
    box.say(msg);
  }
  function deliver(w) { got = [...got, w].slice(-6); mark = 'got'; }
  function send() {
    const w = WORDS[sent % 3], ok = `<b>sendto returns ${w.length}</b>, so the sender thinks all is well.`; sent++; mark = '';
    if (!on) { lost++; mark = 'lost'; draw(`${ok} But no socket has port 9000, so the kernel throws the packet away.`); }
    else if (asleep) { asleep = false; deliver(w); draw(`${ok} The receiver was asleep in recvfrom, so it wakes up with “${w}” straight away.`); }
    else if (queue.length === ROOM) { lost++; mark = 'lost'; draw(`${ok} But there’s no room left, so the packet is dropped. Real sockets hold a lot more than four, but they can fill up too.`); }
    else { queue.push(w); draw(`${ok} “${w}” waits in the kernel until the receiver asks for it.`); }
  }
  function receive() {
    mark = '';
    if (queue.length) { deliver(queue.shift()); draw(`recvfrom copies “${got.at(-1)}” into the buffer. One call, one packet.`); }
    else { asleep = true; draw('Nothing is waiting, so the receiver goes to sleep inside recvfrom. Try sending a packet.'); }
  }
  function toggle() {
    const left = queue.length; on = !on; asleep = false; mark = '';
    if (on) { got = []; draw(lost ? 'The receiver has port 9000 now. Anything sent before this is gone for good.' : 'The receiver has port 9000 now, so packets have somewhere to wait.'); }
    else { lost += left; queue = []; got = []; draw(left ? `The socket is closed, and the ${left === 1 ? 'packet' : `${left} packets`} still waiting went with it.` : 'The socket is closed and nobody has port 9000.'); }
  }
  function reset() { on = asleep = false; sent = lost = 0; queue = []; got = []; mark = ''; draw('The receiver isn’t running yet. Send a packet anyway and see what the sender is told.'); }
  reset();
}

// ------------------------------------------------------------ htons, two bytes at a time
export const swap = (p) => ((p & 255) << 8) | (p >> 8);
export function byteorder(el) {
  let port = 9000, fixed = false;
  const box = lab(el, { controls: [choice('Port', [[9000, '9000'], [8080, '8080'], [80, '80']], port, (v) => { port = v; draw(); }), choice('Byte order', [[false, 'Without htons'], [true, 'With htons']], fixed, (v) => { fixed = v; draw(); })] });
  function draw() {
    const big = [port >> 8, port & 255], little = [big[1], big[0]], out = fixed ? big : little, read = fixed ? port : swap(port);
    box.stage.replaceChildren(
      row(`How your machine stores ${port}`, little.map((b) => cell(hex(b), 'is-byte'))),
      row(fixed ? 'What htons puts in sin_port' : 'What ends up in sin_port', out.map((b) => cell(hex(b), `is-byte ${fixed ? 'is-on' : 'is-hot'}`))),
      row('Which port the kernel reads', [cell(String(read), `is-wide ${fixed ? 'is-on' : 'is-hot'}`)]));
    box.say(fixed ? `The big end goes first, so the kernel reads <b>${port}</b>.` : `The kernel expects the big end first, so it reads ${out.map(hex).join(' ')} as <b>${read}</b>. There’s no error. You’re just listening in the wrong place.`);
  }
  draw();
}

// ------------------------------------------------------------ what's in the buffer after recvfrom
export function receive(buffer, text) { const n = Math.min(buffer.length, text.length); return { n, buffer: buffer.map((b, i) => (i < n ? text.charCodeAt(i) : b)) }; }
export function leftovers(el) {
  const SIZE = 12, PACKETS = ['hello', 'hi', 'market data feed'];
  let buf = Array(SIZE).fill(0), n = 0, last = '', all = false;
  const box = lab(el, { controls: [h('span', { class: 'lab__k' }, 'Receive'), ...PACKETS.map((p) => button(`“${p}”`, () => take(p)))], foot: [h('span', { class: 'lab__k' }, 'Print up to'), choice('Print up to', [[false, 'n'], [true, 'buffer.size()']], all, (v) => { all = v; draw(); })] });
  function take(p) { ({ n, buffer: buf } = receive(buf, p)); last = p; draw(); }
  function draw() {
    const stop = all ? SIZE : n;
    box.stage.replaceChildren(h('div', { class: 'slots slots--buf' }, buf.map((b, i) => h('div', { class: 'slots__one' }, cell(hex(b), `is-byte ${i < n ? 'is-on' : i < stop ? 'is-hot' : 'is-dim'}`), h('span', { class: 'slots__i' }, b ? (b === 32 ? '␣' : String.fromCharCode(b)) : '·')))),
      h('p', { class: 'lab__out' }, h('span', {}, 'Prints'), h('code', {}, buf.slice(0, stop).map((b) => b.toString(16)).join(' '))));
    const cut = last.length - n;
    box.say(`“${last}” is ${last.length} bytes, and recvfrom returns <b>${n}</b>. ${cut ? `The other ${cut} didn’t fit, so they’re gone. ` : ''}${all && n < SIZE ? 'The coral bytes aren’t part of this packet. They’re zeros, or whatever the last packet left behind.' : cut ? 'The next call gets the next packet, not the rest of this one.' : 'Stopping at n prints exactly what arrived.'}`);
  }
  take('hello');
}

// ------------------------------------------------------------ one sender, three ways out, and who closes the socket
export const EXITS = {
  c: { code: ['int fd = socket(…);', 'log("opened");', 'if (sendto(fd, …) == -1)', '  return 1;', 'close(fd);', 'return 0;'],
    ran: { fine: [0, 1, 2, 4, 5], fails: [0, 1, 2, 3], throws: [0, 1] }, closed: { fine: true, fails: false, throws: false },
    msg: { fine: 'Everything works, so we reach <code>close(fd)</code>. This is the only way out that does.', fails: 'We return before reaching <code>close(fd)</code>. <b>The socket stays open and nobody has its number any more.</b> This is the one I forgot.', throws: '<code>log</code> throws, so the rest of the function never runs. <b>The socket leaks</b>, and an extra <code>close</code> before each <code>return</code> wouldn’t have helped.' } },
  cpp: { code: ['Socket socket;', 'log("opened");', 'if (sendto(socket.fd(), …) == -1)', '  return 1;', 'return 0;', '}  // ~Socket() runs'],
    ran: { fine: [0, 1, 2, 4, 5], fails: [0, 1, 2, 3, 5], throws: [0, 1, 5] }, closed: { fine: true, fails: true, throws: true },
    msg: { fine: 'The function returns, <code>socket</code> goes out of scope, and its destructor closes it.', fails: 'We return early, and the destructor still runs. <b>The socket is closed</b> without anyone remembering to.', throws: '<code>log</code> throws. Once something catches it, C++ has destroyed everything the function made on the way out. <b>The socket is closed.</b>' } }
};
export function exits(el) {
  let kind = 'c', how = 'fails';
  const box = lab(el, { controls: [choice('Version', [['c', 'Closing by hand'], ['cpp', 'Socket class']], kind, (v) => { kind = v; draw(); }), choice('What happens', [['fine', 'All fine'], ['fails', 'sendto fails'], ['throws', 'Something throws']], how, (v) => { how = v; draw(); })] });
  function draw() {
    const { code, ran, closed, msg } = EXITS[kind], done = ran[how], shut = closed[how];
    box.stage.replaceChildren(h('ol', { class: 'trace trace--exits' }, code.map((c, i) => h('li', { class: done.includes(i) ? 'is-ran' : 'is-skip' }, h('code', {}, c), done.includes(i) ? null : h('span', { class: 'trace__n' }, 'never runs')))),
      h('div', { class: 'own' }, 'Socket 3', cell(shut ? 'closed' : 'leaked', `is-wide ${shut ? 'is-on' : 'is-hot'}`)));
    box.say(msg[how]);
  }
  draw();
}

// ------------------------------------------------------------ a = std::move(b), one line at a time
export const MOVES = {
  first: { code: ['if (fd_ == -1) close(fd_);', 'std::exchange(other.fd_, -1);', 'return *this;'], steps: [
    { a: 3, b: 4, open: [3, 4], msg: '<code>a</code> holds socket 3 and <code>b</code> holds socket 4. We want <code>a</code> to end up with 4, and 3 to be closed.' },
    { a: 3, b: 4, open: [3, 4], msg: '<code>a.fd_</code> is 3, not -1, so the check is false and <b>nothing is closed</b>.' },
    { a: 3, b: -1, open: [3, 4], msg: '<code>b</code> is set to -1 and the old value, 4, is handed back. <b>Nobody stores it.</b>' },
    { a: 3, b: -1, open: [3, 4], msg: '<code>a</code> still has its old socket. Socket 4 is open, but no object knows its number, so <b>nothing will ever close it</b>.' }] },
  fixed: { code: ['if (fd_ != -1) close(fd_);', 'fd_ = std::exchange(other.fd_, -1);', 'return *this;'], steps: [
    { a: 3, b: 4, open: [3, 4], msg: '<code>a</code> holds socket 3 and <code>b</code> holds socket 4. We want <code>a</code> to end up with 4, and 3 to be closed.' },
    { a: 3, b: 4, open: [4], msg: '<code>a.fd_</code> is 3, so it’s holding a socket. <b>Socket 3 is closed.</b>' },
    { a: 4, b: -1, open: [4], msg: '<code>b</code> is set to -1, and its old value goes into <code>a</code>.' },
    { a: 4, b: -1, open: [4], msg: '<b>One open socket with one owner.</b> When <code>b</code> is destroyed it holds -1, so it closes nothing.' }] }
};
export function moveassign(el) {
  let kind = 'first', at = 0;
  const go = button('', () => { at = (at + 1) % 4; draw(); }, true);
  const box = lab(el, { controls: [choice('Version', [['first', 'My first attempt'], ['fixed', 'Fixed']], kind, (v) => { kind = v; at = 0; draw(); }), go] });
  function draw() {
    const { code, steps } = MOVES[kind], now = steps[at], was = steps[Math.max(0, at - 1)];
    const holds = (name) => h('span', { class: 'own' }, h('code', {}, `${name}.fd_`), cell(String(now[name]).replace('-', '−'), now[name] !== was[name] ? 'is-hot' : now[name] < 0 ? '' : 'is-on'));
    const sock = (n) => { const open = now.open.includes(n), who = ['a', 'b'].filter((k) => now[k] === n); return h('span', { class: 'own' }, `Socket ${n}`, cell(!open ? 'closed' : who.length ? 'open' : 'open, no owner', `is-wide ${!open ? 'is-dim' : who.length ? 'is-on' : 'is-hot'}`)); };
    go.textContent = at === 3 ? 'Start again' : 'Run the next line';
    box.stage.replaceChildren(h('ol', { class: 'trace' }, code.map((c, i) => h('li', { class: i === at - 1 ? 'is-now' : '', 'aria-current': i === at - 1 ? 'step' : null }, h('code', {}, c)))),
      h('div', { class: 'owns' }, h('div', {}, h('span', { class: 'slide__h' }, 'Your objects'), holds('a'), holds('b')), h('div', {}, h('span', { class: 'slide__h' }, 'The kernel'), sock(3), sock(4))));
    box.say(now.msg);
  }
  draw();
}

// ------------------------------------------------------------ animations
// Each scene is a function of time, so it can pause and loop. They run only
// while they're on screen, and with reduced motion they show the last frame.
const ease = (t, from, to) => { const p = Math.min(1, Math.max(0, (t - from) / (to - from))); return p * p * (3 - 2 * p); };
const label = (x, y, text, cls = '', anchor = 'middle') => s('text', { class: `lab__t ${cls}`, x, y, 'text-anchor': anchor }, text);
const panel = (x, y, w, h2) => s('rect', { class: 'an__box', x, y, width: w, height: h2, rx: 7 });
const set = (el, attrs) => { for (const k in attrs) el.setAttribute(k, attrs[k]); };
const packet = (w, text) => s('g', { class: 'an__pkt' }, s('rect', { x: -w / 2, y: -15, width: w, height: 30, rx: 6 }), text ? s('text', { y: 5, 'text-anchor': 'middle' }, text) : null);

function animate(el, { seconds, scene, name, say }) {
  let t = 0, last = 0, raf = 0, seen = false, paused = still(), step, wide;
  const play = button('', () => { paused = !paused; if (!paused && t >= seconds) t = 0; sync(); });
  const box = lab(el, { foot: [play] });
  function build() { wide = el.clientWidth >= 520; const W = wide ? 640 : 320, { height, parts, at } = scene(W, wide); step = at; box.stage.replaceChildren(s('svg', { class: 'lab__svg', viewBox: `0 0 ${W} ${height}`, role: 'img', 'aria-label': name }, parts)); step(t); }
  function frame(now) { raf = 0; t += Math.min(0.1, (now - (last || now)) / 1000); last = now; if (t >= seconds) t = 0; step(t); sync(); }
  function sync() { play.textContent = paused ? 'Play' : 'Pause'; if (seen && !paused) raf ||= requestAnimationFrame(frame); else { cancelAnimationFrame(raf); raf = 0; last = 0; } }
  if (paused) t = seconds;
  build(); box.say(say); sync();
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { threshold: 0.25 }).observe(box.stage);
  new ResizeObserver(() => { if ((el.clientWidth >= 520) !== wide) build(); }).observe(el);
}

// two receivers want port 9000, and only the first one gets it
export function samePort(el) {
  animate(el, { seconds: 8, name: 'Receiver 1 binds to port 9000. Receiver 2 tries the same port and is refused.', say: 'The first receiver gets the port. The second one is told <b>Address already in use</b>.',
    scene(W, wide) {
      const bw = wide ? 230 : 150, px = wide ? 470 : 218, pw = wide ? 150 : 94, H = 210, ys = [16, 126], mid = H / 2;
      const boxes = ys.map((y) => panel(8, y, bw, 68)), port = panel(px, mid - 40, pw, 80), notes = ys.map((y) => label(22, y + 50, '', '', 'start'));
      const owner = label(px + pw / 2, mid + 20, ''), dots = ys.map(() => s('circle', { class: 'an__dot', r: 8 }));
      const from = ys.map((y) => [8 + bw, y + 34]), to = [[px, mid - 14], [px, mid + 14]];
      const wires = from.map(([x, y], i) => s('line', { class: 'lab__wire', x1: x, y1: y, x2: to[i][0], y2: to[i][1] }));
      const place = (i, p) => set(dots[i], { cx: from[i][0] + (to[i][0] - from[i][0]) * p, cy: from[i][1] + (to[i][1] - from[i][1]) * p });
      return { height: H, parts: [wires, boxes, port, ys.map((y, i) => label(22, y + 28, `Receiver ${i + 1}`, 'is-strong', 'start')), notes, label(px + pw / 2, mid - 6, 'Port 9000', 'is-strong'), owner, dots], at(t) {
        const got = t > 1.7, no = t > 4.4;
        place(0, ease(t, 0.6, 1.7)); place(1, ease(t, 3.2, 4.4) - ease(t, 4.5, 5.3));
        dots[0].style.opacity = t > 0.5 ? 1 : 0; dots[1].style.opacity = t > 3.1 && t < 5.4 ? 1 : 0;
        wires[0].classList.toggle('is-blue', got); dots[1].classList.toggle('is-no', no); boxes[1].classList.toggle('is-no', no); port.classList.toggle('is-on', got); boxes[0].classList.toggle('is-on', got);
        notes[0].textContent = got ? (wide ? 'waiting for packets' : 'waiting') : t > 0.5 ? 'calls bind' : ''; notes[1].textContent = no ? (wide ? 'Address already in use' : 'already in use') : t > 3.1 ? 'calls bind' : '';
        notes[1].classList.toggle('is-no', no); owner.textContent = got ? 'taken' : 'free';
      } };
    } });
}

// "hello" goes from the sender to the kernel to the receiver, three times
export function trip(el) {
  const LAP = 3.4;
  animate(el, { seconds: LAP * 3 + 1.2, name: 'Three packets go from the sender, through the kernel, to the receiver, which sleeps between them.', say: 'Each run of the sender sends one packet. The receiver sleeps in <code>recvfrom</code> until the kernel has something for it.',
    scene(W, wide) {
      const bw = wide ? 160 : 92, gap = (W - 16 - 3 * bw) / 2, X = [0, 1, 2].map((i) => 8 + i * (bw + gap)), C = X.map((x) => x + bw / 2), H = 170, y = 84;
      const boxes = X.map((x) => panel(x, 12, bw, 116)), notes = C.map((c) => label(c, 152, '')), p = packet(wide ? 62 : 54, 'hello');
      const wires = [0, 1].map((i) => s('line', { class: 'lab__wire', x1: X[i] + bw, x2: X[i + 1], y1: y, y2: y }));
      return { height: H, parts: [wires, boxes, ['Sender', 'Kernel', 'Receiver'].map((n, i) => label(C[i], 40, n, 'is-strong')), notes, p], at(t) {
        const lap = Math.min(2, Math.floor(t / LAP)), u = t - lap * LAP, x = C[0] + (C[1] - C[0]) * ease(u, 0.5, 1.4) + (C[2] - C[1]) * ease(u, 1.8, 2.6), there = u > 2.6, n = lap + (there ? 1 : 0);
        set(p, { transform: `translate(${x.toFixed(1)} ${y})` }); p.style.opacity = u < 0.2 ? u / 0.2 : u > 3.2 && lap < 2 ? Math.max(0, (LAP - u) / 0.2) : 1;
        const awake = u > 1.8; boxes[2].classList.toggle('is-off', !awake); boxes[2].classList.toggle('is-on', awake);
        notes[0].textContent = u > 1.4 ? 'returns 5' : u > 0.4 ? 'sendto' : ''; notes[1].textContent = 'port 9000'; notes[2].textContent = awake ? (there ? `got ${n}` : 'wakes up') : 'asleep';
      } };
    } });
}

// every descriptor a process can have, with the limit at 256
export function leak(el) {
  const N = 256, RUN = 6;
  animate(el, { seconds: 10, name: 'Without close, every descriptor is used up after 253 sockets. With the Socket class, one descriptor is used over and over.', say: 'Each square is a file descriptor, with the limit set to 256. The first loop <b>fails after 253 sockets</b>, because 0, 1 and 2 are already taken. The second <b>opens all 100,000</b>, since each one is closed before the next.',
    scene(W, wide) {
      const c = wide ? 16 : 8.5, g = c * 16, xs = wide ? [24, W - 24 - g] : [8, W - 8 - g], top = 36;
      const grids = xs.map((x) => range(N).map((i) => s('rect', { class: `an__fd${i < 3 ? ' is-std' : ''}`, x: x + (i % 16) * c, y: top + Math.floor(i / 16) * c, width: c - 2, height: c - 2, rx: wide ? 2.5 : 1.5 })));
      const notes = xs.map((x) => label(x, top + g + 24, '', '', 'start')); let shown = -1;
      return { height: top + g + 34, parts: [grids, ['Forgetting close', 'Socket class'].map((n, i) => label(xs[i], 22, n, 'is-strong', 'start')), notes], at(t) {
        const p = Math.min(1, t / RUN), n = Math.round(p * 253), full = p === 1;
        if (n !== shown) { grids[0].forEach((r, i) => { if (i > 2) r.classList.toggle('is-leak', i < 3 + n); }); shown = n; }
        grids[1][3].classList.toggle('is-open', full || t % 0.8 < 0.5);
        notes[0].textContent = full ? (wide ? 'Too many open files' : 'failed at 253') : `${n} open`; notes[0].classList.toggle('is-no', full);
        notes[1].textContent = `${Math.round(p * 100000).toLocaleString('en-AU')} opened`;
      } };
    } });
}

export const SOCKET = { 'same-port': samePort, trip, leak, journey, byteorder, leftovers, exits, moveassign };
