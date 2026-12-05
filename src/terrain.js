// Floating island terrain: chunky grass blocks, stone cliffs, rocky underside, lake + waterfall edge.
import * as THREE from 'three';
import { fbm, mulberry32, smooth } from './utils.js?v=202612051148';
import { materials, pathTexture } from './textures.js?v=202612051148';
import { L } from './layout.js?v=202612051148';

export const CELL = 2;
export const WATER_Y = -0.35;
const NONE = null;

// ---------- shared water materials ----------
export const waterUniforms = { uTime: { value: 0 }, uDirty: { value: 1 } };

export function makeWaterMaterial(clean = false) {
  const m = new THREE.MeshStandardMaterial({ color: 0x2a9fd0, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.9 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = waterUniforms.uTime;
    s.uniforms.uDirty = clean ? { value: 0 } : waterUniforms.uDirty;
    s.vertexShader = 'uniform float uTime;\nvarying vec3 vWPos;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 wp0 = (modelMatrix * vec4(transformed, 1.0)).xyz;
      transformed.y += sin(wp0.x * 0.8 + uTime * 1.4) * 0.025 + cos(wp0.z * 0.6 + uTime * 1.1) * 0.025;
      vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    s.fragmentShader = 'uniform float uTime;\nuniform float uDirty;\nvarying vec3 vWPos;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float w1 = sin(vWPos.x * 0.9 + uTime * 1.3) * sin(vWPos.z * 0.7 - uTime * 1.1);
      float w2 = sin((vWPos.x + vWPos.z) * 1.7 - uTime * 2.0);
      float w3 = sin(vWPos.x * 2.3 - vWPos.z * 1.9 + uTime * 2.6);
      float c = w1 * 0.5 + 0.5 + w2 * 0.25 + w3 * 0.12;
      vec3 deep = vec3(0.03, 0.33, 0.62);
      vec3 shallow = vec3(0.16, 0.62, 0.78);
      vec3 clean = mix(deep, shallow, smoothstep(0.2, 1.2, c));
      vec3 dirty = vec3(0.20, 0.27, 0.12);
      diffuseColor.rgb = mix(clean, dirty, uDirty * 0.7);
      diffuseColor.rgb += vec3(0.9, 0.97, 1.0) * smoothstep(1.05, 1.25, c) * 0.55 * (1.0 - uDirty * 0.8);`);
  };
  return m;
}

export function makeFoamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: waterUniforms.uTime },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime;
      void main(){
        float edge = 1.0 - vUv.y;
        float band = smoothstep(0.0, 0.25, edge) * edge;
        float wave = 0.5 + 0.5 * sin(vUv.x * 5.0 + uTime * 1.8 - vUv.y * 9.0);
        float a = band * (0.35 + 0.65 * wave) * 0.85;
        gl_FragColor = vec4(1.0, 1.0, 1.0, a);
      }`,
  });
}

// ---------- generic island geometry builder ----------
class Buf {
  constructor() { this.p = []; this.uv = []; this.c = []; }
  quad(a, b, c, d, ua, ub, uc, ud, ca, cb, cc, cd) {
    for (const [p, u, col] of [[a, ua, ca], [b, ub, cb], [c, uc, cc], [a, ua, ca], [c, uc, cc], [d, ud, cd]]) {
      this.p.push(p[0], p[1], p[2]); this.uv.push(u[0], u[1]); this.c.push(col[0], col[1], col[2]);
    }
  }
  geometry() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    return g;
  }
}

/**
 * cells: array nx*nz of null | {t: 1 grass | 2 stone top | 3 water, h: top height}
 */
