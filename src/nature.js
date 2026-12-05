// Sky, clouds, grass, flowers, trees, birds, butterflies, fish, waterfalls, mini islands.
import * as THREE from 'three';
import { mulberry32, fbm } from './utils.js?v=202612051148';
import { cloudAtlas, glowTexture, materials } from './textures.js?v=202612051148';
import { createMiniIsland, islandMeshes, makeWaterMaterial, makeFoamMaterial, WATER_Y, waterUniforms } from './terrain.js?v=202612051148';
import { L } from './layout.js?v=202612051148';

export const timeU = { value: 0 };
export const SKY = { top: 0x2f8cf0, horizon: 0xb4ecff, below: 0xd6f3ff, fog: 0xc4ecff };

// ---------------- helpers ----------------
function mergeGeos(list) {
  // list of {geo, matrix, color?} -> single non-indexed geometry with position, normal, color
  const pos = [], nor = [], col = [];
  const nm = new THREE.Matrix3();
  for (const { geo, matrix, color } of list) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position, n = g.attributes.normal;
    nm.getNormalMatrix(matrix);
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      const c = color || { r: 1, g: 1, b: 1 }; col.push(c.r, c.g, c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

function windify(mat, amount = 0.08, heightPow = 2.0) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = timeU;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float sw = sin(uTime * 1.7 + ip.x * 0.35 + ip.z * 0.27) + 0.45 * sin(uTime * 3.3 + ip.x * 0.9 - ip.z * 0.4);
      float hh = pow(max(position.y, 0.0), ${heightPow.toFixed(2)});
      transformed.x += sw * ${amount.toFixed(3)} * hh;
      transformed.z += sw * ${(amount * 0.5).toFixed(3)} * hh;`);
  };
  return mat;
}

// jittered low-poly blob
function blobGeometry(seed, detail = 1, jitter = 0.12) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const r = mulberry32(seed);
  const p = g.attributes.position;
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!map.has(key)) map.set(key, 1 + (r() - 0.5) * 2 * jitter);
    const k = map.get(key);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

// ---------------- sky ----------------
export function createSky(scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(SKY.top) }, horizon: { value: new THREE.Color(SKY.horizon) },
      below: { value: new THREE.Color(SKY.below) }, sunDir: { value: new THREE.Vector3(0.5, 0.62, 0.6).normalize() },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 top, horizon, below, sunDir; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(horizon, top, pow(clamp(h, 0.0, 1.0), 0.65));
        col = mix(col, below, 1.0 - smoothstep(-0.35, 0.0, h));
        float s = max(dot(d, sunDir), 0.0);
        col += vec3(1.0, 0.95, 0.82) * (pow(s, 900.0) * 1.6 + pow(s, 20.0) * 0.22 + pow(s, 4.0) * 0.06);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 20), mat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  scene.fog = new THREE.Fog(SKY.fog, 150, 820);
  return sky;
}

// ---------------- billboard clouds (1 draw call) ----------------
export function createClouds(scene) {
  const r = mulberry32(5);
  const list = [];
  // sea of clouds below
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2, d = 40 + Math.pow(r(), 0.7) * 520;
    list.push({ x: Math.cos(a) * d, y: -70 - r() * 90, z: Math.sin(a) * d, s: 60 + r() * 90 });
  }
  // around the horizon at island height
  for (let i = 0; i < 60; i++) {
    const a = r() * Math.PI * 2, d = 160 + r() * 420;
    list.push({ x: Math.cos(a) * d, y: -30 + r() * 70, z: Math.sin(a) * d, s: 40 + r() * 70 });
  }
  // a few wisps close by
  for (let i = 0; i < 18; i++) {
    const a = r() * Math.PI * 2, d = 75 + r() * 60;
    list.push({ x: Math.cos(a) * d, y: -12 + r() * 30, z: Math.sin(a) * d, s: 18 + r() * 22 });
  }
  list.sort((a, b) => (b.x * b.x + b.z * b.z) - (a.x * a.x + a.z * a.z));

  const geo = new THREE.PlaneGeometry(1, 1);
  const tile = new Float32Array(list.length);
  list.forEach((_, i) => (tile[i] = Math.floor(r() * 4)));
  geo.setAttribute('aTile', new THREE.InstancedBufferAttribute(tile, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, uTime: { value: 0 } }]),
    vertexShader: `attribute float aTile; varying vec2 vUv; uniform float uTime;
      #include <fog_pars_vertex>
      void main(){
        float t = aTile;
        vUv = (uv + vec2(mod(t, 2.0), floor(t / 2.0))) * 0.5;
        vec4 c = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        c.x += sin(uTime * 0.02 + c.z * 0.01) * 6.0;
        float sc = length(instanceMatrix[0].xyz);
        vec4 mvPosition = viewMatrix * c;
        mvPosition.xy += position.xy * vec2(sc, sc * 0.62);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv;
      #include <fog_pars_fragment>
      void main(){
        vec4 t = texture2D(map, vUv);
        if (t.a < 0.01) discard;
        gl_FragColor = vec4(t.rgb, t.a * 0.92);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  mat.uniforms.map.value = cloudAtlas();
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  const m = new THREE.Matrix4();
  list.forEach((c, i) => { m.makeScale(c.s, c.s, c.s).setPosition(c.x, c.y, c.z); mesh.setMatrixAt(i, m); });
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;
  scene.add(mesh);

  // puffy 3D clouds drifting near the island
  const puffGeo = blobGeometry(9, 2, 0.06);
  const puffMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8ea4b8, flatShading: true });
  const puffs = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.4, d = 70 + r() * 50;
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d, cy = 8 + r() * 28;
    const n = 5 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const s = 3 + r() * 4 * Math.sin((k / (n - 1)) * Math.PI + 0.3);
      puffs.push({ a, d, x: (k - n / 2) * 3.2, y: r() * 1.5 + s * 0.2, z: (r() - 0.5) * 3, s, cy });
    }
  }
  const puffMesh = new THREE.InstancedMesh(puffGeo, puffMat, puffs.length);
  puffMesh.frustumCulled = false;
  scene.add(puffMesh);
  const q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  return {
    mesh, puffMesh,
    update(t) {
      mat.uniforms.uTime.value = t;
      puffs.forEach((p, i) => {
        const a = p.a + t * 0.004;
        q.setFromAxisAngle(up, -a);
        pv.set(p.x, p.y, p.z).applyQuaternion(q).add(sv.set(Math.cos(a) * p.d, p.cy + Math.sin(t * 0.2 + p.a) * 0.8, Math.sin(a) * p.d));
        m.compose(pv, q, sv.set(p.s, p.s * 0.72, p.s));
        puffMesh.setMatrixAt(i, m);
      });
      puffMesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------------- trees ----------------
const LEAF_GREENS = ['#86c440', '#6db536', '#9fd04a', '#5aa532', '#78bd3c'];
const BLOSSOM = ['#f6a8c8', '#f3b8d4', '#f590b8'];
const AUTUMN = ['#e8a23a', '#e07b2e', '#f0c24a'];
const PINES = ['#3f8a3c', '#357a38', '#4a9645', '#2f6e35'];

export class Forest {
  constructor() { this.trees = []; this.spirit = []; }
  add(type, x, y, z, s = 1, opts = {}) {
    const t = { type, x, y, z, s, rot: opts.rot ?? (x * 13.7 + z * 7.1) % 6.28, palette: opts.palette, interactive: !!opts.interactive, shakeT: 99, idx: [] };
    if (type === 'spirit') this.spirit.push(t); else this.trees.push(t);
    return t;
  }
  build(scene) {
    const r = mulberry32(77);
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 1, 6); trunkGeo.translate(0, 0.5, 0);
    const blobGeo = blobGeometry(3, 1, 0.14);
    const coneGeo = new THREE.ConeGeometry(1, 1, 7); coneGeo.translate(0, 0.5, 0);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x8a5a3a, flatShading: true });
    const leafMat = windify(new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), 0.05, 1.0);
    const pineMat = windify(new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), 0.03, 1.0);
    const trunks = [], blobs = [], cones = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    const col = new THREE.Color();
    for (const t of this.trees) {
      const s = t.s;
      if (t.type === 'pine') {
        const h = 1.4 * s;
        trunks.push({ t, m: m.clone().compose(v.set(t.x, t.y, t.z), q.identity(), sc.set(s * 0.9, h, s * 0.9)).clone() });
        const c = col.set(PINES[Math.floor(r() * PINES.length)]).clone();
        for (let k = 0; k < 3; k++) {
          const rad = (1.9 - k * 0.5) * s, ch = (2.4 - k * 0.3) * s, y = t.y + h * 0.8 + k * 1.35 * s;
          e.set(0, t.rot + k, 0); q.setFromEuler(e);
          cones.push({ t, c: c.clone().offsetHSL(0, 0, k * 0.03), m: new THREE.Matrix4().compose(v.set(t.x, y, t.z), q, sc.set(rad, ch, rad)) });
        }
      } else {
        const h = (1.6 + r() * 0.9) * s;
        trunks.push({ t, m: new THREE.Matrix4().compose(v.set(t.x, t.y, t.z), q.identity(), sc.set(s, h, s)) });
        const pal = t.palette || LEAF_GREENS;
        const base = new THREE.Color(pal[Math.floor(r() * pal.length)]);
        const nb = 3 + Math.floor(r() * 2);
        for (let k = 0; k < nb; k++) {
          const a = t.rot + (k / nb) * Math.PI * 2;
          const off = k === 0 ? 0 : 0.75 * s;
          const rad = (k === 0 ? 1.35 : 0.95 + r() * 0.3) * s;
          const y = t.y + h + (k === 0 ? 0.9 * s : 0.4 * s + r() * 0.5 * s);
          e.set(r() * 3, r() * 3, r() * 3); q.setFromEuler(e);
          blobs.push({ t, c: base.clone().offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.08 + (k === 0 ? 0.03 : 0)),
            m: new THREE.Matrix4().compose(v.set(t.x + Math.cos(a) * off, y, t.z + Math.sin(a) * off), q, sc.set(rad, rad * 0.9, rad)) });
        }
      }
    }
    const mk = (geo, mat, list, cast = true) => {
      const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
      im.count = list.length;
      list.forEach((it, i) => {
        im.setMatrixAt(i, it.m);
        if (it.c) im.setColorAt(i, it.c);
        it.t.idx.push({ mesh: im, i, m0: it.m.clone() });
      });
      im.castShadow = cast; im.receiveShadow = true;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.computeBoundingSphere();
      scene.add(im);
      return im;
    };
    this.trunkMesh = mk(trunkGeo, trunkMat, trunks);
    this.blobMesh = mk(blobGeo, leafMat, blobs);
    this.coneMesh = mk(coneGeo, pineMat, cones);

    // spirit trees (pale blue bare trees) merged into one mesh
    if (this.spirit.length) {
      const parts = [];
      const variants = [0, 1, 2].map((k) => spiritTreeParts(k + 1));
      for (const t of this.spirit) {
        const tm = new THREE.Matrix4().compose(v.set(t.x, t.y, t.z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot), sc.set(t.s, t.s, t.s));
        for (const p of variants[Math.floor(r() * 3)]) parts.push({ geo: p.geo, matrix: tm.clone().multiply(p.matrix), color: p.color });
      }
      const g = mergeGeos(parts);
      const sm = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3d78a8, emissiveIntensity: 0.45, flatShading: true }));
      sm.castShadow = true;
      scene.add(sm);
    }
  }
  shake(tree) { tree.shakeT = 0; tree.axis = Math.random() * Math.PI * 2; }
  update(dt) {
    const m = new THREE.Matrix4(), r = new THREE.Matrix4(), t1 = new THREE.Matrix4(), t2 = new THREE.Matrix4(), ax = new THREE.Vector3();
    const dirty = new Set();
    for (const t of this.trees) {
      if (t.shakeT > 2) continue;
      t.shakeT += dt;
      const amp = t.shakeT > 2 ? 0 : Math.sin(t.shakeT * 28) * 0.09 * Math.exp(-t.shakeT * 2.2);
      ax.set(Math.cos(t.axis), 0, Math.sin(t.axis));
      r.makeRotationAxis(ax, amp);
      t1.makeTranslation(t.x, t.y, t.z); t2.makeTranslation(-t.x, -t.y, -t.z);
      for (const it of t.idx) {
        m.copy(t1).multiply(r).multiply(t2).multiply(it.m0);
        it.mesh.setMatrixAt(it.i, m);
        dirty.add(it.mesh);
      }
    }
    for (const d of dirty) d.instanceMatrix.needsUpdate = true;
  }
}

