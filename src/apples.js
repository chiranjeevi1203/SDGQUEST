// Apple trees: point at an apple to pluck it, or shake the tree so apples rain down. Every apple = coins.
import * as THREE from 'three';
import { L } from './layout.js?v=202612051148';
import { sfx } from './audio.js?v=202612051148';
import { mulberry32 } from './utils.js?v=202612051148';
import { mergeStatic } from './world.js?v=202612051148';

const APPLES_PER_TREE = 8;
const REGROW = 45; // seconds

export function createAppleTrees(app) {
  const { scene, terrain, fx, store } = app;
  const r = mulberry32(2024);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x8a5634 });
  const leafMats = [0x7cc84a, 0x5fb33c, 0x96d65a].map((c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
  const appleMat = new THREE.MeshLambertMaterial({ color: 0xe8302f, emissive: 0x3a0505 });
  const appleShine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
  const stemMat = new THREE.MeshLambertMaterial({ color: 0x5a3d1e });
  const leafSmall = new THREE.MeshLambertMaterial({ color: 0x4caf50, side: THREE.DoubleSide });
  const appleGeo = new THREE.SphereGeometry(0.15, 14, 10);
  appleGeo.scale(1.05, 0.92, 1.05);
  const shineGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const stemGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.1, 5);
  const leafGeo = new THREE.PlaneGeometry(0.1, 0.05);
  const hitGeo = new THREE.SphereGeometry(0.32, 8, 6);
  const invis = new THREE.MeshBasicMaterial({ visible: false });
  const trees = [];
  const loose = []; // falling / lying apples
  const v = new THREE.Vector3(), v2 = new THREE.Vector3();

  // one apple = one mesh (body, shine, stem and leaf baked together with vertex colours)
  const appleAll = (() => {
    const parts = [
      [appleGeo, new THREE.Matrix4(), 0xe8302f],
      [shineGeo, new THREE.Matrix4().makeTranslation(-0.07, 0.06, 0.09), 0xffd6d0],
      [stemGeo, new THREE.Matrix4().compose(new THREE.Vector3(0, 0.17, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.2)), new THREE.Vector3(1, 1, 1)), 0x5a3d1e],
      [new THREE.BoxGeometry(0.11, 0.012, 0.05), new THREE.Matrix4().compose(new THREE.Vector3(0.06, 0.19, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0.4, -0.5)), new THREE.Vector3(1, 1, 1)), 0x4caf50],
    ];
    const P = [], N = [], C = [];
    const nm = new THREE.Matrix3(), v3 = new THREE.Vector3(), col = new THREE.Color();
    for (const [geo, mtx, hex] of parts) {
      const gg = geo.index ? geo.toNonIndexed() : geo;
      nm.getNormalMatrix(mtx); col.set(hex);
      const p = gg.attributes.position, n = gg.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        v3.fromBufferAttribute(p, i).applyMatrix4(mtx); P.push(v3.x, v3.y, v3.z);
        v3.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v3.x, v3.y, v3.z);
        C.push(col.r, col.g, col.b);
      }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    return out;
  })();
  const appleAllMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a0404 });
  function makeApple() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(appleAll, appleAllMat); body.castShadow = true; g.add(body);
    return g;
  }

  for (const [x, z] of L.appleTrees) {
    const y = terrain.groundY(x, z);
    const root = new THREE.Group(); root.position.set(x, y, z); scene.add(root);
    const sway = new THREE.Group(); root.add(sway);
    const stat = new THREE.Group(); sway.add(stat);
    // trunk with two branches
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.3, 2.3, 8), trunkMat); trunk.position.y = 1.15; trunk.castShadow = true; stat.add(trunk);
    for (const s of [1, -1]) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 1.2, 6), trunkMat);
      br.position.set(s * 0.35, 2.3, 0.05); br.rotation.z = -s * 0.7; stat.add(br);
    }
    // soft, layered canopy
    const canopy = new THREE.Group(); canopy.position.y = 3.0; sway.add(canopy);
    const blobs = [[0, 0.2, 0, 1.45], [-0.95, -0.15, 0.3, 1.0], [0.95, -0.1, -0.2, 1.05], [0.2, -0.25, 0.95, 0.95], [-0.2, -0.2, -0.95, 1.0], [0.1, 0.95, 0.1, 0.95]];
    const surf = [];
    blobs.forEach(([bx, by, bz, br], i) => {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(br, 1), leafMats[i % 3]);
      b.position.set(bx, by + 3.0, bz); b.castShadow = true; stat.add(b);
      surf.push({ c: new THREE.Vector3(bx, by, bz), r: br });
    });
    // apple slots on the outside of the canopy, mostly lower half (easy to reach visually)
    const slots = [];
    for (let k = 0; k < APPLES_PER_TREE; k++) {
      const s = surf[(k % (surf.length - 1)) + (k % 2)];
      const a = (k / APPLES_PER_TREE) * Math.PI * 2 + r() * 0.5;
      const el = -0.35 - r() * 0.5;
      const dir = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
      const p = s.c.clone().addScaledVector(dir, s.r * 0.97);
      slots.push(p);
    }
    mergeStatic(stat);
    const tree = { x, z, y, root, sway, canopy, shakeT: 0, apples: [], hint: false };
    slots.forEach((p) => {
      const ap = makeApple();
      ap.position.copy(p);
      canopy.add(ap);
      const hit = new THREE.Mesh(hitGeo, invis); ap.add(hit);
      const a = { tree, mesh: ap, hit, home: p.clone(), state: 'on', regrow: 0 };
      tree.apples.push(a);
      app.addTarget(hit, { hint: '{apple} Pick the apple', maxDist: 9, enabled: () => a.state === 'on' || a.state === 'ground', onSelect: (holder) => (a.state === 'ground' ? (a.state = 'flying', a.t = 0, a.from = a.mesh.position.clone()) : pluck(a, holder)) });
    });
    // trunk target = shake
    const th = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.6, 8), invis); th.position.y = 1.3; root.add(th);
    app.addTarget(th, { hint: '{tree} Shake the apple tree', maxDist: 8, onSelect: () => shake(tree) });
    terrain.addCircle(x, z, 0.45);
    terrain.clearArea(x, z, 2.6);
    trees.push(tree);
  }

  function reward(pos, n, msg) {
    store.addCoins(n);
    fx.coinBurst(pos.clone(), Math.min(3, n));
    fx.floatText(`+${n}`, pos.clone().add(v2.set(0, 0.5, 0)), '#ffe066', 0.8);
    store.apples = (store.apples || 0) + 1;
    if (store.apples === 1) app.guide.say(msg || 'Yum! Fresh fruit keeps us healthy {apple} (SDG 2 and SDG 3). Trees feed people and wildlife.', 6);
  }

  function pluck(a, holder) {
    if (a.state !== 'on') return;
    a.state = 'flying'; a.t = 0;
    a.mesh.getWorldPosition(v);
    a.tree.canopy.remove(a.mesh); scene.add(a.mesh); a.mesh.position.copy(v);
    a.from = v.clone();
    a.to = holder?.getHoldPosition ? holder.getHoldPosition(new THREE.Vector3()) : app.camera.getWorldPosition(new THREE.Vector3());
    sfx.grab();
    fx.leaves(a.from, 6);
    loose.push(a);
  }

  function shake(tree) {
    tree.shakeT = 1.2;
    sfx.rustle();
    fx.leaves(v.set(tree.x, tree.y + 3.4, tree.z), 30);
    const on = tree.apples.filter((a) => a.state === 'on');
    const n = Math.min(on.length, 3 + Math.floor(Math.random() * 2));
    for (let i = 0; i < n; i++) {
      const a = on.splice(Math.floor(Math.random() * on.length), 1)[0];
      a.mesh.getWorldPosition(v);
      a.tree.canopy.remove(a.mesh); scene.add(a.mesh); a.mesh.position.copy(v);
      a.state = 'falling'; a.t = 0;
      a.vel = new THREE.Vector3((Math.random() - 0.5) * 2.2, 0.5 + Math.random(), (Math.random() - 0.5) * 2.2);
      a.delay = i * 0.12;
      loose.push(a);
    }
    if (!n) app.hud.toast('{apple} No apples left yet: they regrow soon!', '#e0453a', 2.5);
    else if (!store.shookApple) { store.shookApple = true; app.guide.say('Apples are falling! Walk over them or point and pick them up {apple}', 5); }
  }

  function regrow(a) {
    a.state = 'growing'; a.t = 0;
    scene.remove(a.mesh); a.tree.canopy.add(a.mesh);
    a.mesh.position.copy(a.home); a.mesh.rotation.set(0, 0, 0); a.mesh.scale.setScalar(0.01); a.mesh.visible = true;
  }

  return {
    trees,
    update(t, dt, camPos, playing) {
      for (const tree of trees) {
        if (tree.shakeT > 0) {
          tree.shakeT = Math.max(0, tree.shakeT - dt);
          const k = tree.shakeT;
          tree.sway.rotation.z = Math.sin(t * 28) * 0.06 * k;
          tree.sway.rotation.x = Math.cos(t * 23) * 0.04 * k;
        } else { tree.sway.rotation.z = Math.sin(t * 0.9 + tree.x) * 0.012; tree.sway.rotation.x = 0; }
        for (const a of tree.apples) {
          if (a.state === 'gone') { a.regrow += dt; if (a.regrow > REGROW) { a.regrow = 0; regrow(a); } }
          else if (a.state === 'growing') { a.t += dt; a.mesh.scale.setScalar(Math.min(1, a.t / 1.5)); if (a.t >= 1.5) { a.state = 'on'; a.mesh.scale.setScalar(1); } }
          else if (a.state === 'on') a.mesh.rotation.y = Math.sin(t * 2 + a.home.x * 5) * 0.2;
        }
      }
      for (let i = loose.length - 1; i >= 0; i--) {
        const a = loose[i];
        a.t += dt;
        if (a.state === 'flying') {
          const k = Math.min(1, a.t / 0.45);
          const to = app.camera.getWorldPosition(v).add(v2.set(0, -0.35, 0));
          a.mesh.position.lerpVectors(a.from, to, k * k);
          a.mesh.position.y += Math.sin(k * Math.PI) * 0.6;
          a.mesh.scale.setScalar(1 - k * 0.7);
          if (k >= 1) {
            sfx.coin(); reward(to, 3);
            a.mesh.visible = false; a.mesh.scale.setScalar(1);
            a.state = 'gone'; loose.splice(i, 1);
          }
        } else if (a.state === 'falling') {
          if (a.t < a.delay) continue;
          a.vel.y -= 9.8 * dt;
          a.mesh.position.addScaledVector(a.vel, dt);
          a.mesh.rotation.x += dt * 6;
          const gy = terrain.groundY(a.mesh.position.x, a.mesh.position.z) + 0.14;
          if (a.mesh.position.y < gy) {
            a.mesh.position.y = gy;
            if (Math.abs(a.vel.y) > 1.2) { a.vel.y *= -0.35; a.vel.x *= 0.6; a.vel.z *= 0.6; sfx.tick(); }
            else { a.state = 'ground'; a.t = 0; a.vel.set(0, 0, 0); }
          }
        } else if (a.state === 'ground') {
          a.mesh.position.y = terrain.groundY(a.mesh.position.x, a.mesh.position.z) + 0.14 + Math.abs(Math.sin(t * 3 + i)) * 0.04;
          if (playing && camPos) {
            const dx = camPos.x - a.mesh.position.x, dz = camPos.z - a.mesh.position.z;
            if (dx * dx + dz * dz < 1.6 * 1.6) { a.state = 'flying'; a.t = 0; a.from = a.mesh.position.clone(); }
          }
          if (a.t > 40) { a.state = 'gone'; a.regrow = REGROW * 0.5; loose.splice(i, 1); scene.remove(a.mesh); a.tree.canopy.add(a.mesh); a.mesh.visible = false; a.mesh.position.copy(a.home); }
        }
      }
      // fallen apples keep their hit target active through 'ground' state
    },
    pickGround(a) { if (a.state === 'ground') { a.state = 'flying'; a.t = 0; a.from = a.mesh.position.clone(); } },
    reset() {
      for (const a of loose.splice(0)) { scene.remove(a.mesh); }
      for (const tree of trees) for (const a of tree.apples) {
        if (a.mesh.parent !== tree.canopy) { a.mesh.parent?.remove(a.mesh); tree.canopy.add(a.mesh); }
        a.state = 'on'; a.regrow = 0; a.mesh.visible = true; a.mesh.position.copy(a.home); a.mesh.scale.setScalar(1); a.mesh.rotation.set(0, 0, 0);
      }
    },
  };
}