export function buildIslandGeometry({ nx, nz, x0, z0, cell = CELL, cells, baseDepth = 4, depthScale = 0.9, depthNoise = 6, seed = 0, waterY = WATER_Y }) {
  const at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz) ? NONE : cells[j * nx + i];
  // distance (in cells) to the island edge
  const dist = new Float32Array(nx * nz).fill(1e9);
  const q = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (!at(i, j)) { dist[j * nx + i] = 0; continue; }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!at(i + di, j + dj)) { dist[j * nx + i] = 1; q.push(j * nx + i); break; }
  }
  for (let k = 0; k < q.length; k++) {
    const id = q[k], i = id % nx, j = (id / nx) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) continue;
      const nid = nj * nx + ni;
      if (dist[nid] > dist[id] + 1) { dist[nid] = dist[id] + 1; q.push(nid); }
    }
  }
  const cd = new Float32Array((nx + 1) * (nz + 1));
  for (let cj = 0; cj <= nz; cj++) for (let ci = 0; ci <= nx; ci++) {
    let s = 0;
    for (const [di, dj] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
      const i = ci + di, j = cj + dj;
      s += (i < 0 || j < 0 || i >= nx || j >= nz) ? 0 : dist[j * nx + i];
    }
    const avg = s / 4;
    const x = x0 + ci * cell, z = z0 + cj * cell;
    const d = baseDepth + Math.pow(avg * cell, 1.12) * depthScale + fbm(x * 0.09 + seed, z * 0.09 - seed) * depthNoise;
    cd[cj * (nx + 1) + ci] = Math.round(d / 1.2) * 1.2;
  }
  const depth = (ci, cj) => cd[cj * (nx + 1) + ci];
  const cx = (ci) => x0 + ci * cell, cz = (cj) => z0 + cj * cell;

  const grass = new Buf(), stone = new Buf(), water = new Buf(), foam = new Buf(), fringe = new Buf();
  const falls = [];
  const wallCol = (y) => { const k = 1 - Math.min(1, Math.max(0, -y / 38)) * 0.62; return [k * 0.98, k, k * 1.04]; };

  const sides = [
    { di: 1, dj: 0, e: [[1, 0], [1, 1]], n: [1, 0] },
    { di: -1, dj: 0, e: [[0, 1], [0, 0]], n: [-1, 0] },
    { di: 0, dj: 1, e: [[1, 1], [0, 1]], n: [0, 1] },
    { di: 0, dj: -1, e: [[0, 0], [1, 0]], n: [0, -1] },
  ];

  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const c = at(i, j);
    if (!c) continue;
    const xa = cx(i), xb = cx(i + 1), za = cz(j), zb = cz(j + 1), y = c.h;
    const A = [xa, y, za], B = [xa, y, zb], C = [xb, y, zb], D = [xb, y, za];
    if (c.t === 1) {
      const col = (x, z) => { const v = 0.86 + (fbm(x * 0.07 + 3, z * 0.07) - 0.5) * 0.55; return [v * 1.02, v, v * 0.86]; };
      grass.quad(A, B, C, D, [xa / 6, za / 6], [xa / 6, zb / 6], [xb / 6, zb / 6], [xb / 6, za / 6],
        col(xa, za), col(xa, zb), col(xb, zb), col(xb, za));
    } else if (c.t === 2) {
      const k = [1.08, 1.08, 1.1];
      stone.quad(A, B, C, D, [xa / 4, za / 4], [xa / 4, zb / 4], [xb / 4, zb / 4], [xb / 4, za / 4], k, k, k, k);
    } else if (c.t === 3) {
      const k = [0.95, 0.85, 0.62];
      stone.quad(A, B, C, D, [xa / 4, za / 4], [xa / 4, zb / 4], [xb / 4, zb / 4], [xb / 4, za / 4], k, k, k, k);
      const wy = waterY;
      water.quad([xa, wy, za], [xa, wy, zb], [xb, wy, zb], [xb, wy, za], [0, 0], [0, 1], [1, 1], [1, 0], k, k, k, k);
    }
    // underside (facing down)
    {
      const a = [xa, -depth(i, j), za], b = [xa, -depth(i, j + 1), zb], cc = [xb, -depth(i + 1, j + 1), zb], d = [xb, -depth(i + 1, j), za];
      const col = (p) => { const k = 0.78 - Math.min(1, -p[1] / 60) * 0.28; return [k * 0.92, k * 0.97, k * 1.1]; };
      // pick a texture projection that suits the slope so the stone never smears
      const gx = Math.abs((d[1] + cc[1]) - (a[1] + b[1])), gz = Math.abs((b[1] + cc[1]) - (a[1] + d[1]));
      const uvOf = (p) => (Math.max(gx, gz) < cell * 0.9 ? [p[0] / 6, p[2] / 6] : gx > gz ? [p[2] / 6, p[1] / 6] : [p[0] / 6, p[1] / 6]);
      stone.quad(a, d, cc, b, uvOf(a), uvOf(d), uvOf(cc), uvOf(b), col(a), col(d), col(cc), col(b));
    }
    // walls
    for (const s of sides) {
      const nb = at(i + s.di, j + s.dj);
      if (nb && nb.h >= c.h) continue;
      const e1i = i + s.e[0][0], e1j = j + s.e[0][1], e2i = i + s.e[1][0], e2j = j + s.e[1][1];
      const p1x = cx(e1i), p1z = cz(e1j), p2x = cx(e2i), p2z = cz(e2j);
      const y1b = nb ? nb.h : -depth(e1i, e1j);
      const y2b = nb ? nb.h : -depth(e2i, e2j);
      const t1 = [p1x, y, p1z], t2 = [p2x, y, p2z], b2 = [p2x, y2b, p2z], b1 = [p1x, y1b, p1z];
      const dirx = -s.n[1], dirz = s.n[0];
      const u1 = (p1x * dirx + p1z * dirz) / 6, u2 = (p2x * dirx + p2z * dirz) / 6;
      stone.quad(t1, t2, b2, b1, [u1, y / 6], [u2, y / 6], [u2, y2b / 6], [u1, y1b / 6], wallCol(y), wallCol(y), wallCol(y2b), wallCol(y1b));
      if (c.t === 1) {
        const o = 0.05, nxo = s.n[0] * o, nzo = s.n[1] * o, top = y + 0.06, bot = y - 0.55;
        const k = [1, 1, 1];
        fringe.quad([p1x + nxo, top, p1z + nzo], [p2x + nxo, top, p2z + nzo], [p2x + nxo, bot, p2z + nzo], [p1x + nxo, bot, p1z + nzo],
          [u1 * 1.3, 1], [u2 * 1.3, 1], [u2 * 1.3, 0], [u1 * 1.3, 0], k, k, k, k);
      }
      if (c.t === 3 && !nb) falls.push({ x: (p1x + p2x) / 2, z: (p1z + p2z) / 2, nx: s.n[0], nz: s.n[1], w: cell, bottom: Math.min(y1b, y2b) });
    }
    // foam along water/land edges
    if (c.t === 3) {
      for (const s of sides) {
        const nb = at(i + s.di, j + s.dj);
        if (!nb || nb.t === 3) continue;
        const e1i = i + s.e[0][0], e1j = j + s.e[0][1], e2i = i + s.e[1][0], e2j = j + s.e[1][1];
        const p1 = [cx(e1i), waterY + 0.02, cz(e1j)], p2 = [cx(e2i), waterY + 0.02, cz(e2j)];
        const w = 0.8;
        const p3 = [p2[0] - s.n[0] * w, p2[1], p2[2] - s.n[1] * w], p4 = [p1[0] - s.n[0] * w, p1[1], p1[2] - s.n[1] * w];
        const dirx = -s.n[1], dirz = s.n[0];
        const u1 = p1[0] * dirx + p1[2] * dirz, u2 = p2[0] * dirx + p2[2] * dirz;
        const k = [1, 1, 1];
        foam.quad(p1, p2, p3, p4, [u1, 0], [u2, 0], [u2, 1], [u1, 1], k, k, k, k);
      }
    }
  }
  return { grass: grass.geometry(), stone: stone.geometry(), water: water.geometry(), foam: foam.geometry(), fringe: fringe.geometry(), falls };
}

