// Collectible litter, interactive nature (trees, lake, nursery, windmill, campfire) and Leafy the guide.
import * as THREE from 'three';
import { ITEMS, makeItemModel } from './items.js?v=202612051148';
import { beamTexture, glowTexture } from './textures.js?v=202612051148';
import { drawIcon } from './icons.js?v=202612051148';
import { makeCanvas, toTexture, roundRect, wrapText, FONT, EMOJI, fillRich, TITLE, plainText, richHTML, measureRich } from './utils.js?v=202612051148';
import { sfx } from './audio.js?v=202612051148';
import { L } from './layout.js?v=202612051148';
import { WATER_Y, waterUniforms } from './terrain.js?v=202612051148';

const PLAN = {
  tree: ['Banana Peel', 'Apple Core', 'Dry Leaves'],
  lake: ['Plastic Bottle', 'Aluminium Can', 'Glass Bottle'],
  ground: ['Newspaper', 'Vegetable Peels', 'Battery', 'Paint Can', 'Old Medicines', 'CFL Bulb', 'Old Phone', 'Charger & Cable', 'Old Laptop', 'Headphones'],
};
export const TOTAL_ITEMS = PLAN.tree.length + PLAN.lake.length + PLAN.ground.length;

const beamMat = new THREE.MeshBasicMaterial({ map: beamTexture(), color: 0xffe27a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.6, depthWrite: false });
const shellMat = new THREE.MeshBasicMaterial({ color: 0xffe066, side: THREE.BackSide, transparent: true, opacity: 0.85, depthWrite: false });
let markerMat = null;
function litterMarker() {
  if (!markerMat) {
    const [c, g] = makeCanvas(160, 200);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(80, 190, 26, 7, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(80, 182); g.lineTo(52, 128); g.lineTo(108, 128); g.closePath(); g.fillStyle = '#f2a900'; g.fill();
    const gr = g.createLinearGradient(0, 10, 0, 150); gr.addColorStop(0, '#fff3a8'); gr.addColorStop(1, '#f2a900');
    g.beginPath(); g.arc(80, 78, 66, 0, Math.PI * 2); g.fillStyle = gr; g.fill();
    g.lineWidth = 9; g.strokeStyle = '#ffffff'; g.stroke();
    drawIcon(g, 'bag', 80, 80, 92);
    markerMat = new THREE.SpriteMaterial({ map: toTexture(c), depthWrite: false, transparent: true });
  }
  const s = new THREE.Sprite(markerMat);
  s.scale.set(0.42, 0.525, 1);
  s.renderOrder = 8;
  return s;
}

const beamGeos = {};
function beam(h = 3.2) {
  const g = new THREE.Group();
  const key = 'b' + h;
  if (!beamGeos[key]) {
    const a = new THREE.PlaneGeometry(0.55, h).translate(0, h / 2, 0), c = a.clone().rotateY(Math.PI / 2);
    const m = new THREE.BufferGeometry();
    for (const n of ['position', 'normal', 'uv']) {
      const A = a.attributes[n], C = c.attributes[n];
      const arr = new Float32Array(A.array.length * 2); arr.set(A.array); arr.set(C.array, A.array.length);
      m.setAttribute(n, new THREE.BufferAttribute(arr, A.itemSize));
    }
    const idx = Array.from(a.index.array); m.setIndex(idx.concat(idx.map((i) => i + 4)));
    beamGeos[key] = m;
  }
  const p = new THREE.Mesh(beamGeos[key], beamMat); p.renderOrder = 5; g.add(p);
  return g;
}

export function createQuests(app, interactiveTrees) {
  const { scene, terrain, fx, store, forest, props, critters } = app;
  const byName = Object.fromEntries(ITEMS.map((d) => [d.name, d]));
  const items = [];
  const v = new THREE.Vector3();

  const findSpot = (x, z) => {
    for (let r = 0; r < 6; r += 0.5) for (let a = 0; a < 6.28; a += 0.6) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (terrain.canStand(px, pz, 0.5) && !terrain.onPath(px, pz)) return new THREE.Vector3(px, 0, pz);
    }
    return new THREE.Vector3(x, 0, z);
  };

  function makeItem(def, kind, home) {
    const group = makeItemModel(def, { scale: 2.3 });
    group.position.copy(home);
    group.userData.lodFar = true; // litter stays visible from further away
    scene.add(group);
    const b = beam(kind === 'lake' ? 2.4 : 3.2); group.add(b);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 32), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; group.add(ring);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.25; group.add(hit);
    // glowing outline shell around the model (makes litter pop against the grass)
    const mdl = group.getObjectByName('model');
    const shell = mdl.clone();
    shell.name = 'shell';
    shell.traverse((o) => { if (o.isMesh) { o.material = shellMat; o.castShadow = false; } });
    shell.scale.setScalar(1.13); shell.position.set(0, 0, 0); shell.rotation.set(0, 0, 0);
    mdl.add(shell);
    const marker = litterMarker();
    marker.position.y = kind === 'lake' ? 1.25 : 1.55;
    group.add(marker);
    const it = { def, kind, home: home.clone(), group, beam: b, ring, hit, marker, shell, state: kind === 'tree' ? 'hidden' : 'idle', t: 0, phase: Math.random() * 6 };
    app.addTarget(hit, { hint: `{bag} Pick up: ${def.name}`, maxDist: kind === 'lake' ? 16 : 10, enabled: () => it.state === 'idle', onHover: () => (it.hover = true), onSelect: () => collect(it) });
    items.push(it);
    return it;
  }

  // ground litter along the path
  const nS = terrain.samples.length;
  PLAN.ground.forEach((name, i) => {
    const u = 0.045 + i * 0.093;
    const k = Math.min(nS - 1, Math.floor(u * (nS - 1)));
    const p = terrain.samples[k], t = terrain.curve.getTangentAt(u);
    const side = i % 2 ? 1 : -1;
    const home = findSpot(p.x - t.z * side * 3.6, p.z + t.x * side * 3.6);
    makeItem(byName[name], 'ground', home);
  });
  // floating in the lake
  (app.world?.lakeSpots || [[-2, 4], [3, -4], [1.5, 7.5]].map(([dx, dz]) => new THREE.Vector3(L.lake.x + dx, WATER_Y + 0.02, L.lake.z + dz))).forEach((spot, i) => {
    const home = spot.clone();
    makeItem(byName[PLAN.lake[i]], 'lake', home);
  });
  // hidden inside trees
  const hiddenTrees = [0, 1, 2].map((i) => interactiveTrees[Math.floor((interactiveTrees.length * (i + 0.5)) / 3)]).filter(Boolean);
  PLAN.tree.forEach((name, i) => {
    const tree = hiddenTrees[i % hiddenTrees.length];
    if (tree.hidden) return; // never stack two items in one tree
    const home = findSpot(tree.x + 1.8, tree.z + 1.2);
    const it = makeItem(byName[name], 'tree', home);
    it.tree = tree;
    tree.hidden = it;
    it.group.visible = false;
  });

  function collect(it) {
    if (it.state !== 'idle') return;
    it.state = 'collecting'; it.t = 0;
    it.from = it.group.position.clone();
    it.beam.visible = false; it.ring.visible = false; it.marker.visible = false;
    sfx.collect();
    fx.sparkle(it.group.position, 0xfff2a8, 18, 0.5);
    store.backpack.push(it.def);
    store.collected++;
    store.addCoins(5);
    fx.coinBurst(it.group.position.clone().add(v.set(0, 0.3, 0)), 2);
    app.hud.toast(`{bag} ${it.def.name} collected  (${store.collected}/${TOTAL_ITEMS})`, '#3a9d4f');
    if (it.kind === 'lake') {
      store.lakeCleaned++;
      if (store.lakeCleaned === PLAN.lake.length) { app.guide.say('The lake is clean again! {drop} Clean water matters for SDG 6 and SDG 14.', 6); store.addCoins(15); fx.coinBurst(it.group.position, 6); }
    }
    if (store.collected === 1) app.guide.say('Great! It’s in your backpack {bag}. Sort it later at the Recycling Arena {recycle}', 6);
    if (store.collected === TOTAL_ITEMS) app.guide.say('You found ALL the litter! {star} Head to the Recycling Arena to sort it.', 7);
    store.emit();
  }

  // ---- trees ----
  const hitGeo = new THREE.CylinderGeometry(1.6, 1.2, 5, 8);
  const invis = new THREE.MeshBasicMaterial({ visible: false });
  for (const tree of interactiveTrees) {
    const h = new THREE.Mesh(hitGeo, invis);
    h.position.set(tree.x, tree.y + 2.6, tree.z);
    scene.add(h);
    app.addTarget(h, { hint: '{tree} Shake the tree', maxDist: 9, onSelect: () => shakeTree(tree) });
  }
  function shakeTree(tree) {
    forest.shake(tree);
    sfx.rustle();
    const top = v.set(tree.x, tree.y + 3.2, tree.z);
    fx.leaves(top, 26, tree.palette ? ['#f6a8c8', '#f3b8d4', '#ffffff'] : undefined);
    if (!store.treesShaken.has(tree)) {
      store.treesShaken.add(tree);
      store.addCoins(2);
      fx.coinBurst(top.clone(), 2);
      if (store.treesShaken.size === 1) app.guide.say('Trees clean our air and are home to birds and insects  (SDG 15)', 5);
    }
    const it = tree.hidden;
    if (it && it.state === 'hidden') {
      it.state = 'falling'; it.t = 0;
      it.group.visible = true;
      it.from = new THREE.Vector3(tree.x, tree.y + 3, tree.z);
      it.group.position.copy(it.from);
      app.guide.say(`Oh! Some litter fell out of the tree: ${it.def.name}. Grab it!`, 5);
    }
    store.emit();
  }

  // ---- lake water ----
  const waterMesh = terrain.group.children.find((c) => c.material === terrain.waterMat);
  if (waterMesh) {
    app.addTarget(waterMesh, {
      hint: '{drop} Splash the water', maxDist: 14,
      onSelect: (holder, hit) => {
        if (!hit) return;
        critters.ripple(hit.point.x, hit.point.z, 1.3);
        fx.splash(hit.point, 0xcfefff, 22);
        sfx.splash();
        if (!store.splashed) { store.splashed = true; app.guide.say('Only 0.5% of Earth’s water is fresh water we can actually use. Let’s keep it clean! {drop}', 6); }
      },
    });
  }

  // ---- nursery ----
  const saplings = props.nurserySpots.map((p) => {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x5a3b22 }));
    mound.position.copy(p); mound.scale.y = 0.5; scene.add(mound);
    const sprout = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 5), new THREE.MeshLambertMaterial({ color: 0x6fbf3a }));
    sprout.position.copy(p).y += 0.2; scene.add(sprout);
    const s = { p: p.clone(), mound, sprout, tree: null, t: 0 };
    app.addTarget(mound, { hint: '{sprout} Plant a tree', maxDist: 10, enabled: () => !s.tree, onSelect: () => plant(s) });
    return s;
  });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x7bc043, flatShading: true });
  const barkMat = new THREE.MeshLambertMaterial({ color: 0x8a5a3a, flatShading: true });
  function plant(s) {
    if (s.tree) return;
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.8, 6), barkMat); trunk.position.y = 0.9; t.add(trunk);
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(k ? 0.75 : 1.0, 1), leafMat);
      b.position.set(k ? Math.cos(k * 2.1) * 0.6 : 0, k ? 2.0 : 2.5, k ? Math.sin(k * 2.1) * 0.6 : 0); t.add(b);
    }
    t.position.copy(s.p); t.scale.setScalar(0.01);
    scene.add(t);
    s.tree = t; s.t = 0; s.sprout.visible = false;
    store.planted++;
    store.addCoins(10);
    sfx.grow();
    fx.burst(s.p.clone().add(v.set(0, 0.5, 0)), '#7bc043', 40, 2, { gravity: 2, up: 1.5 });
    fx.coinBurst(s.p.clone().add(v.set(0, 1, 0)), 4);
    fx.floatText('+10 {tree}', s.p.clone().add(v.set(0, 2.5, 0)), '#9be15d');
    app.guide.say(store.planted === 1 ? 'You planted a tree! {tree} A grown tree can absorb around 20 kg of CO₂ every year (SDG 13).' : `Tree #${store.planted} planted! Forests protect life on land (SDG 15).`, 6);
    store.emit();
  }

  // ---- windmill ----
  const wmHit = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 6), invis);
  props.windmill.sails.getWorldPosition(wmHit.position);
  scene.add(wmHit);
  app.addTarget(wmHit, {
    hint: '{wind} Spin the windmill', maxDist: 22,
    onSelect: () => {
      props.windSpeed = 7;
      sfx.whoosh();
      if (!store.windmill) {
        store.windmill = true;
        props.lamps.setLit(true);
        store.addCoins(10);
        fx.coinBurst(wmHit.position.clone(), 5);
        app.guide.say('Wind power lit up the lanterns! {bolt} Clean energy is SDG 7.', 6);
        store.emit();
      }
    },
  });

  // ---- campfire ----
  const fireHit = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), invis);
  fireHit.position.set(L.campfire.x, 0.6, L.campfire.z); scene.add(fireHit);
  app.addTarget(fireHit, {
    hint: '{flame} Poke the campfire', maxDist: 10,
    onSelect: () => {
      for (let k = 0; k < 30; k++) fx.ember(fireHit.position);
      fx.burst(fireHit.position, '#ffb347', 30, 2.5, { gravity: -0.5, up: 2, size: 0.05, life: 1.2 });
      sfx.crackle();
      if (!store.fire) { store.fire = true; store.addCoins(2); app.guide.say('Never burn plastic or waste: it releases toxic smoke {hazard} that harms our health (SDG 3).', 6); store.emit(); }
    },
  });

  // ambient emitters
  const firePos = new THREE.Vector3(L.campfire.x, 0.7, L.campfire.z);
  fx.emitters.push({ every: 0.12, acc: 0, fn: () => fx.ember(firePos) });
  for (const c of props.chimneys) fx.emitters.push({ every: 0.5, acc: Math.random(), fn: () => fx.smoke(c) });

  let hintT = 0;
  return {
    items,
    shakeTree,
    remaining() { return items.filter((i) => i.state === 'idle' || i.state === 'hidden' || i.state === 'falling').length; },
    nearestTarget(camPos) {
      let best = null, bd = 1e9;
      for (const it of items) {
        const pos = it.state === 'idle' ? it.group.position : it.state === 'hidden' ? v.set(it.tree.x, 0, it.tree.z) : null;
        if (!pos) continue;
        const d = pos.distanceTo(camPos);
        if (d < bd) { bd = d; best = { pos: pos.clone(), label: it.state === 'hidden' ? '{tree} A tree is rustling…' : `{bag} ${it.def.name}`, d }; }
      }
      return best;
    },
    update(t, dt, camPos, hands) {
      waterUniforms.uDirty.value += ((1 - store.lakeCleaned / PLAN.lake.length) - waterUniforms.uDirty.value) * Math.min(1, dt * 1.5);
      hintT -= dt;
      for (const it of items) {
        if (it.state === 'idle') {
          const bob = it.kind === 'lake' ? Math.sin(t * 1.5 + it.phase) * 0.05 : 0.12 + Math.sin(t * 2 + it.phase) * 0.06;
          it.group.position.y = it.home.y + bob;
          const mdl = it.group.getObjectByName('model');
          mdl.rotation.y = t * 0.9 + it.phase;
          const hov = it.hover ? 1.18 : 1;
          mdl.scale.setScalar(2.3 * hov);
          it.hover = false;
          it.ring.scale.setScalar(1 + Math.sin(t * 3 + it.phase) * 0.08);
          it.marker.position.y = (it.kind === 'lake' ? 1.25 : 1.55) + Math.abs(Math.sin(t * 3.2 + it.phase)) * 0.22;
          shellMat.opacity = 0.55 + Math.sin(t * 5) * 0.3;
          if (hintT < 0 && it.group.position.distanceToSquared(camPos) < 900) fx.sparkle(v.copy(it.group.position).setY(it.group.position.y + 0.4), 0xfff2a8, 4, 0.5);
          // walk-over pickup & VR hand touch
          v.copy(it.group.position); v.y = camPos.y;
          if (hands && it.kind !== 'lake' && v.distanceTo(camPos) < 1.15) collect(it);
          else if (hands) for (const hp of hands) if (hp.distanceTo(it.group.position) < 0.45) { collect(it); break; }
        } else if (it.state === 'falling') {
          it.t += dt;
          const k = Math.min(1, it.t / 0.9);
          it.group.position.lerpVectors(it.from, it.home, k);
          it.group.position.y = THREE.MathUtils.lerp(it.from.y, it.home.y, k) + Math.sin(k * Math.PI) * 0.8 + (k === 1 ? 0 : 0);
          if (k >= 1) { it.state = 'idle'; fx.burst(it.home, '#d9c39a', 14, 1.2, { gravity: 5, up: 1 }); }
        } else if (it.state === 'collecting') {
          it.t += dt;
          const k = Math.min(1, it.t / 0.5);
          v.copy(camPos); v.y -= 0.4;
          it.group.position.lerpVectors(it.from, v, k * k);
          it.group.scale.setScalar(1 - k * 0.85);
          if (k >= 1) { it.state = 'gone'; it.group.visible = false; }
        } else if (it.state === 'hidden' && hintT < 0) {
          const tr = it.tree;
          if (Math.hypot(tr.x - camPos.x, tr.z - camPos.z) < 14) fx.sparkle(v.set(tr.x, tr.y + 2.8, tr.z), 0xfff2a8, 6, 1.2);
        }
      }
      if (hintT < 0) hintT = 1.2;
      for (const s of saplings) {
        if (!s.tree || s.t > 3) continue;
        s.t += dt;
        const k = Math.min(1, s.t / 2.5);
        const e = 1 - Math.pow(2, -10 * k) * Math.cos(k * 10); // springy grow
        s.tree.scale.setScalar(Math.max(0.01, e));
      }
    },
    reset() {
      for (const it of items) {
        it.group.scale.setScalar(1); it.beam.visible = true; it.ring.visible = true; it.marker.visible = true;
        it.group.position.copy(it.home);
        if (it.kind === 'tree') { it.state = 'hidden'; it.group.visible = false; } else { it.state = 'idle'; it.group.visible = true; }
      }
      for (const s of saplings) { if (s.tree) { scene.remove(s.tree); s.tree = null; } s.sprout.visible = true; }
      props.lamps.setLit(false);
      waterUniforms.uDirty.value = 1;
    },
  };
}

