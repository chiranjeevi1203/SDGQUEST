// Hand-painted style textures, generated in code (no image files needed).
import * as THREE from 'three';
import { makeCanvas, mulberry32 } from './utils.js?v=202612051148';

const cache = {};

function tex(canvas, repeat = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Draw something at (x,y) and at its wrapped copies so the texture tiles seamlessly.
function wrapped(S, x, y, r, fn) {
  for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
    if (x + ox + r < 0 || x + ox - r > S || y + oy + r < 0 || y + oy - r > S) continue;
    fn(x + ox, y + oy);
  }
}

const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

export function grassTexture() {
  if (cache.grass) return cache.grass;
  const S = 512, [c, g] = makeCanvas(S, S), r = mulberry32(11);
  g.fillStyle = hsl(96, 55, 40); g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const x = r() * S, y = r() * S, rad = 20 + r() * 60;
    const col = r() < 0.5 ? hsl(90 + r() * 16, 60, 44 + r() * 10, 0.35) : hsl(105 + r() * 10, 55, 30 + r() * 6, 0.3);
    wrapped(S, x, y, rad, (px, py) => {
      const gr = g.createRadialGradient(px, py, 0, px, py, rad);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(px, py, rad, 0, Math.PI * 2); g.fill();
    });
  }
  // painterly blade strokes
  g.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = r() * S, y = r() * S, len = 6 + r() * 14;
    const light = r();
    g.strokeStyle = light > 0.6 ? hsl(80 + r() * 20, 70, 55 + r() * 15, 0.7) : hsl(100 + r() * 15, 55, 26 + r() * 10, 0.6);
    g.lineWidth = 1.5 + r() * 2;
    const bend = (r() - 0.5) * 6;
    wrapped(S, x, y, len, (px, py) => {
      g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + bend, py - len * 0.5, px + bend * 1.6, py - len); g.stroke();
    });
  }
  return (cache.grass = tex(c));
}

export function stoneTexture() {
  if (cache.stone) return cache.stone;
  const S = 512, [c, g] = makeCanvas(S, S), r = mulberry32(22);
  g.fillStyle = hsl(205, 8, 62); g.fillRect(0, 0, S, S);
  const rowH = 128;
  for (let row = 0; row < S / rowH; row++) {
    let x = row % 2 ? -64 - r() * 40 : -r() * 60;
    while (x < S) {
      const w = 110 + r() * 120;
      const l = 56 + r() * 14, hue = 200 + r() * 14;
      const y0 = row * rowH;
      const gr = g.createLinearGradient(0, y0, 0, y0 + rowH);
      gr.addColorStop(0, hsl(hue, 10, l + 10)); gr.addColorStop(0.15, hsl(hue, 9, l + 2));
      gr.addColorStop(1, hsl(hue, 12, l - 12));
      g.fillStyle = gr;
      const draw = (ox) => { g.fillRect(x + ox + 3, y0 + 3, w - 6, rowH - 6); };
      draw(0); if (x + w > S) draw(-S); if (x < 0) draw(S);
      // speckles
      for (let k = 0; k < 40; k++) {
        g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(30,40,55,0.08)';
        const sx = x + r() * w, sy = y0 + r() * rowH;
        g.beginPath(); g.arc(((sx % S) + S) % S, sy, 2 + r() * 6, 0, Math.PI * 2); g.fill();
      }
      // crack
      if (r() < 0.45) {
        g.strokeStyle = 'rgba(40,48,60,0.55)'; g.lineWidth = 2;
        let cx = x + w * (0.2 + r() * 0.6), cy = y0 + 6;
        g.beginPath(); g.moveTo(((cx % S) + S) % S, cy);
        for (let k = 0; k < 5; k++) { cx += (r() - 0.5) * 22; cy += rowH / 6; g.lineTo(((cx % S) + S) % S, cy); }
        g.stroke();
      }
      x += w;
    }
  }
  // seams
  g.fillStyle = 'rgba(40,50,62,0.55)';
  for (let row = 0; row <= S / rowH; row++) g.fillRect(0, row * rowH - 2, S, 4);
  return (cache.stone = tex(c));
}

