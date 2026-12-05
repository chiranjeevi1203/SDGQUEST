// Input: VR controllers (ray + grab + teleport + smooth move + snap turn), desktop mouse/keyboard, touch.
import * as THREE from 'three';
import { sfx } from './audio.js?v=202612051148';
import { makeCanvas, toTexture, FONT, EMOJI, fillRich, measureRich, TITLE, plainText, richHTML } from './utils.js?v=202612051148';

const UP = new THREE.Vector3(0, 1, 0);
// a target only counts when it and all its parents are shown (AR hides the island)
const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

export class Input {
  constructor(app) {
    this.app = app;
    const { renderer, camera, player } = app;
    this.renderer = renderer; this.camera = camera; this.player = player;
    this.dom = renderer.domElement;
    this.yaw = 0; this.pitch = 0;
    this.keys = new Set();
    this.locked = false;
    this.mode = 'menu';
    this.raycaster = new THREE.Raycaster();
    this.tmpM = new THREE.Matrix4();
    this.v1 = new THREE.Vector3(); this.v2 = new THREE.Vector3(); this.v3 = new THREE.Vector3();
    this.touchMove = null; this.touchLook = null;
    this.isTouch = matchMedia('(pointer: coarse)').matches;

    // desktop / touch holder
    this.desk = {
      id: 'desk', held: null,
      getHoldPosition: (v) => {
        camera.getWorldPosition(v);
        const f = this.v3; camera.getWorldDirection(f);
        const right = new THREE.Vector3().crossVectors(f, UP).normalize();
        return v.addScaledVector(f, 0.62).addScaledVector(UP, -0.24).addScaledVector(right, 0.2);
      },
    };
    this.setupDesktop();
    this.setupTouch();
    this.setupXR();

    // fade sphere for teleports
    this.fade = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0x0b1a12, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false }));
    this.fade.renderOrder = 100; this.fade.visible = false;
    camera.add(this.fade);
    this.fadeT = 0; this.fadeCb = null;
  }

  // ---------- generic interaction ----------
  pick(origin, dir) {
    this.raycaster.set(origin, dir);
    this.raycaster.far = 30;
    const targets = this.app.targets.filter((o) => { const i = o.userData.interact; return (!i.enabled || i.enabled()) && shown(o); });
    const hits = this.raycaster.intersectObjects(targets, false);
    for (const h of hits) {
      const i = h.object.userData.interact;
      if (h.distance <= (i.maxDist ?? 10)) return h;
      return null;
    }
    return null;
  }

  activate(holder, hit) {
    if (!hit) return false;
    const i = hit.object.userData.interact;
    i.onSelect?.(holder, hit);
    if (holder.pulse) holder.pulse(0.5, 50);
    return true;
  }

  releaseHeld(holder, vel, ray) { if (holder.held) this.app.station.release(holder, vel, ray); }

  // ---------- movement helpers ----------
  headPos(v = this.v1) { return this.camera.getWorldPosition(v); }

  moveBy(dx, dz) {
    if (this.riding) return;
    const t = this.app.terrain;
    const h = this.headPos(this.v2);
    if (t.canStand(h.x + dx, h.z + dz)) { this.player.position.x += dx; this.player.position.z += dz; }
    else if (t.canStand(h.x + dx, h.z)) this.player.position.x += dx;
    else if (t.canStand(h.x, h.z + dz)) this.player.position.z += dz;
    this.player.position.y = t.groundY(h.x, h.z);
  }

  teleportTo(x, z, yaw = null) {
    this.doFade(() => {
      const h = this.headPos(this.v2);
      if (yaw !== null && !this.renderer.xr.isPresenting) { this.yaw = yaw; this.pitch = 0; }
      if (yaw !== null && this.renderer.xr.isPresenting) {
        // rotate rig so the user faces `yaw`
        const camDir = this.camera.getWorldDirection(this.v3);
        const cur = Math.atan2(-camDir.x, -camDir.z);
        this.player.rotation.y += yaw - cur;
        this.player.updateMatrixWorld(true);
      }
      const h2 = this.headPos(this.v2);
      this.player.position.x += x - h2.x;
      this.player.position.z += z - h2.z;
      this.player.position.y = this.app.terrain.groundY(x, z);
      sfx.teleport();
    });
  }

  doFade(cb) { this.fadeT = 0.0001; this.fadeCb = cb; this.fade.visible = true; }

  snapTurn(angle) {
    const before = this.headPos(this.v1).clone();
    this.player.rotation.y += angle;
    this.player.updateMatrixWorld(true);
    const after = this.headPos(this.v2);
    this.player.position.x += before.x - after.x;
    this.player.position.z += before.z - after.z;
  }

  // ---------- desktop ----------
  setupDesktop() {
    const dom = this.dom;
    dom.addEventListener('click', () => { if (this.mode === 'desktop' && !this.locked && !this.isTouch) Promise.resolve(dom.requestPointerLock?.()).catch(() => {}); });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === dom;
      document.getElementById('paused').classList.toggle('hidden', this.locked || this.mode !== 'desktop' || this.isTouch);
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0022, -1.45, 1.45);
    });
    dom.addEventListener('mousedown', (e) => { if (this.locked && e.button === 0) this.deskInteract(); });
    addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (this.mode !== 'desktop') return;
      if (e.code === 'KeyE') this.deskInteract();
      if (/^Digit[1-4]$/.test(e.code) && this.desk.held) this.app.station.tossTo(this.desk, Number(e.code.slice(5)) - 1);
      if (e.code === 'KeyT') this.app.quickTeleport();
      if (e.code === 'KeyR' && e.shiftKey) this.app.restart();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
  }

  centerRay() {
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);
    return { origin: this.raycaster.ray.origin.clone(), direction: this.raycaster.ray.direction.clone() };
  }

  deskInteract(ray = this.centerRay()) {
    if (this.desk.held) {
      const vel = ray.direction.clone().multiplyScalar(5.2).add(new THREE.Vector3(0, 1.6, 0));
      this.releaseHeld(this.desk, vel, ray);
      return;
    }
    this.activate(this.desk, this.pick(ray.origin, ray.direction));
  }

  // ---------- touch ----------
  setupTouch() {
    const dom = this.dom;
    const joy = document.getElementById('joy');
    dom.addEventListener('touchstart', (e) => {
      if (this.mode !== 'desktop') return;
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.4 && !this.touchMove) {
          this.touchMove = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY };
          joy.style.left = t.clientX - 50 + 'px'; joy.style.top = t.clientY - 50 + 'px'; joy.classList.remove('hidden');
        } else if (!this.touchLook) this.touchLook = { id: t.identifier, x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, t0: performance.now() };
      }
      e.preventDefault();
    }, { passive: false });
    dom.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (this.touchMove && t.identifier === this.touchMove.id) { this.touchMove.x = t.clientX; this.touchMove.y = t.clientY; }
        if (this.touchLook && t.identifier === this.touchLook.id) {
          this.yaw -= (t.clientX - this.touchLook.x) * 0.005;
          this.pitch = THREE.MathUtils.clamp(this.pitch - (t.clientY - this.touchLook.y) * 0.005, -1.4, 1.4);
          this.touchLook.x = t.clientX; this.touchLook.y = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (this.touchMove && t.identifier === this.touchMove.id) { this.touchMove = null; joy.classList.add('hidden'); }
        if (this.touchLook && t.identifier === this.touchLook.id) {
          const moved = Math.hypot(t.clientX - this.touchLook.x0, t.clientY - this.touchLook.y0);
          if (moved < 12 && performance.now() - this.touchLook.t0 < 350) {
            this.raycaster.setFromCamera({ x: (t.clientX / innerWidth) * 2 - 1, y: -(t.clientY / innerHeight) * 2 + 1 }, this.camera);
            this.deskInteract({ origin: this.raycaster.ray.origin.clone(), direction: this.raycaster.ray.direction.clone() });
          }
          this.touchLook = null;
        }
      }
    };
    dom.addEventListener('touchend', end);
    dom.addEventListener('touchcancel', end);
  }

  // ---------- XR ----------
  setupXR() {
    const { renderer, player } = this;
    this.hands = [];
    const tipMat = new THREE.MeshBasicMaterial({ color: 0x9dff7a });
    for (let i = 0; i < 2; i++) {
      const ctrl = renderer.xr.getController(i);
      const grip = renderer.xr.getControllerGrip(i);
      player.add(ctrl, grip);
      // simple stylised controller: wooden wand with a glowing leaf-green tip
      const wand = new THREE.Group();
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.14, 10), new THREE.MeshLambertMaterial({ color: 0x8a5a3a }));
      handle.rotation.x = Math.PI / 2; handle.position.z = 0.02; wand.add(handle);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), tipMat); tip.position.z = -0.06; wand.add(tip);
      grip.add(wand);
      const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
      const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
      line.scale.z = 4; ctrl.add(line);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshBasicMaterial({ color: 0x9dff7a })); dot.visible = false;
      this.app.scene.add(dot);
      const hint = makeHintSprite(); this.app.scene.add(hint.sprite);
      const h = {
        id: 'xr' + i, index: i, ctrl, grip, line, dot, hint, source: null, held: null, grabBy: null,
        hist: [], vel: new THREE.Vector3(),
        getHoldPosition: (v) => { grip.getWorldPosition(v); const f = this.v3.set(0, 0, -1).transformDirection(grip.matrixWorld); return v.addScaledVector(f, 0.07); },
        pulse: (amt, ms) => { try { h.source?.gamepad?.hapticActuators?.[0]?.pulse?.(amt, ms); } catch (e) { /* no haptics */ } },
        btn: {}, snapLatch: false, teleAim: false,
      };
      ctrl.addEventListener('connected', (e) => {
        h.source = e.data;
        line.visible = e.data.targetRayMode === 'tracked-pointer';
        if (e.data.handedness === 'left') this.app.hud.attachWrist(grip);
      });
      ctrl.addEventListener('disconnected', () => { if (h.held) this.releaseHeld(h, null, null); h.source = null; });
      ctrl.addEventListener('selectstart', () => this.xrPress(h, 'select'));
      ctrl.addEventListener('selectend', () => this.xrRelease(h, 'select'));
      ctrl.addEventListener('squeezestart', () => this.xrPress(h, 'squeeze'));
      ctrl.addEventListener('squeezeend', () => this.xrRelease(h, 'squeeze'));
      this.hands.push(h);
    }
    // teleport arc
    const N = 40;
    this.arcPts = new Float32Array(N * 3);
    const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(this.arcPts, 3));
    this.arc = new THREE.Line(ag, new THREE.LineBasicMaterial({ color: 0x9dff7a })); this.arc.frustumCulled = false; this.arc.visible = false;
    this.arcRing = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.35, 32), new THREE.MeshBasicMaterial({ color: 0x9dff7a, transparent: true, opacity: 0.8 }));
    this.arcRing.rotation.x = -Math.PI / 2; this.arcRing.visible = false;
    this.app.scene.add(this.arc, this.arcRing);
  }

  ctrlRay(h) {
    this.tmpM.identity().extractRotation(h.ctrl.matrixWorld);
    const origin = new THREE.Vector3().setFromMatrixPosition(h.ctrl.matrixWorld);
    const direction = new THREE.Vector3(0, 0, -1).applyMatrix4(this.tmpM).normalize();
    return { origin, direction };
  }

  xrPress(h, by) {
    if (h.held) return;
    // near grab first
    const gp = h.grip.getWorldPosition(this.v1);
    let near = null, nd = 0.3;
    for (const o of this.app.targets) {
      const i = o.userData.interact;
      if (!i.grab || (i.enabled && !i.enabled()) || !shown(o)) continue;
      const d = o.getWorldPosition(this.v2).distanceTo(gp);
      if (d < nd) { nd = d; near = o; }
    }
    if (near) { near.userData.interact.onSelect(h, null); h.grabBy = by; return; }
    const ray = this.ctrlRay(h);
    const hit = this.pick(ray.origin, ray.direction);
    if (hit) { this.activate(h, hit); if (h.held) h.grabBy = by; }
  }

  xrRelease(h, by) {
    if (!h.held || h.grabBy !== by) return;
    const ray = this.ctrlRay(h);
    this.releaseHeld(h, h.vel.clone().multiplyScalar(1.15), ray);
    h.grabBy = null;
  }

  handPositions() {
    if (!this.renderer.xr.isPresenting) return null;
    return this.hands.filter((h) => h.source).map((h) => h.grip.getWorldPosition(new THREE.Vector3()));
  }

  // ---------- per frame ----------
  update(dt) {
    // fade
    if (this.fadeT > 0) {
      this.fadeT += dt;
      const k = this.fadeT;
      if (k < 0.18) this.fade.material.opacity = k / 0.18;
      else { if (this.fadeCb) { this.fadeCb(); this.fadeCb = null; } this.fade.material.opacity = Math.max(0, 1 - (k - 0.18) / 0.25); }
      if (k > 0.45) { this.fadeT = 0; this.fade.visible = false; }
    }
    if (this.mode === 'menu') return;
    if (this.renderer.xr.isPresenting) this.updateXR(dt);
    else this.updateDesktop(dt);
  }

  updateDesktop(dt) {
    this.player.rotation.y = this.yaw;
    this.camera.rotation.set(this.pitch, 0, 0);
    let fx = 0, fz = 0;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) fz += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) fz -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) fx -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) fx += 1;
    if (this.touchMove) { fx += THREE.MathUtils.clamp((this.touchMove.x - this.touchMove.x0) / 50, -1, 1); fz += THREE.MathUtils.clamp(-(this.touchMove.y - this.touchMove.y0) / 50, -1, 1); }
    const len = Math.hypot(fx, fz);
    if (len > 0.05) {
      const sp = (k.has('ShiftLeft') || k.has('ShiftRight') ? 6.5 : 3.6) * dt / Math.max(1, len);
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      this.moveBy((-sy * fz + cy * fx) * sp, (-cy * fz - sy * fx) * sp);
      this.bob = (this.bob || 0) + dt * 9;
      this.camera.position.y = 1.6 + Math.sin(this.bob) * 0.025;
    }
    // hover
    if (this.desk.held) { this.app.hud.setHint('{goal} Click to throw · or press 1-4 for a bin'); return; }
    const ray = this.centerRay();
    const hit = this.isTouch ? null : this.pick(ray.origin, ray.direction);
    if (hit) { const i = hit.object.userData.interact; i.onHover?.(); this.app.hud.setHint((i.hint || '') + (this.isTouch ? '' : '  ·  click')); }
    else this.app.hud.setHint('');
  }

  updateXR(dt) {
    const session = this.renderer.xr.getSession();
    let move = null, turn = 0, teleAxis = 0;
    for (const src of session.inputSources) {
      const gp = src.gamepad;
      if (!gp) continue;
      const ax = gp.axes.length >= 4 ? [gp.axes[2], gp.axes[3]] : [gp.axes[0] || 0, gp.axes[1] || 0];
      const h = this.hands.find((x) => x.source === src);
      if (src.handedness === 'left') move = ax;
      else if (src.handedness === 'right') { turn = ax[0]; teleAxis = ax[1]; }
      // buttons: 4 = A/X, 5 = B/Y
      const b5 = gp.buttons[5]?.pressed, b4 = gp.buttons[4]?.pressed;
      if (h) {
        if (b5 && !h.btn.b5 && !this.app.ar) { if (src.handedness === 'right') this.app.quickTeleport('station'); else this.app.quickTeleport('start'); }
        if (b4 && !h.btn.b4 && this.app.ar) this.app.recenterAR?.();
        h.btn.b5 = b5; h.btn.b4 = b4;
      }
    }
    // AR: the real room is the play space, so no artificial locomotion
    if (this.app.ar) { move = null; turn = 0; teleAxis = 0; }
    // smooth move (left stick)
    if (move && Math.hypot(move[0], move[1]) > 0.15) {
      const f = this.camera.getWorldDirection(this.v3); f.y = 0; f.normalize();
      const r = this.v2.set(-f.z, 0, f.x);
      const sp = 2.4 * dt;
      this.moveBy((f.x * -move[1] + r.x * move[0]) * sp, (f.z * -move[1] + r.z * move[0]) * sp);
    }
    // right stick: forward = teleport aim, sideways = snap turn
    const right = this.hands.find((h) => h.source?.handedness === 'right');
    if (teleAxis < -0.6 && right && !this.riding) { this.teleAim = true; this.updateArc(right); }
    else if (this.teleAim) {
      this.teleAim = false;
      this.arc.visible = false; this.arcRing.visible = false;
      if (this.arcValid) this.teleportTo(this.arcTarget.x, this.arcTarget.z);
    }
    if (!this.teleAim) {
      if (Math.abs(turn) > 0.7 && !this.snapLatch) { this.snapLatch = true; this.snapTurn(-Math.sign(turn) * Math.PI / 6); }
      if (Math.abs(turn) < 0.3) this.snapLatch = false;
    }
    // per-hand: velocity history, ray hover
    const now = performance.now() / 1000;
    for (const h of this.hands) {
      if (!h.source) { h.dot.visible = false; h.hint.sprite.visible = false; continue; }
      const p = h.getHoldPosition(new THREE.Vector3());
      h.hist.push({ t: now, p });
      while (h.hist.length > 2 && now - h.hist[0].t > 0.1) h.hist.shift();
      if (h.hist.length > 1) { const a = h.hist[0], b = h.hist[h.hist.length - 1]; const d = Math.max(0.016, b.t - a.t); h.vel.subVectors(b.p, a.p).divideScalar(d); }
      if (h.held) { h.line.scale.z = 3; h.line.material.color.set(0xffd23f); h.dot.visible = false; h.hint.sprite.visible = false; continue; }
      const ray = this.ctrlRay(h);
      const hit = this.pick(ray.origin, ray.direction);
      if (hit) {
        const i = hit.object.userData.interact; i.onHover?.();
        h.line.scale.z = hit.distance; h.line.material.color.set(0x9dff7a);
        h.dot.position.copy(hit.point); h.dot.visible = true;
        h.hint.set(i.hint || ''); h.hint.sprite.position.copy(hit.point).add(this.v1.set(0, 0.25, 0)); h.hint.sprite.visible = true;
        const d = hit.distance; h.hint.sprite.scale.set(0.5 * Math.max(1, d / 3), 0.09 * Math.max(1, d / 3), 1);
      } else { h.line.scale.z = 4; h.line.material.color.set(0xffffff); h.dot.visible = false; h.hint.sprite.visible = false; }
    }
  }

  updateArc(h) {
    const ray = this.ctrlRay(h);
    const p = ray.origin.clone(), v = ray.direction.clone().multiplyScalar(8);
    const t = this.app.terrain;
    let n = 0, hitP = null;
    for (let i = 0; i < 40; i++) {
      this.arcPts[i * 3] = p.x; this.arcPts[i * 3 + 1] = p.y; this.arcPts[i * 3 + 2] = p.z; n = i;
      const g = t.groundY(p.x, p.z);
      if (p.y <= g && i > 0) { hitP = p.clone(); hitP.y = g; break; }
      p.addScaledVector(v, 0.045); v.y -= 9.8 * 0.045;
      if (p.y < -5) break;
    }
    for (let i = n + 1; i < 40; i++) { this.arcPts[i * 3] = p.x; this.arcPts[i * 3 + 1] = p.y; this.arcPts[i * 3 + 2] = p.z; }
    this.arc.geometry.attributes.position.needsUpdate = true;
    this.arcValid = !!hitP && t.canStand(hitP.x, hitP.z, 0.25);
    const col = this.arcValid ? 0x9dff7a : 0xff5a4f;
    this.arc.material.color.set(col); this.arcRing.material.color.set(col);
    this.arc.visible = true;
    this.arcRing.visible = !!hitP;
    if (hitP) { this.arcRing.position.copy(hitP).y += 0.05; this.arcTarget = hitP; }
  }
}

function makeHintSprite() {
  const [c, g] = makeCanvas(512, 92);
  const tex = toTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.renderOrder = 50; sprite.visible = false;
  let last = '';
  return {
    sprite,
    set(text) {
      if (text === last) return; last = text;
      g.clearRect(0, 0, 512, 92);
      g.font = `700 34px ${FONT}`;
      const w = Math.min(500, measureRich(g, text) + 40);
      g.fillStyle = 'rgba(14,30,22,0.85)'; g.beginPath(); g.roundRect?.(256 - w / 2, 8, w, 76, 38); g.fill();
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fillRich(g, text, 256, 48);
      tex.needsUpdate = true;
    },
  };
}