function spiritTreeParts(seed) {
  const r = mulberry32(seed * 101);
  const parts = [];
  const up = new THREE.Vector3(0, 1, 0);
  const pale = new THREE.Color('#a9d2f2'), pale2 = new THREE.Color('#8fc0ea');
  const branch = (start, dir, len, rad, depth) => {
    const geo = new THREE.CylinderGeometry(rad * 0.62, rad, len, 5, 1, true);
    geo.translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
    parts.push({ geo, matrix: new THREE.Matrix4().compose(start, q, new THREE.Vector3(1, 1, 1)), color: depth % 2 ? pale : pale2 });
    if (depth >= 4) return;
    const end = start.clone().addScaledVector(dir, len);
    const n = depth === 0 ? 3 : 2 + (r() < 0.4 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const d = dir.clone();
      const ang = 0.45 + r() * 0.45;
      const axis = new THREE.Vector3(Math.cos(k * 2.4 + r()), 0, Math.sin(k * 2.4 + r())).normalize();
      d.applyAxisAngle(axis, ang).lerp(up, 0.25).normalize();
      branch(end, d, len * (0.62 + r() * 0.15), rad * 0.62, depth + 1);
    }
  };
  branch(new THREE.Vector3(0, 0, 0), up.clone(), 3.6 + r(), 0.22, 0);
  return parts;
}