export function planksTexture(hue = 24, sat = 45, light = 34, vertical = true) {
  const key = `planks${hue}_${sat}_${light}_${vertical}`;
  if (cache[key]) return cache[key];
  const S = 256, [c, g] = makeCanvas(S, S), r = mulberry32(hue * 7 + light);
  const n = 4, pw = S / n;
  for (let i = 0; i < n; i++) {
    const l = light + (r() - 0.5) * 10;
    g.fillStyle = hsl(hue + (r() - 0.5) * 6, sat, l);
    g.fillRect(i * pw, 0, pw, S);
    for (let k = 0; k < 18; k++) {
      g.strokeStyle = r() < 0.5 ? hsl(hue, sat, l - 9, 0.5) : hsl(hue, sat, l + 8, 0.4);
      g.lineWidth = 1 + r() * 1.5;
      const x = i * pw + 4 + r() * (pw - 8);
      g.beginPath(); g.moveTo(x, 0);
      g.bezierCurveTo(x + (r() - 0.5) * 8, S * 0.3, x + (r() - 0.5) * 8, S * 0.7, x, S); g.stroke();
    }
    if (r() < 0.6) { // knot
      g.fillStyle = hsl(hue, sat, l - 14, 0.8);
      g.beginPath(); g.ellipse(i * pw + pw / 2, r() * S, 4, 8, 0, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = hsl(hue, sat, light - 20); g.fillRect(i * pw, 0, 3, S);
    g.fillStyle = hsl(hue, sat, light + 10, 0.5); g.fillRect(i * pw + 3, 0, 2, S);
  }
  const t = tex(c);
  if (!vertical) { t.rotation = Math.PI / 2; }
  return (cache[key] = t);
}

export function thatchTexture() {
  if (cache.thatch) return cache.thatch;
  const S = 512, [c, g] = makeCanvas(S, S), r = mulberry32(33);
  g.fillStyle = hsl(38, 55, 42); g.fillRect(0, 0, S, S);
  const rows = 6, rh = S / rows;
  for (let row = 0; row < rows; row++) {
    const y0 = row * rh;
    for (let i = 0; i < 520; i++) {
      const x = r() * S, len = rh * (0.7 + r() * 0.5), y = y0 + r() * rh * 0.3;
      g.strokeStyle = hsl(34 + r() * 14, 50 + r() * 25, 36 + r() * 30, 0.85);
      g.lineWidth = 1 + r() * 2.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y + len); g.stroke();
    }
    const sh = g.createLinearGradient(0, y0 + rh * 0.75, 0, y0 + rh);
    sh.addColorStop(0, 'rgba(60,35,10,0)'); sh.addColorStop(1, 'rgba(60,35,10,0.45)');
    g.fillStyle = sh; g.fillRect(0, y0, S, rh);
  }
  return (cache.thatch = tex(c));
}

// Path: tiles along U, soft alpha edges across V.
export function pathTexture() {
  if (cache.path) return cache.path;
  const W = 512, H = 256, [c, g] = makeCanvas(W, H), r = mulberry32(44);
  g.fillStyle = hsl(33, 38, 58); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = r() < 0.5 ? hsl(30, 30, 48 + r() * 10, 0.5) : hsl(38, 40, 66 + r() * 8, 0.5);
    const x = r() * W, y = r() * H;
    g.beginPath(); g.arc(x, y, 3 + r() * 10, 0, Math.PI * 2); g.fill();
  }
  // pebbles
  for (let i = 0; i < 90; i++) {
    const x = r() * W, y = H * 0.15 + r() * H * 0.7, rx = 5 + r() * 11;
    g.fillStyle = hsl(205, 8, 55 + r() * 20);
    g.beginPath(); g.ellipse(x, y, rx, rx * 0.7, r() * 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.3)';
    g.beginPath(); g.ellipse(x - rx * 0.2, y - rx * 0.2, rx * 0.5, rx * 0.3, 0, 0, Math.PI * 2); g.fill();
  }
  // soft alpha edges
  const img = g.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    const e = Math.min(v, 1 - v);
    for (let x = 0; x < W; x++) {
      const wob = Math.sin(x * 0.07) * 0.03 + Math.sin(x * 0.19 + 1) * 0.02;
      const a = Math.min(1, Math.max(0, (e - 0.04 + wob) / 0.12));
      img.data[(y * W + x) * 4 + 3] = a * 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = tex(c);
  t.wrapT = THREE.ClampToEdgeWrapping;
  return (cache.path = t);
}

// Hanging grass fringe for cliff lips (alpha tested).
export function fringeTexture() {
  if (cache.fringe) return cache.fringe;
  const W = 512, H = 128, [c, g] = makeCanvas(W, H), r = mulberry32(55);
  g.fillStyle = hsl(98, 55, 38); g.fillRect(0, 0, W, H * 0.25);
  for (let i = 0; i < 260; i++) {
    const x = r() * W, len = H * (0.25 + r() * 0.7), w = 6 + r() * 10;
    g.fillStyle = r() < 0.5 ? hsl(95 + r() * 15, 55, 30 + r() * 12) : hsl(85 + r() * 10, 60, 42 + r() * 10);
    g.beginPath(); g.moveTo(x - w / 2, 0); g.lineTo(x + w / 2, 0); g.lineTo(x + (r() - 0.5) * 4, len); g.closePath(); g.fill();
  }
  const t = tex(c);
  t.wrapT = THREE.ClampToEdgeWrapping;
  return (cache.fringe = t);
}

// 2x2 atlas of soft painterly cloud puffs.
export function cloudAtlas() {
  if (cache.cloud) return cache.cloud;
  const S = 1024, [c, g] = makeCanvas(S, S), r = mulberry32(66);
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * 512, oy = Math.floor(k / 2) * 512;
    const puffs = 9 + Math.floor(r() * 6);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < puffs; i++) {
        const rr = mulberry32(k * 100 + i);
        const x = ox + 100 + rr() * 312, y = oy + 210 + (rr() - 0.5) * 120 - Math.sin(((x - ox) / 512) * Math.PI) * 60;
        const rad = 60 + rr() * 90 * Math.sin(((x - ox) / 512) * Math.PI);
        const gr = g.createRadialGradient(x, y - rad * 0.25, rad * 0.1, x, y, rad);
        if (pass === 0) { gr.addColorStop(0, 'rgba(170,190,215,0.9)'); gr.addColorStop(1, 'rgba(170,190,215,0)'); }
        else { gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.6, 'rgba(245,248,252,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
        g.fillStyle = gr;
        g.beginPath(); g.arc(x, pass === 0 ? y + rad * 0.25 : y - rad * 0.1, rad, 0, Math.PI * 2); g.fill();
      }
    }
  }
  const t = tex(c, false);
  return (cache.cloud = t);
}

