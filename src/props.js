// Buildings & props in the hand-painted Nordic village style.
import * as THREE from 'three';
import { materials, box, planksTexture } from './textures.js?v=202612051148';
import { drawIcon, drawGoalGlyph } from './icons.js?v=202612051148';
import { wm, mergeStatic } from './world.js?v=202612051148';
import { makeCanvas, toTexture, roundRect, FONT, EMOJI, mulberry32, fillRich, TITLE, plainText, richHTML } from './utils.js?v=202612051148';
import { SDGS } from './sdg-data.js?v=202612051148';
import { L } from './layout.js?v=202612051148';
import { WATER_Y } from './terrain.js?v=202612051148';

const M = () => materials();

// ---------- building blocks ----------
export function gableRoof(w, d, h, over, mat) {
  const g = new THREE.Group();
  const hd = d / 2 + over, sl = Math.hypot(hd, h) + 0.15, a = Math.atan2(h, hd);
  for (const side of [1, -1]) {
    const s = box(w + over * 2, 0.26, sl, mat, 0.35);
    s.rotation.x = side * a;
    s.position.set(0, h / 2 + 0.1, (side * hd) / 2);
    g.add(s);
  }
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, w + over * 2 + 0.3, 6), M().woodDark);
  ridge.rotation.z = Math.PI / 2; ridge.position.y = h + 0.18; ridge.castShadow = true;
  g.add(ridge);
  return g;
}

export function gableEnds(w, d, h, mat) {
  const shape = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
  const geo = new THREE.ShapeGeometry(shape);
  const g = new THREE.Group();
  for (const side of [1, -1]) {
    const m = new THREE.Mesh(geo, mat);
    m.material = mat.clone(); m.material.side = THREE.DoubleSide;
    m.rotation.y = (side * Math.PI) / 2;
    m.position.x = (side * w) / 2;
    g.add(m);
  }
  return g;
}

function cyl(rt, rb, h, seg, mat, y = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.y = y + h / 2; m.castShadow = true; m.receiveShadow = true;
  return m;
}

// carved/painted wooden sign texture
export function signTexture(lines, { w = 1024, h = 256, bg = [26, 44, 38], color = '#fff6dc', sub = '#f6d58b' } = {}) {
  const [c, g] = makeCanvas(w, h);
  const r = mulberry32(w + h);
  const pw = h / 3;
  for (let i = 0; i < 3; i++) {
    g.fillStyle = `hsl(${bg[0] + (r() - 0.5) * 6},${bg[1]}%,${bg[2] + (r() - 0.5) * 6}%)`;
    g.fillRect(0, i * pw, w, pw);
    g.strokeStyle = 'rgba(40,20,5,0.3)';
    for (let k = 0; k < 12; k++) { g.lineWidth = 1 + r() * 2; const y = i * pw + r() * pw; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 4, w * 0.6, y - 4, w, y); g.stroke(); }
    g.fillStyle = 'rgba(30,15,5,0.6)'; g.fillRect(0, i * pw, w, 3);
  }
  g.strokeStyle = 'rgba(30,15,5,0.8)'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const [main, second] = lines;
  g.font = `${h * 0.36}px ${TITLE}`;
  g.fillStyle = 'rgba(0,0,0,0.45)'; fillRich(g, main, w / 2 + 3, (second ? h * 0.38 : h / 2) + 4);
  g.fillStyle = color; fillRich(g, main, w / 2, second ? h * 0.38 : h / 2);
  if (second) { g.font = `700 ${h * 0.18}px ${FONT}`; g.fillStyle = sub; fillRich(g, second, w / 2, h * 0.76); }
  return toTexture(c);
}

export function signPlank(lines, width, height, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.12), [M().woodDark, M().woodDark, M().woodDark, M().woodDark,
    new THREE.MeshLambertMaterial({ map: signTexture(lines, opts) }), M().woodDark]);
  m.castShadow = true;
  return m;
}