// ---------------- grass, flowers, rocks, bushes, mushrooms ----------------
function scatter(n, tries, fn) {
  const out = [];
  for (let k = 0; k < tries && out.length < n; k++) { const p = fn(); if (p) out.push(p); }
  return out;
}

export function createGround(scene, terrain, lite = false) {
  const dens = lite ? 0.5 : 1;
  const r = mulberry32(2030);
  const rnd = (a, b) => a + r() * (b - a);
  const bounds = { x0: -46, x1: 46, z0: -57, z1: 53 };
  const randPt = () => ({ x: rnd(bounds.x0, bounds.x1), z: rnd(bounds.z0, bounds.z1) });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();

  // grass clumps (instanced blades with wind)
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.05, 0, 0, 0.05, 0, 0, -0.035, 0.5, 0.02, 0.035, 0.5, 0.02, 0, 1, 0.06], 3));
  blade.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const bc = [0.35, 0.55, 0.2], mc = [0.62, 0.8, 0.3], tc = [1.0, 1.0, 0.55];
  blade.setAttribute('color', new THREE.Float32BufferAttribute([...bc, ...bc, ...mc, ...mc, ...tc], 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  const grassMat = windify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 0.13, 2.0);
  const clumps = scatter(Math.round(5200 * dens), 40000, () => { const p = randPt(); return terrain.isOpenGround(p.x, p.z, 0.2) ? p : null; });
  const blades = [];
  for (const p of clumps) {
    const y = terrain.topAt(p.x, p.z);
    const n = 5 + Math.floor(r() * 5), big = 0.8 + fbm(p.x * 0.2, p.z * 0.2) * 0.9;
    for (let k = 0; k < n; k++) blades.push([p.x + rnd(-0.35, 0.35), y, p.z + rnd(-0.35, 0.35), big]);
  }
  const grass = new THREE.InstancedMesh(blade, grassMat, blades.length);
  blades.forEach(([x, y, z, big], i) => {
    e.set(rnd(-0.25, 0.25), r() * Math.PI, rnd(-0.25, 0.25)); q.setFromEuler(e);
    const h = rnd(0.28, 0.62) * big;
    m.compose(v.set(x, y, z), q, s.set(rnd(1, 1.8), h, 1));
    grass.setMatrixAt(i, m);
    c.setHSL(rnd(0.2, 0.28), rnd(0.45, 0.7), rnd(0.42, 0.6)); grass.setColorAt(i, c);
  });
  grass.receiveShadow = true;
  grass.frustumCulled = false;
  scene.add(grass);

  // flowers (head + stem)
  const flowerCols = ['#ffffff', '#ffe066', '#ff8fb8', '#c69cff', '#ff6b6b', '#ffb35c', '#8fd3ff'];
  const flowers = scatter(Math.round(2600 * dens), 30000, () => {
    const p = randPt();
    if (!terrain.isOpenGround(p.x, p.z, 0.2)) return null;
    const nearPath = terrain.onPath(p.x + 2.2, p.z) || terrain.onPath(p.x - 2.2, p.z) || terrain.onPath(p.x, p.z + 2.2) || terrain.onPath(p.x, p.z - 2.2);
    const meadow = fbm(p.x * 0.08 + 20, p.z * 0.08) > 0.55;
    return nearPath || meadow || r() < 0.08 ? p : null;
  });
  const headGeo = new THREE.IcosahedronGeometry(0.07, 0);
  const stemGeo = new THREE.CylinderGeometry(0.008, 0.01, 1, 3); stemGeo.translate(0, 0.5, 0);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshLambertMaterial({ flatShading: true, emissive: 0x222222 }), flowers.length);
  const stems = new THREE.InstancedMesh(stemGeo, windify(new THREE.MeshLambertMaterial({ color: 0x4e8a2e }), 0.05, 1.0), flowers.length);
  flowers.forEach((p, i) => {
    const y = terrain.topAt(p.x, p.z), h = rnd(0.18, 0.42), sz = rnd(0.7, 1.4);
    m.compose(v.set(p.x, y + h, p.z), q.setFromEuler(e.set(r(), r(), r())), s.set(sz, sz * 0.7, sz)); heads.setMatrixAt(i, m);
    c.set(flowerCols[Math.floor(r() * flowerCols.length)]); heads.setColorAt(i, c);
    m.compose(v.set(p.x, y, p.z), q.identity(), s.set(1, h, 1)); stems.setMatrixAt(i, m);
  });
  scene.add(heads, stems);

  // bushes
  const bushGeo = blobGeometry(12, 1, 0.12);
  const bushes = scatter(150, 6000, () => { const p = randPt(); return terrain.isOpenGround(p.x, p.z, 1) && !terrain.onPath(p.x + 1.5, p.z) && !terrain.onPath(p.x - 1.5, p.z) ? p : null; });
  const bush = new THREE.InstancedMesh(bushGeo, windify(new THREE.MeshLambertMaterial({ flatShading: true }), 0.03, 1.0), bushes.length);
  bushes.forEach((p, i) => {
    const sz = rnd(0.5, 1.1);
    m.compose(v.set(p.x, terrain.topAt(p.x, p.z) + sz * 0.35, p.z), q.setFromEuler(e.set(0, r() * 6, 0)), s.set(sz * 1.2, sz * 0.85, sz));
    bush.setMatrixAt(i, m);
    c.set(LEAF_GREENS[Math.floor(r() * LEAF_GREENS.length)]).offsetHSL(0, 0, -0.05); bush.setColorAt(i, c);
  });
  bush.castShadow = true; bush.receiveShadow = true;
  scene.add(bush);

  // rocks
  const rockGeo = blobGeometry(21, 0, 0.25);
  const rocks = scatter(80, 5000, () => { const p = randPt(); return terrain.isOpenGround(p.x, p.z, 0.8) ? p : null; });
  // pebbles along the path edges
  for (let k = 0; k < terrain.samples.length; k += 6) {
    const p = terrain.samples[k];
    const side = r() < 0.5 ? -1 : 1;
    const t = terrain.curve.getTangentAt(k / (terrain.samples.length - 1));
    const x = p.x - t.z * side * 2.1, z = p.z + t.x * side * 2.1;
    if (terrain.isOpenGround(x, z, 0.2) || terrain.cellAt(x, z)?.h === 0) rocks.push({ x, z, small: true });
  }
  const rock = new THREE.InstancedMesh(rockGeo, new THREE.MeshLambertMaterial({ flatShading: true }), rocks.length);
  rocks.forEach((p, i) => {
    const sz = p.small ? rnd(0.12, 0.28) : rnd(0.3, 0.9);
    m.compose(v.set(p.x, terrain.topAt(p.x, p.z) + sz * 0.2, p.z), q.setFromEuler(e.set(r(), r() * 6, r())), s.set(sz * 1.3, sz * 0.8, sz));
    rock.setMatrixAt(i, m);
    c.setHSL(0.58, 0.08, rnd(0.55, 0.72)); rock.setColorAt(i, c);
    if (!p.small && sz > 0.6) terrain.addCircle(p.x, p.z, sz * 0.9);
  });
  rock.castShadow = true; rock.receiveShadow = true;
  scene.add(rock);

  // mushrooms
  const caps = scatter(60, 4000, () => { const p = randPt(); return terrain.isOpenGround(p.x, p.z, 0.3) && fbm(p.x * 0.3, p.z * 0.3) > 0.5 ? p : null; });
  const capGeo = new THREE.SphereGeometry(0.11, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  const stalkGeo = new THREE.CylinderGeometry(0.035, 0.045, 0.16, 6); stalkGeo.translate(0, 0.08, 0);
  const capM = new THREE.InstancedMesh(capGeo, new THREE.MeshLambertMaterial({ color: 0xe0413a }), caps.length);
  const stalkM = new THREE.InstancedMesh(stalkGeo, new THREE.MeshLambertMaterial({ color: 0xf4ead2 }), caps.length);
  caps.forEach((p, i) => {
    const sz = rnd(0.7, 1.5), y = terrain.topAt(p.x, p.z);
    m.compose(v.set(p.x, y + 0.15 * sz, p.z), q.identity(), s.set(sz, sz * 0.8, sz)); capM.setMatrixAt(i, m);
    m.compose(v.set(p.x, y, p.z), q.identity(), s.set(sz, sz, sz)); stalkM.setMatrixAt(i, m);
  });
  scene.add(capM, stalkM);
}

