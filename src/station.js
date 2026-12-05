// Recycling Arena: sort the litter from your backpack (and a timed Rush challenge).
import * as THREE from 'three';
import { BINS, ITEMS, binById, makeItemModel, shuffled } from './items.js?v=202612051148';
import { L } from './layout.js?v=202612051148';
import { materials, box } from './textures.js?v=202612051148';
import { flaredRoof, wm, mergeStatic } from './world.js?v=202612051148';
import { drawIcon } from './icons.js?v=202612051148';
import { makeCanvas, toTexture, roundRect, wrapText, labelTexture, FONT, EMOJI, fillRich, TITLE, plainText, richHTML } from './utils.js?v=202612051148';
import { sfx } from './audio.js?v=202612051148';
import { glowTexture } from './textures.js?v=202612051148';

const G = 9.8;
const SPOT = L.stationSpot;
const TRAY = { x: 0, z: SPOT.z - 1.15, y: 0.95, hw: 0.85, hd: 0.3 };
const BIN_Z = SPOT.z - 3.6;
const BIN_XS = [-2.4, -0.8, 0.8, 2.4];
const BIN_TOP = 1.0, BIN_R = 0.42;
const RUSH_TIME = 60;

export class Station {
  constructor(app) {
    this.app = app;
    const { scene, terrain } = app;
    const m = materials();
    this.root = new THREE.Group();
    scene.add(this.root);
    this.items = [];
    this.queue = [];
    this.state = 'idle';
    this.stats = { coins: 0, correct: 0, wrong: 0, streak: 0, best: 0, total: 0 };
    this.timeLeft = 0;
    this.spawnT = 0;
    this.raycaster = new THREE.Raycaster();
    this._v = new THREE.Vector3();

    // tray table
    const tray = new THREE.Group();
    const top = box(TRAY.hw * 2, 0.08, TRAY.hd * 2, m.woodLight, 1); top.position.y = TRAY.y - 0.04; tray.add(top);
    const lip = box(TRAY.hw * 2, 0.06, 0.05, m.woodDark); lip.position.set(0, TRAY.y + 0.02, TRAY.hd); tray.add(lip);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const leg = box(0.08, TRAY.y - 0.08, 0.08, m.woodDark); leg.position.set(sx * (TRAY.hw - 0.08), (TRAY.y - 0.08) / 2, sz * (TRAY.hd - 0.06)); tray.add(leg); }
    tray.position.set(TRAY.x, 0, TRAY.z);
    this.root.add(tray);
    terrain.addBox(TRAY.x, TRAY.z, TRAY.hw, TRAY.hd, 0);
    this.trayGlow = new THREE.Mesh(new THREE.PlaneGeometry(TRAY.hw * 2 - 0.1, TRAY.hd * 2 - 0.1), new THREE.MeshBasicMaterial({ color: 0x9dff7a, transparent: true, opacity: 0, depthWrite: false }));
    this.trayGlow.rotation.x = -Math.PI / 2; this.trayGlow.position.set(TRAY.x, TRAY.y + 0.005, TRAY.z); this.root.add(this.trayGlow);

