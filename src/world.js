// SDG Quest world pieces: hub plaza + gate + leaderboard + signpost + arena portal, toon cottages,
// the walk-in SDG House pagoda, the stone arch bridge, a rideable sampan boat and distant cliff pillars.
import * as THREE from 'three';
import { materials, box, planksTexture } from './textures.js?v=202612051148';
import { makeCanvas, toTexture, roundRect, wrapText, fillRich, measureRich, TITLE, FONT, mulberry32, fbm } from './utils.js?v=202612051148';
import { drawIcon, drawGoalGlyph } from './icons.js?v=202612051148';
import { SDGS } from './sdg-data.js?v=202612051148';
import { L } from './layout.js?v=202612051148';
import { WATER_Y, buildIslandGeometry, islandMeshes, makeWaterMaterial, makeFoamMaterial, pondSDF } from './terrain.js?v=202612051148';
import { timeU, createWaterfall } from './nature.js?v=202612051148';
import { sfx } from './audio.js?v=202612051148';

const TAU = Math.PI * 2;
const M = () => materials();
const lam = (o) => new THREE.MeshLambertMaterial(o);

// ======================================================================
// Procedural textures
// ======================================================================
const tc = {};
function rtex(c) { const t = toTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

function plasterTexture(hex) {
  const key = 'pl' + hex;
  if (tc[key]) return tc[key];
  const S = 256, [c, g] = makeCanvas(S, S), r = mulberry32(parseInt(hex.slice(1), 16));
  g.fillStyle = hex; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = r() < 0.55 ? `rgba(255,255,255,${0.04 + r() * 0.06})` : `rgba(140,100,60,${0.03 + r() * 0.05})`;
    g.beginPath(); g.arc(r() * S, r() * S, 2 + r() * 12, 0, TAU); g.fill();
  }
  return (tc[key] = rtex(c));
}

function slateTexture() {
  if (tc.slate) return tc.slate;
  const S = 512, [c, g] = makeCanvas(S, S), r = mulberry32(51);
  g.fillStyle = '#26303c'; g.fillRect(0, 0, S, S);
  const rowH = 32, w = 42;
  for (let row = -1; row * rowH < S + rowH; row++) {
    const y = row * rowH, off = (row % 2) * (w / 2);
    for (let x = -w; x < S + w; x += w) {
      const l = 36 + r() * 16;
      g.fillStyle = `hsl(${206 + r() * 16},${24 + r() * 14}%,${l}%)`;
      roundRect(g, x + off + 2, y + 2, w - 4, rowH + 8, 10); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x + off + 6, y + 5, w - 12, 3);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + off + 2, y + rowH + 4, w - 4, 4);
    }
  }
  return (tc.slate = rtex(c));
}

// Chinese glazed barrel tiles
function glazedTexture(hue = 172, sat = 55, light = 40) {
  const key = `gl${hue}_${sat}_${light}`;
  if (tc[key]) return tc[key];
  const S = 256, [c, g] = makeCanvas(S, S);
  const cols = 8, cw = S / cols;
  for (let i = 0; i < cols; i++) {
    const gr = g.createLinearGradient(i * cw, 0, (i + 1) * cw, 0);
    gr.addColorStop(0, `hsl(${hue},${sat}%,${light - 16}%)`);
    gr.addColorStop(0.45, `hsl(${hue},${sat}%,${light + 16}%)`);
    gr.addColorStop(0.6, `hsl(${hue},${sat}%,${light + 8}%)`);
    gr.addColorStop(1, `hsl(${hue},${sat}%,${light - 20}%)`);
    g.fillStyle = gr; g.fillRect(i * cw, 0, cw, S);
  }
  for (let y = 0; y < S; y += 64) {
    g.fillStyle = `hsla(${hue},${sat}%,${light - 24}%,0.8)`; g.fillRect(0, y, S, 5);
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(0, y + 6, S, 3);
  }
  return (tc[key] = rtex(c));
}

function brickTexture() {
  if (tc.brick) return tc.brick;
  const S = 512, [c, g] = makeCanvas(S, S), r = mulberry32(77);
  g.fillStyle = '#6d665e'; g.fillRect(0, 0, S, S);
  let y = 0;
  while (y < S) {
    const h = 44 + Math.floor(r() * 26);
    let x = -Math.floor(r() * 60);
    while (x < S) {
      const w = 60 + Math.floor(r() * 70);
      const l = 62 + r() * 14, hh = 28 + r() * 16;
      const gr = g.createLinearGradient(x, y, x + w, y + h);
      gr.addColorStop(0, `hsl(${hh},${10 + r() * 8}%,${l + 8}%)`); gr.addColorStop(1, `hsl(${hh},${10 + r() * 8}%,${l - 10}%)`);
      g.fillStyle = gr;
      roundRect(g, x + 3, y + 3, w - 6, Math.min(h, S - y) - 6, 12); g.fill();
      if (r() < 0.25) { g.fillStyle = 'rgba(80,130,60,0.25)'; g.beginPath(); g.arc(x + r() * w, y + h - 6, 6 + r() * 12, 0, TAU); g.fill(); }
      x += w;
    }
    y += h;
  }
  const t = rtex(c);
  return (tc.brick = t);
}

function bambooTexture() {
  if (tc.bamboo) return tc.bamboo;
  const S = 256, [c, g] = makeCanvas(S, S);
  const n = 16, cs = S / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = (i + j) % 2;
    g.fillStyle = a ? '#c9a35f' : '#a8803f'; g.fillRect(i * cs, j * cs, cs, cs);
    g.strokeStyle = 'rgba(70,45,15,0.45)'; g.lineWidth = 1.5;
    for (let k = 1; k < 4; k++) { g.beginPath(); if (a) { g.moveTo(i * cs, j * cs + k * cs / 4); g.lineTo(i * cs + cs, j * cs + k * cs / 4); } else { g.moveTo(i * cs + k * cs / 4, j * cs); g.lineTo(i * cs + k * cs / 4, j * cs + cs); } g.stroke(); }
  }
  return (tc.bamboo = rtex(c));
}

function latticeTexture() {
  if (tc.lattice) return tc.lattice;
  const S = 256, [c, g] = makeCanvas(S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S * 0.7);
  gr.addColorStop(0, '#fff1b8'); gr.addColorStop(1, '#ffb347');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.strokeStyle = '#7a1f14'; g.lineWidth = 9; g.lineCap = 'square';
  const s = S / 6;
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, S); g.moveTo(0, i * s); g.lineTo(S, i * s); g.stroke(); }
  g.lineWidth = 6;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2 === 0) { g.beginPath(); g.moveTo(i * s + s * 0.25, j * s + s * 0.5); g.lineTo(i * s + s * 0.5, j * s + s * 0.25); g.lineTo(i * s + s * 0.75, j * s + s * 0.5); g.lineTo(i * s + s * 0.5, j * s + s * 0.75); g.closePath(); g.stroke(); }
  g.lineWidth = 18; g.strokeStyle = '#a32a1c'; g.strokeRect(0, 0, S, S);
  g.lineWidth = 4; g.strokeStyle = '#ffd23f'; g.strokeRect(12, 12, S - 24, S - 24);
  return (tc.lattice = toTexture(c));
}

