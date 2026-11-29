// Share images: the 1200 × 630 picture LinkedIn, Slack, iMessage and others
// show when someone posts a link to the site. One per page, drawn at build
// time in the site's own type and colours, with a Gaussian process along the
// bottom (its points are seeded from the title, so every page's is its own).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { posterior } from '../docs/assets/js/gp.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FONTS = ['archivo-semibold-condensed.ttf', 'archivo-regular.ttf', 'newsreader-italic.ttf'].map((f) => path.join(HERE, 'og', f));
const METRICS = JSON.parse(fs.readFileSync(path.join(HERE, 'og', 'metrics.json'), 'utf8'));
const W = 1200, H = 630, PAD = 76;
const C = { bg: '#F2F4F7', ink: '#18202B', ink2: '#3E4855', accent: '#2A44B8', band: '#C5D0F2', line: '#D3D9E1' };
const FAM = { display: 'OG Archivo Display', text: 'OG Archivo Text', serif: 'OG Newsreader Italic' };

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const width = (s, font, size, track = 0) => [...s].reduce((w, ch) => w + (METRICS[font][ch] ?? 0.55) * size + track, 0);

// greedy word wrap; the last line gets an ellipsis if the text runs over
function wrap(text, font, size, maxW, maxLines, track = 0) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (width(next, font, size, track) <= maxW || !cur) cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last && width(`${last}…`, font, size, track) > maxW) last = last.replace(/\s*\S+$/, '');
    kept[maxLines - 1] = `${last}…`;
    return { lines: kept, overflow: true };
  }
  return { lines, overflow: false };
}

function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let s = seed || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// a Gaussian process fitted to four seeded points, drawn as band, mean and dots
function gpMotif(seed, top, bottom) {
  const r = rng(seed);
  const pts = [0.12, 0.38, 0.63, 0.86].map((x) => [x + (r() - 0.5) * 0.08, (r() - 0.5) * 2.2]);
  const post = posterior(pts, 0.13, 0.004, 120);
  const mid = (top + bottom) / 2, amp = (bottom - top) / 5.2;
  const X = (u) => u * W, Y = (v) => mid - v * amp;
  const up = post.map(([u, m, s]) => `${X(u).toFixed(1)},${Y(m + 2 * s).toFixed(1)}`);
  const lo = post.slice().reverse().map(([u, m, s]) => `${X(u).toFixed(1)},${Y(m - 2 * s).toFixed(1)}`);
  return `<path d="M${up.join(' L')} L${lo.join(' L')} Z" fill="${C.band}"/>
  <path d="M${post.map(([u, m]) => `${X(u).toFixed(1)},${Y(m).toFixed(1)}`).join(' L')}" fill="none" stroke="${C.accent}" stroke-width="4" stroke-linejoin="round"/>
  ${pts.map(([u, v]) => `<circle cx="${X(u).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="9" fill="${C.ink}" stroke="${C.bg}" stroke-width="4"/>`).join('')}`;
}

export function ogSVG({ kicker = '', title, sub = '', meta = '', author = true }) {
  const maxW = W - PAD * 2;
  // the title: as large as fits in three lines
  let size = 84, T;
  for (; size >= 50; size -= 4) { T = wrap(title, 'display', size, maxW, 3, -size * 0.018); if (!T.overflow) break; }
  const lh = size * 1.04;
  let y = 150;
  const parts = [];
  if (kicker) parts.push(`<text x="${PAD}" y="${y - 32}" font-family="${FAM.text}" font-size="28" fill="${C.accent}">${xml(kicker)}</text>`);
  if (author) parts.push(`<text x="${W - PAD}" y="${y - 32}" text-anchor="end" font-family="${FAM.text}" font-size="28" fill="${C.ink2}">Yashwanth Madan</text>`);
  y += 28;
  T.lines.forEach((ln, i) => parts.push(`<text x="${PAD}" y="${(y + size * 0.78 + i * lh).toFixed(1)}" font-family="${FAM.display}" font-size="${size}" letter-spacing="${(-size * 0.018).toFixed(2)}" fill="${C.ink}">${xml(ln)}</text>`));
  y += size * 0.78 + (T.lines.length - 1) * lh + 22;
  if (sub) {
    const S = wrap(sub, 'serif', 34, maxW, T.lines.length >= 3 ? 1 : 2);
    S.lines.forEach((ln, i) => parts.push(`<text x="${PAD}" y="${(y + 34 + i * 44).toFixed(1)}" font-family="${FAM.serif}" font-size="34" fill="${C.ink2}">${xml(ln)}</text>`));
    y += 34 + (S.lines.length - 1) * 44;
  }
  if (meta) parts.push(`<text x="${PAD}" y="${H - 48}" font-family="${FAM.text}" font-size="24" fill="${C.ink2}">${xml(meta)}</text>`);
  const motifTop = Math.max(y + 34, 440);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <g opacity="0.95">${gpMotif(hash(title), motifTop, H + 30)}</g>
  <rect x="0" y="${H - 96}" width="${W}" height="96" fill="url(#fade)"/>
  <defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.bg}" stop-opacity="0"/><stop offset="0.6" stop-color="${C.bg}" stop-opacity="0.92"/></linearGradient></defs>
  ${parts.join('\n  ')}
</svg>`;
}

export function ogPNG(opts) {
  const svg = ogSVG(opts);
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: W }, font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: FAM.text } });
  return r.render().asPng();
}
