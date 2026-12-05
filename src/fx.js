// Particles, coins, floating text, fireworks, smoke.
import * as THREE from 'three';
import { makeCanvas, toTexture, FONT, EMOJI, fillRich, TITLE, plainText, richHTML } from './utils.js?v=202612051148';
import { sfx } from './audio.js?v=202612051148';

const MAXP = 3000;

export class FX {
  constructor(scene, camera) {
    this.scene = scene; this.camera = camera;
    this.pos = new Float32Array(MAXP * 3);
    this.col = new Float32Array(MAXP * 3);
    this.alpha = new Float32Array(MAXP);
    this.size = new Float32Array(MAXP);
    this.vel = new Float32Array(MAXP * 3);
    this.life = new Float32Array(MAXP);
    this.maxLife = new Float32Array(MAXP).fill(1);
    this.grav = new Float32Array(MAXP);
    this.drag = new Float32Array(MAXP);
    this.grow = new Float32Array(MAXP);
    for (let i = 0; i < MAXP; i++) this.pos[i * 3 + 1] = -9999;
    const g = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    this.aAlpha = new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aPos); g.setAttribute('pcolor', this.aCol);
    g.setAttribute('alpha', this.aAlpha); g.setAttribute('psize', this.aSize);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `attribute vec3 pcolor; attribute float alpha; attribute float psize; varying vec3 vC; varying float vA;
        void main(){ vC = pcolor; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = psize * 260.0 / max(-mv.z, 0.2); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
          gl_FragColor = vec4(vC, smoothstep(0.5, 0.15, d) * vA);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);
    this.cursor = 0;

    // coins
    const coinGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.014, 20); coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xffc83d, metalness: 0.55, roughness: 0.25, emissive: 0x7a5200 });
    this.coins = Array.from({ length: 50 }, () => {
      const m = new THREE.Mesh(coinGeo, coinMat); m.visible = false; scene.add(m);
      return { m, active: false, t: 0, vel: new THREE.Vector3() };
    });
    this.texts = [];
    this.textCache = new Map();
    this.delayed = [];
    this.emitters = [];
    this._c = new THREE.Color();
    this._v = new THREE.Vector3();
  }

  spawn(p, vx, vy, vz, color, life, size, grav = 0, drag = 0, grow = 0) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % MAXP;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 3] = color.r; this.col[i * 3 + 1] = color.g; this.col[i * 3 + 2] = color.b;
    this.life[i] = life; this.maxLife[i] = life; this.size[i] = size; this.grav[i] = grav; this.drag[i] = drag; this.grow[i] = grow;
    this.alpha[i] = 1;
  }

  burst(p, color, n = 40, speed = 2.5, { gravity = 4, up = 1, size = 0.06, life = 1.0, spread = 1 } = {}) {
    const base = this._c.set(color);
    const c = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      const sp = speed * (0.35 + Math.random() * 0.65);
      c.copy(base).offsetHSL((Math.random() - 0.5) * 0.06, 0, (Math.random() - 0.5) * 0.2);
      this.spawn(p, Math.cos(a) * s * sp * spread, u * sp + up, Math.sin(a) * s * sp * spread, c, life * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.8), gravity, 0.8);
    }
  }

  confetti(p, colors, n = 60) {
    for (let k = 0; k < n; k++) this.burst(p, colors[k % colors.length], 1, 3.2, { gravity: 3, up: 2.5, size: 0.07, life: 1.6 });
  }

  sparkle(p, color = 0xfff2a8, n = 16, radius = 0.4) {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const v = this._v.set((Math.random() - 0.5) * radius * 2, Math.random() * radius, (Math.random() - 0.5) * radius * 2).add(p);
      this.spawn(v, 0, 0.4 + Math.random() * 0.6, 0, c, 0.7 + Math.random() * 0.6, 0.05 + Math.random() * 0.04, -0.2, 0.5);
    }
  }

  splash(p, color = 0xcfefff, n = 16) { this.burst(p, color, n, 1.6, { gravity: 7, up: 2.4, size: 0.07, life: 0.8, spread: 0.6 }); }

  leaves(p, n = 30, colors = ['#7bc043', '#9fd04a', '#5aa532']) {
    for (let k = 0; k < n; k++) {
      const c = new THREE.Color(colors[k % colors.length]);
      const v = this._v.set(p.x + (Math.random() - 0.5) * 3, p.y + Math.random() * 1.5, p.z + (Math.random() - 0.5) * 3);
      this.spawn(v, (Math.random() - 0.5) * 0.8, -0.2, (Math.random() - 0.5) * 0.8, c, 2.2 + Math.random(), 0.08, 0.8, 0.6);
    }
  }

  smoke(p) {
    const c = this._c.setRGB(0.82, 0.84, 0.86);
    this.spawn(p, (Math.random() - 0.5) * 0.2 + 0.25, 0.8 + Math.random() * 0.3, (Math.random() - 0.5) * 0.2, c, 4 + Math.random() * 2, 0.35, -0.02, 0.1, 0.5);
  }

  ember(p) {
    const c = this._c.setRGB(1, 0.55 + Math.random() * 0.3, 0.15);
    this.spawn(this._v.set(p.x + (Math.random() - 0.5) * 0.4, p.y, p.z + (Math.random() - 0.5) * 0.4), (Math.random() - 0.5) * 0.3, 1 + Math.random(), (Math.random() - 0.5) * 0.3, c, 1 + Math.random(), 0.035, -0.3, 0.5);
  }

  fireworks(center, count = 6) {
    const cols = ['#ff4d6d', '#ffd23f', '#3ae374', '#4dabf7', '#c77dff', '#ff9f43'];
    for (let i = 0; i < count; i++) {
      this.delayed.push({
        t: i * 0.35 + Math.random() * 0.2,
        fn: () => {
          const p = center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 10, 6 + Math.random() * 5, (Math.random() - 0.5) * 6));
          this.burst(p, cols[i % cols.length], 90, 5.5, { gravity: 2.2, up: 0, size: 0.14, life: 1.8 });
          this.burst(p, '#ffffff', 25, 2, { gravity: 1, up: 0, size: 0.1, life: 0.6 });
          sfx.firework();
        },
      });
    }
  }

  later(t, fn) { this.delayed.push({ t, fn }); }

  // coins pop out of `from` and fly to the player's head
  coinBurst(from, n = 5) {
    let k = 0;
    for (const c of this.coins) {
      if (c.active) continue;
      c.active = true; c.t = -k * 0.04; c.m.visible = false;
      c.m.position.copy(from);
      c.vel.set((Math.random() - 0.5) * 2.4, 2.5 + Math.random() * 1.6, (Math.random() - 0.5) * 2.4);
      if (++k >= n) break;
    }
  }

  floatText(text, pos, color = '#ffd23f', size = 1) {
    const key = text + color;
    let tex = this.textCache.get(key);
    if (!tex) {
      const [cv, g] = makeCanvas(512, 128);
      g.font = `78px ${TITLE}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = color; fillRich(g, text, 256, 66, { stroke: 14, strokeStyle: 'rgba(20,30,20,0.85)' });
      tex = toTexture(cv);
      this.textCache.set(key, tex);
    }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    s.renderOrder = 20;
    s.scale.set(0.9 * size, 0.225 * size, 1);
    s.position.copy(pos);
    this.scene.add(s);
    this.texts.push({ s, t: 0, y0: pos.y, size });
  }

  update(dt, camPos) {
    // delayed calls
    for (let i = this.delayed.length - 1; i >= 0; i--) { const d = this.delayed[i]; d.t -= dt; if (d.t <= 0) { this.delayed.splice(i, 1); d.fn(); } }
    for (const e of this.emitters) { e.acc += dt; while (e.acc > e.every) { e.acc -= e.every; e.fn(); } }
    // particles
    for (let i = 0; i < MAXP; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const i3 = i * 3;
      if (this.life[i] <= 0) { this.pos[i3 + 1] = -9999; this.alpha[i] = 0; continue; }
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i3] *= d; this.vel[i3 + 2] *= d;
      this.vel[i3 + 1] = this.vel[i3 + 1] * d - this.grav[i] * dt;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const k = this.life[i] / this.maxLife[i];
      this.alpha[i] = Math.min(1, k * 2.5) * (this.grow[i] ? 0.55 : 1);
      if (this.grow[i]) this.size[i] += this.grow[i] * dt;
    }
    this.aPos.needsUpdate = true; this.aCol.needsUpdate = true; this.aAlpha.needsUpdate = true; this.aSize.needsUpdate = true;

    // coins
    const target = this._v.copy(camPos); target.y -= 0.35;
    for (const c of this.coins) {
      if (!c.active) continue;
      c.t += dt;
      if (c.t < 0) continue;
      c.m.visible = true;
      if (c.t < 0.55) {
        c.vel.y -= 6 * dt;
        c.m.position.addScaledVector(c.vel, dt);
      } else {
        const k = Math.min(1, (c.t - 0.55) * 3.2);
        c.m.position.lerp(target, k * k * 0.5 + dt * 4);
        if (c.m.position.distanceTo(target) < 0.25 || c.t > 2) { c.active = false; c.m.visible = false; sfx.coin(); }
      }
      c.m.rotation.y += dt * 12;
      c.m.scale.setScalar(Math.min(1, c.t * 6));
    }
    // floating texts
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const f = this.texts[i];
      f.t += dt;
      const k = f.t / 1.4;
      f.s.position.y = f.y0 + Math.min(1, k * 1.5) * 0.6;
      const pop = k < 0.12 ? k / 0.12 * 1.25 : 1.25 - Math.min(0.25, (k - 0.12) * 2);
      f.s.scale.set(0.9 * f.size * pop, 0.225 * f.size * pop, 1);
      f.s.material.opacity = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      if (k >= 1) { this.scene.remove(f.s); f.s.material.dispose(); this.texts.splice(i, 1); }
    }
  }
}