function plazaTexture() {
  const S = 1024, [c, g] = makeCanvas(S, S), r = mulberry32(9);
  const C = S / 2;
  g.fillStyle = '#cfc6b4'; g.fillRect(0, 0, S, S);
  // radial tiles
  for (let rad = 70; rad < C; rad += 46) {
    const n = Math.max(8, Math.round((TAU * rad) / 70));
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * TAU + (rad % 3) * 0.1, a1 = ((k + 1) / n) * TAU + (rad % 3) * 0.1;
      const l = 72 + r() * 12;
      g.fillStyle = `hsl(${32 + r() * 12},${12 + r() * 10}%,${l}%)`;
      g.beginPath(); g.arc(C, C, rad + 42, a0 + 0.012, a1 - 0.012); g.arc(C, C, rad + 4, a1 - 0.012, a0 + 0.012, true); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.beginPath(); g.arc(C, C, rad + 40, a0 + 0.02, a1 - 0.02); g.arc(C, C, rad + 34, a1 - 0.02, a0 + 0.02, true); g.closePath(); g.fill();
    }
  }
  // SDG colour ring
  for (let i = 0; i < 17; i++) {
    const a0 = -Math.PI / 2 + (i / 17) * TAU, a1 = -Math.PI / 2 + ((i + 1) / 17) * TAU;
    g.fillStyle = SDGS[i].color;
    g.beginPath(); g.arc(C, C, 352, a0 + 0.01, a1 - 0.01); g.arc(C, C, 300, a1 - 0.01, a0 + 0.01, true); g.closePath(); g.fill();
    g.save(); g.translate(C + Math.cos((a0 + a1) / 2) * 326, C + Math.sin((a0 + a1) / 2) * 326); g.rotate((a0 + a1) / 2 + Math.PI / 2);
    g.fillStyle = '#ffffff'; g.font = `30px ${TITLE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), 0, 2);
    g.restore();
  }
  g.lineWidth = 8; g.strokeStyle = '#f2c14e';
  for (const rr of [296, 356]) { g.beginPath(); g.arc(C, C, rr, 0, TAU); g.stroke(); }
  // compass star (north = canvas top = towards the gate)
  const star = (rOut, rIn, n, col, rot = 0) => {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) { const rr = i % 2 ? rIn : rOut, a = -Math.PI / 2 + rot + (i * Math.PI) / n; g.lineTo(C + Math.cos(a) * rr, C + Math.sin(a) * rr); }
    g.closePath(); g.fillStyle = col; g.fill();
  };
  star(210, 70, 4, '#2a6f97', Math.PI / 4); star(250, 60, 4, '#f2c14e');
  g.beginPath(); g.arc(C, C, 64, 0, TAU); g.fillStyle = '#fff6dc'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#f2c14e'; g.stroke();
  drawIcon(g, 'globe', C, C, 100);
  g.fillStyle = '#7a4a1a'; g.font = `56px ${TITLE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', C, C - 280 + 10);
  return toTexture(c);
}

function plaqueTexture(main, sub, { w = 1024, h = 400, bg = '#123a6b', gold = '#ffd23f' } = {}) {
  const [c, g] = makeCanvas(w, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, bg); gr.addColorStop(1, '#0a2244');
  g.fillStyle = gr; roundRect(g, 0, 0, w, h, 40); g.fill();
  g.lineWidth = 16; g.strokeStyle = gold; roundRect(g, 14, 14, w - 28, h - 28, 30); g.stroke();
  g.lineWidth = 4; g.strokeStyle = 'rgba(255,210,63,0.6)'; roundRect(g, 34, 34, w - 68, h - 68, 20); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const gt = g.createLinearGradient(0, h * 0.2, 0, h * 0.7); gt.addColorStop(0, '#fff7c2'); gt.addColorStop(1, '#f2a900');
  g.font = `${Math.round(h * (sub ? 0.4 : 0.5))}px ${TITLE}`;
  g.lineWidth = 14; g.strokeStyle = '#0a1a33'; g.lineJoin = 'round';
  const my = sub ? h * 0.42 : h * 0.52;
  g.strokeText(main, w / 2, my); g.fillStyle = gt; g.fillText(main, w / 2, my);
  if (sub) { g.font = `600 ${Math.round(h * 0.14)}px ${FONT}`; g.fillStyle = '#d6ecff'; fillRich(g, sub, w / 2, h * 0.76); }
  return toTexture(c);
}

// ======================================================================
// Geometry helpers
// ======================================================================
// Hip roof with concave sweep and up-turned corners (Chinese eaves). Rectangular: inner/outer half sizes.
function flaredRoofGeo({ ix, iz = ix, ox, oz = ox, h, lift = 0.8, segU = 14, segV = 8, uvScale = 0.55 }) {
  const pos = [], uv = [], idx = [];
  for (let side = 0; side < 4; side++) {
    const ang = (side * Math.PI) / 2, ca = Math.cos(ang), sa = Math.sin(ang);
    const along = side % 2 === 0 ? [ix, ox] : [iz, oz];
    const out = side % 2 === 0 ? [iz, oz] : [ix, ox];
    const base = pos.length / 3;
    for (let j = 0; j <= segV; j++) {
      const v = j / segV;
      const A = along[0] + (along[1] - along[0]) * v, O = out[0] + (out[1] - out[0]) * v;
      for (let i = 0; i <= segU; i++) {
        const u = -1 + (2 * i) / segU;
        const lx = u * A, lz = O;
        const y = h * Math.pow(1 - v, 1.7) + lift * Math.pow(Math.abs(u), 5) * Math.pow(v, 1.6);
        pos.push(lx * ca + lz * sa, y, -lx * sa + lz * ca);
        uv.push(lx * uvScale, (v * (out[1] - out[0]) + (1 - v) * 0) * uvScale * 1.4 + (1 - Math.pow(1 - v, 1.7)) * h * uvScale);
      }
    }
    for (let j = 0; j < segV; j++) for (let i = 0; i < segU; i++) {
      const a = base + j * (segU + 1) + i, b = a + 1, c = a + segU + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const eave = (side, u) => {
    const ang = (side * Math.PI) / 2, ca = Math.cos(ang), sa = Math.sin(ang);
    const A = side % 2 === 0 ? ox : oz, O = side % 2 === 0 ? oz : ox;
    const lx = u * A, lz = O, y = lift * Math.pow(Math.abs(u), 5);
    return new THREE.Vector3(lx * ca + lz * sa, y, -lx * sa + lz * ca);
  };
  return { geo, eave, h };
}

export function flaredRoof(opts, topMat, underMat, trimMat) {
  const g = new THREE.Group();
  const { geo, eave } = flaredRoofGeo(opts);
  const top = new THREE.Mesh(geo, topMat); top.castShadow = true; top.receiveShadow = true; g.add(top);
  const under = new THREE.Mesh(geo, underMat); g.add(under);
  // gold eave trim
  const pts = [];
  for (let s = 0; s < 4; s++) for (let i = 0; i < 12; i++) pts.push(eave(s, -1 + (2 * i) / 12));
  const trim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.2), 120, opts.trim ?? 0.07, 6, true), trimMat);
  g.add(trim);
  // hip ridges + curled gold tips
  const ridgeMat = opts.ridgeMat || topMat;
  const { ix, iz = ix, ox, oz = ox, h, lift = 0.8 } = opts;
  for (let s = 0; s < 4; s++) {
    const rp = [];
    for (let k = 0; k <= 8; k++) {
      const v = k / 8;
      const A = (s % 2 === 0 ? ix : iz) + ((s % 2 === 0 ? ox : oz) - (s % 2 === 0 ? ix : iz)) * v;
      const O = (s % 2 === 0 ? iz : ix) + ((s % 2 === 0 ? oz : ox) - (s % 2 === 0 ? iz : ix)) * v;
      const ang = (s * Math.PI) / 2, ca = Math.cos(ang), sa = Math.sin(ang);
      rp.push(new THREE.Vector3(A * ca + O * sa, h * Math.pow(1 - v, 1.7) + lift * Math.pow(v, 1.6) + 0.08, -A * sa + O * ca));
    }
    const ridge = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp), 16, opts.ridge ?? 0.12, 6), ridgeMat);
    ridge.castShadow = true; g.add(ridge);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1 * (opts.tipScale ?? 1), 0.45 * (opts.tipScale ?? 1), 6), trimMat);
    tip.position.copy(rp[8]); tip.position.y += 0.15 * (opts.tipScale ?? 1);
    tip.rotation.z = Math.atan2(rp[8].x, 1) * 0.0; g.add(tip);
  }
  // top cap
  const cap = box(ix * 2 + 0.2, 0.22, iz * 2 + 0.2, ridgeMat, 0.5); cap.position.y = h + 0.11; g.add(cap);
  return g;
}

function cyl(rt, rb, h, seg, mat, y = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.y = y + h / 2; m.castShadow = true; m.receiveShadow = true;
  return m;
}

// Bake static children into one mesh per material (huge draw-call saver for VR).
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  const victims = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.userData.keep) return;
    let p = o.parent; while (p && p !== root) { if (p.userData.keep) return; p = p.parent; }
    const geo = o.geometry;
    if (!geo.attributes.position || !geo.attributes.normal || !geo.attributes.uv) return;
    const key = o.material.uuid;
    if (!groups.has(key)) groups.set(key, { mat: o.material, list: [], cast: false, recv: false, order: o.renderOrder });
    const gr = groups.get(key);
    gr.list.push({ geo, m: new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld) });
    gr.cast ||= o.castShadow; gr.recv ||= o.receiveShadow;
    victims.push(o);
  });
  for (const o of victims) o.parent.remove(o);
  const nm = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const gr of groups.values()) {
    let n = 0;
    const parts = gr.list.map(({ geo, m }) => { const g = geo.index ? geo.toNonIndexed() : geo; n += g.attributes.position.count; return { g, m }; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
    const vc = !!gr.mat.vertexColors, Cc = vc ? new Float32Array(n * 3) : null;
    let o = 0;
    for (const { g, m } of parts) {
      nm.getNormalMatrix(m);
      const p = g.attributes.position, nn = g.attributes.normal, uu = g.attributes.uv, cc = g.attributes.color;
      for (let i = 0; i < p.count; i++, o++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m); P[o * 3] = v.x; P[o * 3 + 1] = v.y; P[o * 3 + 2] = v.z;
        v.fromBufferAttribute(nn, i).applyMatrix3(nm).normalize(); N[o * 3] = v.x; N[o * 3 + 1] = v.y; N[o * 3 + 2] = v.z;
        U[o * 2] = uu.getX(i); U[o * 2 + 1] = uu.getY(i);
        if (vc) { Cc[o * 3] = cc ? cc.getX(i) : 1; Cc[o * 3 + 1] = cc ? cc.getY(i) : 1; Cc[o * 3 + 2] = cc ? cc.getZ(i) : 1; }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    if (vc) geo.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
    const mesh = new THREE.Mesh(geo, gr.mat);
    mesh.castShadow = gr.cast; mesh.receiveShadow = gr.recv; mesh.renderOrder = gr.order;
    root.add(mesh);
  }
  return root;
}

// ======================================================================
// Shared world materials
// ======================================================================
let WM = null;
export function wm() {
  if (WM) return WM;
  const m = M();
  WM = {
    lacquer: lam({ color: 0xc8372d }),
    lacquerDark: lam({ color: 0x8e2219 }),
    gold: m.gold,
    goldFlat: lam({ color: 0xf2c14e, emissive: 0x4a3000 }),
    tiles: lam({ map: glazedTexture(172, 52, 40) }),
    tilesDark: lam({ map: glazedTexture(174, 45, 26) }),
    tilesBlue: lam({ map: glazedTexture(212, 55, 42) }),
    under: lam({ color: 0x7a2a1c, side: THREE.BackSide }),
    underWood: lam({ map: planksTexture(14, 50, 26), side: THREE.BackSide }),
    plasterWhite: lam({ map: plasterTexture('#f6efdf'), emissive: 0x1c140c }),
    slate: lam({ map: slateTexture() }),
    timber: lam({ map: planksTexture(22, 40, 22) }),
    brick: lam({ map: brickTexture() }),
    bamboo: lam({ map: bambooTexture(), side: THREE.DoubleSide }),
    lattice: new THREE.MeshBasicMaterial({ map: latticeTexture() }),
    lantern: new THREE.MeshBasicMaterial({ color: 0xff5a3c }),
    lanternGlow: new THREE.MeshBasicMaterial({ color: 0xffd27a }),
    redDoor: lam({ map: planksTexture(4, 62, 38) }),
    white: lam({ color: 0xffffff }),
    window: new THREE.MeshBasicMaterial({ color: 0xffd98a }),
    glass: new THREE.MeshBasicMaterial({ color: 0x9fd8ff }),
    flowers: lam({ vertexColors: true }),
    leafy: lam({ color: 0x4caf50 }),
    soil: lam({ color: 0x6b4a2e }),
  };
  return WM;
}

function paperLantern(r = 0.22, colorMat) {
  const g = new THREE.Group(), w = wm();
  const body = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), colorMat || w.lantern); body.scale.y = 1.15; g.add(body);
  for (const s of [1, -1]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.55, r * 0.25, 10), w.goldFlat); cap.position.y = s * r * 1.12; g.add(cap); }
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.04, r * 1.2, 5), w.goldFlat); tassel.position.y = -r * 1.85; g.add(tassel);
  return g;
}

function flowerBox(len) {
  const g = new THREE.Group(), w = wm();
  const b = box(len, 0.22, 0.28, M().woodDark, 0.6); g.add(b);
  const r = mulberry32(Math.round(len * 100));
  const cols = [0xff4f6d, 0xffd23f, 0xffffff, 0xc77dff];
  const P = [], N = [], U = [], C = [], col = new THREE.Color();
  for (let i = 0; i < Math.round(len * 7); i++) {
    const ig = new THREE.IcosahedronGeometry(0.06 + r() * 0.04, 0);
    ig.translate((r() - 0.5) * (len - 0.1), 0.14 + r() * 0.08, (r() - 0.5) * 0.18);
    col.set(r() < 0.35 ? 0x4caf50 : cols[Math.floor(r() * 4)]);
    const p = ig.attributes.position, n = ig.attributes.normal, u = ig.attributes.uv;
    for (let k = 0; k < p.count; k++) { P.push(p.getX(k), p.getY(k), p.getZ(k)); N.push(n.getX(k), n.getY(k), n.getZ(k)); U.push(u.getX(k), u.getY(k)); C.push(col.r, col.g, col.b); }
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  fg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); fg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.add(new THREE.Mesh(fg, w.flowers));
  return g;
}

