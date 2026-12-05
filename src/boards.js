// 17 wooden SDG boards along the winding path.
import * as THREE from 'three';
import { SDGS } from './sdg-data.js?v=202612051148';
import { drawGoalGlyph, drawIcon } from './icons.js?v=202612051148';
import { makeCanvas, toTexture, roundRect, wrapText, FONT, EMOJI, mulberry32, fillRich, TITLE, plainText, richHTML } from './utils.js?v=202612051148';
import { materials, box } from './textures.js?v=202612051148';
import { flaredRoof, wm, mergeStatic } from './world.js?v=202612051148';
import { sfx } from './audio.js?v=202612051148';

function boardTexture(goal) {
  const W = 1024, H = 720, [c, g] = makeCanvas(W, H), r = mulberry32(goal.n * 31);
  // planks
  const ph = H / 5;
  for (let i = 0; i < 5; i++) {
    const l = 30 + (r() - 0.5) * 6;
    g.fillStyle = `hsl(${26 + (r() - 0.5) * 6},42%,${l}%)`; g.fillRect(0, i * ph, W, ph);
    for (let k = 0; k < 16; k++) {
      g.strokeStyle = r() < 0.5 ? `hsla(24,40%,${l - 9}%,0.6)` : `hsla(30,45%,${l + 8}%,0.35)`;
      g.lineWidth = 1 + r() * 2;
      const y = i * ph + 4 + r() * (ph - 8);
      g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + (r() - 0.5) * 10, W * 0.7, y + (r() - 0.5) * 10, W, y); g.stroke();
    }
    g.fillStyle = 'rgba(25,12,4,0.65)'; g.fillRect(0, i * ph, W, 4);
    for (const x of [28, W - 28]) { g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(x, i * ph + ph / 2, 7, 0, Math.PI * 2); g.fill(); g.fillStyle = '#8a8a8a'; g.beginPath(); g.arc(x - 2, i * ph + ph / 2 - 2, 3, 0, Math.PI * 2); g.fill(); }
  }
  // painted banner
  g.save();
  g.fillStyle = goal.color;
  g.beginPath(); g.moveTo(44, 34); g.lineTo(W - 44, 30); g.lineTo(W - 52, 178); g.lineTo(52, 182); g.closePath(); g.fill();
  g.globalAlpha = 0.15; g.fillStyle = '#000'; for (let k = 0; k < 60; k++) g.fillRect(44 + r() * (W - 90), 30 + r() * 150, 2 + r() * 20, 2); g.globalAlpha = 1;
  g.restore();
  // number badge
  g.fillStyle = '#fff8e7'; g.beginPath(); g.arc(128, 106, 62, 0, Math.PI * 2); g.fill();
  g.fillStyle = goal.color; g.font = `72px ${TITLE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; fillRich(g, goal.n, 128, 110);
  g.textAlign = 'left'; g.fillStyle = '#ffffff';
  g.font = `700 24px ${FONT}`; g.globalAlpha = 0.9; fillRich(g, `SUSTAINABLE DEVELOPMENT GOAL ${goal.n}`, 214, 66); g.globalAlpha = 1;
  g.font = `${goal.title.length > 26 ? 42 : 52}px ${TITLE}`;
  g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowOffsetY = 3;
  wrapText(g, goal.title.toUpperCase(), 214, 118, 650, 48, 2);
  g.shadowColor = 'transparent';
  drawGoalGlyph(g, goal.n, W - 120, 108, 120);
  // parchment note
  g.save();
  g.translate(W / 2, 420); g.rotate(-0.012);
  g.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(g, -440, -186, 890, 380, 14); g.fill();
  const pg = g.createLinearGradient(0, -190, 0, 190); pg.addColorStop(0, '#fbf3dc'); pg.addColorStop(1, '#efe0bb');
  g.fillStyle = pg; roundRect(g, -446, -194, 890, 380, 14); g.fill();
  g.fillStyle = '#c0392b'; for (const x of [-410, 410]) { g.beginPath(); g.arc(x, -168, 10, 0, Math.PI * 2); g.fill(); }
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#3b2a17'; g.font = `600 31px ${FONT}`;
  let y = wrapText(g, goal.desc, -410, -128, 820, 40, 3);
  y += 10;
  g.fillStyle = goal.color; g.font = `28px ${TITLE}`; fillRich(g, '{bolt} DID YOU KNOW?', -410, y); y += 40;
  g.fillStyle = '#3b2a17'; g.font = `700 30px ${FONT}`;
  wrapText(g, goal.fact, -410, y, 820, 38, 3);
  g.restore();
  // action
  g.textAlign = 'center'; g.font = `700 29px ${FONT}`; g.fillStyle = '#fff1c9';
  g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowOffsetY = 2;
  wrapText(g, '{sprout} ' + goal.action, W / 2, 652, 900, 34, 2);
  return toTexture(c);
}

function medalTexture(goal) {
  const [c, g] = makeCanvas(256, 256);
  const rim = g.createLinearGradient(0, 0, 0, 256); rim.addColorStop(0, '#fff3a8'); rim.addColorStop(1, '#d98f00');
  g.fillStyle = rim; g.beginPath(); g.arc(128, 128, 127, 0, Math.PI * 2); g.fill();
  g.fillStyle = goal.color; g.beginPath(); g.arc(128, 128, 114, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 108, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffffff'; g.font = `130px ${TITLE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; fillRich(g, goal.n, 128, 138);
  return toTexture(c);
}