// ---------------- waterfall ----------------
const fallMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
  vertexShader: `varying vec2 vUv;
    #include <fog_pars_vertex>
    void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `varying vec2 vUv; uniform float uTime;
    #include <fog_pars_fragment>
    float h(float n){ return fract(sin(n) * 43758.5453); }
    void main(){
      float x = vUv.x, y = vUv.y;
      float col = floor(x * 18.0);
      float speed = 0.9 + h(col) * 0.6;
      float s = fract(y * 3.0 * (0.8 + h(col + 3.0) * 0.4) + uTime * speed + h(col + 7.0));
      float streak = smoothstep(0.55, 0.95, s) * (0.6 + 0.4 * sin(x * 60.0 + h(col) * 6.0));
      vec3 base = mix(vec3(0.36, 0.72, 0.92), vec3(0.55, 0.85, 0.97), y);
      vec3 c = mix(base, vec3(1.0), streak * 0.8 + smoothstep(0.92, 1.0, y) * 0.5);
      float side = smoothstep(0.0, 0.12, x) * smoothstep(1.0, 0.88, x);
      float a = (0.78 + streak * 0.2) * side * smoothstep(0.0, 0.25, y);
      gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
});

fallMat.uniforms.uTime = timeU;

export function createWaterfall(scene, { x, z, nx, nz, w, yTop, drop }) {
  const segs = 28;
  const g = new THREE.PlaneGeometry(w + 0.2, 1, 1, segs);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const v = uv.getY(i); // 1 top -> 0 bottom
    const t = 1 - v;
    const y = yTop - t * drop;
    const out = 0.15 + Math.sqrt(t * drop) * 0.55;
    const lx = p.getX(i);
    // local x across, then rotate to face normal
    const px = x + nx * out + (-nz) * lx, pz = z + nz * out + nx * lx;
    p.setXYZ(i, px, y, pz);
    uv.setY(i, v);
  }
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, fallMat);
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  scene.add(mesh);
  // mist puffs
  const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false }));
  mist.position.set(x + nx * (0.15 + Math.sqrt(drop) * 0.55), yTop - drop * 0.82, z + nz * (0.15 + Math.sqrt(drop) * 0.55));
  mist.scale.setScalar(w * 3.5);
  scene.add(mist);
  return mesh;
}