// ======================================================================
// Cottage (toon village style: plaster walls, timber frame, slate roof, red door)
// ======================================================================
const COTTAGE_COLS = ['#ffe7a8', '#ffd6b8', '#e3f1ff'];
const SHUTTER_COLS = [0x2f8f6a, 0x2a6fb0, 0xd0543a];
function cottage(variant = 0) {
  const g = new THREE.Group(), m = M(), w = wm();
  const wall = lam({ map: plasterTexture(COTTAGE_COLS[variant % 3]), emissive: 0x140e08 });
  const shutter = lam({ color: SHUTTER_COLS[variant % 3] });
  const W = 5.2, D = 4.2, H = 3.0;
  const plinth = box(W + 0.4, 0.45, D + 0.4, m.stoneFlat, 0.6); plinth.position.y = 0.22; g.add(plinth);
  const body = box(W, H, D, wall, 0.4); body.position.y = 0.45 + H / 2; g.add(body);
  // timber frame
  for (const [x, z] of [[-W / 2, D / 2], [W / 2, D / 2], [-W / 2, -D / 2], [W / 2, -D / 2]]) { const p = box(0.24, H, 0.24, w.timber); p.position.set(x, 0.45 + H / 2, z); g.add(p); }
  for (const y of [0.55, 0.45 + H - 0.08]) {
    for (const s of [1, -1]) { const b = box(W + 0.1, 0.18, 0.12, w.timber); b.position.set(0, y, s * (D / 2 + 0.03)); g.add(b); }
    for (const s of [1, -1]) { const b = box(0.12, 0.18, D + 0.1, w.timber); b.position.set(s * (W / 2 + 0.03), y, 0); g.add(b); }
  }
  // roof (steep slate gable)
  const rh = 2.3, over = 0.45, hd = D / 2 + over, sl = Math.hypot(hd, rh) + 0.1, a = Math.atan2(rh, hd);
  for (const side of [1, -1]) {
    const s = box(W + over * 2 + 0.3, 0.22, sl, w.slate, 0.45);
    s.rotation.x = side * a; s.position.set(0, 0.45 + H + rh / 2 + 0.05, (side * hd) / 2); g.add(s);
  }
  const ridge = box(W + over * 2 + 0.4, 0.22, 0.34, w.timber); ridge.position.y = 0.45 + H + rh + 0.1; g.add(ridge);
  const gable = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, rh)]);
  const gGeo = new THREE.ShapeGeometry(gable);
  const gUV = gGeo.attributes.uv; for (let i = 0; i < gUV.count; i++) gUV.setXY(i, gGeo.attributes.position.getX(i) * 0.4, gGeo.attributes.position.getY(i) * 0.4);
  for (const s of [1, -1]) {
    const e = new THREE.Mesh(gGeo, wall); e.rotation.y = (s * Math.PI) / 2; e.position.set((s * W) / 2, 0.45 + H, 0); g.add(e);
    const beam = box(0.12, 0.14, D * 0.9, w.timber); beam.position.set(s * (W / 2 + 0.02), 0.45 + H + rh * 0.35, 0); g.add(beam);
    const round = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), w.window); round.position.set(s * (W / 2 + 0.03), 0.45 + H + rh * 0.55, 0); round.rotation.y = (s * Math.PI) / 2; g.add(round);
  }
  // chimney
  const ch = box(0.7, 2.2, 0.7, m.stoneFlat, 0.6); ch.position.set(W * 0.28, 0.45 + H + 1.3, -0.6); g.add(ch);
  const chc = box(0.9, 0.18, 0.9, w.timber); chc.position.set(W * 0.28, 0.45 + H + 2.45, -0.6); g.add(chc);
  // door
  const fz = D / 2 + 0.02;
  const frame = box(1.3, 2.25, 0.12, w.timber); frame.position.set(-0.9, 0.45 + 1.1, fz); g.add(frame);
  const door = box(1.0, 2.0, 0.1, w.redDoor, 0.8); door.position.set(-0.9, 0.45 + 1.0, fz + 0.04); g.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), w.goldFlat); knob.position.set(-0.55, 0.45 + 1.0, fz + 0.12); g.add(knob);
  const awn = box(1.6, 0.1, 0.7, w.slate); awn.position.set(-0.9, 0.45 + 2.4, fz + 0.3); awn.rotation.x = 0.3; g.add(awn);
  const step = box(1.4, 0.2, 0.5, m.stoneFlat); step.position.set(-0.9, 0.1, fz + 0.45); g.add(step);
  // windows with shutters + flower boxes
  const win = (x, z, ry) => {
    const grp = new THREE.Group(); grp.position.set(x, 0.45 + 1.65, z); grp.rotation.y = ry;
    const fr = box(1.0, 1.1, 0.1, w.white); grp.add(fr);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.9), w.window); pane.position.z = 0.06; grp.add(pane);
    const mull = box(0.06, 0.9, 0.04, w.white); mull.position.z = 0.08; grp.add(mull);
    const mull2 = box(0.8, 0.06, 0.04, w.white); mull2.position.z = 0.08; grp.add(mull2);
    for (const s of [1, -1]) { const sh = box(0.42, 1.0, 0.06, shutter); sh.position.set(s * 0.74, 0, 0.04); grp.add(sh); }
    const fb = flowerBox(1.0); fb.position.set(0, -0.68, 0.18); grp.add(fb);
    g.add(grp);
  };
  win(1.2, fz, 0); win(-W / 2 - 0.02, 0.2, -Math.PI / 2); win(W / 2 + 0.02, 0.2, Math.PI / 2); win(0.6, -D / 2 - 0.02, Math.PI);
  // wall lantern
  const lp = paperLantern(0.14, w.lanternGlow); lp.position.set(-0.05, 0.45 + 2.0, fz + 0.25); g.add(lp);
  // barrel + crates + bench
  const barrel = cyl(0.32, 0.28, 0.85, 12, M().wood); barrel.position.set(W / 2 + 0.6, 0, D / 2 - 0.2); g.add(barrel);
  const crate = box(0.6, 0.6, 0.6, M().woodLight); crate.position.set(W / 2 + 0.55, 0.3, D / 2 - 1.0); crate.rotation.y = 0.4; g.add(crate);
  return { g, chimney: new THREE.Vector3(W * 0.28, 0.45 + H + 2.6, -0.6) };
}

// ======================================================================
// Pagoda pieces
// ======================================================================
function columnRing(g, half, n, h, y0, mat, skip = () => false) {
  const w = wm(), pts = [];
  for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) {
    const t = -half + (2 * half * i) / n;
    const [x, z] = [[t, half], [half, -t], [-t, -half], [-half, t]][s];
    if (skip(x, z)) continue;
    const c = cyl(0.2, 0.22, h, 12, mat, y0); c.position.x = x; c.position.z = z; g.add(c);
    const capR = cyl(0.27, 0.24, 0.16, 12, w.goldFlat, y0 + h - 0.22); capR.position.x = x; capR.position.z = z; g.add(capR);
    const base = cyl(0.3, 0.34, 0.24, 10, M().stoneFlat, y0); base.position.x = x; base.position.z = z; g.add(base);
    pts.push([x, z]);
  }
  return pts;
}

function beamRing(g, half, y, mat, h = 0.32) {
  for (let s = 0; s < 4; s++) {
    const b = box(half * 2 + 0.5, h, 0.3, mat);
    b.position.y = y; const a = (s * Math.PI) / 2;
    b.position.x = Math.sin(a) * half; b.position.z = Math.cos(a) * half; b.rotation.y = a;
    g.add(b);
    const trim = box(half * 2 + 0.55, 0.07, 0.34, wm().goldFlat); trim.position.copy(b.position); trim.position.y = y - h / 2 + 0.02; trim.rotation.y = a; g.add(trim);
  }
}

// decorative multi-tier pagoda (for distant cliffs)
function pagoda(tiers = 3) {
  const g = new THREE.Group(), w = wm(), m = M();
  const base = box(9, 0.8, 9, m.stoneFlat, 0.5); base.position.y = 0.4; g.add(base);
  let y = 0.8, half = 3.2;
  for (let t = 0; t < tiers; t++) {
    const hh = t === 0 ? 3.2 : 2.2;
    const body = box(half * 2, hh, half * 2, w.plasterWhite, 0.4); body.position.y = y + hh / 2; g.add(body);
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(half * 0.9, hh * 0.55), w.lattice);
      win.position.set(Math.sin(a) * (half + 0.02), y + hh * 0.52, Math.cos(a) * (half + 0.02)); win.rotation.y = a; g.add(win);
    }
    columnRing(g, half + 0.35, 2, hh, y, w.lacquer);
    y += hh;
    const roof = flaredRoof({ ix: half * 0.55, ox: half + 2.0, h: 1.6, lift: 0.75, ridge: 0.1, trim: 0.06 }, w.tiles, w.under, w.goldFlat);
    roof.position.y = y; g.add(roof);
    y += 1.0; half *= 0.74;
  }
  const spire = cyl(0.05, 0.25, 3.2, 8, w.goldFlat, y + 0.4); g.add(spire);
  for (let k = 0; k < 4; k++) { const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3 - k * 0.05, 10, 8), w.goldFlat); ball.position.y = y + 0.8 + k * 0.6; g.add(ball); }
  return g;
}

// ======================================================================
// SDG House panels
// ======================================================================
function housePanelTexture(goal) {
  const W = 512, H = 704, [c, g] = makeCanvas(W, H);
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#fffaf0'); bg.addColorStop(1, '#f3e6c8');
  g.fillStyle = bg; roundRect(g, 0, 0, W, H, 30); g.fill();
  g.fillStyle = goal.color; roundRect(g, 0, 0, W, 210, 30); g.fill(); g.fillRect(0, 150, W, 60);
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(W - 60, 40, 160, 0, TAU); g.fill();
  g.fillStyle = '#ffffff'; g.font = `150px ${TITLE}`; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(String(goal.n), 34, 112);
  drawGoalGlyph(g, goal.n, W - 120, 108, 150);
  g.textAlign = 'center';
  g.fillStyle = goal.color; g.font = `${goal.title.length > 24 ? 36 : 42}px ${TITLE}`;
  let y = wrapText(g, goal.title.toUpperCase(), W / 2, 258, W - 50, 44, 2);
  g.fillStyle = '#2d2a26'; g.font = `600 27px ${FONT}`;
  y = wrapText(g, goal.desc, W / 2, y + 16, W - 60, 35, 4);
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(60, y + 4, W - 120, 3);
  g.fillStyle = goal.color; g.font = `26px ${TITLE}`; g.fillText('YOU CAN HELP', W / 2, y + 36);
  g.fillStyle = '#4a3a2a'; g.font = `500 24px ${FONT}`;
  wrapText(g, goal.action, W / 2, y + 74, W - 60, 31, 4);
  g.lineWidth = 12; g.strokeStyle = goal.color; roundRect(g, 6, 6, W - 12, H - 12, 26); g.stroke();
  return toTexture(c);
}

function globeTexture() {
  const W = 1024, H = 512, [c, g] = makeCanvas(W, H);
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = fbm(x / 90, y / 70) + fbm(x / 30 + 9, y / 30) * 0.25;
    const lat = Math.abs(y / H - 0.5) * 2;
    const i = (y * W + x) * 4;
    if (lat > 0.88) { img.data[i] = 245; img.data[i + 1] = 250; img.data[i + 2] = 255; }
    else if (n > 0.62) { const k = (n - 0.62) * 3; img.data[i] = 90 + k * 60; img.data[i + 1] = 190 - k * 30; img.data[i + 2] = 70; }
    else { const k = n; img.data[i] = 30 + k * 40; img.data[i + 1] = 130 + k * 90; img.data[i + 2] = 220; }
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return toTexture(c);
}