function sdgWheelTexture() {
  const S = 512, [c, g] = makeCanvas(S, S);
  const n = 17;
  for (let i = 0; i < n; i++) {
    g.fillStyle = SDGS[i].color;
    g.beginPath(); g.moveTo(S / 2, S / 2);
    g.arc(S / 2, S / 2, S / 2 - 6, -Math.PI / 2 + (i / n) * Math.PI * 2, -Math.PI / 2 + ((i + 1) / n) * Math.PI * 2 + 0.01);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#f7f1e3'; g.beginPath(); g.arc(S / 2, S / 2, S * 0.27, 0, Math.PI * 2); g.fill();
  
  drawIcon(g, 'globe', S / 2, S / 2, S * 0.3);
  return toTexture(c);
}

// ---------- buildings ----------
function longhouse() {
  const g = new THREE.Group(), m = M();
  const f = box(13.2, 0.6, 7.2, m.stoneFlat, 0.5); f.position.y = 0.3; g.add(f);
  const w = box(12, 3.2, 6, m.wood); w.position.y = 0.6 + 1.6; g.add(w);
  for (const x of [-6, -2, 2, 6]) for (const z of [3.05, -3.05]) { const b = box(0.35, 3.2, 0.3, m.woodDark); b.position.set(x, 2.2, z); g.add(b); }
  const r = gableRoof(12, 6, 3.2, 1.0, wm().tiles); r.position.y = 3.8; g.add(r);
  const e = gableEnds(12, 6, 3.2, m.wood); e.position.y = 3.8; g.add(e);
  const ch = box(0.9, 2.6, 0.9, m.stoneFlat); ch.position.set(3.5, 6.6, -1.2); g.add(ch);
  const door = box(2.4, 2.6, 0.2, m.dark); door.position.set(0, 1.9, 3.02); g.add(door);
  const horn = new THREE.TorusGeometry(0.6, 0.12, 5, 10, Math.PI * 0.85);
  for (const s of [1, -1]) { const hr = new THREE.Mesh(horn, m.woodDark); hr.position.set(s * 7.1, 7.0, 0); hr.rotation.set(0, Math.PI / 2, s > 0 ? 0.3 : Math.PI - 0.3); g.add(hr); }
  return { g, chimney: new THREE.Vector3(3.5, 8.1, -1.2) };
}

function windmill() {
  const g = new THREE.Group(), m = M();
  const tower = cyl(1.5, 2.3, 7, 8, m.stoneFlat); g.add(tower);
  const band = cyl(1.62, 1.62, 0.3, 8, m.woodDark, 6.8); g.add(band);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.3, 2.6, 8), m.thatch); cap.position.y = 8.3; cap.castShadow = true; g.add(cap);
  const door = box(1, 1.8, 0.2, m.dark); door.position.set(0, 0.9, 2.15); door.rotation.x = -0.1; g.add(door);
  const hub = new THREE.Group(); hub.position.set(0, 6.9, 2.0); g.add(hub);
  const axle = cyl(0.18, 0.18, 0.8, 8, m.woodDark); axle.rotation.x = Math.PI / 2; axle.position.y = 0; hub.add(axle);
  const sails = new THREE.Group(); sails.position.z = 0.45; hub.add(sails);
  const cloth = new THREE.MeshLambertMaterial({ color: 0xf2e6c9, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = (i * Math.PI) / 2;
    const beam = box(0.22, 5.6, 0.22, m.woodDark); beam.position.y = 2.8; arm.add(beam);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 4.2), cloth); sail.position.set(0.75, 3.3, 0.05); arm.add(sail);
    for (let k = 0; k < 5; k++) { const slat = box(1.3, 0.06, 0.08, m.woodDark); slat.position.set(0.75, 1.3 + k * 1.0, 0.08); arm.add(slat); }
    sails.add(arm);
  }
  // fewer draw calls: the sails turn as one piece, the tower never moves
  mergeStatic(sails);
  hub.userData.keep = true;
  mergeStatic(g);
  return { g, sails };
}