export function islandMeshes(geo, { waterMat, foamMat, shadows = true }) {
  const mats = materials();
  const g = new THREE.Group();
  const add = (geom, mat, cast, recv) => {
    if (!geom) return null;
    const m = new THREE.Mesh(geom, mat);
    m.castShadow = shadows && cast; m.receiveShadow = shadows && recv;
    g.add(m);
    return m;
  };
  add(geo.grass, mats.grass, false, true);
  add(geo.stone, mats.stone, true, true);
  add(geo.fringe, mats.fringe, false, true);
  if (geo.water) { const w = add(geo.water, waterMat, false, true); w.renderOrder = 1; }
  if (geo.foam) { const f = add(geo.foam, foamMat, false, false); f.renderOrder = 2; }
  return g;
}

// ---------- main island definition ----------
function lakeSDF(x, z) {
  const { lake } = L;
  const e = Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz) - 1 + (fbm(x * 0.15, z * 0.15) - 0.5) * 0.35;
  const channel = x > lake.x + 4 ? Math.abs(z - (lake.z + Math.sin(x * 0.22) * 1.4)) - 2.1 : 99;
  return Math.min(e * 6, channel);
}

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
export function streamDist(x, z) {
  let d = 1e9;
  const s = L.stream;
  for (let i = 0; i < s.length - 1; i++) d = Math.min(d, segDist(x, z, s[i][0], s[i][1], s[i + 1][0], s[i + 1][1]));
  return d;
}
export function pondSDF(x, z) {
  const p = L.pond;
  return Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) - 1 + (fbm(x * 0.2 + 7, z * 0.2) - 0.5) * 0.3;
}