// ======================================================================
// Leaderboard (canvas)
// ======================================================================
export function drawLeaderboard(lb, entries) {
  const { ctx: g, tex, W, H } = lb;
  g.clearRect(0, 0, W, H);
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#173d73'); bg.addColorStop(1, '#0b1f3d');
  g.fillStyle = bg; roundRect(g, 0, 0, W, H, 50); g.fill();
  const glow = g.createRadialGradient(W / 2, 150, 20, W / 2, 150, 520); glow.addColorStop(0, 'rgba(255,214,90,0.35)'); glow.addColorStop(1, 'rgba(255,214,90,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  // rays
  g.save(); g.translate(W / 2, 150); g.globalAlpha = 0.07; g.fillStyle = '#ffffff';
  for (let i = 0; i < 16; i++) { g.rotate(TAU / 16); g.beginPath(); g.moveTo(0, 0); g.lineTo(-40, -700); g.lineTo(40, -700); g.closePath(); g.fill(); }
  g.restore();
  g.lineWidth = 18; g.strokeStyle = '#f2c14e'; roundRect(g, 9, 9, W - 18, H - 18, 44); g.stroke();
  g.lineWidth = 4; g.strokeStyle = 'rgba(242,193,78,0.5)'; roundRect(g, 32, 32, W - 64, H - 64, 30); g.stroke();
  drawIcon(g, 'trophy', W / 2, 135, 150);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const gt = g.createLinearGradient(0, 230, 0, 300); gt.addColorStop(0, '#fff7c2'); gt.addColorStop(1, '#f2a900');
  g.font = `92px ${TITLE}`; g.lineWidth = 14; g.strokeStyle = '#0a1a33'; g.lineJoin = 'round';
  g.strokeText('HALL OF HEROES', W / 2, 268); g.fillStyle = gt; g.fillText('HALL OF HEROES', W / 2, 268);
  g.font = `600 34px ${FONT}`; g.fillStyle = '#bfe0ff'; g.fillText('Today’s top Earth Heroes', W / 2, 330);
  const rows = entries.slice(0, 8);
  if (!rows.length) {
    g.font = `60px ${TITLE}`; g.fillStyle = '#ffffff'; fillRich(g, '{star} Be the first hero! {star}', W / 2, 640);
    g.font = `500 34px ${FONT}`; g.fillStyle = '#bfe0ff'; g.fillText('Finish the quest to claim the top spot', W / 2, 720);
  }
  const tints = [['#ffe680', '#f2a900'], ['#f4f7fa', '#a7b4c0'], ['#ffc48a', '#c0703a']];
  rows.forEach((e, i) => {
    const y = 420 + i * 102, x0 = 64, x1 = W - 64;
    if (i < 3) { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, tints[i][0]); gr.addColorStop(1, tints[i][1]); g.fillStyle = gr; }
    else g.fillStyle = i % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.14)';
    roundRect(g, x0, y - 42, x1 - x0, 84, 42); g.fill();
    if (i < 3) { g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.8)'; g.stroke(); }
    if (i < 3) drawIcon(g, `medal${i + 1}`, x0 + 52, y - 2, 74);
    else { g.fillStyle = 'rgba(255,255,255,0.2)'; g.beginPath(); g.arc(x0 + 52, y, 30, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.font = `38px ${TITLE}`; g.textAlign = 'center'; g.fillText(String(i + 1), x0 + 52, y + 2); }
    g.textAlign = 'left'; g.font = `600 46px ${FONT}`; g.fillStyle = i < 3 ? '#1b2a44' : '#ffffff';
    let name = e.name; while (g.measureText(name).width > 520 && name.length > 3) name = name.slice(0, -2) + '…';
    g.fillText(name, x0 + 104, y + 2);
    g.textAlign = 'right'; g.font = `50px ${TITLE}`; g.fillStyle = i < 3 ? '#1b2a44' : '#ffd23f';
    fillRich(g, `{coin} ${e.score}`, x1 - 30, y + 2);
  });
  g.textAlign = 'center'; g.font = `500 28px ${FONT}`; g.fillStyle = 'rgba(214,236,255,0.8)';
  g.fillText('Collect litter · sort it right · learn the 17 Goals', W / 2, H - 70);
  tex.needsUpdate = true;
}