function sailboat() {
  const g = new THREE.Group();
  const hullGeo = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); hullGeo.scale(0.45, 0.35, 1.1);
  const hull = new THREE.Mesh(hullGeo, new THREE.MeshLambertMaterial({ color: 0xf4f1ea, side: THREE.DoubleSide })); g.add(hull);
  const deck = new THREE.Mesh(new THREE.CircleGeometry(1, 14), new THREE.MeshLambertMaterial({ color: 0xb07a4a })); deck.rotation.x = -Math.PI / 2; deck.scale.set(0.43, 1.05, 1); deck.position.y = 0.01; g.add(deck);
  const mast = cyl(0.03, 0.04, 2, 5, M().woodDark); g.add(mast);
  const tri = new THREE.Shape([new THREE.Vector2(0, 0.2), new THREE.Vector2(0, 2), new THREE.Vector2(0.9, 0.2)]);
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  sail.rotation.y = Math.PI / 2; sail.position.z = 0.05; g.add(sail);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.18), new THREE.MeshBasicMaterial({ color: 0xe5243b, side: THREE.DoubleSide })); flag.position.set(0, 1.95, -0.15); flag.rotation.y = Math.PI / 2; g.add(flag);
  g.scale.setScalar(1.3);
  return g;
}

function campfire() {
  const g = new THREE.Group(), m = M();
  const rockGeo = new THREE.DodecahedronGeometry(0.22, 0);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = new THREE.Mesh(rockGeo, new THREE.MeshLambertMaterial({ color: 0x8d969e, flatShading: true }));
    r.position.set(Math.cos(a) * 0.75, 0.12, Math.sin(a) * 0.75); r.rotation.set(a, a * 2, 0); g.add(r);
  }
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.1, 6), m.bark);
    log.rotation.z = Math.PI / 2 - 0.35; log.rotation.y = (i / 3) * Math.PI * 2; log.position.y = 0.25; g.add(log);
  }
  const flames = [];
  const fcols = [0xff5a1f, 0xff9a2e, 0xffd84a];
  for (let i = 0; i < 3; i++) {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.32 - i * 0.08, 1.1 - i * 0.2, 6), new THREE.MeshBasicMaterial({ color: fcols[i], transparent: true, opacity: 0.92 }));
    fl.position.y = 0.55 - i * 0.05; g.add(fl); flames.push(fl);
  }
  // log seats
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.6, 8), m.bark);
    seat.rotation.z = Math.PI / 2; seat.rotation.y = -a + Math.PI / 2; seat.position.set(Math.cos(a) * 2.1, 0.28, Math.sin(a) * 2.1);
    seat.castShadow = true; g.add(seat);
  }
  return { g, flames };
}

function lanterns(scene, terrain) {
  const pts = [];
  const n = terrain.samples.length;
  for (let k = 18, i = 0; k < n - 8; k += 26, i++) {
    const p = terrain.samples[k];
    const t = terrain.curve.getTangentAt(k / (n - 1));
    const side = i % 2 ? 1 : -1;
    const x = p.x - t.z * side * 2.05, z = p.z + t.x * side * 2.05;
    const cl = terrain.cellAt(x, z);
    if (!cl || cl.t === 3 || cl.h !== 0 || Math.abs(z - L.bridge.z) < L.bridge.len / 2 + 1.5 && Math.abs(x - L.bridge.x) < 4) continue;
    pts.push({ x, z, side, a: Math.atan2(t.x, t.z) });
  }
  const postGeo = new THREE.BoxGeometry(0.14, 2.4, 0.14); postGeo.translate(0, 1.2, 0);
  const armGeo = new THREE.BoxGeometry(0.6, 0.08, 0.08); armGeo.translate(0.25, 2.3, 0);
  const lampGeo = new THREE.BoxGeometry(0.24, 0.32, 0.24); lampGeo.translate(0.5, 1.95, 0);
  const capGeo = new THREE.ConeGeometry(0.22, 0.18, 4); capGeo.rotateY(Math.PI / 4); capGeo.translate(0.5, 2.2, 0);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x5a4a30 });
  const mk = (geo, mat) => new THREE.InstancedMesh(geo, mat, pts.length);
  const posts = mk(postGeo, M().woodDark), arms = mk(armGeo, M().woodDark), lamps = mk(lampGeo, lampMat), caps = mk(capGeo, M().woodDark);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  pts.forEach((p, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.a + (p.side > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.PI);
    m.compose(new THREE.Vector3(p.x, 0, p.z), q, new THREE.Vector3(1, 1, 1));
    for (const im of [posts, arms, lamps, caps]) im.setMatrixAt(i, m);
    terrain.addCircle(p.x, p.z, 0.2);
  });
  posts.castShadow = true;
  scene.add(posts, arms, lamps, caps);
  return { lampMat, setLit(on) { lampMat.color.set(on ? 0xffd27a : 0x5a4a30); } };
}

