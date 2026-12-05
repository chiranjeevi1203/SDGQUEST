import * as THREE from 'three';
import { drawIcon } from './icons.js?v=202612051148';

// Game fonts (bundled in /fonts, OFL licence): Lilita One for titles, Fredoka for body text.
export const TITLE = '"Lilita One", "Fredoka", sans-serif';
export const FONT = '"Fredoka", "Lilita One", sans-serif';
export const EMOJI = FONT; // legacy alias: emoji are no longer used anywhere

export async function loadFonts() {
  if (!document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load('40px "Lilita One"'),
      document.fonts.load('400 40px "Fredoka"'),
      document.fonts.load('600 40px "Fredoka"'),
      document.fonts.load('700 40px "Fredoka"'),
    ]);
  } catch (e) { /* fall back to system fonts */ }
}

// Removes any stray emoji / pictographs so text never shows empty boxes.
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{23E9}-\u{23FF}]/gu;
export const stripEmoji = (s) => String(s).replace(EMOJI_RE, '').replace(/ {2,}/g, ' ').trim();

// ---------- rich text: "{coin} 25 coins" draws the coin icon inline ----------
const TOKEN_RE = /\{([a-zA-Z0-9]+)\}/g;
function parseRich(str) {
  const parts = [];
  let last = 0, m;
  str = stripEmoji(str);
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(str))) {
    if (m.index > last) parts.push({ t: str.slice(last, m.index) });
    parts.push({ icon: m[1] });
    last = m.index + m[0].length;
  }
  if (last < str.length) parts.push({ t: str.slice(last) });
  return parts;
}
export const plainText = (str) => parseRich(String(str)).map((p) => p.t || '').join('').replace(/ {2,}/g, ' ').trim();
const fontPx = (g) => { const m = /(\d+(?:\.\d+)?)px/.exec(g.font); return m ? +m[1] : 30; };
export function measureRich(g, str) {
  const px = fontPx(g);
  return parseRich(String(str)).reduce((w, p) => w + (p.icon ? px * 1.18 : g.measureText(p.t).width), 0);
}
// Draws text with inline icons. Honours g.textAlign (left/center/right). Optional stroke outline.
export function fillRich(g, str, x, y, { stroke = 0, strokeStyle = 'rgba(0,0,0,0.6)' } = {}) {
  str = String(str);
  const parts = parseRich(str);
  const px = fontPx(g);
  const total = measureRich(g, str);
  const align = g.textAlign;
  let cx = align === 'center' ? x - total / 2 : align === 'right' || align === 'end' ? x - total : x;
  g.save();
  g.textAlign = 'left';
  for (const p of parts) {
    if (p.icon) {
      const bl = g.textBaseline;
      const midY = bl === 'middle' ? y : bl === 'top' ? y + px * 0.55 : bl === 'bottom' ? y - px * 0.55 : y - px * 0.34;
      g.save(); g.shadowColor = 'transparent';
      drawIcon(g, p.icon, cx + px * 0.59, midY, px * 1.08);
      g.restore();
      cx += px * 1.18;
    } else {
      if (stroke) { g.lineWidth = stroke; g.strokeStyle = strokeStyle; g.lineJoin = 'round'; g.strokeText(p.t, cx, y); }
      g.fillText(p.t, cx, y);
      cx += g.measureText(p.t).width;
    }
  }
  g.restore();
  return total;
}

// HTML version of rich text for the DOM HUD.
export function richHTML(str, iconURL) {
  const esc = (t) => t.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
  return parseRich(String(str)).map((p) => (p.icon ? `<img class="ico" src="${iconURL(p.icon)}" alt="">` : esc(p.t))).join('');
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function toTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draws wrapped rich text, returns the y after the last line.
export function wrapText(ctx, text, x, y, maxW, lineH, maxLines = 99) {
  const words = String(text).split(' ');
  let line = '';
  let lines = 0;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (measureRich(ctx, test) > maxW && line) {
      fillRich(ctx, line, x, y);
      y += lineH;
      line = w;
      if (++lines >= maxLines) return y;
    } else line = test;
  }
  if (line) { fillRich(ctx, line, x, y); y += lineH; }
  return y;
}

export const cssHex = (c) => '#' + new THREE.Color(c).getHexString();

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y) {
  let f = 0, amp = 0.5, fr = 1;
  for (let i = 0; i < 4; i++) { f += amp * noise2(x * fr, y * fr); fr *= 2; amp *= 0.5; }
  return f;
}

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
// smooth(a, b, v): 0 at a, 1 at b (works for a > b too)
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Icon + caption label used on bins, buttons and signs. `icon` is an icon name from icons.js (or '').
export function labelTexture(icon, text, { w = 256, h = 200, textColor = '#ffffff', emojiSize = 104, fontSize = 30, pill = null } = {}) {
  const [c, ctx] = makeCanvas(w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (pill) {
    roundRect(ctx, 6, 6, w - 12, h - 12, (h - 12) / 2);
    ctx.fillStyle = pill; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
  }
  if (icon && /^[a-zA-Z0-9]+$/.test(icon)) drawIcon(ctx, icon, w / 2, text ? h * 0.38 : h / 2, emojiSize);
  if (text) {
    ctx.font = `${fontSize}px ${TITLE}`;
    const y = icon ? h * 0.84 : h / 2 + fontSize * 0.04;
    ctx.fillStyle = textColor;
    fillRich(ctx, text, w / 2, y, { stroke: pill ? 0 : 8, strokeStyle: 'rgba(0,0,0,0.7)' });
  }
  return toTexture(c);
}