export function createBoards(app) {
  const { scene, terrain } = app;
  const m = materials();
  const boards = [];
  const medalGeo = new THREE.CircleGeometry(0.36, 36);
  const postGeo = new THREE.CylinderGeometry(0.1, 0.12, 2.9, 7);
  const statics = new THREE.Group(); scene.add(statics);
  const panelGeo = new THREE.PlaneGeometry(2.4, 1.6875);
  const haloGeo = new THREE.PlaneGeometry(2.9, 2.15);
  const roofTpl = mergeStatic(flaredRoof({ ix: 1.15, iz: 0.06, ox: 1.6, oz: 0.52, h: 0.32, lift: 0.2, ridge: 0.05, trim: 0.035, tipScale: 0.45, segU: 10, segV: 5 }, wm().tiles, wm().under, wm().goldFlat));
  const n = SDGS.length;
  SDGS.forEach((goal, i) => {
    // find a dry, free spot beside the trail (never on the bridge, in water or inside buildings)
    const u0 = 0.075 + (i / (n - 1)) * 0.86;
    let u = u0, side = i % 2 ? 1 : -1, p, t, x, z;
    const okAt = (xx, zz) => terrain.canStand(xx, zz, 1.45) && !terrain.floorAt(xx, zz) && terrain.isClearArea(xx, zz) && !terrain.onPath(xx, zz) && boards.every((o) => Math.hypot(o.world.x - xx, o.world.z - zz) > 4.5);
    search: for (const du of [0, 0.012, -0.012, 0.024, -0.024, 0.036, -0.036, 0.05, -0.05]) {
      for (const sd of [side, -side]) {
        const uu = Math.min(0.985, Math.max(0.02, u0 + du));
        const pp = terrain.curve.getPointAt(uu), tt = terrain.curve.getTangentAt(uu);
        const xx = pp.x - tt.z * sd * 2.9, zz = pp.z + tt.x * sd * 2.9;
        if (okAt(xx, zz)) { u = uu; side = sd; p = pp; t = tt; x = xx; z = zz; break search; }
      }
    }
    if (p === undefined) { p = terrain.curve.getPointAt(u0); t = terrain.curve.getTangentAt(u0); x = p.x - t.z * side * 2.9; z = p.z + t.x * side * 2.9; }
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    grp.rotation.y = Math.atan2((p.x - t.x * 3.5) - x, (p.z - t.z * 3.5) - z);
    scene.add(grp);
    terrain.addBox(x, z, 1.35, 0.3, grp.rotation.y);
    terrain.clearArea(x, z, 2);

    // static parts go into one shared group that is merged into a few draw calls
    const sg = new THREE.Group(); sg.position.copy(grp.position); sg.rotation.y = grp.rotation.y; statics.add(sg);
    for (const s of [1, -1]) {
      const post = new THREE.Mesh(postGeo, m.bark);
      post.position.set(s * 1.3, 1.45, -0.04); post.castShadow = true; sg.add(post);
    }
    const back = box(2.62, 1.88, 0.12, m.woodDark); back.position.set(0, 1.75, -0.07); sg.add(back);
    const panel = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ map: boardTexture(goal), color: 0xf2f2f2 }));
    panel.position.set(0, 1.75, 0.0);
    grp.add(panel);
    const roof = roofTpl.clone(); roof.position.y = 2.68; sg.add(roof);
    const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color: goal.color, transparent: true, opacity: 0 }));
    halo.position.set(0, 1.75, -0.14); grp.add(halo);
    const mt = medalTexture(goal);
    const medal = new THREE.Mesh(medalGeo, new THREE.MeshBasicMaterial({ map: mt, side: THREE.DoubleSide, transparent: true, alphaTest: 0.1 }));
    medal.position.set(0, 3.45, 0); grp.add(medal);

    const b = { goal, grp, panel, halo, medal, discovered: false, pulse: 0, world: new THREE.Vector3(x, 1.75, z) };
    boards.push(b);
    app.addTarget(panel, {
      hint: `{sound} Read Goal ${goal.n} aloud`,
      onSelect: () => { speak(goal); if (!b.discovered) discover(b); b.pulse = 1; },
    });
  });

  mergeStatic(statics);

  function discover(b) {
    b.discovered = true; b.pulse = 1;
    const mp = b.medal.getWorldPosition(new THREE.Vector3());
    app.fx.burst(mp, b.goal.color, 50, 2.6, { gravity: 2, up: 1.2, size: 0.08, life: 1.2 });
    app.fx.sparkle(b.world, 0xfff2a8, 20, 1.2);
    app.fx.coinBurst(mp, 3);
    app.fx.floatText(`+5  Goal ${b.goal.n}!`, mp.clone().add(new THREE.Vector3(0, 0.5, 0)), '#ffe066', 1.1);
    sfx.chime();
    app.onGoal(b.goal);
  }

  const v = new THREE.Vector3();
  return {
    boards,
    update(t, dt, camPos, active) {
      for (let i = 0; i < boards.length; i++) {
        const b = boards[i];
        b.medal.rotation.y = t * (b.discovered ? 1.6 : 0.7) + i;
        b.medal.position.y = 3.45 + Math.sin(t * 1.6 + i) * 0.07;
        if (active && !b.discovered) {
          v.copy(camPos); v.y = b.world.y;
          if (v.distanceTo(b.world) < 4.2) discover(b);
        }
        b.pulse = Math.max(0, b.pulse - dt * 0.8);
        b.halo.material.opacity = b.discovered ? 0.35 + Math.sin(t * 2.5 + i) * 0.12 + b.pulse * 0.4 : 0;
        b.halo.visible = b.discovered;
        const s = 1 + b.pulse * 0.25;
        b.medal.scale.setScalar(s);
      }
    },
    reset() { for (const b of boards) { b.discovered = false; b.pulse = 0; } },
    // used by the SDG House panels: read the goal aloud and count it as discovered
    learnGoal(nGoal) {
      const b = boards.find((x) => x.goal.n === nGoal);
      if (!b) return;
      speak(b.goal);
      if (!b.discovered) {
        b.discovered = true; b.pulse = 1;
        app.fx.sparkle(app.camera.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.3, 0)), 0xfff2a8, 14, 0.8);
        sfx.chime();
        app.onGoal(b.goal);
      }
    },
    nextUndiscovered(camPos) {
      let best = null, bd = 1e9;
      for (const b of boards) if (!b.discovered) { const d = b.world.distanceTo(camPos); if (d < bd) { bd = d; best = b; } }
      return best;
    },
  };
}

let voice = null;
export function speak(goal) {
  if (!('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(`Goal ${goal.n}: ${goal.title}. ${goal.desc} Did you know? ${goal.fact} You can help: ${goal.action}`);
    if (!voice) { const vs = speechSynthesis.getVoices(); voice = vs.find((x) => /en[-_](IN|GB|US)/i.test(x.lang)) || null; }
    if (voice) u.voice = voice;
    u.rate = 1.0; u.pitch = 1.05;
    speechSynthesis.speak(u);
  } catch (e) { /* speech not available */ }
}