// ---------------- Leafy, the guide ----------------
// Leafy trails behind the player like a pet. Tips are stored quietly (a gold "!" shows there is
// something new) and the full info card appears only while the player points at Leafy.
export class Guide {
  constructor(app) {
    this.app = app;
    const g = new THREE.Group();
    this.group = g;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), new THREE.MeshBasicMaterial({ color: 0xc9f59a }));
    g.add(body);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x9dff7a, transparent: true, opacity: 0.7, depthWrite: false }));
    this.glow.scale.setScalar(0.42); g.add(this.glow);
    const eyeGeo = new THREE.SphereGeometry(0.012, 8, 6), eyeMat = new THREE.MeshBasicMaterial({ color: 0x1d2b14 });
    this.eyes = [-1, 1].map((s) => { const e = new THREE.Mesh(eyeGeo, eyeMat); e.position.set(s * 0.026, 0.012, 0.068); g.add(e); return e; });
    const leafShape = new THREE.Shape(); leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(0.08, 0.05, 0.16, 0); leafShape.quadraticCurveTo(0.08, -0.05, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape);
    const leafMat = new THREE.MeshBasicMaterial({ color: 0x5fbf3a, side: THREE.DoubleSide });
    this.wings = [-1, 1].map((s) => { const w = new THREE.Mesh(leafGeo, leafMat); w.position.set(s * 0.05, 0.02, -0.01); w.scale.x = s; g.add(w); return w; });
    const sprig = new THREE.Mesh(leafGeo, leafMat); sprig.position.set(0, 0.07, 0); sprig.rotation.z = Math.PI / 2.4; sprig.scale.setScalar(0.6); g.add(sprig);
    // "new tip" badge
    const [bc, bg] = makeCanvas(128, 128);
    bg.fillStyle = '#ffd23f'; bg.beginPath(); bg.arc(64, 64, 56, 0, Math.PI * 2); bg.fill();
    bg.lineWidth = 8; bg.strokeStyle = '#ffffff'; bg.stroke();
    bg.fillStyle = '#5a3a00'; bg.font = `84px ${TITLE}`; bg.textAlign = 'center'; bg.textBaseline = 'middle'; bg.fillText('!', 64, 70);
    this.badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: toTexture(bc), depthTest: false, depthWrite: false, transparent: true }));
    this.badge.scale.setScalar(0.07); this.badge.position.set(0, 0.15, 0); this.badge.visible = false;
    // invisible, generous hit sphere so Leafy is easy to point at
    this.hit = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
    // info card
    this.CW = 768; this.CH = 440;
    const [c, ctx] = makeCanvas(this.CW, this.CH);
    this.canvas = c; this.ctx = ctx; this.tex = toTexture(c);
    this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, depthTest: false, depthWrite: false, transparent: true }));
    this.bubble.scale.set(0.62, 0.62 * this.CH / this.CW, 1); this.bubble.renderOrder = 30; this.bubble.visible = false;
    this.root = new THREE.Group();
    this.root.add(g, this.badge, this.hit, this.bubble);
    for (const o of [g, this.badge, this.bubble]) o.traverse((x) => { x.renderOrder = Math.max(x.renderOrder, 25); });
    app.scene.add(this.root);
    // objective chevron on the ground ahead of the player
    this.pointer = new THREE.Group();
    const chev = new THREE.Shape();
    chev.moveTo(0, 0.32); chev.lineTo(0.26, -0.02); chev.lineTo(0.13, -0.02); chev.lineTo(0, 0.14); chev.lineTo(-0.13, -0.02); chev.lineTo(-0.26, -0.02); chev.lineTo(0, 0.32);
    const chevGeo = new THREE.ShapeGeometry(chev); chevGeo.rotateX(-Math.PI / 2);
    const chevMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, depthWrite: false });
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0x4a2c00, transparent: true, opacity: 0.55, depthWrite: false });
    this.chevs = [0, 1].map((k) => {
      const m = new THREE.Mesh(chevGeo, chevMat); m.position.z = -k * 0.24; m.renderOrder = 7;
      const edge = new THREE.Mesh(chevGeo, edgeMat); edge.scale.setScalar(1.3); edge.position.set(0, -0.01, 0.03); edge.renderOrder = 6; m.add(edge);
      this.pointer.add(m); return m;
    });
    this.pointer.visible = false;
    app.scene.add(this.pointer);
    app.addTarget(this.hit, {
      hint: '{leaf} Leafy: your tips and progress', maxDist: 6,
      enabled: () => this.root.visible,
      onHover: () => { this.hoverT = 0.25; },
      onSelect: () => { this.hoverT = 6; sfx.press(); },
    });
    this.msgs = []; this.unread = false;
    this.greetT = 0; this.hoverT = 0; this.cardT = 0; this.shown = false;
    this.target = null;
    this.visible = false;
    this.root.visible = false;
    this._v = new THREE.Vector3(); this._f = new THREE.Vector3(); this._w = new THREE.Vector3();
    this.moveDir = new THREE.Vector3(0, 0, -1); this.lastHead = null;
    this.placed = false;
  }
  // store a tip; it is shown when the player points at Leafy
  say(text) {
    if (this.msgs[0] === text) return;
    this.msgs = [text, ...this.msgs.filter((m) => m !== text)].slice(0, 2);
    this.unread = true; this.dirty = true;
  }
  // greet once when a round starts: Leafy floats in front for a few seconds, then drops behind
  greet(text) { this.clear(); this.greetText = text; this.greetT = 6; this.placed = false; this.dirty = true; }
  clear() { this.msgs = []; this.unread = false; this.greetT = 0; this.hoverT = 0; this.bubble.visible = false; this.shown = false; }
  draw() {
    const g = this.ctx, W = this.CW, H = this.CH, s = this.app.store;
    g.clearRect(0, 0, W, H);
    // the card is as tall as its content (the rest of the canvas stays transparent)
    const greeting = this.greetT > 0;
    const tip = greeting ? this.greetText : (this.msgs[0] || 'Point at me any time for tips and your progress!');
    g.font = `700 30px ${FONT}`;
    let n = 1, line = '';
    for (const w of String(tip || '').split(' ')) { const t = line ? line + ' ' + w : w; if (measureRich(g, t) > W - 76 && line) { n++; line = w; } else line = t; }
    n = Math.min(n, greeting ? 7 : 3);
    const y0 = 100 + n * 38 + 6;
    const obj = this.app.hud?.objectiveText || '';
    const ch = greeting ? y0 + 16 : Math.min(H, y0 + (obj ? 150 : 108) + 18);
    g.fillStyle = 'rgba(0,0,0,0.25)'; roundRect(g, 10, 14, W - 16, ch - 20, 36); g.fill();
    g.fillStyle = '#fffdf3'; roundRect(g, 4, 6, W - 16, ch - 20, 36); g.fill();
    g.lineWidth = 6; g.strokeStyle = '#5fbf3a'; roundRect(g, 4, 6, W - 16, ch - 20, 36); g.stroke();
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#3f9a24'; g.font = `34px ${TITLE}`; fillRich(g, '{leaf} Leafy', 32, 54);
    g.fillStyle = '#243b1c'; g.font = `700 30px ${FONT}`;
    wrapText(g, tip, 32, 100, W - 76, 38, n);
    if (!greeting) {
      // progress: four labelled cells, then the current objective
      const bh = ch - y0 - 30;
      g.fillStyle = '#e9f2dc'; roundRect(g, 24, y0, W - 60, bh, 22); g.fill();
      const cells = s.quick
        ? [['coin', s.coins, 'coins'], ['bag', s.backpack.length, 'in bag'], ['check', s.sorted.correct, 'sorted'], ['recycle', s.sorted.correct + s.sorted.wrong ? Math.round(100 * s.sorted.correct / (s.sorted.correct + s.sorted.wrong)) + '%' : '-', 'correct']]
        : [['coin', s.coins, 'coins'], ['goal', `${s.goals.size}/17`, 'goals'], ['bag', `${s.collected}/${TOTAL_ITEMS}`, 'litter'], ['apple', s.apples, 'apples']];
      const cw = (W - 60) / 4;
      cells.forEach(([ic, val, lab], i) => {
        const cx = 24 + cw * i + 22;
        drawIcon(g, ic, cx + 18, y0 + 40, 38);
        g.fillStyle = '#1f3a17'; g.font = `34px ${TITLE}`; g.textAlign = 'left'; g.fillText(String(val), cx + 44, y0 + 52);
        g.fillStyle = '#5b7a4c'; g.font = `600 21px ${FONT}`; g.fillText(lab, cx + 2, y0 + 88);
      });
      if (obj) { g.fillStyle = '#2d4a22'; g.font = `600 26px ${FONT}`; wrapText(g, obj, 40, y0 + 128, W - 110, 32, 1); }
    }
    this.tex.needsUpdate = true;
  }
  setObjective(pos) { this.target = pos; }
  update(t, dt, camera) {
    if (!this.visible) { this.root.visible = false; this.pointer.visible = false; return; }
    this.root.visible = true;
    const head = camera.getWorldPosition(this._w);
    const xr = this.app.renderer.xr.isPresenting;
    camera.getWorldDirection(this._f); this._f.y = 0; this._f.normalize();
    // walking direction (Leafy trails behind it; standing still, Leafy stays where it is)
    if (!this.lastHead) this.lastHead = head.clone();
    const mv = this._v.set(head.x - this.lastHead.x, 0, head.z - this.lastHead.z);
    const ml = mv.length();
    if (ml > 0.004 && ml < 2) this.moveDir.lerp(mv.divideScalar(ml), 1 - Math.exp(-dt * 3)).normalize();
    this.lastHead.copy(head);
    let want;
    if (this.greetT > 0 || !this.placed) {
      if (!this.placed) this.moveDir.copy(this._f);
      want = head.clone().addScaledVector(this._f, 1.0).addScaledVector(new THREE.Vector3(-this._f.z, 0, this._f.x), -0.35);
      want.y = head.y - (xr ? 0.15 : 0.25);
    } else {
      const side = new THREE.Vector3(-this.moveDir.z, 0, this.moveDir.x);
      want = head.clone().addScaledVector(this.moveDir, -1.15).addScaledVector(side, -0.5);
      want.y = head.y - 0.2;
    }
    want.y += Math.sin(t * 2.2) * 0.03;
    if (!this.placed) { this.root.position.copy(want); this.placed = true; }
    this.root.position.lerp(want, 1 - Math.exp(-dt * 2.6));
    // never drift through the player's head
    const off = this._v.subVectors(this.root.position, head); off.y = 0;
    if (off.length() < 0.55) { off.setLength(0.55); this.root.position.x = head.x + off.x; this.root.position.z = head.z + off.z; }
    this.group.lookAt(head);
    this.wings[0].rotation.y = Math.sin(t * 14) * 0.7; this.wings[1].rotation.y = -Math.sin(t * 14) * 0.7;
    const blink = (t % 3.5) < 0.12 ? 0.15 : 1;
    this.eyes.forEach((e) => (e.scale.y = blink));
    // card: while greeting, or while pointed at
    if (this.greetT > 0) { this.greetT -= dt; if (this.greetT <= 0) this.dirty = true; }
    if (this.hoverT > 0) this.hoverT -= dt;
    const show = this.greetT > 0 || this.hoverT > 0;
    if (show) {
      if (this.hoverT > 0 && this.unread) { this.unread = false; this.dirty = true; }
      this.cardT -= dt;
      if (!this.shown || this.dirty || this.cardT <= 0) { this.draw(); this.dirty = false; this.cardT = 0.5; }
      // open the card on the side of Leafy that faces the middle of the view
      const rx = -this._f.z, rz = this._f.x;
      const side = (this.root.position.x - head.x) * rx + (this.root.position.z - head.z) * rz > 0.15 ? -1 : 1;
      this.bubble.position.set(rx * 0.4 * side, 0.2, rz * 0.4 * side);
    }
    if (show && !this.shown) sfx.press();
    this.shown = show;
    this.bubble.visible = show;
    this.badge.visible = this.unread && !show;
    this.badge.position.y = 0.15 + Math.abs(Math.sin(t * 4)) * 0.03;
    this.glow.material.color.setHex(this.unread ? 0xffe27a : 0x9dff7a);
    this.glow.scale.setScalar(this.unread ? 0.42 + Math.sin(t * 5) * 0.06 : 0.42);
    // ground chevron pointing to the objective
    const tg = this.target;
    let pv = false;
    if (tg && !this.app.ar) {
      const d = Math.hypot(tg.x - head.x, tg.z - head.z);
      if (d > 3) {
        pv = true;
        const px = head.x + this._f.x * 2.6, pz = head.z + this._f.z * 2.6;
        const gy = this.app.terrain.groundY(px, pz);
        this.pointer.position.set(px, Math.max(gy, WATER_Y) + 0.08, pz);
        this.pointer.rotation.y = Math.atan2(-(tg.x - px), -(tg.z - pz));
        const k = (t * 1.6) % 1;
        this.chevs[0].position.z = -k * 0.24; this.chevs[1].position.z = -0.24 - k * 0.24;
        this.chevs[0].material.opacity = 0.9;
      }
    }
    this.pointer.visible = pv;
  }
}