    // bins
    this.bins = BINS.map((b, i) => {
      const g = new THREE.Group();
      g.position.set(BIN_XS[i], 0, BIN_Z);
      const col = new THREE.Color(b.color);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(BIN_R, BIN_R * 0.86, BIN_TOP, 28, 1, true), new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide }));
      body.position.y = BIN_TOP / 2; body.castShadow = true; g.add(body);
      const inner = new THREE.Mesh(new THREE.CircleGeometry(BIN_R * 0.86, 24), new THREE.MeshBasicMaterial({ color: 0x1a1410 }));
      inner.rotation.x = -Math.PI / 2; inner.position.y = 0.15; g.add(inner);
      for (const [y, r] of [[BIN_TOP, BIN_R], [BIN_TOP * 0.55, BIN_R * 0.93], [0.08, BIN_R * 0.87]]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(r + 0.01, 0.035, 6, 32), m.woodDark);
        hoop.rotation.x = Math.PI / 2; hoop.position.y = y; g.add(hoop);
      }
      const label = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.45), new THREE.MeshBasicMaterial({ map: binLabel(b), transparent: true }));
      label.position.set(0, 0.55, BIN_R * 0.93 + 0.03); g.add(label);
      const icon = new THREE.Object3D(); // (bin name + icon now live on the open lid)
      // hinged lid (standing open; it chomps when an item lands)
      const lid = new THREE.Group(); lid.position.set(0, BIN_TOP, -BIN_R); g.add(lid);
      const lidMesh = new THREE.Mesh(new THREE.CylinderGeometry(BIN_R + 0.05, BIN_R + 0.05, 0.08, 28), new THREE.MeshLambertMaterial({ color: col.clone().multiplyScalar(0.82) }));
      lidMesh.position.set(0, 0.04, BIN_R); lidMesh.castShadow = true; lid.add(lidMesh);
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.07), m.woodDark); knob.position.set(0, 0.12, BIN_R * 1.6); lid.add(knob);
      const decal = new THREE.Mesh(new THREE.CircleGeometry(BIN_R + 0.02, 40), new THREE.MeshBasicMaterial({ map: binLidTexture(b) }));
      decal.rotation.x = Math.PI / 2; decal.position.set(0, -0.005, BIN_R); lid.add(decal);
      lid.rotation.x = -2.25;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.68, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
      const collider = new THREE.Mesh(new THREE.CylinderGeometry(BIN_R + 0.15, BIN_R + 0.1, BIN_TOP + 0.9, 10), new THREE.MeshBasicMaterial({ visible: false }));
      collider.position.y = (BIN_TOP + 0.9) / 2; g.add(collider);
      this.root.add(g);
      terrain.addCircle(BIN_XS[i], BIN_Z, BIN_R + 0.1);
      return { def: b, g, body, icon, ring, collider, lid, pulse: 0, shake: 0, hint: 0, x: BIN_XS[i], z: BIN_Z };
    });

    // scoreboard
    const [c, ctx] = makeCanvas(1024, 512);
    this.sbCanvas = c; this.sbCtx = ctx; this.sbTex = toTexture(c);
    const sb = new THREE.Group();
    const frame = box(4.8, 2.6, 0.16, m.woodDark); frame.position.y = 2.75; sb.add(frame);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.25), new THREE.MeshBasicMaterial({ map: this.sbTex })); face.position.set(0, 2.75, 0.09); sb.add(face);
    for (const s of [1, -1]) { const p = box(0.2, 4.2, 0.2, m.woodDark); p.position.set(s * 2.35, 2.1, -0.06); sb.add(p); }
    const roof = mergeStatic(flaredRoof({ ix: 2.3, iz: 0.08, ox: 2.9, oz: 0.62, h: 0.42, lift: 0.28, ridge: 0.06, trim: 0.045, tipScale: 0.6 }, wm().tiles, wm().under, wm().goldFlat)); roof.position.y = 4.05; sb.add(roof);
    sb.position.set(0, 0, BIN_Z - 1.9);
    this.root.add(sb);
    this.sb = sb; this.sbDecor = sb.children.filter((o) => o !== face && o !== frame);
    terrain.addBox(0, BIN_Z - 1.9, 2.5, 0.3, 0);

    // buttons
    this.buttons = [
      { x: -2.35, label: '{bag} SORT BACKPACK', color: 0x3fbf5a, act: () => this.startSort() },
      { x: 2.35, label: '{bolt} RUSH CHALLENGE', color: 0xff9f1c, act: () => this.startRush() },
    ].map((b) => {
      const g = new THREE.Group();
      g.position.set(b.x, 0, SPOT.z - 0.4);
      const ped = box(0.5, 0.9, 0.5, m.stoneFlat, 0.8); ped.position.y = 0.45; g.add(ped);
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.1, 24), new THREE.MeshLambertMaterial({ color: b.color, emissive: b.color, emissiveIntensity: 0.4 }));
      btn.position.y = 0.95; g.add(btn);
      const lbl = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture('', b.label, { w: 512, h: 96, fontSize: 40 }), depthWrite: false }));
      lbl.scale.set(0.95, 0.18, 1); lbl.position.y = 1.32; g.add(lbl);
      this.root.add(g);
      terrain.addCircle(b.x, SPOT.z - 0.4, 0.4);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.y = 1.0; g.add(hit);
      const o = { ...b, g, btn, lbl, press: 0 };
      app.addTarget(hit, { hint: b.label, maxDist: 8, enabled: () => this.state === 'idle' || this.state === 'done', onSelect: () => { o.press = 1; sfx.press(); b.act(); } });
      return o;
    });

    // exit portal
    this.portal = new THREE.Group();
    this.portal.position.set(5.6, 0, SPOT.z + 1.8);
    this.portal.rotation.y = -0.9;
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.12, 10, 40), new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x7a5a00 }));
    ringM.position.y = 1.4; this.portal.add(ringM);
    this.portalMat = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uTime;
        void main(){ vec2 p = vUv - 0.5; float r = length(p) * 2.0; float a = atan(p.y, p.x);
          float sw = sin(a * 5.0 + r * 12.0 - uTime * 4.0) * 0.5 + 0.5;
          vec3 c = mix(vec3(0.25, 0.85, 0.55), vec3(0.6, 0.95, 1.0), sw);
          c = mix(c, vec3(1.0), smoothstep(0.6, 0.0, r) * 0.6);
          gl_FragColor = vec4(c, smoothstep(1.0, 0.85, r) * (0.65 + sw * 0.3)); }`,
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.08, 40), this.portalMat);
    disc.position.y = 1.4; this.portal.add(disc);
    const plbl = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture('', '{sparkle} FINISH {sparkle}', { w: 512, h: 96, fontSize: 46 }), depthWrite: false }));
    plbl.scale.set(1.2, 0.22, 1); plbl.position.y = 2.95; this.portal.add(plbl);
    this.portal.visible = false;
    this.root.add(this.portal);
    app.addTarget(disc, { hint: '{sparkle} Finish your adventure', maxDist: 14, enabled: () => this.portal.visible, onSelect: () => this.finish() });

    this.beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x9dff7a, transparent: true, opacity: 0.6, depthWrite: false }));
    this.beacon.position.set(0, 7, BIN_Z); this.beacon.scale.setScalar(4); this.root.add(this.beacon);

    this.dirty = true;
    this.drawT = 0;
  }

  get playing() { return this.state === 'sort' || this.state === 'rush'; }

  // AR: pull the arena in so it fits a real room (the player stands right behind the tray)
  setAR(on) {
    this.ar = on;
    const xs = on ? [-1.575, -0.525, 0.525, 1.575] : BIN_XS, z = on ? SPOT.z - 2.45 : BIN_Z;
    this.bins.forEach((b, i) => { b.x = xs[i]; b.z = z; b.g.position.set(xs[i], 0, z); });
    this.buttons.forEach((b) => b.g.position.set(on ? Math.sign(b.x) * 1.15 : b.x, 0, on ? SPOT.z - 0.15 : SPOT.z - 0.4));
    // scoreboard: a small eye-level panel front-right, turned to face the player
    if (on) { this.sb.position.set(2.65, 0.45, SPOT.z - 1.75); this.sb.rotation.y = Math.atan2(0 - 2.65, (SPOT.z - 0.2) - (SPOT.z - 1.75)); }
    else { this.sb.position.set(0, 0, BIN_Z - 1.9); this.sb.rotation.y = 0; }
    this.sb.scale.setScalar(on ? 0.42 : 1);
    for (const o of this.sbDecor) o.visible = !on;
    this.beacon.visible = !on;
    if (on) { this.portal.position.set(-2.2, 0, SPOT.z - 1.4); this.portal.rotation.y = Math.atan2(0 + 2.2, (SPOT.z - 0.2) - (SPOT.z - 1.4)); }
    else { this.portal.position.set(5.6, 0, SPOT.z + 1.8); this.portal.rotation.y = -0.9; }
  }

  nearStation(camPos) { return Math.hypot(camPos.x - SPOT.x, camPos.z - (SPOT.z - 1)) < 7; }

  startSort() {
    const store = this.app.store;
    if (!store.backpack.length) {
      this.app.guide.say('Your backpack is empty! {bag} Explore the island and pick up the glowing litter first.', 6);
      this.app.hud.toast('{bag} Backpack is empty: go find litter on the island!', '#e0453a');
      return;
    }
    this.state = 'sort';
    this.queue = store.backpack.splice(0);
    this.stats = { coins: 0, correct: 0, wrong: 0, streak: 0, best: 0, total: this.queue.length };
    this.spawnT = 0.6;
    this.app.guide.say('Grab the item on the table and throw it into the right bin! Point at a bin and let go to auto-throw. {goal}', 7);
    sfx.go();
    this.dirty = true;
    store.emit();
  }

  startRush() {
    this.state = 'countdown';
    this.cd = 3.2;
    this.lastCd = 4;
    this.stats = { coins: 0, correct: 0, wrong: 0, streak: 0, best: 0, total: 0 };
    this.bag = [];
    this.app.guide.say('{bolt} Rush! Sort as many items as you can in 60 seconds. Streaks give a combo bonus!', 5);
    this.dirty = true;
  }

  spawn(def) {
    const group = makeItemModel(def, { scale: 1.7 });
    const x = TRAY.x + (Math.random() - 0.5) * (TRAY.hw * 1.3);
    group.position.set(x, TRAY.y, TRAY.z + (Math.random() - 0.5) * 0.15);
    this.root.add(group);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.12; group.add(hit);
    const it = { def, group, hit, state: 'tray', vel: new THREE.Vector3(), spin: new THREE.Vector3(), t: 0, restT: 0, holder: null, model: group.getObjectByName('model'), label: group.getObjectByName('label') };
    this.app.addTarget(hit, {
      hint: `{hand} Grab: ${def.name}`, maxDist: 8, grab: true,
      enabled: () => it.state === 'tray' || it.state === 'rest',
      onHover: () => (it.hover = true),
      onSelect: (holder) => this.grab(it, holder),
    });
    this.items.push(it);
    this.app.fx.burst(group.position.clone().add(this._v.set(0, 0.15, 0)), '#ffffff', 20, 1.2, { gravity: 1, up: 0.8, size: 0.05, life: 0.6 });
    sfx.press();
    return it;
  }

  grab(it, holder) {
    if (holder.held) return;
    it.state = 'held'; it.holder = holder; holder.held = it;
    it.pull = it.group.position.distanceTo(holder.getHoldPosition(this._v)) > 0.2;
    if (it.label) it.label.visible = false;
    sfx.grab();
    holder.pulse?.(0.4, 40);
  }

  // called by input when the holder lets go
  release(holder, vel, ray) {
    const it = holder.held;
    if (!it) return;
    holder.held = null; it.holder = null;
    this.lastHolder = holder;
    if (it.label) it.label.visible = true;
    let bin = null;
    if (ray) {
      this.raycaster.set(ray.origin, ray.direction);
      this.raycaster.far = 20;
      const hits = this.raycaster.intersectObjects(this.bins.map((b) => b.collider), false);
      if (hits.length) bin = this.bins.find((b) => b.collider === hits[0].object);
    }
    if (!bin && vel) {
      const hs = Math.hypot(vel.x, vel.z);
      if (hs > 0.9) {
        let best = 0.35;
        for (const b of this.bins) {
          const dx = b.x - it.group.position.x, dz = b.z - it.group.position.z;
          const ang = Math.acos(Math.max(-1, Math.min(1, (dx * vel.x + dz * vel.z) / (Math.hypot(dx, dz) * hs))));
          if (ang < best) { best = ang; bin = b; }
        }
      }
    }
    if (bin) { this.arcTo(it, bin); sfx.whoosh(); return; }
    it.state = 'flying';
    it.vel.copy(vel || this._v.set(0, 0, 0));
    it.spin.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
  }

  tossTo(holder, binIndex) {
    const it = holder.held;
    if (!it) return;
    holder.held = null; it.holder = null;
    if (it.label) it.label.visible = true;
    this.arcTo(it, this.bins[binIndex]);
    sfx.whoosh();
  }

  arcTo(it, bin, redirect = false) {
    const p = it.group.position;
    const tx = bin.x, ty = BIN_TOP - 0.25, tz = bin.z;
    const d = Math.hypot(tx - p.x, tz - p.z);
    const t = THREE.MathUtils.clamp(0.45 + d * 0.11, 0.55, 1.0);
    it.vel.set((tx - p.x) / t, (ty - p.y + 0.5 * G * t * t) / t, (tz - p.z) / t);
    it.spin.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
    it.state = redirect ? 'redirect' : 'flying';
    it.assist = bin;
  }

  evaluate(it, bin) {
    const { store, fx, guide, hud } = this.app;
    const top = new THREE.Vector3(bin.x, BIN_TOP + 0.2, bin.z);
    if (it.state === 'redirect') {
      it.state = 'sorting'; it.t = 0; it.sinkFrom = it.group.position.clone();
      bin.pulse = 1;
      fx.burst(top, bin.def.color, 18, 1.5, { gravity: 3, up: 1 });
      return;
    }
    const ok = it.def.bin === bin.def.id;
    if (ok) {
      const s = this.stats;
      s.streak++; s.best = Math.max(s.best, s.streak); s.correct++;
      const mult = this.state === 'rush' ? Math.min(5, 1 + Math.floor(s.streak / 3)) : 1;
      const pts = this.state === 'rush' ? 10 * mult : 20;
      s.coins += pts;
      store.addCoins(pts);
      store.sorted.correct++;
      fx.confetti(top, [bin.def.color, '#ffffff', '#ffd23f'], 50);
      fx.coinBurst(top, Math.min(3 + mult, 8));
      fx.floatText(`+${pts}${mult > 1 ? '  ×' + mult : ''}`, top.clone().add(this._v.set(0, 0.6, 0)), '#ffd23f', 1.2);
      sfx.correct();
      this.lastHolder?.pulse?.(0.8, 80);
      bin.pulse = 1;
      it.state = 'sorting'; it.t = 0; it.sinkFrom = it.group.position.clone();
      if (s.streak > 0 && s.streak % 5 === 0) { hud.toast(`{flame} ${s.streak} in a row!${this.state === 'rush' ? ` Combo ×${mult}` : ''}`, '#ff9f1c'); sfx.fanfare(); }
    } else {
      const right = binById[it.def.bin];
      this.stats.wrong++; this.stats.streak = 0;
      store.sorted.wrong++;
      fx.burst(top, '#ff3b30', 36, 2, { gravity: 4, up: 1 });
      fx.floatText('{cross} Wrong bin', top.clone().add(this._v.set(0, 0.6, 0)), '#ff6b5e', 1.1);
      sfx.wrong();
      bin.shake = 0.6;
      const rb = this.bins.find((b) => b.def.id === right.id);
      rb.hint = 2.5;
      guide.say(`${it.def.name} goes in {${right.icon}} ${right.label}. ${it.def.tip}`, 7);
      hud.toast(`${it.def.name} → {${right.icon}} ${right.label}`, '#e0453a', 4);
      // bounce out, then fly into the right bin
      it.state = 'bounce'; it.t = 0;
      it.vel.set((Math.random() - 0.5) * 1, 3, 1.5);
      it.redirectBin = rb;
    }
    this.dirty = true;
    store.emit();
  }

  removeItem(it) {
    this.root.remove(it.group);
    this.app.removeTarget(it.hit);
    const i = this.items.indexOf(it);
    if (i >= 0) this.items.splice(i, 1);
  }

  finishSession() {
    const { fx, guide, hud, store } = this.app;
    const s = this.stats;
    const mode = this.state;
    this.state = 'done';
    this.portal.visible = true;
    sfx.fanfare();
    fx.fireworks(new THREE.Vector3(0, 0, BIN_Z - 2), 8);
    const acc = s.correct + s.wrong ? Math.round((s.correct / (s.correct + s.wrong)) * 100) : 0;
    if (mode === 'rush') {
      store.rushBest = Math.max(store.rushBest || 0, s.coins);
      guide.say(`Time! You sorted ${s.correct} items with ${acc}% accuracy. {star} Walk into the {sparkle} portal to finish, or play again!`, 8);
    } else {
      const left = this.app.quests.remaining();
      guide.say(left > 0
        ? `Well done! ${acc}% sorted correctly. {star} There are still ${left} pieces of litter on the island: find them, or step into the {sparkle} portal to finish.`
        : `Perfect clean-up! ${acc}% correct. {globe} Step into the {sparkle} portal to see your final score!`, 9);
    }
    hud.toast(`{recycle} Sorting complete: ${acc}% correct`, '#3a9d4f', 4);
    this.dirty = true;
  }

  finish() {
    if (this.finished) return;
    this.finished = true;
    sfx.portal();
    this.app.finish();
  }

  update(dt, t, camPos) {
    const { fx, hud } = this.app;
    this.portalMat.uniforms.uTime.value = t;
    this.beacon.material.opacity = (this.app.store.backpack.length && this.state === 'idle') ? 0.45 + Math.sin(t * 3) * 0.2 : 0;
    this.trayGlow.material.opacity = this.items.some((i) => i.state === 'tray') ? 0.25 + Math.sin(t * 4) * 0.15 : 0;
    if (this.portal.visible) {
      this.portal.children[0].rotation.z = t * 0.6;
      if (Math.hypot(camPos.x - this.portal.position.x, camPos.z - this.portal.position.z) < 1.0) this.finish();
    }
    for (const b of this.buttons) {
      b.press = Math.max(0, b.press - dt * 4);
      b.btn.position.y = 0.95 - b.press * 0.05;
      const on = this.state === 'idle' || this.state === 'done';
      b.btn.material.emissiveIntensity = on ? 0.35 + Math.sin(t * 4) * 0.25 : 0.05;
      b.lbl.material.opacity = on ? 1 : 0.35;
    }
    for (const b of this.bins) {
      b.pulse = Math.max(0, b.pulse - dt * 2.5);
      b.shake = Math.max(0, b.shake - dt);
      b.hint = Math.max(0, b.hint - dt);
      const s = 1 + Math.sin(b.pulse * Math.PI) * 0.15;
      b.g.scale.set(s, 1 + b.pulse * 0.1, s);
      b.g.rotation.z = Math.sin(t * 45) * 0.06 * b.shake;
      b.lid.rotation.x = -2.25 + Math.sin(b.pulse * Math.PI) * 0.9 + (b.hint > 0 ? Math.sin(t * 18) * 0.12 : 0);
      b.ring.material.opacity = 0.35 + (b.hint > 0 ? 0.5 * (0.5 + 0.5 * Math.sin(t * 12)) : 0) + b.pulse * 0.4;
      b.ring.scale.setScalar(1 + (b.hint > 0 ? 0.25 : 0) + b.pulse * 0.3);
    }

    // state machine
    if (this.state === 'countdown') {
      this.cd -= dt;
      const n = Math.ceil(this.cd);
      if (n !== this.lastCd && n > 0) { this.lastCd = n; sfx.tick(); fx.floatText(String(n), new THREE.Vector3(TRAY.x, 1.9, TRAY.z), '#ffffff', 1.6); }
      if (this.cd <= 0) { this.state = 'rush'; this.timeLeft = RUSH_TIME; this.spawnT = 0; sfx.go(); fx.floatText('GO!', new THREE.Vector3(TRAY.x, 1.9, TRAY.z), '#3ae374', 1.8); }
      this.dirty = true;
    } else if (this.state === 'sort') {
      if (!this.items.length) {
        if (this.queue.length) { this.spawnT -= dt; if (this.spawnT <= 0) { this.spawn(this.queue.shift()); this.spawnT = 0.5; this.dirty = true; } }
        else this.finishSession();
      }
    } else if (this.state === 'rush') {
      const prev = Math.ceil(this.timeLeft);
      this.timeLeft -= dt;
      if (Math.ceil(this.timeLeft) !== prev) { this.dirty = true; if (this.timeLeft < 5.5 && this.timeLeft > 0) sfx.tick(); }
      const p = 1 - this.timeLeft / RUSH_TIME;
      this.spawnT -= dt;
      const onTray = this.items.filter((i) => i.state === 'tray' || i.state === 'held').length;
      if (this.spawnT <= 0 && onTray < 3) {
        if (!this.bag.length) this.bag = shuffled(ITEMS);
        this.spawn(this.bag.pop());
        this.spawnT = 2.0 - p * 1.0;
      }
      if (this.timeLeft <= 0) {
        for (const it of this.items.slice()) { if (it.holder) it.holder.held = null; fx.burst(it.group.position, '#ffffff', 12, 1); this.removeItem(it); }
        this.finishSession();
      }
    }

    // items
    for (const it of this.items.slice()) this.updateItem(it, dt, t);

    if (this.dirty) { this.drawT -= dt; if (this.drawT <= 0) { this.draw(); this.drawT = 0.15; this.dirty = false; } }
    hud.setGame(this.state === 'rush' ? { time: Math.max(0, Math.ceil(this.timeLeft)), combo: Math.min(5, 1 + Math.floor(this.stats.streak / 3)) } : null);
  }

  updateItem(it, dt, t) {
    const p = it.group.position;
    const prevY = p.y;
    switch (it.state) {
      case 'tray':
        p.y = TRAY.y;
        it.model.rotation.y += dt * 0.8;
        it.model.scale.setScalar(1.7 * (it.hover ? 1.2 : 1));
        it.hover = false;
        break;
      case 'held': {
        const target = it.holder.getHoldPosition(this._v);
        if (it.pull) { p.lerp(target, 1 - Math.exp(-dt * 20)); if (p.distanceTo(target) < 0.04) it.pull = false; }
        else p.copy(target);
        it.model.rotation.y += dt * 1.5;
        it.model.scale.setScalar(1.7);
        it.holder.track?.(p);
        break;
      }
      case 'flying': case 'redirect': case 'bounce': {
        it.vel.y -= G * dt;
        p.addScaledVector(it.vel, dt);
        it.model.rotation.x += it.spin.x * dt; it.model.rotation.z += it.spin.z * dt;
        if (it.state === 'bounce') {
          it.t += dt;
          if (it.t > 0.45) this.arcTo(it, it.redirectBin, true);
          break;
        }
        // bins
        for (const b of this.bins) {
          const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz);
          const caught = (d < BIN_R * 0.95 && prevY >= BIN_TOP && p.y < BIN_TOP) || (it.assist === b && d < 0.3 && p.y < BIN_TOP + 0.1 && it.vel.y < 0);
          if (caught) { this.evaluate(it, b); return; }
          if (d < BIN_R + 0.08 && p.y < BIN_TOP && p.y > 0) {
            const nx = dx / (d || 1), nz = dz / (d || 1);
            p.x = b.x + nx * (BIN_R + 0.08); p.z = b.z + nz * (BIN_R + 0.08);
            const vn = it.vel.x * nx + it.vel.z * nz;
            if (vn < 0) { it.vel.x -= 1.6 * vn * nx; it.vel.z -= 1.6 * vn * nz; }
            it.vel.multiplyScalar(0.6);
          }
        }
        // tray
        if (Math.abs(p.x - TRAY.x) < TRAY.hw && Math.abs(p.z - TRAY.z) < TRAY.hd && prevY >= TRAY.y && p.y < TRAY.y) {
          p.y = TRAY.y; it.state = 'tray'; it.vel.set(0, 0, 0); it.model.rotation.set(0, it.model.rotation.y, 0); break;
        }
        if (p.y < 0.02) {
          p.y = 0.02; it.vel.y *= -0.35; it.vel.x *= 0.7; it.vel.z *= 0.7; it.spin.multiplyScalar(0.6);
          if (Math.abs(it.vel.y) < 0.7) { it.state = 'rest'; it.restT = 0; it.vel.set(0, 0, 0); }
        }
        if (p.y < -20 || p.distanceTo(this._v.set(SPOT.x, 1, SPOT.z)) > 40) this.backToTray(it);
        break;
      }
      case 'rest':
        it.restT += dt;
        if (it.restT > 1.4) this.backToTray(it);
        break;
      case 'sorting': {
        it.t += dt;
        const k = Math.min(1, it.t / 0.35);
        p.y = it.sinkFrom.y - k * 0.5;
        it.group.scale.setScalar(1 - k);
        if (k >= 1) { it.state = 'gone'; this.removeItem(it); this.dirty = true; }
        break;
      }
    }
  }

  backToTray(it) {
    this.app.fx.burst(it.group.position, '#ffffff', 10, 1);
    it.group.position.set(TRAY.x + (Math.random() - 0.5) * TRAY.hw, TRAY.y, TRAY.z);
    it.state = 'tray'; it.vel.set(0, 0, 0); it.model.rotation.set(0, 0, 0);
    this.app.fx.burst(it.group.position, '#9dff7a', 10, 1);
  }

  draw() {
    const g = this.sbCtx, W = 1024, H = 512, s = this.stats, store = this.app.store;
    g.clearRect(0, 0, W, H);
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1d4a35'); bg.addColorStop(1, '#123224');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 2;
    for (let i = 0; i < 30; i++) { g.beginPath(); g.moveTo(Math.random() * W, Math.random() * H); g.lineTo(Math.random() * W, Math.random() * H); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#e8ffd9'; g.font = `54px ${TITLE}`; fillRich(g, '{recycle} RECYCLING ARENA', W / 2, 58);
    const line = (txt, y, size = 34, color = '#ffffff', weight = 700) => { g.font = weight >= 900 ? `${size}px ${TITLE}` : `${Math.min(700, weight)} ${size}px ${FONT}`; g.fillStyle = color; fillRich(g, txt, W / 2, y); };
    if (this.state === 'idle') {
      const n = store.backpack.length;
      line(n ? `{bag} You have ${n} item${n > 1 ? 's' : ''} to sort!` : '{bag} Your backpack is empty', 150, 44, '#ffe066', 900);
      line('Grab an item from the table and throw it into', 230, 32);
      line('the right bin. Point at a bin & let go to auto-throw!', 275, 32);
      line('{dotGreen} Organic   {dotBlue} Recyclable   {dotRed} Hazardous   {dotYellow} E-Waste', 345, 32, '#d6ecff');
      line(n ? '{arrow} Press {bag} SORT BACKPACK to start' : '{arrow} Explore the island, or try the {bolt} RUSH CHALLENGE', 430, 34, '#9dff7a', 800);
    } else if (this.state === 'countdown') {
      line('{bolt} RUSH CHALLENGE', 170, 50, '#ffb347', 900);
      line(String(Math.max(1, Math.ceil(this.cd))), 330, 180, '#ffffff', 900);
    } else if (this.state === 'sort' || this.state === 'rush') {
      g.font = `110px ${TITLE}`; g.fillStyle = '#ffd23f'; fillRich(g, `{coin} ${s.coins}`, W / 2, 190);
      if (this.state === 'sort') {
        const done = s.correct + s.wrong;
        line(`Item ${Math.min(done + 1, s.total)} of ${s.total}`, 300, 40);
        g.fillStyle = 'rgba(255,255,255,0.15)'; roundRect(g, 160, 340, 704, 30, 15); g.fill();
        g.fillStyle = '#3ae374'; roundRect(g, 160, 340, 704 * (done / Math.max(1, s.total)), 30, 15); g.fill();
      } else {
        const tl = Math.max(0, Math.ceil(this.timeLeft));
        line(`{timer} ${tl}s      {flame} Combo ×${Math.min(5, 1 + Math.floor(s.streak / 3))}`, 300, 46, tl <= 10 ? '#ff6b5e' : '#ffffff', 800);
        g.fillStyle = 'rgba(255,255,255,0.15)'; roundRect(g, 160, 340, 704, 30, 15); g.fill();
        g.fillStyle = tl <= 10 ? '#ff6b5e' : '#ffb347'; roundRect(g, 160, 340, 704 * (this.timeLeft / RUSH_TIME), 30, 15); g.fill();
      }
      line(`{check} ${s.correct}    {cross} ${s.wrong}    {flame} Best streak ${s.best}`, 430, 36, '#cfe9c4');
    } else if (this.state === 'done') {
      const acc = s.correct + s.wrong ? Math.round((s.correct / (s.correct + s.wrong)) * 100) : 0;
      const stars = acc >= 90 && s.correct >= 5 ? 3 : acc >= 70 ? 2 : s.correct > 0 ? 1 : 0;
      line('{star}'.repeat(stars) + '{starEmpty}'.repeat(3 - stars), 160, 96, '#ffd23f', 900);
      line(`{coin} +${s.coins} coins   ·   ${acc}% correct`, 270, 44, '#ffffff', 800);
      line(`{check} ${s.correct}    {cross} ${s.wrong}    {flame} Best streak ${s.best}`, 335, 34, '#cfe9c4');
      line('{sparkle} Step into the portal to finish, or play again!', 430, 34, '#9dff7a', 800);
    }
    this.sbTex.needsUpdate = true;
  }

  reset() {
    for (const it of this.items.slice()) { if (it.holder) it.holder.held = null; this.removeItem(it); }
    this.state = 'idle'; this.queue = []; this.portal.visible = false; this.finished = false;
    this.stats = { coins: 0, correct: 0, wrong: 0, streak: 0, best: 0, total: 0 };
    this.dirty = true;
  }
}

function binLidTexture(b) {
  const S = 512, [c, g] = makeCanvas(S, S);
  g.fillStyle = b.color; g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(S / 2, S / 2, S * 0.44, 0, Math.PI * 2); g.fill();
  g.lineWidth = 14; g.strokeStyle = b.color; g.beginPath(); g.arc(S / 2, S / 2, S * 0.4, 0, Math.PI * 2); g.stroke();
  drawIcon(g, b.icon, S / 2, S * 0.42, S * 0.42);
  g.fillStyle = b.color; g.font = `${b.label.length > 8 ? 54 : 64}px ${TITLE}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(b.label.toUpperCase(), S / 2, S * 0.74);
  return toTexture(c);
}

function binLabel(b) {
  const [c, g] = makeCanvas(512, 330);
  g.fillStyle = '#f6ecd2'; roundRect(g, 8, 8, 496, 314, 26); g.fill();
  g.lineWidth = 10; g.strokeStyle = '#3b2a17'; roundRect(g, 8, 8, 496, 314, 26); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  drawIcon(g, b.icon, 256, 110, 150);
  g.fillStyle = b.color; g.font = `64px ${TITLE}`; fillRich(g, b.label.toUpperCase(), 256, 220);
  g.fillStyle = '#3b2a17'; g.font = `700 36px ${FONT}`; fillRich(g, b.sub, 256, 282);
  return toTexture(c);
}