// ---------------- living things ----------------
function flapMaterial(color, speed, amp, flat = true) {
  const mat = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, flatShading: flat });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = timeU;
    s.vertexShader = 'uniform float uTime;\nattribute float aPhase;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float fl = sin(uTime * ${speed.toFixed(1)} + aPhase * 6.2831);
      transformed.y += abs(position.x) * fl * ${amp.toFixed(2)};
      transformed.x *= 1.0 - abs(fl) * 0.25;`);
  };
  return mat;
}

function birdGeometry() {
  const g = new THREE.BufferGeometry();
  // body + two wings (x is wing span axis, z forward)
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0.35, -0.08, 0, -0.3, 0.08, 0, -0.3,      // body
    0, 0, 0.15, -0.9, 0.05, -0.1, 0, 0, -0.15,       // left wing
    0, 0, 0.15, 0, 0, -0.15, 0.9, 0.05, -0.1,        // right wing
  ], 3));
  g.computeVertexNormals();
  return g;
}

function butterflyGeometry() {
  const g = new THREE.BufferGeometry();
  const P = [];
  const wing = (sx) => {
    P.push(0, 0, 0.02, sx * 0.13, 0.01, 0.09, sx * 0.11, 0, -0.02);
    P.push(0, 0, 0.0, sx * 0.11, 0, -0.02, sx * 0.08, 0, -0.1);
  };
  wing(1); wing(-1);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}

export function createCritters(scene, terrain) {
  const r = mulberry32(404);
  // birds
  const NB = 16;
  const bg = birdGeometry();
  bg.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(NB).map(() => r()), 1));
  const birds = new THREE.InstancedMesh(bg, flapMaterial(0x3b4654, 9, 0.5), NB);
  birds.frustumCulled = false;
  scene.add(birds);
  const birdData = Array.from({ length: NB }, (_, i) => ({ flock: i < 9 ? 0 : 1, off: new THREE.Vector3((r() - 0.5) * 8, (r() - 0.5) * 3, (r() - 0.5) * 8), sp: 0.9 + r() * 0.2 }));

  // butterflies
  const NF = 34;
  const fg = butterflyGeometry();
  fg.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(NF).map(() => r()), 1));
  const flies = new THREE.InstancedMesh(fg, flapMaterial(0xffffff, 26, 0.9, false), NF);
  const bcol = ['#ffd23f', '#ff8fb8', '#8fd3ff', '#ffffff', '#ff9f43', '#c69cff'];
  const flyData = [];
  for (let i = 0; i < NF; i++) {
    let x, z, ok = false;
    for (let k = 0; k < 50 && !ok; k++) { x = (r() - 0.5) * 80; z = (r() - 0.5) * 95; ok = terrain.cellAt(x, z)?.t === 1; }
    flyData.push({ x, z, y: terrain.topAt(x, z), a: r() * 10, sp: 0.4 + r() * 0.5, rad: 1 + r() * 3 });
    flies.setColorAt(i, new THREE.Color(bcol[i % bcol.length]));
  }
  flies.frustumCulled = false;
  scene.add(flies);

  // pollen motes around the player (GPU wrapped)
  const NP = 500;
  const pp = new Float32Array(NP * 3);
  for (let i = 0; i < NP; i++) { pp[i * 3] = r() * 30; pp[i * 3 + 1] = r() * 8; pp[i * 3 + 2] = r() * 30; }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pollenMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uCam: { value: new THREE.Vector3() }, uTime: timeU },
    vertexShader: `uniform vec3 uCam; uniform float uTime; varying float vA;
      void main(){
        vec3 p = position + vec3(sin(uTime * 0.3 + position.y) * 0.6, uTime * 0.12, cos(uTime * 0.25 + position.x) * 0.6);
        vec3 box = vec3(30.0, 8.0, 30.0);
        vec3 base = uCam - vec3(15.0, 2.0, 15.0);
        p = base + mod(p - base, box);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_PointSize = 34.0 / max(-mv.z, 0.5);
        vA = 0.5 + 0.5 * sin(uTime * 2.0 + position.x * 3.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
        gl_FragColor = vec4(1.0, 0.95, 0.7, smoothstep(0.5, 0.0, d) * vA * 0.7); }`,
  });
  const pollen = new THREE.Points(pg, pollenMat);
  pollen.frustumCulled = false;
  scene.add(pollen);

  // koi fish that jump out of the lake
  const fishGeo = new THREE.SphereGeometry(0.16, 8, 6); fishGeo.scale(0.6, 0.6, 1.6);
  const tail = new THREE.ConeGeometry(0.12, 0.2, 4); tail.rotateX(Math.PI / 2); tail.translate(0, 0, -0.3);
  const fishes = [0xff7a2e, 0xffffff, 0xffb02e].map((col) => {
    const f = new THREE.Group();
    f.add(new THREE.Mesh(fishGeo, new THREE.MeshLambertMaterial({ color: col })));
    f.add(new THREE.Mesh(tail, new THREE.MeshLambertMaterial({ color: col })));
    f.visible = false;
    scene.add(f);
    return { g: f, t: 99, from: new THREE.Vector3(), to: new THREE.Vector3() };
  });
  let nextJump = 3;

  // ripples
  const ripples = Array.from({ length: 6 }, () => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m);
    return { m, t: 99 };
  });
  let ri = 0;
  const ripple = (x, z, size = 1) => { const rp = ripples[ri++ % ripples.length]; rp.t = 0; rp.size = size; rp.m.position.set(x, WATER_Y + 0.03, z); rp.m.visible = true; };

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
  let fx = null;
  return {
    setFx(f) { fx = f; },
    ripple,
    update(t, dt, camPos) {
      pollenMat.uniforms.uCam.value.copy(camPos);
      // birds circle in two flocks
      for (let i = 0; i < NB; i++) {
        const b = birdData[i];
        const a = t * 0.06 * b.sp + (b.flock ? 2.5 : 0);
        const R = b.flock ? 70 : 45, cy = b.flock ? 32 : 22;
        const cx = Math.cos(a) * R, cz = Math.sin(a) * R - 5;
        V.set(cx + b.off.x, cy + b.off.y + Math.sin(t + i) * 0.6, cz + b.off.z);
        E.set(0, -a, Math.sin(t * 0.5 + i) * 0.1); Q.setFromEuler(E);
        M.compose(V, Q, S.set(1.2, 1.2, 1.2));
        birds.setMatrixAt(i, M);
      }
      birds.instanceMatrix.needsUpdate = true;
      // butterflies wander
      for (let i = 0; i < NF; i++) {
        const f = flyData[i];
        const a = t * f.sp + f.a;
        const x = f.x + Math.sin(a) * f.rad + Math.sin(a * 2.3) * 0.5;
        const z = f.z + Math.cos(a * 0.8) * f.rad;
        const y = f.y + 0.7 + Math.sin(a * 3.1) * 0.35;
        const dx = Math.cos(a) * f.rad, dz = -Math.sin(a * 0.8) * 0.8 * f.rad;
        E.set(0, Math.atan2(dx, dz), 0); Q.setFromEuler(E);
        M.compose(V.set(x, y, z), Q, S.set(1.3, 1.3, 1.3));
        flies.setMatrixAt(i, M);
      }
      flies.instanceMatrix.needsUpdate = true;
      // fish
      nextJump -= dt;
      if (nextJump < 0) {
        nextJump = 2.5 + r() * 4;
        const f = fishes.find((k) => k.t > 1.2);
        if (f) {
          for (let k = 0; k < 20; k++) {
            const a = r() * 6.28, d = r() * 6;
            const x = L.lake.x + Math.cos(a) * d, z = L.lake.z + Math.sin(a) * d * 1.1;
            const a2 = r() * 6.28;
            const x2 = x + Math.cos(a2) * 1.6, z2 = z + Math.sin(a2) * 1.6;
            if (terrain.cellAt(x, z)?.t === 3 && terrain.cellAt(x2, z2)?.t === 3) {
              f.from.set(x, WATER_Y, z); f.to.set(x2, WATER_Y, z2); f.t = 0; f.g.visible = true;
              ripple(x, z, 1.2);
              fx?.splash(f.from, 0xbfe8ff, 14);
              break;
            }
          }
        }
      }
      for (const f of fishes) {
        if (f.t > 1.2) continue;
        f.t += dt;
        const k = Math.min(1, f.t / 1.0);
        f.g.position.lerpVectors(f.from, f.to, k);
        f.g.position.y = WATER_Y + Math.sin(k * Math.PI) * 1.1;
        f.g.lookAt(f.to.x, WATER_Y + Math.cos(k * Math.PI) * 1.5, f.to.z);
        if (k >= 1 && f.g.visible) { f.g.visible = false; ripple(f.to.x, f.to.z, 1.4); fx?.splash(f.to, 0xbfe8ff, 18); }
      }
      for (const rp of ripples) {
        if (rp.t > 1.6) { rp.m.visible = false; continue; }
        rp.t += dt;
        const k = rp.t / 1.6;
        rp.m.scale.setScalar((0.3 + k * 1.6) * rp.size);
        rp.m.material.opacity = (1 - k) * 0.6;
      }
    },
  };
}

// ---------------- distant floating islands ----------------
export function createMiniIslands(scene, forest) {
  const r = mulberry32(808);
  const cleanWater = makeWaterMaterial(true);
  const foam = makeFoamMaterial();
  const defs = [
    { a: 0.2, d: 150, y: 14, rad: 16, water: true },
    { a: 0.95, d: 210, y: -18, rad: 22 },
    { a: 1.6, d: 125, y: 26, rad: 9 },
    { a: 2.3, d: 185, y: 4, rad: 18, water: true },
    { a: 3.0, d: 240, y: 34, rad: 14 },
    { a: 3.6, d: 140, y: -26, rad: 13 },
    { a: 4.3, d: 200, y: 10, rad: 20, water: true },
    { a: 5.0, d: 120, y: 30, rad: 8 },
    { a: 5.6, d: 175, y: -8, rad: 15 },
    { a: 1.2, d: 330, y: 50, rad: 26 },
    { a: 4.0, d: 340, y: -40, rad: 28 },
  ];
  const minis = [];
  defs.forEach((d, idx) => {
    const isl = createMiniIsland({ radius: d.rad, seed: idx + 3, water: d.water });
    const g = islandMeshes(isl.geo, { waterMat: cleanWater, foamMat: foam, shadows: false });
    const ox = Math.cos(d.a) * d.d, oz = Math.sin(d.a) * d.d;
    g.position.set(ox, d.y, oz);
    scene.add(g);
    // trees
    const spots = isl.spots.slice().sort(() => r() - 0.5);
    const nTrees = Math.floor(spots.length * 0.45);
    for (let k = 0; k < nTrees; k++) {
      const s = spots[k];
      const roll = r();
      const type = roll < 0.12 ? 'spirit' : roll < 0.45 ? 'pine' : 'round';
      const pal = roll > 0.9 ? BLOSSOM : roll > 0.85 ? AUTUMN : undefined;
      forest.add(type, ox + s.x + (r() - 0.5), d.y + s.y, oz + s.z + (r() - 0.5), 0.8 + r() * 0.6, { palette: pal });
    }
    for (const f of isl.falls) createWaterfall(scene, { x: ox + f.x, z: oz + f.z, nx: f.nx, nz: f.nz, w: f.w, yTop: d.y + WATER_Y, drop: 26 });
    minis.push({ group: g, spots: isl.spots, ox, oy: d.y, oz });
  });
  return minis;
}

export function populateMainForest(terrain, forest) {
  const r = mulberry32(1234);
  const placed = [];
  const nearPath = (x, z, d) => terrain.onPath(x + d, z) || terrain.onPath(x - d, z) || terrain.onPath(x, z + d) || terrain.onPath(x, z - d) || terrain.onPath(x, z);
  const ok = (x, z, minD, pathGap = 3.4) => {
    if (!terrain.isOpenGround(x, z, 1.0)) return false;
    if (nearPath(x, z, pathGap)) return false;
    for (const p of placed) if ((p.x - x) ** 2 + (p.z - z) ** 2 < minD * minD) return false;
    return true;
  };
  const interactive = [];
  const tryAdd = (type, x, z, s, opts = {}) => {
    if (!ok(x, z, opts.minD ?? 3.6, opts.pathGap ?? 3.4)) return null;
    const y = terrain.topAt(x, z);
    const t = forest.add(type, x, y, z, s, opts);
    placed.push({ x, z });
    terrain.addCircle(x, z, 0.45 * s);
    return t;
  };
  // interactive trees right next to the path (shake them!)
  for (let k = 10; k < terrain.samples.length && interactive.length < 12; k += 30) {
    const p = terrain.samples[k];
    const tg = terrain.curve.getTangentAt(k / (terrain.samples.length - 1));
    for (const side of [1, -1]) {
      const x = p.x - tg.z * side * 4.8, z = p.z + tg.x * side * 4.8;
      const t = tryAdd('round', x, z, 1.05 + r() * 0.2, { interactive: true, minD: 4, pathGap: 2.2, palette: interactive.length % 4 === 3 ? BLOSSOM : undefined });
      if (t) { interactive.push(t); break; }
    }
  }
  // spirit grove on the north-east terrace
  for (let k = 0; k < 60; k++) {
    const x = 26 + r() * 16, z = -50 + r() * 22;
    const c = terrain.cellAt(x, z);
    if (c && c.h > 0 && c.t === 1 && ok(x, z, 4)) { forest.add('spirit', x, c.h, z, 0.9 + r() * 0.5); placed.push({ x, z }); }
  }
  // blossom trees near arrival and the lake
  for (let k = 0; k < 36; k++) {
    const near = k % 2 ? L.arrival : L.lake;
    const a = r() * 6.28, d = (k % 2 ? 9 : 16) + r() * 8;
    tryAdd('round', near.x + Math.cos(a) * d, near.z + Math.sin(a) * d, 0.9 + r() * 0.4, { palette: BLOSSOM });
  }
  // forest everywhere else
  for (let k = 0; k < 2600 && placed.length < 135; k++) {
    const x = (r() - 0.5) * 92, z = -56 + r() * 108;
    const dens = fbm(x * 0.05 + 7, z * 0.05);
    if (dens < 0.47) continue;
    if (Math.hypot(x - L.lake.x, z - L.lake.z) < 17) continue;
    const roll = r();
    const edge = Math.abs(x) > 34 || z < -46 || z > 40;
    const type = roll < (edge ? 0.55 : 0.3) ? 'pine' : 'round';
    tryAdd(type, x, z, 0.85 + r() * 0.55, { palette: roll > 0.96 ? AUTUMN : undefined, minD: 5 });
  }
  return interactive;
}

export { waterUniforms };