function mainCell(x, z) {
  const ex = x / 45, ez = (z + 2) / 53.5;
  const se = Math.pow(Math.pow(Math.abs(ex), 4) + Math.pow(Math.abs(ez), 4), 0.25);
  const edgeN = (fbm(x * 0.06 + 10, z * 0.06) - 0.5) * 0.22;
  if (se > 1 + edgeN) return NONE;
  if (lakeSDF(x, z) < 0) return { t: 3, h: -1.4 };
  if (pondSDF(x, z) < 0) return { t: 3, h: -1.2 };
  if (streamDist(x, z) < L.streamW) return { t: 3, h: -1.0 };
  // terraces
  const n = fbm(x * 0.12 + 5, z * 0.12 + 9);
  if (x > 22 + n * 4 && z < -24 - n * 3) {
    if (x > 31 + n * 3 && z < -36) return { t: n > 0.52 ? 2 : 1, h: 3.2 };
    return { t: 1, h: 1.6 };
  }
  const hill = Math.hypot(x - 31, z - 33);
  if (hill < 4.5 + n * 2) return { t: 2, h: 3.2 };
  if (hill < 8.5 + n * 2) return { t: 1, h: 1.6 };
  if (x < -36 && z > -28 && z < -10) return { t: n > 0.55 ? 2 : 1, h: 1.6 };
  if (x < -30 && z > 30 && z < 40 && n > 0.45) return { t: 2, h: 1.6 };
  return { t: 1, h: 0 };
}