// ======================================================================
// Build everything
// ======================================================================
export function createWorld(app, forest) {
  const { scene, terrain } = app;
  const m = M(), w = wm();
  const updaters = [];
  const chimneys = [];
  const place = (obj, x, z, rot = 0, y = null) => { obj.position.set(x, y ?? terrain.topAt(x, z), z); obj.rotation.y = rot; scene.add(obj); return obj; };
  const toWorld = (grp, lx, lz) => { const c = Math.cos(grp.rotation.y), s = Math.sin(grp.rotation.y); return [grp.position.x + lx * c + lz * s, grp.position.z - lx * s + lz * c]; };
  const boxCollider = (grp, lx, lz, hw, hd, lrot = 0) => { const [x, z] = toWorld(grp, lx, lz); terrain.addBox(x, z, hw, hd, grp.rotation.y + lrot); };

  // ---------------- HUB ----------------
  const hub = L.hub;
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(hub.r, 72), new THREE.MeshLambertMaterial({ map: plazaTexture() }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(hub.x, 0.045, hub.z); plaza.receiveShadow = true; plaza.renderOrder = 1;
  scene.add(plaza);
  const curb = new THREE.Mesh(new THREE.TorusGeometry(hub.r + 0.05, 0.16, 6, 80), m.stoneFlat);
  curb.rotation.x = -Math.PI / 2; curb.position.set(hub.x, 0.06, hub.z); curb.scale.z = 0.6; curb.receiveShadow = true; scene.add(curb);
  terrain.clearArea(hub.x, hub.z, hub.r + 1.2);

  // Gate (three-bay paifang with glazed tile roofs)
  const gate = new THREE.Group();
  for (const s of [1, -1]) {
    const c1 = cyl(0.3, 0.34, 5.6, 14, w.lacquer); c1.position.x = s * 2.6; gate.add(c1);
    const b1 = box(1.05, 0.8, 1.05, m.stoneFlat, 0.6); b1.position.set(s * 2.6, 0.4, 0); gate.add(b1);
    const c2 = cyl(0.24, 0.28, 4.0, 12, w.lacquer); c2.position.x = s * 4.7; gate.add(c2);
    const b2 = box(0.85, 0.6, 0.85, m.stoneFlat, 0.6); b2.position.set(s * 4.7, 0.3, 0); gate.add(b2);
    const sb = box(2.2, 0.3, 0.32, w.lacquerDark); sb.position.set(s * 3.65, 3.3, 0); gate.add(sb);
    const [spc, spg] = makeCanvas(512, 176);
    spg.fillStyle = s > 0 ? '#2fa84f' : '#2a7de1'; roundRect(spg, 0, 0, 512, 176, 26); spg.fill();
    spg.lineWidth = 10; spg.strokeStyle = '#ffd23f'; roundRect(spg, 8, 8, 496, 160, 20); spg.stroke();
    drawIcon(spg, s > 0 ? 'recycle' : 'goal', 92, 88, 104);
    spg.fillStyle = '#ffffff'; spg.font = `78px ${TITLE}`; spg.textAlign = 'left'; spg.textBaseline = 'middle';
    spg.lineWidth = 10; spg.strokeStyle = 'rgba(0,0,0,0.3)'; spg.lineJoin = 'round';
    spg.strokeText(s > 0 ? 'ACT' : 'LEARN', 168, 92); spg.fillText(s > 0 ? 'ACT' : 'LEARN', 168, 92);
    const spTex = toTexture(spc);
    for (const face of [1, -1]) {
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.55), new THREE.MeshBasicMaterial({ map: spTex }));
      sp.position.set(s * 3.65, 2.95, face * 0.17); if (face < 0) sp.rotation.y = Math.PI; sp.userData.keep = true; gate.add(sp);
    }
    const sr = flaredRoof({ ix: 0.9, iz: 0.15, ox: 1.6, oz: 0.75, h: 0.5, lift: 0.35, ridge: 0.07, trim: 0.04, tipScale: 0.6 }, w.tiles, w.under, w.goldFlat);
    sr.position.set(s * 3.65, 4.0, 0); gate.add(sr);
    terrain.addCircle(L.gate.x + s * 2.6, L.gate.z, 0.6); terrain.addCircle(L.gate.x + s * 4.7, L.gate.z, 0.5);
  }
  const mb = box(6.4, 0.42, 0.42, w.lacquer); mb.position.y = 3.95; gate.add(mb);
  const mt = box(6.6, 0.08, 0.46, w.goldFlat); mt.position.y = 3.72; gate.add(mt);
  const ub = box(6.2, 0.36, 0.38, w.lacquer); ub.position.y = 5.55; gate.add(ub);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.33), new THREE.MeshBasicMaterial({ map: plaqueTexture('SDG QUEST', 'Explore · Learn · Clean · Sort') }));
  plaque.position.set(0, 4.75, 0.23); plaque.userData.keep = true; gate.add(plaque);
  const plaqueB = plaque.clone(); plaqueB.rotation.y = Math.PI; plaqueB.position.z = -0.23; gate.add(plaqueB);
  const groof = flaredRoof({ ix: 2.6, iz: 0.2, ox: 3.6, oz: 1.05, h: 0.75, lift: 0.5, ridge: 0.09, trim: 0.05, tipScale: 0.8 }, w.tiles, w.under, w.goldFlat);
  groof.position.y = 5.75; gate.add(groof);
  for (const s of [1, -1]) {
    const orn = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 6, 12, Math.PI * 1.2), w.goldFlat);
    orn.position.set(s * 2.75, 6.75, 0); orn.rotation.set(0, 0, s > 0 ? 0.2 : Math.PI - 0.2); gate.add(orn);
  }
  const gateLanterns = [];
  for (const s of [1, -1]) {
    const lan = paperLantern(0.3); lan.position.set(s * 1.45, 3.15, 0); lan.userData.keep = true; gate.add(lan); gateLanterns.push(lan);
    const str = box(0.02, 0.4, 0.02, w.goldFlat); str.position.set(s * 1.45, 3.55, 0); gate.add(str);
  }
  place(gate, L.gate.x, L.gate.z, 0, 0);
  mergeStatic(gate);
  updaters.push((t) => gateLanterns.forEach((l, i) => { l.rotation.z = Math.sin(t * 1.3 + i * 2) * 0.06; }));

  // Leaderboard (right side of the hub)
  const lbCanvas = makeCanvas(1024, 1264);
  const lbTex = toTexture(lbCanvas[0]);
  const leaderboard = { canvas: lbCanvas[0], ctx: lbCanvas[1], tex: lbTex, W: 1024, H: 1264 };
  {
    const g = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.95), new THREE.MeshBasicMaterial({ map: lbTex, transparent: true }));
    face.position.set(0, 2.75, 0.12); face.userData.keep = true; g.add(face);
    const back = box(3.45, 4.2, 0.2, w.lacquerDark); back.position.set(0, 2.75, 0); g.add(back);
    for (const s of [1, -1]) {
      const c = cyl(0.17, 0.2, 5.0, 12, w.lacquer); c.position.set(s * 1.9, 0, 0); g.add(c);
      const cap = cyl(0.25, 0.22, 0.16, 12, w.goldFlat, 4.84); cap.position.x = s * 1.9; g.add(cap);
      const base = box(0.6, 0.45, 0.6, m.stoneFlat, 0.6); base.position.set(s * 1.9, 0.22, 0); g.add(base);
      const lan = paperLantern(0.2); lan.position.set(s * 1.9, 4.3, 0.45); g.add(lan);
    }
    const top = box(4.3, 0.3, 0.4, w.lacquer); top.position.y = 5.0; g.add(top);
    const roof = flaredRoof({ ix: 1.8, iz: 0.15, ox: 2.6, oz: 0.85, h: 0.55, lift: 0.4, ridge: 0.08, trim: 0.05, tipScale: 0.7 }, w.tiles, w.under, w.goldFlat);
    roof.position.y = 5.15; g.add(roof);
    const plinth = box(4.6, 0.25, 1.4, m.stoneFlat, 0.6); plinth.position.y = 0.12; g.add(plinth);
    place(g, L.leaderboard.x, L.leaderboard.z, L.leaderboard.rot, 0);
    mergeStatic(g);
    boxCollider(g, 0, 0, 2.3, 0.6);
  }

  // Signpost
  const signTargets = [
    { label: 'SDG TRAIL', icon: 'goal', to: [0, 25], col: '#2a7de1' },
    { label: 'SDG HOUSE', icon: 'house', to: [L.house.x, L.house.z], col: '#c8372d' },
    { label: 'LAKE & BOAT', icon: 'boat', to: [L.dock.x1, L.dock.z], col: '#1f8fd1' },
    { label: 'ARENA PORTAL', icon: 'recycle', to: [L.portal.x, L.portal.z], col: '#2fa84f' },
  ];
  {
    const g = new THREE.Group();
    const post = cyl(0.12, 0.15, 3.9, 8, m.woodDark); g.add(post);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 8), w.lacquer); cap.position.y = 4.05; g.add(cap);
    const base = box(0.7, 0.3, 0.7, m.stoneFlat); base.position.y = 0.15; g.add(base);
    signTargets.forEach((st, i) => {
      const [c, ctx] = makeCanvas(512, 112);
      ctx.fillStyle = '#fff4dc'; roundRect(ctx, 0, 0, 512, 112, 24); ctx.fill();
      ctx.fillStyle = st.col; roundRect(ctx, 6, 6, 500, 100, 20); ctx.fill();
      drawIcon(ctx, st.icon, 62, 56, 72);
      ctx.fillStyle = '#ffffff'; ctx.font = `50px ${TITLE}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineJoin = 'round';
      ctx.strokeText(st.label, 112, 60); ctx.fillText(st.label, 112, 60);
      const tex = toTexture(c);
      const arm = new THREE.Group();
      const shape = new THREE.Shape([new THREE.Vector2(0, -0.22), new THREE.Vector2(1.75, -0.22), new THREE.Vector2(2.05, 0), new THREE.Vector2(1.75, 0.22), new THREE.Vector2(0, 0.22)]);
      const plank = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false }), m.woodDark);
      plank.position.z = -0.04; plank.castShadow = true; arm.add(plank);
      for (const s of [1, -1]) {
        const face = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.39), new THREE.MeshBasicMaterial({ map: tex }));
        face.position.set(0.95, 0, s * 0.045); if (s < 0) { face.rotation.y = Math.PI; } face.userData.keep = true; arm.add(face);
      }
      const [sx, sz] = [L.signpost.x, L.signpost.z];
      const dx = st.to[0] - sx, dz = st.to[1] - sz;
      arm.rotation.y = Math.atan2(-dz, dx);
      arm.position.y = 3.45 - i * 0.62;
      g.add(arm);
    });
    place(g, L.signpost.x, L.signpost.z, 0, 0);
    terrain.addCircle(L.signpost.x, L.signpost.z, 0.4);
  }

  // Arena portal (quick travel to the Recycling Arena)
  const portal = new THREE.Group();
  const portalUniforms = { uTime: timeU, uA: { value: new THREE.Color(0x3ad6b0) }, uB: { value: new THREE.Color(0xffd23f) } };
  {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.26, 12, 48), m.stoneFlat); ring.position.y = 1.95; ring.castShadow = true; portal.add(ring);
    const gring = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.06, 8, 48), w.goldFlat); gring.position.y = 1.95; portal.add(gring);
    {
      const P = [], C = [], col = new THREE.Color(), v3 = new THREE.Vector3();
      for (let i = 0; i < 17; i++) {
        const a = (i / 17) * TAU;
        const og = new THREE.OctahedronGeometry(0.11, 0); og.translate(Math.cos(a) * 1.55, 1.95 + Math.sin(a) * 1.55, 0.27);
        col.set(SDGS[i].color);
        const p = og.attributes.position;
        for (let k = 0; k < p.count; k++) { v3.fromBufferAttribute(p, k); P.push(v3.x, v3.y, v3.z); C.push(col.r, col.g, col.b); }
      }
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      const gems = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ vertexColors: true })); gems.userData.keep = true; portal.add(gems);
    }
    const steps = box(3.6, 0.3, 1.6, m.stoneFlat, 0.6); steps.position.y = 0.15; portal.add(steps);
    for (const s of [1, -1]) { const pl = box(0.6, 0.6, 0.8, m.stoneFlat, 0.6); pl.position.set(s * 1.55, 0.6, 0); portal.add(pl); }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.32, 48), new THREE.ShaderMaterial({
      uniforms: portalUniforms, transparent: true, side: THREE.DoubleSide, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float uTime; uniform vec3 uA; uniform vec3 uB; varying vec2 vUv;
        void main(){ vec2 p = vUv - 0.5; float r = length(p) * 2.0; float a = atan(p.y, p.x);
          float sw = sin(a * 5.0 + r * 12.0 - uTime * 4.0) * 0.5 + 0.5;
          float sw2 = sin(a * 3.0 - r * 8.0 + uTime * 2.5) * 0.5 + 0.5;
          vec3 col = mix(uA, uB, sw * 0.6 + sw2 * 0.2);
          col = mix(col, vec3(1.0), smoothstep(0.35, 0.0, r) * 0.8);
          float alpha = smoothstep(1.0, 0.82, r) * (0.75 + 0.25 * sw);
          gl_FragColor = vec4(col, alpha); }`,
    }));
    disc.position.y = 1.95; disc.renderOrder = 6; disc.userData.keep = true; portal.add(disc);
    portal.userData.disc = disc;
    const [lc, lctx] = makeCanvas(640, 150);
    lctx.fillStyle = 'rgba(12,30,52,0.9)'; roundRect(lctx, 4, 4, 632, 142, 70); lctx.fill();
    lctx.lineWidth = 6; lctx.strokeStyle = '#ffd23f'; roundRect(lctx, 6, 6, 628, 138, 68); lctx.stroke();
    drawIcon(lctx, 'recycle', 80, 75, 96);
    lctx.fillStyle = '#ffffff'; lctx.font = `52px ${TITLE}`; lctx.textAlign = 'left'; lctx.textBaseline = 'middle'; lctx.fillText('RECYCLING ARENA', 140, 58);
    lctx.font = `600 30px ${FONT}`; lctx.fillStyle = '#9dff7a'; lctx.fillText('Step in for quick travel', 142, 106);
    const lbl = new THREE.Sprite(new THREE.SpriteMaterial({ map: toTexture(lc), depthWrite: false }));
    lbl.scale.set(2.6, 0.61, 1); lbl.position.y = 4.05; portal.add(lbl);
    place(portal, L.portal.x, L.portal.z, L.portal.rot, 0);
    for (const s of [1, -1]) { const [x, z] = toWorld(portal, s * 1.55, 0); terrain.addCircle(x, z, 0.5); }
    app.addTarget(disc, { hint: '{recycle} Travel to the Recycling Arena', maxDist: 14, onSelect: () => app.quickTeleport('station') });
    mergeStatic(portal);
  }
  // walking into the portal also travels
  let portalCool = 0;
  const pc = new THREE.Vector3(L.portal.x, 0, L.portal.z);
  updaters.push((t, dt, camPos) => {
    portalCool = Math.max(0, portalCool - dt);
    if (!camPos || app.mode === 'menu' || portalCool > 0) return;
    if (Math.hypot(camPos.x - pc.x, camPos.z - pc.z) < 0.9) { portalCool = 3; sfx.portal?.(); app.quickTeleport('station'); }
  });

  // Hub lanterns posts + planters
  const hubDeco = new THREE.Group();
  [[-5.6, 47.2], [5.6, 47.2], [-6.6, 38.6], [6.8, 45.6]].forEach(([x, z]) => {
    const p = new THREE.Group();
    const post = box(0.32, 2.2, 0.32, m.stoneFlat, 0.6); post.position.y = 1.1; p.add(post);
    const top = box(0.62, 0.62, 0.62, w.lacquer); top.position.y = 2.5; p.add(top);
    const glow = box(0.5, 0.48, 0.66, w.lanternGlow); glow.position.y = 2.5; p.add(glow);
    const glow2 = box(0.66, 0.48, 0.5, w.lanternGlow); glow2.position.y = 2.5; p.add(glow2);
    const roofL = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.45, 4), w.tilesDark); roofL.rotation.y = Math.PI / 4; roofL.position.y = 3.05; p.add(roofL);
    p.position.set(x, 0, z); hubDeco.add(p);
    terrain.addCircle(x, z, 0.35);
  });
  [[-3.2, 49.2], [3.2, 49.2], [-7.2, 40.0], [7.6, 43.6]].forEach(([x, z]) => {
    const pl = cyl(0.75, 0.6, 0.55, 14, m.stoneFlat); pl.position.set(x, 0, z); hubDeco.add(pl);
    const soil = cyl(0.68, 0.68, 0.05, 14, w.soil, 0.5); soil.position.set(x, 0, z); hubDeco.add(soil);
    const fb = flowerBox(1.2); fb.position.set(x, 0.42, z); fb.children[0].visible = false; hubDeco.add(fb);
    const fb2 = flowerBox(1.2); fb2.position.set(x, 0.42, z); fb2.rotation.y = Math.PI / 2; fb2.children[0].visible = false; hubDeco.add(fb2);
    terrain.addCircle(x, z, 0.8);
  });
  const hidden = []; hubDeco.traverse((o) => { if (o.isMesh && !o.visible) hidden.push(o); }); hidden.forEach((o) => o.parent.remove(o));
  scene.add(hubDeco); mergeStatic(hubDeco);

  // ---------------- COTTAGES ----------------
  for (const c of L.cottages) {
    const ct = cottage(c.c);
    place(ct.g, c.x, c.z, c.rot);
    chimneys.push(ct.g.localToWorld(ct.chimney.clone()));
    mergeStatic(ct.g);
    boxCollider(ct.g, 0, 0, 2.9, 2.4);
    boxCollider(ct.g, 3.2, 1.3, 0.55, 0.8);
    terrain.clearArea(c.x, c.z, 4.2);
  }

  // ---------------- STONE ARCH BRIDGE ----------------
  const br = L.bridge;
  const archY = (lz) => br.h * Math.cos(Math.PI * THREE.MathUtils.clamp(lz / br.len, -0.5, 0.5));
  {
    const g = new THREE.Group();
    const half = br.len / 2, ext = half + 0.5;
    const pts = [];
    pts.push(new THREE.Vector2(-ext, -1.3), new THREE.Vector2(-ext, -0.02));
    for (let i = 0; i <= 24; i++) { const z = -half + (i / 24) * br.len; pts.push(new THREE.Vector2(z, archY(z) - 0.02)); }
    pts.push(new THREE.Vector2(ext, -0.02), new THREE.Vector2(ext, -1.3));
    const ro = 2.0, crown = br.h - 0.55;
    for (let i = 0; i <= 20; i++) { const th = (i / 20) * Math.PI; pts.push(new THREE.Vector2(ro * Math.cos(th), -1.3 + (crown + 1.3) * Math.sin(th))); }
    const shape = new THREE.Shape(pts);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: br.w + 0.3, bevelEnabled: false, curveSegments: 1 });
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.45, uv.getY(i) * 0.45);
    geo.rotateY(-Math.PI / 2); geo.translate((br.w + 0.3) / 2, 0, 0);
    const body = new THREE.Mesh(geo, w.brick); body.castShadow = true; body.receiveShadow = true; g.add(body);
    // cobbled deck
    const dpos = [], duv = [], didx = [];
    const N = 30;
    for (let i = 0; i <= N; i++) {
      const z = -half + (i / N) * br.len, y = archY(z) + 0.03;
      dpos.push(-br.w / 2, y, z, br.w / 2, y, z); duv.push(0, z * 0.5, br.w * 0.5, z * 0.5);
      if (i > 0) { const a = (i - 1) * 2; didx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const dgeo = new THREE.BufferGeometry();
    dgeo.setAttribute('position', new THREE.Float32BufferAttribute(dpos, 3)); dgeo.setAttribute('uv', new THREE.Float32BufferAttribute(duv, 2));
    dgeo.setIndex(didx); dgeo.computeVertexNormals();
    if (dgeo.attributes.normal.getY(0) < 0) { const ix = dgeo.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } dgeo.computeVertexNormals(); }
    const deck = new THREE.Mesh(dgeo, m.stoneFlat); deck.receiveShadow = true; g.add(deck);
    // wooden railings
    for (const s of [1, -1]) {
      const x = s * (br.w / 2 - 0.08);
      for (let i = 0; i <= 8; i++) {
        const z = -half + 0.3 + (i / 8) * (br.len - 0.6);
        const p = box(0.12, 0.95, 0.12, m.woodDark); p.position.set(x, archY(z) + 0.47, z); g.add(p);
      }
      for (const hgt of [0.9, 0.5]) {
        const rp = [];
        for (let i = 0; i <= 16; i++) { const z = -half + 0.3 + (i / 16) * (br.len - 0.6); rp.push(new THREE.Vector3(x, archY(z) + hgt, z)); }
        const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp), 32, hgt > 0.7 ? 0.06 : 0.04, 6), m.woodLight);
        rail.castShadow = true; g.add(rail);
      }
      for (const e of [1, -1]) {
        const pil = box(0.42, 1.25, 0.42, w.brick, 0.8); pil.position.set(s * (br.w / 2 + 0.05), 0.62, e * (half + 0.15)); g.add(pil);
        const lan = paperLantern(0.15, w.lanternGlow); lan.position.set(s * (br.w / 2 + 0.05), 1.5, e * (half + 0.15)); g.add(lan);
        const capb = box(0.5, 0.1, 0.5, w.timber); capb.position.set(s * (br.w / 2 + 0.05), 1.27, e * (half + 0.15)); g.add(capb);
      }
    }
    place(g, br.x, br.z, 0, 0);
    mergeStatic(g);
    terrain.addFloorRect(br.x, br.z, br.w / 2 - 0.2, half + 0.25, 0, (lx, lz) => archY(lz));
    for (const s of [1, -1]) for (const e of [1, -1]) terrain.addCircle(br.x + s * (br.w / 2 + 0.05), br.z + e * (half + 0.15), 0.3);
    terrain.clearArea(br.x, br.z, half + 1);
  }

  // ---------------- SDG HOUSE ----------------
  const house = new THREE.Group();
  const housePanels = [];
  const hs = 5.5; // inner half size
  const FY = 0.45; // floor height
  let houseGlobe, houseRing, houseBeam;
  {
    const g = house;
    const ext = new THREE.Group(); // static exterior (merged)
    g.add(ext);
    const plat = box(15, FY, 15, m.stoneFlat, 0.5); plat.position.y = FY / 2; ext.add(plat);
    const stp = box(3.6, 0.22, 0.9, m.stoneFlat, 0.5); stp.position.set(0, 0.11, 7.9); ext.add(stp);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(hs * 2, hs * 2), new THREE.MeshLambertMaterial({ map: planksTexture(26, 52, 44) }));
    floor.geometry.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 4));
    floor.rotation.x = -Math.PI / 2; floor.position.y = FY + 0.01; ext.add(floor);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), new THREE.MeshLambertMaterial({ map: plazaTexture() }));
    rug.rotation.x = -Math.PI / 2; rug.position.y = FY + 0.02; ext.add(rug);
    const WH = 4.0, T = 0.3;
    const wall = (lx, lz, len, ry, hgt = WH, y0 = FY) => { const b = box(len, hgt, T, w.plasterWhite, 0.4); b.position.set(lx, y0 + hgt / 2, lz); b.rotation.y = ry; b.receiveShadow = false; ext.add(b); return b; };
    wall(0, -hs - T / 2, hs * 2 + T * 2, 0);
    wall(-hs - T / 2, 0, hs * 2, Math.PI / 2);
    wall(hs + T / 2, 0, hs * 2, Math.PI / 2);
    const segLen = hs - 1.3;
    wall(-(1.3 + segLen / 2), hs + T / 2, segLen, 0);
    wall(1.3 + segLen / 2, hs + T / 2, segLen, 0);
    wall(0, hs + T / 2, 2.6, 0, 0.8, FY + 3.2);
    // red wainscot band outside
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      const band = box(hs * 2 + 0.7, 0.7, 0.05, w.lacquerDark); band.position.set(Math.sin(a) * (hs + 0.33), FY + 0.35, Math.cos(a) * (hs + 0.33)); band.rotation.y = a;
      if (s === 0) { band.scale.x = 1; }
      ext.add(band);
    }
    // door frame
    for (const s of [1, -1]) { const p = box(0.3, 3.3, 0.5, w.lacquer); p.position.set(s * 1.45, FY + 1.65, hs + 0.15); ext.add(p); }
    const lint = box(3.2, 0.32, 0.5, w.lacquer); lint.position.set(0, FY + 3.3, hs + 0.15); ext.add(lint);
    // windows (lattice) on outer walls
    const winAt = (lx, lz, ry) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), w.lattice); p.position.set(lx, FY + 2.1, lz); p.rotation.y = ry; ext.add(p); };
    for (const x of [-2.8, 2.8]) winAt(x, -hs - T - 0.01, Math.PI);
    for (const z of [-2.8, 2.8]) { winAt(-hs - T - 0.01, z, -Math.PI / 2); winAt(hs + T + 0.01, z, Math.PI / 2); }
    for (const x of [-3.6, 3.6]) winAt(x, hs + T + 0.01, 0);
    // veranda columns + beams
    columnRing(ext, 6.6, 4, 4.3, FY, w.lacquer, (x, z) => z > 6 && Math.abs(x) < 1);
    beamRing(ext, 6.6, FY + 4.3, w.lacquer, 0.36);
    beamRing(ext, hs + T, FY + WH + 0.15, w.lacquerDark, 0.3);
    // ceiling
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(hs * 2, hs * 2), new THREE.MeshBasicMaterial({ color: 0x8a3b26 }));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = FY + WH - 0.02; ext.add(ceil);
    for (let i = -2; i <= 2; i++) { const b = box(hs * 2, 0.2, 0.2, w.lacquerDark); b.position.set(0, FY + WH - 0.12, i * 2.2); ext.add(b); }
    // roofs
    const r1 = flaredRoof({ ix: 4.6, ox: 8.6, h: 2.3, lift: 1.0, ridge: 0.14, trim: 0.09, tipScale: 1.3 }, w.tiles, w.underWood, w.goldFlat);
    r1.position.y = FY + 4.45; ext.add(r1);
    const t2y = FY + 4.45 + 2.3;
    const w2 = box(9.0, 2.4, 9.0, w.plasterWhite, 0.4); w2.position.y = t2y + 1.2; ext.add(w2);
    for (let s = 0; s < 4; s++) { const a = (s * Math.PI) / 2; for (const o of [-2.2, 0, 2.2]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), w.lattice); p.position.set(Math.sin(a) * 4.52 + Math.cos(a) * o, t2y + 1.25, Math.cos(a) * 4.52 - Math.sin(a) * o); p.rotation.y = a; ext.add(p); } }
    columnRing(ext, 4.7, 2, 2.4, t2y, w.lacquer);
    beamRing(ext, 4.7, t2y + 2.4, w.lacquer, 0.3);
    const r2 = flaredRoof({ ix: 1.4, ox: 6.6, h: 2.8, lift: 0.95, ridge: 0.12, trim: 0.08, tipScale: 1.1 }, w.tiles, w.underWood, w.goldFlat);
    r2.position.y = t2y + 2.55; ext.add(r2);
    const topY = t2y + 2.55 + 2.8;
    const spire = cyl(0.06, 0.28, 3.4, 8, w.goldFlat, topY); ext.add(spire);
    for (let k = 0; k < 4; k++) { const ball = new THREE.Mesh(new THREE.SphereGeometry(0.34 - k * 0.06, 12, 10), w.goldFlat); ball.position.y = topY + 0.5 + k * 0.7; ext.add(ball); }
    // sign above the door
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.0), new THREE.MeshBasicMaterial({ map: plaqueTexture('SDG HOUSE', 'All 17 Global Goals inside', { h: 340 }) }));
    sign.position.set(0, FY + 3.85, hs + 0.42); sign.userData.keep = true; g.add(sign);
    // entrance lanterns & corner bells
    for (const s of [1, -1]) {
      const lp = new THREE.Group();
      const post = box(0.3, 1.6, 0.3, m.stoneFlat, 0.6); post.position.y = 0.8; lp.add(post);
      const head = box(0.55, 0.5, 0.55, w.lacquer); head.position.y = 1.85; lp.add(head);
      const gl = box(0.45, 0.4, 0.6, w.lanternGlow); gl.position.y = 1.85; lp.add(gl);
      const rf = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.4, 4), w.tilesDark); rf.rotation.y = Math.PI / 4; rf.position.y = 2.3; lp.add(rf);
      lp.position.set(s * 2.4, 0, 8.4); ext.add(lp);
      const lan = paperLantern(0.28); lan.position.set(s * 4.4, FY + 3.7, 6.6); ext.add(lan);
    }
    // interior: lanterns, globe exhibit
    for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { const lan = paperLantern(0.26); lan.position.set(x, FY + 3.3, z); ext.add(lan); const str = box(0.02, 0.5, 0.02, w.goldFlat); str.position.set(x, FY + 3.75, z); ext.add(str); }
    const ped = cyl(0.75, 0.9, 0.9, 20, m.stoneFlat, FY); ext.add(ped);
    const pedTop = cyl(0.82, 0.82, 0.1, 20, w.goldFlat, FY + 0.9); ext.add(pedTop);
    houseGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 20), new THREE.MeshBasicMaterial({ map: globeTexture() }));
    houseGlobe.position.y = FY + 1.85; g.add(houseGlobe);
    houseRing = new THREE.Group(); houseRing.position.y = FY + 1.85; houseRing.rotation.x = 0.35; g.add(houseRing);
    {
      const P = [], C = [], col = new THREE.Color(), v3 = new THREE.Vector3();
      for (let i = 0; i < 17; i++) {
        const a = (i / 17) * TAU;
        const bg = new THREE.BoxGeometry(0.3, 0.1, 0.14).toNonIndexed();
        bg.rotateY(-a + Math.PI / 2); bg.translate(Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05);
        col.set(SDGS[i].color);
        const p = bg.attributes.position;
        for (let k = 0; k < p.count; k++) { v3.fromBufferAttribute(p, k); P.push(v3.x, v3.y, v3.z); C.push(col.r, col.g, col.b); }
      }
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      houseRing.add(new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ vertexColors: true })));
    }
    houseBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, WH - 1.0, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    houseBeam.position.y = FY + 1.0 + (WH - 1.0) / 2; g.add(houseBeam);

    // the 17 goal panels
    const slots = [];
    [4, 2, 0, -2, -4].forEach((z) => slots.push({ x: -hs + 0.02, z, ry: Math.PI / 2 }));
    [-4, -2, 0, 2, 4].forEach((x) => slots.push({ x, z: -hs + 0.02, ry: 0 }));
    [-4, -2, 0, 2, 4].forEach((z) => slots.push({ x: hs - 0.02, z, ry: -Math.PI / 2 }));
    slots.push({ x: 3.4, z: hs - 0.02, ry: Math.PI }, { x: -3.4, z: hs - 0.02, ry: Math.PI });
    const frameGeo = new THREE.BoxGeometry(1.92, 2.6, 0.06);
    SDGS.forEach((goal, i) => {
      const s = slots[i];
      const grp = new THREE.Group(); grp.position.set(s.x, FY + 2.15, s.z); grp.rotation.y = s.ry;
      const fr = new THREE.Mesh(frameGeo, w.lacquerDark); fr.position.set(s.x, FY + 2.15, s.z); fr.rotation.y = s.ry; fr.translateZ(0.02); ext.add(fr);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.4), new THREE.MeshBasicMaterial({ map: housePanelTexture(goal) }));
      panel.position.z = 0.06; grp.add(panel);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.8), new THREE.MeshBasicMaterial({ color: goal.color, transparent: true, opacity: 0, depthWrite: false }));
      glow.position.z = 0.0; grp.add(glow);
      g.add(grp);
      const hp = { goal, grp, panel, glow, pulse: 0 };
      housePanels.push(hp);
      app.addTarget(panel, { hint: `{sound} Goal ${goal.n}: ${goal.title}`, maxDist: 8, onSelect: () => { app.boards.learnGoal?.(goal.n); hp.pulse = 1; } });
    });
    place(g, L.house.x, L.house.z, L.house.rot, 0);
    mergeStatic(ext);
    // colliders (walls with a door gap, columns, exhibit)
    boxCollider(g, 0, -hs - T / 2, hs + 0.4, 0.25);
    boxCollider(g, -hs - T / 2, 0, 0.25, hs + 0.4);
    boxCollider(g, hs + T / 2, 0, 0.25, hs + 0.4);
    boxCollider(g, -(1.3 + segLen / 2), hs + T / 2, segLen / 2 + 0.05, 0.25);
    boxCollider(g, 1.3 + segLen / 2, hs + T / 2, segLen / 2 + 0.05, 0.25);
    const [px, pz] = toWorld(g, 0, 0); terrain.addCircle(px, pz, 1.0);
    for (let s = 0; s < 4; s++) for (let i = 0; i < 4; i++) {
      const t = -6.6 + (2 * 6.6 * i) / 4;
      const [x, z] = [[t, 6.6], [6.6, -t], [-t, -6.6], [-6.6, t]][s];
      if (z > 6 && Math.abs(x) < 1) continue;
      const [wx, wz] = toWorld(g, x, z); terrain.addCircle(wx, wz, 0.28);
    }
    terrain.addFloorRect(L.house.x, L.house.z, 7.5, 7.5, L.house.rot, FY);
    const [sx, sz] = toWorld(g, 0, 7.9); terrain.addFloorRect(sx, sz, 1.8, 0.45, L.house.rot, 0.22);
    terrain.clearArea(L.house.x, L.house.z, 10);
  }

  // ---------------- SAMPAN BOAT (rideable) ----------------
  const boat = buildSampan();
  scene.add(boat.g);
  const lake = L.lake;
  const rideR = { x: lake.rx - 3.3, z: lake.rz - 3.8 };
  const restEnd = new THREE.Vector3(L.dock.x1 + 1.25, 0, L.dock.z);
  const a0 = Math.atan2((restEnd.z - lake.z) / rideR.z, (restEnd.x - lake.x) / rideR.x);
  const ridePos = (a, out = new THREE.Vector3()) => out.set(lake.x + Math.cos(a) * rideR.x, WATER_Y, lake.z + Math.sin(a) * rideR.z);
  const rideHeading = (a) => { const dx = -Math.sin(a) * rideR.x, dz = Math.cos(a) * rideR.z; return Math.atan2(dx, dz); };
  const lakeSpots = [0.27, 0.52, 0.76].map((f) => {
    const a = a0 + f * TAU, p = ridePos(a);
    const inward = new THREE.Vector3(lake.x - p.x, 0, lake.z - p.z).normalize().multiplyScalar(1.5);
    return p.add(inward).setY(WATER_Y + 0.02);
  });
  const ride = { active: false, t: 0, dur: 36, a: a0, done: 0, boatPos: ridePos(a0), heading: rideHeading(a0) };
  boat.g.position.copy(ride.boatPos); boat.g.rotation.y = ride.heading;
  const boatHit = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 5.0), new THREE.MeshBasicMaterial({ visible: false }));
  boatHit.position.y = 0.6; boat.g.add(boatHit);
  app.addTarget(boatHit, { hint: '{boat} Ride the boat around the lake', maxDist: 14, enabled: () => !ride.active, onSelect: () => startRide() });
  const vtmp = new THREE.Vector3(), vtmp2 = new THREE.Vector3();
  const seatLocal = new THREE.Vector3(0, -0.28, 0.95);
  function startRide() {
    if (ride.active || app.mode === 'menu') return;
    const input = app.input;
    input.doFade(() => {
      ride.active = true; ride.t = 0; input.riding = true;
      boat.g.updateMatrixWorld(true);
      const seat = boat.g.localToWorld(vtmp.copy(seatLocal));
      const h = app.camera.getWorldPosition(vtmp2);
      app.player.position.x += seat.x - h.x; app.player.position.z += seat.z - h.z; app.player.position.y = seat.y;
      sfx.splash?.();
    });
    app.guide.say('All aboard! {boat} Grab the floating litter as we sail past it. Clean water is SDG 6 and SDG 14.', 7);
    app.store.boatRides = (app.store.boatRides || 0) + 1;
  }
  function endRide(silent) {
    if (!ride.active) return;
    ride.active = false; app.input.riding = false;
    ride.t = 0; ride.a = a0; ridePos(a0, ride.boatPos); ride.heading = rideHeading(a0);
    boat.g.position.copy(ride.boatPos); boat.g.rotation.y = ride.heading;
    if (!silent) {
      app.input.teleportTo(L.dock.x1 - 0.9, L.dock.z);
      app.store.addCoins(5);
      app.fx.coinBurst(restEnd.clone().setY(0.8), 3);
      app.hud.toast('{boat} Boat ride complete  +5', '#1f8fd1');
    }
  }
  updaters.push((t, dt) => {
    const bob = Math.sin(t * 1.3) * 0.04;
    if (ride.active) {
      ride.t += dt;
      const k = Math.min(1, ride.t / ride.dur);
      const e = k < 0.08 ? (k / 0.08) ** 2 * 0.04 : k > 0.92 ? 1 - ((1 - k) / 0.08) ** 2 * 0.04 : 0.04 + (k - 0.08) / 0.84 * 0.92;
      const a = a0 + e * TAU;
      const prev = vtmp.copy(boat.g.position);
      ridePos(a, boat.g.position);
      boat.g.rotation.y = rideHeading(a);
      app.player.position.x += boat.g.position.x - prev.x;
      app.player.position.z += boat.g.position.z - prev.z;
      boat.oar.rotation.y = Math.sin(t * 2.2) * 0.45;
      if (ride.t >= ride.dur) endRide(false);
    } else boat.oar.rotation.y = Math.sin(t * 0.6) * 0.1;
    boat.g.position.y = WATER_Y + 0.12 + bob;
    boat.g.rotation.z = Math.sin(t * 1.1) * 0.035;
    boat.lantern.rotation.z = Math.sin(t * 1.7) * 0.12;
    boat.flag.rotation.y = Math.sin(t * 3) * 0.25;
  });

  // ---------------- POND: lily pads, lotus flowers, pavilion ----------------
  {
    const rr = mulberry32(31);
    const padGeo = new THREE.CircleGeometry(0.42, 18, 0.35, Math.PI * 2 - 0.7); padGeo.rotateX(-Math.PI / 2);
    const padMat = lam({ color: 0x4fb83a, side: THREE.DoubleSide });
    const pads = [];
    for (let k = 0; k < 400 && pads.length < 26; k++) {
      const x = L.pond.x + (rr() - 0.5) * L.pond.rx * 2, z = L.pond.z + (rr() - 0.5) * L.pond.rz * 2;
      if (pondSDF(x, z) > -0.22 || pads.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.9)) continue;
      pads.push([x, z, 0.7 + rr() * 0.6, rr() * TAU]);
    }
    const im = new THREE.InstancedMesh(padGeo, padMat, pads.length);
    const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), pv = new THREE.Vector3();
    pads.forEach(([x, z, s, a], i) => { q.setFromAxisAngle(up, a); mm.compose(pv.set(x, WATER_Y + 0.03, z), q, sc.set(s, 1, s)); im.setMatrixAt(i, mm); });
    im.renderOrder = 3; scene.add(im);
    const lotus = new THREE.Group();
    const petalGeo = new THREE.SphereGeometry(0.12, 8, 6); petalGeo.scale(0.55, 1, 0.3); petalGeo.translate(0, 0.1, 0);
    const petalMat = lam({ color: 0xff8fbf, emissive: 0x3a0a20 }), petalIn = lam({ color: 0xffd1e6 }), coreMat = lam({ color: 0xffd23f, emissive: 0x3a2a00 });
    pads.filter((_, i) => i % 3 === 0).forEach(([x, z, s]) => {
      const f = new THREE.Group();
      for (let k = 0; k < 8; k++) { const p = new THREE.Mesh(petalGeo, k % 2 ? petalIn : petalMat); p.rotation.set(0.55, (k / 8) * TAU, 0, 'YXZ'); f.add(p); }
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), coreMat); core.position.y = 0.08; f.add(core);
      f.position.set(x + 0.08, WATER_Y + 0.05, z); f.scale.setScalar(s * 1.1); lotus.add(f);
    });
    scene.add(lotus); mergeStatic(lotus);
    // little pavilion on the west bank
    const pv2 = new THREE.Group();
    const base = cyl(2.6, 2.8, 0.35, 8, m.stoneFlat); pv2.add(base);
    columnRing(pv2, 1.9, 1, 2.6, 0.35, w.lacquer);
    beamRing(pv2, 1.9, 2.95, w.lacquer, 0.26);
    const pr = flaredRoof({ ix: 0.35, ox: 2.9, h: 1.5, lift: 0.7, ridge: 0.1, trim: 0.06, tipScale: 0.9 }, w.tiles, w.underWood, w.goldFlat);
    pr.position.y = 3.08; pv2.add(pr);
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), w.goldFlat); fin.position.y = 4.85; pv2.add(fin);
    for (const s of [1, -1]) { const bench = box(2.2, 0.12, 0.45, m.woodLight); bench.position.set(0, 0.8, s * 1.2); pv2.add(bench); for (const e of [1, -1]) { const leg = box(0.1, 0.45, 0.4, m.woodDark); leg.position.set(e * 0.9, 0.57, s * 1.2); pv2.add(leg); } }
    const lan = paperLantern(0.22); lan.position.y = 2.45; pv2.add(lan);
    const px = L.pond.x - L.pond.rx - 2.6, pz = L.pond.z + 1;
    place(pv2, px, pz, 0.4, 0);
    mergeStatic(pv2);
    for (let s = 0; s < 4; s++) for (const t of [-1.9, 1.9]) {
      const [lx, lz] = [[t, 1.9], [1.9, -t], [-t, -1.9], [-1.9, t]][s];
      const [cx2, cz2] = toWorld(pv2, lx, lz); terrain.addCircle(cx2, cz2, 0.25);
    }
    terrain.addFloorRect(px, pz, 2.3, 2.3, 0.4, 0.35);
    terrain.clearArea(px, pz, 3.4);
  }

  // ---------------- DISTANT CLIFF PILLARS (with waterfalls & a pagoda) ----------------
  createPillars(scene, forest);

  return {
    leaderboard, chimneys, lakeSpots, boat, ride, housePanels, endRide,
    house: { x: L.house.x, z: L.house.z, rot: L.house.rot, hs },
    insideHouse(p) {
      const dx = p.x - L.house.x, dz = p.z - L.house.z, c = Math.cos(L.house.rot), s = Math.sin(L.house.rot);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      return Math.abs(lx) < hs - 0.2 && Math.abs(lz) < hs - 0.2;
    },
    update(t, dt, camPos) {
      for (const u of updaters) u(t, dt, camPos);
      houseGlobe.rotation.y = t * 0.35;
      houseRing.rotation.y = -t * 0.5;
      houseBeam.material.opacity = 0.1 + Math.sin(t * 1.5) * 0.03;
      for (const hp of housePanels) {
        hp.pulse = Math.max(0, hp.pulse - dt * 0.9);
        hp.glow.material.opacity = (app.store.goals.has(hp.goal.n) ? 0.35 : 0) + hp.pulse * 0.5;
        hp.glow.visible = hp.glow.material.opacity > 0.01;
      }
    },
  };
}