export function glowTexture() {
  if (cache.glow) return cache.glow;
  const S = 128, [c, g] = makeCanvas(S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return (cache.glow = tex(c, false));
}

// Vertical light beam (bright core fading upward).
export function beamTexture() {
  if (cache.beam) return cache.beam;
  const [c, g] = makeCanvas(64, 256);
  const v = g.createLinearGradient(0, 256, 0, 0);
  v.addColorStop(0, 'rgba(255,255,255,0.9)'); v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v; g.fillRect(0, 0, 64, 256);
  g.globalCompositeOperation = 'destination-in';
  const h = g.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = h; g.fillRect(0, 0, 64, 256);
  return (cache.beam = tex(c, false));
}

// Shared materials
export function materials() {
  if (cache.mats) return cache.mats;
  const stone = stoneTexture();
  const m = {
    grass: new THREE.MeshLambertMaterial({ map: grassTexture(), vertexColors: true }),
    stone: new THREE.MeshLambertMaterial({ map: stone, vertexColors: true }),
    stoneFlat: new THREE.MeshLambertMaterial({ map: stone, color: 0xd8dde2 }),
    wood: new THREE.MeshLambertMaterial({ map: planksTexture(24, 45, 36) }),
    woodRed: new THREE.MeshLambertMaterial({ map: planksTexture(12, 48, 30) }),
    woodLight: new THREE.MeshLambertMaterial({ map: planksTexture(32, 50, 50) }),
    woodDark: new THREE.MeshLambertMaterial({ map: planksTexture(20, 35, 22) }),
    thatch: new THREE.MeshLambertMaterial({ map: thatchTexture() }),
    bark: new THREE.MeshLambertMaterial({ color: 0x7a5235 }),
    dark: new THREE.MeshBasicMaterial({ color: 0x1d1410 }),
    windowGlow: new THREE.MeshBasicMaterial({ color: 0xffc86b }),
    fringe: new THREE.MeshLambertMaterial({ map: fringeTexture(), alphaTest: 0.5, side: THREE.DoubleSide }),
    metal: new THREE.MeshLambertMaterial({ color: 0x5c6670 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffc845, metalness: 0.6, roughness: 0.3, emissive: 0x5a3c00 }),
  };
  return (cache.mats = m);
}

// Scale BoxGeometry UVs by face size so textures keep a world-space scale.
export function boxUV(geo, w, h, d, scale = 1) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, uv.getX(i) * dims[f][0] * scale, uv.getY(i) * dims[f][1] * scale);
  }
  return geo;
}

export function box(w, h, d, mat, scale = 0.5) {
  const g = boxUV(new THREE.BoxGeometry(w, h, d), w, h, d, scale);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