export function createTerrain(scene) {
  const nx = 48, nz = 56, x0 = -48, z0 = -58;
  const cells = new Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) cells[j * nx + i] = mainCell(x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL);
  // keep the arrival area flat & solid
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL;
    if (Math.hypot(x - L.hub.x, z - L.hub.z) < L.hub.r + 2.5 || Math.hypot(x - L.station.x, z - L.station.z) < 11) cells[j * nx + i] = { t: 1, h: 0 };
  }
  const waterMat = makeWaterMaterial();
  const foamMat = makeFoamMaterial();
  const geo = buildIslandGeometry({ nx, nz, x0, z0, cells, baseDepth: 9, depthScale: 0.85, depthNoise: 6, seed: 1 });
  const group = islandMeshes(geo, { waterMat, foamMat });
  scene.add(group);

  const cellAt = (x, z) => {
    const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL);
    if (i < 0 || j < 0 || i >= nx || j >= nz) return NONE;
    return cells[j * nx + i];
  };
  const topAt = (x, z) => { const c = cellAt(x, z); return c ? c.h : -999; };

  // ---- path ribbon (main trail + side paths); breaks where it crosses water (the bridge covers it) ----
  const curve = new THREE.CatmullRomCurve3(L.path.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.5);
  const samples = curve.getSpacedPoints(420);
  const wetAt = (x, z) => { const c = cellAt(x, z); return !c || c.t === 3; };
  const spurCurves = L.spurs.map((pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.5));
  const ribbons = [{ curve, samples, w: (k) => 1.55 + (k < 15 ? (15 - k) * 0.08 : 0) }];
  for (const sc of spurCurves) ribbons.push({ curve: sc, samples: sc.getSpacedPoints(Math.ceil(sc.getLength() * 3)), w: () => 1.05 });
  {
    const pos = [], uv = [], idx = [];
    for (const rb of ribbons) {
      let along = 0;
      const base = pos.length / 3;
      const n = rb.samples.length;
      for (let k = 0; k < n; k++) {
        const p = rb.samples[k];
        const t = rb.curve.getTangentAt(k / (n - 1));
        const nxp = -t.z, nzp = t.x;
        const w = rb.w(k);
        if (k > 0) along += p.distanceTo(rb.samples[k - 1]);
        pos.push(p.x + nxp * w, 0.035, p.z + nzp * w, p.x - nxp * w, 0.035, p.z - nzp * w);
        uv.push(along / 4, 0, along / 4, 1);
        const wet = wetAt(p.x, p.z) || (k > 0 && wetAt(rb.samples[k - 1].x, rb.samples[k - 1].z));
        if (k > 0 && !wet) { const a = base + (k - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // make sure normals face up regardless of winding
    const nrm = g.attributes.normal; for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: pathTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.receiveShadow = true;
    m.renderOrder = 0;
    scene.add(m);
  }

  // ---- masks & collision ----
  const MS = 0.5, mx0 = -50, mz0 = -60, mnx = 200, mnz = 240;
  const pathMask = new Uint8Array(mnx * mnz);
  const stamp = (x, z, r, mask, val = 1) => {
    const i0 = Math.floor((x - r - mx0) / MS), i1 = Math.ceil((x + r - mx0) / MS);
    const j0 = Math.floor((z - r - mz0) / MS), j1 = Math.ceil((z + r - mz0) / MS);
    for (let j = Math.max(0, j0); j <= Math.min(mnz - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(mnx - 1, i1); i++) {
      const px = mx0 + (i + 0.5) * MS, pz = mz0 + (j + 0.5) * MS;
      if ((px - x) ** 2 + (pz - z) ** 2 <= r * r) mask[j * mnx + i] = val;
    }
  };
  for (const p of samples) stamp(p.x, p.z, 1.9, pathMask);
  for (const rb of ribbons.slice(1)) for (const p of rb.samples) stamp(p.x, p.z, 1.3, pathMask);
  const maskAt = (mask, x, z) => {
    const i = Math.floor((x - mx0) / MS), j = Math.floor((z - mz0) / MS);
    if (i < 0 || j < 0 || i >= mnx || j >= mnz) return 0;
    return mask[j * mnx + i];
  };
  const keepClear = new Uint8Array(mnx * mnz); // areas where no decoration may spawn

  const circles = [];   // {x,z,r}
  const boxes = [];     // {x,z,hw,hd,c,s}
  const floors = [];    // walkable overrides: rotated rectangles with a height (number or fn(localX, localZ))
  const api = {
    group, cells, cellAt, topAt, curve, samples, spurCurves, waterMat, foamMat, falls: geo.falls,
    onPath: (x, z) => maskAt(pathMask, x, z) === 1,
    isClearArea: (x, z) => maskAt(keepClear, x, z) === 0,
    clearArea(x, z, r) { stamp(x, z, r, keepClear); },
    addCircle(x, z, r) { circles.push({ x, z, r }); },
    addBox(x, z, hw, hd, rot = 0) { boxes.push({ x, z, hw, hd, c: Math.cos(rot), s: Math.sin(rot) }); },
    addFloor(x0f, x1f, z0f, z1f, y = 0) { this.addFloorRect((x0f + x1f) / 2, (z0f + z1f) / 2, (x1f - x0f) / 2, (z1f - z0f) / 2, 0, y); },
    // centre, half sizes, rotation (radians, like object.rotation.y), y = number | fn(lx, lz)
    addFloorRect(cx, cz, hw, hd, rot, y = 0) { const f = { cx, cz, hw, hd, c: Math.cos(rot), s: Math.sin(rot), y, on: true }; floors.push(f); return f; },
    blocked(x, z, r = 0.3) {
      for (const c of circles) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < (c.r + r) ** 2) return true; }
      for (const b of boxes) {
        const dx = x - b.x, dz = z - b.z;
        const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
        if (Math.abs(lx) < b.hw + r && Math.abs(lz) < b.hd + r) return true;
      }
      return false;
    },
    floorAt(x, z) {
      for (const f of floors) {
        if (!f.on) continue;
        const dx = x - f.cx, dz = z - f.cz;
        const lx = dx * f.c - dz * f.s, lz = dx * f.s + dz * f.c;
        if (Math.abs(lx) <= f.hw && Math.abs(lz) <= f.hd) return f;
      }
      return null;
    },
    floorY(f, x, z) {
      if (typeof f.y !== 'function') return f.y;
      const dx = x - f.cx, dz = z - f.cz;
      return f.y(dx * f.c - dz * f.s, dx * f.s + dz * f.c);
    },
    canStand(x, z, r = 0.3) {
      if (this.blocked(x, z, r)) return false;
      for (const [ox, oz] of [[r, 0], [-r, 0], [0, r], [0, -r], [0, 0]]) {
        const px = x + ox, pz = z + oz;
        if (this.floorAt(px, pz)) continue;
        const c = cellAt(px, pz);
        if (!c || c.t === 3 || c.h !== 0) return false;
      }
      return true;
    },
    groundY(x, z) { const f = this.floorAt(x, z); if (f) return this.floorY(f, x, z); return Math.max(0, topAt(x, z)); },
    // natural ground for decoration (grass cell, off path, not reserved)
    isOpenGround(x, z, margin = 0.6) {
      const c = cellAt(x, z);
      if (!c || c.t !== 1) return false;
      if (maskAt(pathMask, x, z)) return false;
      if (maskAt(keepClear, x, z)) return false;
      if (this.blocked(x, z, margin)) return false;
      // keep away from cell edges that drop off
      for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = cellAt(x + ox * 0.7, z + oz * 0.7);
        if (!n || n.h !== c.h) return false;
      }
      return true;
    },
  };
  return api;
}

// ---------- small floating islands around the horizon ----------
export function createMiniIsland({ radius = 10, seed = 1, water = false }) {
  const r = mulberry32(seed * 977);
  const cell = 2;
  const n = Math.ceil((radius * 2.6) / cell);
  const x0 = -n * cell / 2, z0 = -n * cell / 2;
  const cells = new Array(n * n);
  const pondAt = water ? { x: (r() - 0.5) * radius * 0.4, z: radius * 0.45 } : null;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell;
    const ex = x / radius, ez = z / (radius * (0.8 + r() * 0.0 + 0.2));
    const se = Math.pow(Math.pow(Math.abs(ex), 3) + Math.pow(Math.abs(ez), 3), 1 / 3);
    const nn = fbm(x * 0.15 + seed * 3, z * 0.15 - seed);
    if (se > 0.92 + (nn - 0.5) * 0.4) { cells[j * n + i] = null; continue; }
    if (pondAt && Math.hypot(x - pondAt.x, (z - pondAt.z) * 0.6) < radius * 0.28) { cells[j * n + i] = { t: 3, h: -1.2 }; continue; }
    const hl = nn > 0.62 ? 3.2 : nn > 0.52 ? 1.6 : 0;
    cells[j * n + i] = { t: hl > 0 && nn > 0.66 ? 2 : 1, h: hl };
  }
  const geo = buildIslandGeometry({ nx: n, nz: n, x0, z0, cell, cells, baseDepth: 3, depthScale: 1.25, depthNoise: 5, seed });
  const spots = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = cells[j * n + i];
    if (c && c.t === 1) spots.push({ x: x0 + (i + 0.5) * cell, y: c.h, z: z0 + (j + 0.5) * cell });
  }
  return { geo, spots, falls: geo.falls };
}