// ======================================================================
// Sampan
// ======================================================================
function buildSampan() {
  const g = new THREE.Group(), m = M(), w = wm();
  const Lh = 4.8, NS = 24, NA = 12;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= NS; i++) {
    const t = -1 + (2 * i) / NS, z = (t * Lh) / 2;
    const hw = Math.max(0.05, 0.98 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.2)), 0.6));
    const d = 0.55 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 3)), 0.5) + 0.06;
    const y0 = 0.42 * Math.pow(Math.abs(t), 2.6) + 0.12;
    for (let j = 0; j <= NA; j++) {
      const ph = (j / NA) * Math.PI;
      pos.push(-hw * Math.cos(ph), y0 - d * Math.sin(ph), z);
      uv.push(z * 0.6, j / NA * 1.6);
    }
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NA; j++) {
    const a = i * (NA + 1) + j, b = a + 1, c = a + NA + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  hg.setIndex(idx); hg.computeVertexNormals();
  const hullMat = lam({ map: planksTexture(22, 58, 40), side: THREE.DoubleSide });
  const hull = new THREE.Mesh(hg, hullMat); hull.castShadow = true; g.add(hull);
  const stripe = new THREE.Mesh(hg, lam({ color: 0xc8372d, side: THREE.DoubleSide })); stripe.scale.set(1.012, 0.25, 1.0); stripe.position.y = 0.06; g.add(stripe);
  // gunwales
  for (const s of [1, -1]) {
    const rp = [];
    for (let i = 0; i <= NS; i++) {
      const t = -1 + (2 * i) / NS, z = (t * Lh) / 2;
      const hw = Math.max(0.05, 0.98 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.2)), 0.6));
      rp.push(new THREE.Vector3(s * hw, 0.42 * Math.pow(Math.abs(t), 2.6) + 0.12, z));
    }
    const gw = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp), 48, 0.05, 6), m.woodDark); g.add(gw);
  }
  // floor + seats
  const fl = box(1.2, 0.06, 3.4, m.woodLight, 1.2); fl.position.y = -0.3; g.add(fl);
  for (const z of [1.55, -1.6]) { const st = box(1.55, 0.08, 0.38, m.woodLight); st.position.set(0, 0.02, z); g.add(st); }
  // canopy (bamboo mat arch)
  const canGeo = new THREE.CylinderGeometry(0.88, 0.88, 1.9, 20, 1, true, Math.PI / 2, Math.PI); canGeo.rotateX(Math.PI / 2);
  const can = new THREE.Mesh(canGeo, w.bamboo);
  can.position.set(0, 0.42, -0.35); can.castShadow = true; g.add(can);
  for (const z of [0.6, -1.3]) { const rib = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.04, 6, 20, Math.PI), m.woodDark); rib.position.set(0, 0.42, z); g.add(rib); }
  // stern lantern on a pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.7, 6), m.woodDark); pole.position.set(0.35, 1.0, -2.1); g.add(pole);
  const arm = box(0.5, 0.04, 0.04, m.woodDark); arm.position.set(0.12, 1.82, -2.1); g.add(arm);
  const lantern = paperLantern(0.16); lantern.position.set(-0.08, 1.55, -2.1); lantern.userData.keep = true; g.add(lantern);
  // bow pennant (SDG colours)
  const fpole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.2, 6), m.woodDark); fpole.position.set(0, 1.1, 2.25); g.add(fpole);
  const [fc, fg] = makeCanvas(256, 64);
  for (let i = 0; i < 17; i++) { fg.fillStyle = SDGS[i].color; fg.fillRect((i * 256) / 17, 0, 256 / 17 + 1, 64); }
  const flag = new THREE.Group(); flag.position.set(0, 1.55, 2.25); flag.userData.keep = true;
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.24), new THREE.MeshBasicMaterial({ map: toTexture(fc), side: THREE.DoubleSide })); fm.position.z = -0.35; fm.rotation.y = Math.PI / 2; flag.add(fm);
  g.add(flag);
  // stern oar (yuloh)
  const oar = new THREE.Group(); oar.position.set(0, 0.5, -2.4); oar.userData.keep = true;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 6), m.woodLight); shaft.rotation.x = -1.05; shaft.position.set(0, -0.45, -1.0); oar.add(shaft);
  const blade = box(0.06, 0.25, 0.7, m.woodLight); blade.rotation.x = -1.05 + Math.PI / 2; blade.position.set(0, -1.05, -2.0); oar.add(blade);
  g.add(oar);
  // a little crate & basket
  const crate = box(0.4, 0.3, 0.4, m.wood); crate.position.set(0.25, -0.12, -1.0); g.add(crate);
  mergeStatic(g);
  return { g, oar, lantern, flag };
}