// ---------- assemble ----------
export function createProps(scene, terrain) {
  const m = M();
  const place = (obj, x, z, rot = 0, y = null) => { obj.position.set(x, y ?? terrain.topAt(x, z), z); obj.rotation.y = rot; scene.add(obj); return obj; };
  const chimneys = [];

  // Recycling longhouse
  const lh = longhouse();
  place(lh.g, L.station.x, L.station.z, 0);
  terrain.addBox(L.station.x, L.station.z, 6.8, 3.8, 0);
  terrain.clearArea(L.station.x, L.station.z + 5, 8);
  chimneys.push(lh.g.localToWorld(lh.chimney.clone()));
  const court = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.7, 0.2, 48), m.stoneFlat);
  court.geometry.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 4));
  place(court, L.stationSpot.x, L.stationSpot.z - 2, 0, -0.07); court.receiveShadow = true;

  // Windmill
  const wm = windmill();
  place(wm.g, L.windmill.x, L.windmill.z, 1.2);
  terrain.addCircle(L.windmill.x, L.windmill.z, 2.5);
  terrain.clearArea(L.windmill.x, L.windmill.z, 4.5);

  // Dock
  const d = L.dock;
  const dock = new THREE.Group();
  const planks = box(d.x1 - d.x0, 0.14, d.w, new THREE.MeshLambertMaterial({ map: planksTexture(30, 45, 45) }), 1.2);
  planks.geometry = planks.geometry.clone();
  planks.position.set((d.x0 + d.x1) / 2, 0.02, d.z); dock.add(planks);
  for (let x = d.x0 + 0.5; x <= d.x1; x += 1.6) for (const s of [1, -1]) {
    const p = cyl(0.1, 0.1, 2.2, 6, m.woodDark, -1.6); p.position.x = x; p.position.z = d.z + s * (d.w / 2 + 0.05); dock.add(p);
  }
  scene.add(dock);
  terrain.addFloor(d.x0 - 1, d.x1, d.z - d.w / 2, d.z + d.w / 2, 0);

  const sb = sailboat(); scene.add(sb);

  // Campfire
  const fire = campfire();
  place(fire.g, L.campfire.x, L.campfire.z);
  terrain.addCircle(L.campfire.x, L.campfire.z, 1.0);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; terrain.addCircle(L.campfire.x + Math.cos(a) * 2.1, L.campfire.z + Math.sin(a) * 2.1, 0.5); }
  terrain.clearArea(L.campfire.x, L.campfire.z, 3.2);

  // Nursery (planting spots)
  const nurseryGroup = new THREE.Group();
  const soil = box(6.4, 0.18, 3.2, new THREE.MeshLambertMaterial({ color: 0x6b4a2e }), 1); soil.position.y = 0.05; nurseryGroup.add(soil);
  const fenceMat = m.woodLight;
  for (let i = 0; i <= 8; i++) for (const s of [1, -1]) {
    const p = box(0.1, 0.7, 0.1, fenceMat); p.position.set(-3.4 + i * 0.85, 0.35, s * 1.8); nurseryGroup.add(p);
  }
  for (const s of [1, -1]) { const rail = box(6.9, 0.08, 0.06, fenceMat); rail.position.set(0, 0.5, s * 1.8); nurseryGroup.add(rail); }
  const nSign = signPlank(['{sprout} Tree Nursery', 'Point and plant a tree (SDG 13 + 15)'], 2.4, 0.7);
  nSign.position.set(0, 1.25, 2.0);
  nurseryGroup.add(nSign);
  for (const s of [1, -1]) { const p = box(0.12, 1.6, 0.12, m.woodDark); p.position.set(s * 1.1, 0.8, 1.95); nurseryGroup.add(p); }
  mergeStatic(nurseryGroup);
  place(nurseryGroup, L.nursery.x, L.nursery.z, -0.5);
  terrain.addBox(L.nursery.x, L.nursery.z, 3.3, 1.7, -0.5);
  terrain.clearArea(L.nursery.x, L.nursery.z, 4.2);
  const nurserySpots = [-2, 0, 2].map((lx) => nurseryGroup.localToWorld(new THREE.Vector3(lx, 0.12, 0)));

  // Runestones
  const runeGeo = new THREE.BoxGeometry(0.9, 2.4, 0.5); runeGeo.translate(0, 1.2, 0);
  for (const [x, z, ry] of [[24, -20, 0.8], [-36, -30, 1.4], [-34, 26, 0.5]]) {
    const st = new THREE.Mesh(runeGeo, m.stoneFlat); st.castShadow = true;
    place(st, x, z, ry);
    const glyph = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.6), new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.55, map: runeTexture() }));
    glyph.position.set(0, 1.25, 0.26); st.add(glyph);
    terrain.addCircle(x, z, 0.6);
  }

  const lamps = lanterns(scene, terrain);

  const sbPath = (t) => {
    const a = t * 0.09;
    return new THREE.Vector3(L.lake.x + 1.0 + Math.cos(a) * 2.6, WATER_Y + 0.1, L.lake.z + Math.sin(a) * 3.4);
  };
  const tmp = new THREE.Vector3();
  return {
    windmill: wm, fire, nurserySpots, lamps, chimneys,
    windSpeed: 0.6,
    update(t, dt) {
      wm.sails.rotation.z -= dt * this.windSpeed;
      this.windSpeed += (0.6 - this.windSpeed) * dt * 0.15;
      const p = sbPath(t);
      sb.position.copy(p); sb.position.y += Math.sin(t * 2) * 0.03;
      tmp.copy(sbPath(t + 0.5));
      sb.lookAt(tmp.x, sb.position.y, tmp.z);
      sb.rotation.z = Math.sin(t * 1.4) * 0.06;
      fire.flames.forEach((f, i) => {
        const k = 1 + Math.sin(t * (9 + i * 3) + i) * 0.12 + Math.sin(t * 23 + i) * 0.06;
        f.scale.set(1 / k, k, 1 / k);
        f.rotation.y = t * (1 + i);
      });
    },
  };
}

function runeTexture() {
  const [c, g] = makeCanvas(64, 256);
  g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.lineCap = 'round';
  const r = mulberry32(3);
  for (let k = 0; k < 5; k++) {
    const y = 20 + k * 46;
    g.beginPath(); g.moveTo(32, y); g.lineTo(32, y + 34);
    g.moveTo(32, y + 8 + r() * 10); g.lineTo(r() < 0.5 ? 14 : 50, y + r() * 20);
    if (r() < 0.6) { g.moveTo(32, y + 20); g.lineTo(r() < 0.5 ? 50 : 14, y + 30); }
    g.stroke();
  }
  return toTexture(c);
}