// ======================================================================
// Distant pillars
// ======================================================================
function createPillars(scene, forest) {
  const clean = makeWaterMaterial(true), foam = makeFoamMaterial();
  const defs = [
    { a: 4.62, d: 228, y: 24, r: 11, falls: true, pagoda: true },
    { a: 4.2, d: 262, y: 42, r: 7, falls: true },
    { a: 5.08, d: 250, y: 6, r: 8.5 },
    { a: 3.72, d: 290, y: 30, r: 8, falls: true },
    { a: 5.6, d: 280, y: 48, r: 6.5 },
    { a: 0.55, d: 275, y: 28, r: 9, falls: true },
    { a: 1.95, d: 300, y: 38, r: 8 },
    { a: 2.75, d: 255, y: 16, r: 10, falls: true, pagoda: true },
  ];
  const r = mulberry32(4242);
  defs.forEach((d, idx) => {
    const cell = 2, n = Math.ceil((d.r * 2.4) / cell) | 0;
    const x0 = (-n * cell) / 2, z0 = (-n * cell) / 2;
    const cells = new Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell;
      const nn = fbm(x * 0.2 + idx * 5, z * 0.2 - idx);
      if (Math.hypot(x, z) > d.r * (0.85 + (nn - 0.5) * 0.5)) { cells[j * n + i] = null; continue; }
      if (d.falls && Math.abs(x) < 1.2 && z > (d.pagoda ? 2 : 0)) { cells[j * n + i] = { t: 3, h: -1.2 }; continue; }
      cells[j * n + i] = { t: nn > 0.6 && !d.pagoda ? 2 : 1, h: 0 };
    }
    const geo = buildIslandGeometry({ nx: n, nz: n, x0, z0, cell, cells, baseDepth: 34 + d.r * 2.2, depthScale: 2.4, depthNoise: 9, seed: idx * 7 + 3 });
    const grp = islandMeshes(geo, { waterMat: clean, foamMat: foam, shadows: false });
    const ox = Math.cos(d.a) * d.d, oz = Math.sin(d.a) * d.d;
    grp.position.set(ox, d.y, oz);
    grp.rotation.y = Math.atan2(-ox, -oz);
    scene.add(grp);
    const c = Math.cos(grp.rotation.y), s = Math.sin(grp.rotation.y);
    const W = (lx, lz) => [ox + lx * c + lz * s, oz - lx * s + lz * c];
    for (const f of geo.falls) {
      const [fx, fz] = W(f.x, f.z);
      const nx = f.nx * c + f.nz * s, nz = -f.nx * s + f.nz * c;
      createWaterfall(scene, { x: fx, z: fz, nx, nz, w: f.w, yTop: d.y + WATER_Y, drop: 34 + d.r * 2.2 + 10 });
    }
    if (d.pagoda) {
      const pg = pagoda(idx === 0 ? 4 : 3);
      const [px, pz] = W(0, -2.5);
      pg.position.set(px, d.y, pz); pg.rotation.y = grp.rotation.y; pg.scale.setScalar(idx === 0 ? 1.05 : 0.8);
      scene.add(pg); mergeStatic(pg);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const cc = cells[j * n + i];
      if (!cc || cc.t !== 1 || r() > 0.55) continue;
      const lx = x0 + (i + 0.5) * cell + (r() - 0.5), lz = z0 + (j + 0.5) * cell + (r() - 0.5);
      if (d.pagoda && Math.hypot(lx, lz + 2.5) < 6.5) continue;
      const [tx, tz] = W(lx, lz);
      forest.add(r() < 0.55 ? 'pine' : 'round', tx, d.y, tz, 0.9 + r() * 0.6);
    }
  });
}
